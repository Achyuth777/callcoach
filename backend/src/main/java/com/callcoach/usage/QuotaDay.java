package com.callcoach.usage;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * The day all daily limits count in. It follows Pacific time because Gemini's free-tier daily quota resets at
 * midnight Pacific (ARCHITECTURE §6), so our limits and Gemini's roll over together.
 */
public record QuotaDay(LocalDate date, Instant start, Instant resetsAt) {

    public static final ZoneId ZONE = ZoneId.of("America/Los_Angeles");

    public static QuotaDay current(Clock clock) {
        LocalDate today = LocalDate.now(clock.withZone(ZONE));
        return new QuotaDay(today, today.atStartOfDay(ZONE).toInstant(),
                today.plusDays(1).atStartOfDay(ZONE).toInstant());
    }
}
