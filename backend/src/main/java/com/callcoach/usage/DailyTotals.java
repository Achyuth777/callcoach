package com.callcoach.usage;

import java.time.LocalDate;

/** What the whole app used on one quota day. */
public record DailyTotals(LocalDate day, long interviews, long requests, long inputTokens, long outputTokens) {
}
