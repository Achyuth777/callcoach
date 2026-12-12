package com.callcoach.common.ratelimit;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory token bucket per key (for example per client address). Each key may make {@code capacity}
 * requests at once, and gets its tokens back evenly over {@code refillPeriod}.
 *
 * <p>Memory is bounded: when {@code maxKeys} keys are tracked, buckets that are full again (idle keys) are
 * forgotten. If none are, new keys share one bucket until there is room. One backend instance is the v1 deployment, so no shared store is needed.
 */
public final class TokenBucketRateLimiter {

    /** Outcome of one attempt; {@code retryAfterSeconds} is 0 when allowed. */
    public record Decision(boolean allowed, long retryAfterSeconds) {
        private static final Decision ALLOWED = new Decision(true, 0);
    }

    private record Bucket(double tokens, long updatedNanos) { }

    private static final int DEFAULT_MAX_KEYS = 10_000;
    private static final String OVERFLOW_KEY = "\0overflow";

    private final int capacity;
    private final double tokensPerNano;
    private final Clock clock;
    private final int maxKeys;
    private final ConcurrentHashMap<String, Bucket> buckets = new ConcurrentHashMap<>();

    public TokenBucketRateLimiter(int capacity, Duration refillPeriod, Clock clock) {
        this(capacity, refillPeriod, clock, DEFAULT_MAX_KEYS);
    }

    public TokenBucketRateLimiter(int capacity, Duration refillPeriod, Clock clock, int maxKeys) {
        if (capacity < 1 || refillPeriod.isZero() || refillPeriod.isNegative() || maxKeys < 1) {
            throw new IllegalArgumentException("capacity, refillPeriod and maxKeys must be positive");
        }
        this.capacity = capacity;
        this.tokensPerNano = capacity / (double) refillPeriod.toNanos();
        this.clock = clock;
        this.maxKeys = maxKeys;
    }

    public Decision tryAcquire(String requestedKey) {
        long now = nowNanos();
        String key = requestedKey;
        if (buckets.size() >= maxKeys && !buckets.containsKey(key)) {
            buckets.entrySet().removeIf(entry -> refill(entry.getValue(), now).tokens() >= capacity);
            if (buckets.size() >= maxKeys) {
                key = OVERFLOW_KEY;
            }
        }
        Decision[] decision = new Decision[1];
        buckets.compute(key, (k, existing) -> {
            Bucket bucket = existing == null ? new Bucket(capacity, now) : refill(existing, now);
            if (bucket.tokens() >= 1) {
                decision[0] = Decision.ALLOWED;
                return new Bucket(bucket.tokens() - 1, now);
            }
            long waitNanos = (long) Math.ceil((1 - bucket.tokens()) / tokensPerNano);
            long waitSeconds = (waitNanos + 999_999_999L) / 1_000_000_000L; // round up: never tell the client too early
            decision[0] = new Decision(false, Math.max(1, waitSeconds));
            return bucket;
        });
        return decision[0];
    }

    /** Number of keys currently tracked (for tests and monitoring). */
    int trackedKeys() {
        return buckets.size();
    }

    private Bucket refill(Bucket bucket, long now) {
        double tokens = Math.min(capacity, bucket.tokens() + (now - bucket.updatedNanos()) * tokensPerNano);
        return new Bucket(tokens, now);
    }

    private long nowNanos() {
        Instant instant = clock.instant();
        return instant.getEpochSecond() * 1_000_000_000L + instant.getNano();
    }
}
