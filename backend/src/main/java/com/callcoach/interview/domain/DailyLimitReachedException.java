package com.callcoach.interview.domain;

/** The user has created all of today's interviews; mapped to 429 with Retry-After until the daily reset. */
public class DailyLimitReachedException extends RuntimeException {

    private final int limit;
    private final long retryAfterSeconds;

    public DailyLimitReachedException(int limit, long retryAfterSeconds) {
        super("Daily interview limit reached");
        this.limit = limit;
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public int limit() {
        return limit;
    }

    public long retryAfterSeconds() {
        return retryAfterSeconds;
    }
}
