package com.callcoach.usage;

import java.time.Clock;
import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import com.callcoach.ai.llm.InterviewerLlm;

/**
 * Shares the provider's free daily quota: an interview starts only if today's budget also covers its replies and its
 * report, so that it does not stop in the middle. This is an estimate, not a hard cap: running interviews and reports
 * are never blocked by it.
 */
@Component
public class LlmBudget {

    private static final Logger log = LoggerFactory.getLogger(LlmBudget.class);
    /** The evaluator's one or two requests. Replies take about one request per planned minute. */
    private static final int REPORT_REQUESTS = 2;

    private final UsageLedger ledger;
    private final String provider;
    private final int dailyRequests;
    private final Clock clock;
    /** Set when the provider itself says the day's quota is gone. Forgotten on restart: the next 429 sets it again. */
    private volatile Instant usedUpUntil = Instant.MIN;

    public LlmBudget(UsageLedger ledger, InterviewerLlm llm, LlmBudgetProperties properties, Clock clock) {
        this.ledger = ledger;
        this.provider = llm.provider();
        this.dailyRequests = properties.dailyRequests();
        this.clock = clock;
    }

    /** @param usedUp the provider refused requests because of its daily limit, whatever our count says */
    public record Status(QuotaDay day, long requestsToday, int dailyRequests, boolean usedUp) {
    }

    public Status status() {
        QuotaDay day = QuotaDay.current(clock);
        return new Status(day, ledger.requestsSince(provider, day.start()), dailyRequests,
                clock.instant().isBefore(usedUpUntil));
    }

    public boolean hasRoomFor(int interviewMinutes) {
        Status status = status();
        long reserved = ledger.liveInterviewMinutes() + (long) REPORT_REQUESTS * ledger.liveInterviews();
        return !status.usedUp()
                && status.requestsToday() + reserved + interviewMinutes + REPORT_REQUESTS <= dailyRequests;
    }

    /** @throws LlmBudgetExhaustedException no room for this interview today */
    public void checkRoomFor(int interviewMinutes) {
        if (!hasRoomFor(interviewMinutes)) {
            throw new LlmBudgetExhaustedException();
        }
    }

    /** The provider's daily quota is used up on every model. Returns when it resets. */
    public Instant markUsedUp() {
        Instant resetsAt = QuotaDay.current(clock).resetsAt();
        if (!resetsAt.equals(usedUpUntil)) {
            usedUpUntil = resetsAt;
            log.warn("llm.daily_quota_used_up provider={} resetsAt={}", provider, resetsAt);
        }
        return resetsAt;
    }
}
