/**
 * Lightweight in-memory rate limiter / cooldown tracker keyed by client IP.
 */
export function createFixedWindowLimiter({ maxRequests, windowMs, message }) {
  const hits = new Map();

  return function checkLimit(key) {
    const now = Date.now();
    const record = hits.get(key);

    if (!record || now >= record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (record.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
      return {
        allowed: false,
        retryAfterSeconds,
        error: `${message} Try again in ${retryAfterSeconds}s.`,
      };
    }

    record.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  };
}

/**
 * Tracks failed auth attempts per IP and blocks temporarily after maxFailures.
 */
export function createFailureLockout({ maxFailures, windowMs }) {
  const failures = new Map();

  return {
    isBlocked(key) {
      const now = Date.now();
      const record = failures.get(key);
      if (!record) return { blocked: false, retryAfterSeconds: 0 };

      if (now >= record.resetAt) {
        failures.delete(key);
        return { blocked: false, retryAfterSeconds: 0 };
      }

      if (record.count >= maxFailures) {
        const retryAfterSeconds = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
        return { blocked: true, retryAfterSeconds };
      }

      return { blocked: false, retryAfterSeconds: 0 };
    },

    recordFailure(key) {
      const now = Date.now();
      const record = failures.get(key);
      if (!record || now >= record.resetAt) {
        failures.set(key, { count: 1, resetAt: now + windowMs });
        return;
      }
      record.count += 1;
    },

    clear(key) {
      failures.delete(key);
    },
  };
}
