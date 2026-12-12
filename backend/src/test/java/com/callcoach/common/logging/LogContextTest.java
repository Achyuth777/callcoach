package com.callcoach.common.logging;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;

class LogContextTest {

    @AfterEach
    void clear() {
        MDC.clear();
    }

    @Test
    void theInterviewIdIsThereOnlyWhileTheWorkRuns() {
        UUID outer = UUID.randomUUID();
        UUID inner = UUID.randomUUID();
        LogContext.withInterview(outer, () -> {
            LogContext.withInterview(inner, () -> assertThat(MDC.get("interview")).isEqualTo(inner.toString()));
            assertThat(MDC.get("interview")).isEqualTo(outer.toString());
        });
        assertThat(MDC.get("interview")).isNull();
    }

    @Test
    void idsFollowTheWorkToAnotherThreadAndDoNotStayThere() throws Exception {
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            UUID interview = UUID.randomUUID();
            AtomicReference<String> seen = new AtomicReference<>();
            LogContext.withInterview(interview,
                    () -> pool.execute(LogContext.carry(() -> seen.set(MDC.get("interview")))));
            assertThat(pool.submit(() -> MDC.get("interview")).get()).isNull();
            assertThat(seen.get()).isEqualTo(interview.toString());
        } finally {
            pool.shutdownNow();
        }
    }
}
