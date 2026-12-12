package com.callcoach.interview.domain;

import java.time.Clock;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.callcoach.usage.QuotaDay;
import com.callcoach.usage.UsageLedger;

/**
 * Counts the interviews a user <em>started</em> per day, from the usage ledger, so deleting an interview does not
 * give the slot back.
 */
@Component
public class DailyInterviewQuota {

    private final UsageLedger ledger;
    private final Clock clock;

    public DailyInterviewQuota(UsageLedger ledger, Clock clock) {
        this.ledger = ledger;
        this.clock = clock;
    }

    public DailyUsage usage(UUID userId, int dailyLimit) {
        QuotaDay today = QuotaDay.current(clock);
        return new DailyUsage(today.date(), ledger.interviewStartsSince(userId, today.start()), dailyLimit,
                today.resetsAt());
    }

    /**
     * Throws when today's interviews are used up. Checked on create (so the setup page can say so early) and,
     * authoritatively, on start. Call with the user row locked, so two parallel requests cannot both take the
     * last slot.
     */
    public void checkAvailable(UUID userId, int dailyLimit) {
        DailyUsage usage = usage(userId, dailyLimit);
        if (usage.exhausted()) {
            long seconds = Math.max(1, usage.resetsAt().getEpochSecond() - clock.instant().getEpochSecond());
            throw new DailyLimitReachedException(dailyLimit, seconds);
        }
    }
}
