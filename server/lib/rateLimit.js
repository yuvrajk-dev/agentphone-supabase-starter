import crypto from 'crypto';

function hashKey(key) {
  return crypto.createHash('sha256').update(String(key)).digest('hex').slice(0, 16);
}

function scheduleCleanup(map, intervalMs) {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, record] of map.entries()) {
      if (now >= record.resetAt) map.delete(k);
    }
  }, intervalMs);
  timer.unref();
}

/**
 * Lightweight in-memory rate limiter keyed by hashed IP, auto-pruning expired entries.
 */
export function createFixedWindowLimiter({ maxRequests, windowMs, message }) {
  const hits = new Map();
  scheduleCleanup(hits, windowMs);

  return function checkLimit(rawKey) {
    const key = hashKey(rawKey);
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
 * Tracks failed auth attempts by hashed IP and blocks temporarily after maxFailures.
 */
export function createFailureLockout({ maxFailures, windowMs }) {
  const failures = new Map();
  scheduleCleanup(failures, windowMs);

  return {
    isBlocked(rawKey) {
      const key = hashKey(rawKey);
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

    recordFailure(rawKey) {
      const key = hashKey(rawKey);
      const now = Date.now();
      const record = failures.get(key);
      if (!record || now >= record.resetAt) {
        failures.set(key, { count: 1, resetAt: now + windowMs });
        return;
      }
      record.count += 1;
    },

    clear(rawKey) {
      failures.delete(hashKey(rawKey));
    },
  };
}
