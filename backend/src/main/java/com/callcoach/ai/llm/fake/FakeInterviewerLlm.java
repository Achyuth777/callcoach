package com.callcoach.ai.llm.fake;

import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import com.callcoach.ai.llm.Cancellable;
import com.callcoach.ai.llm.InterviewerLlm;
import com.callcoach.ai.llm.LlmRequest;
import com.callcoach.ai.llm.LlmResult;
import com.callcoach.ai.llm.ReplyListener;

/**
 * Test double for local UI work ({@code LLM_PROVIDER=fake}) and tests: no network, no quota. It streams a short
 * placeholder reply word by word and ends with a control line so the whole session flow can be exercised:
 * the greeting and two answers move on, the 3rd answer gets a wrap-up, the 4th ends the interview. The replies
 * say they are placeholders; they are not interview content.
 */
public class FakeInterviewerLlm implements InterviewerLlm, AutoCloseable {

    private static final long WORD_DELAY_MS = 25;

    private final ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor(runnable -> {
        Thread thread = new Thread(runnable, "llm-fake");
        thread.setDaemon(true);
        return thread;
    });

    @Override
    public String provider() {
        return "FAKE";
    }

    @Override
    public String primaryModel() {
        return "fake";
    }

    @Override
    public Cancellable streamReply(LlmRequest request, ReplyListener listener) {
        long answers = request.messages().stream()
                .filter(m -> m.speaker() == LlmRequest.Speaker.INTERVIEWER).count();
        List<String> words = List.of(reply(answers).split("(?<= )"));
        AtomicInteger next = new AtomicInteger();
        AtomicReference<ScheduledFuture<?>> task = new AtomicReference<>();
        long start = System.nanoTime();
        task.set(timer.scheduleAtFixedRate(() -> {
            int i = next.getAndIncrement();
            if (i < words.size()) {
                listener.onDelta(words.get(i));
            } else if (i == words.size()) {
                task.get().cancel(false);
                long total = (System.nanoTime() - start) / 1_000_000;
                listener.onComplete(new LlmResult(provider(), primaryModel(), 1, 0, 0, WORD_DELAY_MS, total));
            }
        }, WORD_DELAY_MS, WORD_DELAY_MS, TimeUnit.MILLISECONDS));
        return () -> task.get().cancel(false);
    }

    /** @param interviewerTurnsSoFar replies already given (0 = the greeting is due) */
    static String reply(long interviewerTurnsSoFar) {
        if (interviewerTurnsSoFar == 0) {
            return "Hello, this is a placeholder interviewer for local testing. Placeholder question one? <<next_question>>";
        }
        if (interviewerTurnsSoFar < 3) {
            return "Thank you. Placeholder question " + (interviewerTurnsSoFar + 1) + "? <<next_question>>";
        }
        if (interviewerTurnsSoFar == 3) {
            return "Thanks. We are nearly out of time. Any final thoughts? <<wrap_up>>";
        }
        return "Thank you for your time. This placeholder interview is over. <<end>>";
    }

    @Override
    public void close() {
        timer.shutdownNow();
    }
}
