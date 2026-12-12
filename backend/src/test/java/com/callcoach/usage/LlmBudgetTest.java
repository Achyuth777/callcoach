package com.callcoach.usage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.callcoach.ai.llm.InterviewerLlm;

class LlmBudgetTest {

    private final UsageLedger ledger = mock(UsageLedger.class);
    private final InterviewerLlm llm = mock(InterviewerLlm.class);
    private Instant now = Instant.parse("2026-12-10T07:00:00Z"); // 23:00 on 9 Dec in California
    private LlmBudget budget;

    @BeforeEach
    void setUp() {
        when(llm.provider()).thenReturn("GEMINI");
        Clock clock = new Clock() {
            @Override
            public Instant instant() {
                return now;
            }

            @Override
            public ZoneId getZone() {
                return ZoneOffset.UTC;
            }

            @Override
            public Clock withZone(ZoneId zone) {
                return Clock.fixed(now, zone);
            }
        };
        budget = new LlmBudget(ledger, llm, new LlmBudgetProperties(100), clock);
    }

    @Test
    void anInterviewNeedsRoomForItsRepliesAndItsReport() {
        used(78);
        assertThat(budget.hasRoomFor(20)).isTrue(); // 78 + 20 + 2 = 100
        used(79);
        assertThat(budget.hasRoomFor(20)).isFalse();
        assertThat(budget.hasRoomFor(10)).isTrue();
        assertThatThrownBy(() -> budget.checkRoomFor(20)).isInstanceOf(LlmBudgetExhaustedException.class);
    }

    @Test
    void runningInterviewsKeepTheirShare() {
        used(0);
        when(ledger.liveInterviews()).thenReturn(2L);
        when(ledger.liveInterviewMinutes()).thenReturn(75L); // 75 + 2 * 2 = 79 reserved
        assertThat(budget.hasRoomFor(20)).isFalse();
        assertThat(budget.hasRoomFor(10)).isTrue();
    }

    @Test
    void aRefusalByTheProviderCountsUntilMidnightPacificTime() {
        used(0);
        assertThat(budget.markUsedUp()).isEqualTo(Instant.parse("2026-12-10T08:00:00Z"));
        assertThat(budget.hasRoomFor(10)).isFalse();
        assertThat(budget.status().usedUp()).isTrue();

        now = Instant.parse("2026-12-10T08:00:00Z");
        assertThat(budget.hasRoomFor(10)).isTrue();
    }

    private void used(long requests) {
        when(ledger.requestsSince(eq("GEMINI"), any())).thenReturn(requests);
    }
}
