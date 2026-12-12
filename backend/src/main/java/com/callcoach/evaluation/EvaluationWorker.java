package com.callcoach.evaluation;

import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.callcoach.ai.llm.EvaluatorLlm;
import com.callcoach.ai.llm.EvaluatorLlmException;
import com.callcoach.ai.llm.EvaluatorUsage;
import com.callcoach.ai.llm.LlmFailure;
import com.callcoach.common.logging.LogContext;
import com.callcoach.evaluation.domain.EvaluationInput;
import com.callcoach.evaluation.domain.EvaluationResult;
import com.callcoach.evaluation.domain.EvaluationResult.Completed;
import com.callcoach.evaluation.domain.Evaluator;
import com.callcoach.interview.domain.Interview;
import com.callcoach.interview.domain.InterviewNotFoundException;
import com.callcoach.interview.domain.InterviewService;
import com.callcoach.usage.LlmBudget;

import jakarta.annotation.PreDestroy;

/**
 * Scores finished interviews in the background, one at a time (free-tier limits are per minute). It has its own
 * thread: an LLM call can take minutes, and the scheduler's threads also run the timers of live interviews.
 */
@Component
public class EvaluationWorker {

    private static final Logger log = LoggerFactory.getLogger(EvaluationWorker.class);

    private final EvaluationStore store;
    private final InterviewService interviews;
    private final Evaluator evaluator;
    private final EvaluatorLlm llm;
    private final LlmBudget budget;
    private final EvaluationProperties.Worker properties;
    private final AtomicBoolean busy = new AtomicBoolean();
    private final ExecutorService thread = Executors.newSingleThreadExecutor(runnable -> {
        Thread worker = new Thread(runnable, "evaluation-worker");
        worker.setDaemon(true);
        return worker;
    });

    public EvaluationWorker(EvaluationStore store, InterviewService interviews, Evaluator evaluator, EvaluatorLlm llm,
                            LlmBudget budget, EvaluationProperties properties) {
        this.store = store;
        this.interviews = interviews;
        this.evaluator = evaluator;
        this.llm = llm;
        this.budget = budget;
        this.properties = properties.worker();
    }

    @Scheduled(fixedDelayString = "${callcoach.evaluation.worker.poll-interval}")
    void poll() {
        if (properties.enabled() && busy.compareAndSet(false, true)) {
            thread.execute(this::runAllDue);
        }
    }

    private void runAllDue() {
        try {
            boolean more = true;
            while (more && !Thread.currentThread().isInterrupted()) {
                more = runNext();
            }
        } catch (RuntimeException e) {
            log.error("evaluation.poll_failed", e); // e.g. database down; the next poll tries again
        } finally {
            busy.set(false);
        }
    }

    /** Runs one due evaluation on the calling thread. False if there was none. */
    boolean runNext() {
        Optional<EvaluationJob> next = store.claimNext(properties.lease(), properties.maxAttempts());
        next.ifPresent(job -> LogContext.withInterview(job.interviewId(), () -> run(job)));
        return next.isPresent();
    }

    private void run(EvaluationJob job) {
        boolean saved;
        String outcome;
        try {
            EvaluationResult result = evaluator.evaluate(input(job));
            if (result instanceof Completed completed) {
                saved = store.complete(job, completed, llm.provider());
                outcome = "COMPLETED";
            } else {
                saved = store.notEnough(job);
                outcome = "NOT_ENOUGH_TO_EVALUATE";
            }
        } catch (InterviewNotFoundException deleted) {
            return; // the evaluation was deleted with it
        } catch (EvaluatorLlmException e) {
            saved = LlmFailure.DAILY_QUOTA.equals(e.reason())
                    ? store.postpone(job, budget.markUsedUp(), llm.provider(), e.usage())
                    : store.failed(job, e.reason(), retryIn(job, e.retryable()), llm.provider(), e.usage());
            outcome = e.reason();
        } catch (RuntimeException e) {
            log.error("evaluation.error", e);
            saved = store.failed(job, "INTERNAL", retryIn(job, true), llm.provider(), EvaluatorUsage.NONE);
            outcome = "INTERNAL";
        }
        log.info("evaluation.attempt attempt={} outcome={} saved={}", job.attempt(),
                outcome, saved);
    }

    private EvaluationInput input(EvaluationJob job) {
        Interview interview = interviews.get(job.userId(), job.interviewId());
        return new EvaluationInput(interview.getType(), interview.getTargetRole(), interview.getSeniority(),
                interview.getDifficulty(), interviews.transcript(job.userId(), job.interviewId()));
    }

    private Duration retryIn(EvaluationJob job, boolean retryable) {
        return retryable && job.attempt() < properties.maxAttempts()
                ? properties.retryBackoff().multipliedBy(job.attempt())
                : null;
    }

    /** Interrupts a running LLM call; the attempt goes back to the queue, at the latest when its lease expires. */
    @PreDestroy
    void stop() throws InterruptedException {
        thread.shutdownNow();
        if (!thread.awaitTermination(5, TimeUnit.SECONDS)) {
            log.warn("evaluation.worker_still_running_at_shutdown");
        }
    }
}
