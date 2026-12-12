package com.callcoach.interview.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.callcoach.usage.UsageLedger;

class DailyInterviewQuotaTest {

    private final UsageLedger ledger = mock(UsageLedger.class);
    private final UUID userId = UUID.randomUUID();

    @Test
    void theDayFollowsPacificTimeNotUtc() {
        // 05:00 UTC on 10 Dec is still 9 Dec in California (21:00 PST).
        DailyInterviewQuota quota = quotaAt("2026-12-10T05:00:00Z");
        when(ledger.interviewStartsSince(userId, Instant.parse("2026-12-09T08:00:00Z")))
                .thenReturn(2L);

        DailyUsage usage = quota.usage(userId, 3);

        assertThat(usage.day()).isEqualTo(LocalDate.parse("2026-12-09"));
        assertThat(usage.interviewsToday()).isEqualTo(2);
        assertThat(usage.resetsAt()).isEqualTo(Instant.parse("2026-12-10T08:00:00Z"));
        assertThat(usage.exhausted()).isFalse();
    }

    @Test
    void reachingTheLimitGivesSecondsUntilTheReset() {
        DailyInterviewQuota quota = quotaAt("2026-12-10T07:00:00Z");
        when(ledger.interviewStartsSince(eq(userId), any())).thenReturn(3L);

        assertThatThrownBy(() -> quota.checkAvailable(userId, 3))
                .isInstanceOfSatisfying(DailyLimitReachedException.class, e -> {
                    assertThat(e.retryAfterSeconds()).isEqualTo(3600);
                    assertThat(e.limit()).isEqualTo(3);
                });
    }

    @Test
    void aLimitOfZeroBlocksEveryInterview() {
        DailyInterviewQuota quota = quotaAt("2026-12-10T07:00:00Z");
        when(ledger.interviewStartsSince(eq(userId), any())).thenReturn(0L);

        assertThatThrownBy(() -> quota.checkAvailable(userId, 0)).isInstanceOf(DailyLimitReachedException.class);
    }

    private DailyInterviewQuota quotaAt(String instant) {
        return new DailyInterviewQuota(ledger, Clock.fixed(Instant.parse(instant), ZoneOffset.UTC));
    }
}
