package dev.reanhamkke.ai;

import java.time.Duration;

/** Fixed-limit sliding-window limiter. In-memory today; a Redis implementation can replace it for multi-node deploys. */
public interface RateLimiter {
    boolean tryAcquire(String key, int limit, Duration window);
}
