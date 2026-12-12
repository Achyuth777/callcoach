package com.callcoach.evaluation;

import java.time.Clock;
import java.time.Duration;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.callcoach.common.ratelimit.RateLimitExceededException;
import com.callcoach.common.ratelimit.TokenBucketRateLimiter;
import com.callcoach.interview.domain.InterviewService;

/** Reading and retrying a user's own evaluations. Someone else's interview is "not found". */
@Service
public class EvaluationService {

    private final EvaluationStore store;
    private final InterviewService interviews;
    private final TokenBucketRateLimiter retryLimiter;

    public EvaluationService(EvaluationStore store, InterviewService interviews, EvaluationProperties properties,
                             Clock clock) {
        this.store = store;
        this.interviews = interviews;
        this.retryLimiter = new TokenBucketRateLimiter(properties.worker().manualRetriesPerHour(),
                Duration.ofHours(1), clock);
    }

    public StoredEvaluation get(UUID userId, UUID interviewId) {
        interviews.get(userId, interviewId);
        return store.find(interviewId).orElseThrow(EvaluationNotFoundException::new);
    }

    /** Each retry can cost several LLM calls, so they are limited per user. */
    public void retry(UUID userId, UUID interviewId) {
        if (get(userId, interviewId).status() != EvaluationStatus.FAILED) {
            throw new EvaluationNotRetryableException();
        }
        TokenBucketRateLimiter.Decision decision = retryLimiter.tryAcquire(userId.toString());
        if (!decision.allowed()) {
            throw new RateLimitExceededException(decision.retryAfterSeconds());
        }
        if (!store.retry(interviewId)) {
            throw new EvaluationNotRetryableException(); // two clicks at once: the other one won
        }
    }
}
