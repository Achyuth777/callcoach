package com.callcoach.common.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

class TokenBucketRateLimiterTest {

    private final MutableClock clock = new MutableClock();

    @Test
    void allowsUpToCapacityThenRejects() {
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(3, Duration.ofMinutes(1), clock);

        assertThat(limiter.tryAcquire("a").allowed()).isTrue();
        assertThat(limiter.tryAcquire("a").allowed()).isTrue();
        assertThat(limiter.tryAcquire("a").allowed()).isTrue();

        TokenBucketRateLimiter.Decision rejected = limiter.tryAcquire("a");
        assertThat(rejected.allowed()).isFalse();
        assertThat(rejected.retryAfterSeconds()).isBetween(1L, 20L);
    }

    @Test
    void keysAreIndependent() {
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(1, Duration.ofMinutes(1), clock);

        assertThat(limiter.tryAcquire("a").allowed()).isTrue();
        assertThat(limiter.tryAcquire("b").allowed()).isTrue();
        assertThat(limiter.tryAcquire("a").allowed()).isFalse();
    }

    @Test
    void refillsOverTime() {
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(2, Duration.ofMinutes(1), clock);
        limiter.tryAcquire("a");
        limiter.tryAcquire("a");
        assertThat(limiter.tryAcquire("a").allowed()).isFalse();

        clock.advance(Duration.ofSeconds(30)); // one token back (2 per minute)

        assertThat(limiter.tryAcquire("a").allowed()).isTrue();
        assertThat(limiter.tryAcquire("a").allowed()).isFalse();
    }

    @Test
    void neverRefillsAboveCapacity() {
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(2, Duration.ofMinutes(1), clock);
        limiter.tryAcquire("a");

        clock.advance(Duration.ofHours(5));

        assertThat(limiter.tryAcquire("a").allowed()).isTrue();
        assertThat(limiter.tryAcquire("a").allowed()).isTrue();
        assertThat(limiter.tryAcquire("a").allowed()).isFalse();
    }

    @Test
    void forgetsFullBucketsWhenTooManyKeys() {
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(1, Duration.ofMinutes(1), clock, 2);
        limiter.tryAcquire("a");
        limiter.tryAcquire("b");
        clock.advance(Duration.ofMinutes(2)); // both refilled, so both can be forgotten

        limiter.tryAcquire("c");

        assertThat(limiter.trackedKeys()).isLessThanOrEqualTo(2);
    }

    @Test
    void aFloodOfNewKeysSharesOneBucketInsteadOfGrowing() {
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(2, Duration.ofMinutes(1), new MutableClock(), 3);
        long allowed = java.util.stream.IntStream.range(0, 100)
                .filter(i -> limiter.tryAcquire("key-" + i).allowed()).count();
        assertThat(allowed).isEqualTo(3 + 2);
        assertThat(limiter.trackedKeys()).isEqualTo(4);
        assertThat(limiter.tryAcquire("key-0").allowed()).as("known keys keep their own bucket").isTrue();
    }

    private static final class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-12-09T00:00:00Z");

        void advance(Duration d) { now = now.plus(d); }

        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }
}
