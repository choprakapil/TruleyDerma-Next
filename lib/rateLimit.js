/**
 * Lightweight, in-memory rate limiter for public APIs and authentication.
 * Safe for single-process Node.js runtime on 1-vCPU server.
 */

const rateLimitStore = new Map();

/**
 * Check if a request from an IP exceeds the allowed threshold.
 * @param {string} key - Identifier (e.g. IP address or IP+action)
 * @param {number} limit - Maximum requests allowed within window
 * @param {number} windowMs - Time window in milliseconds (default: 60s)
 * @returns {{ allowed: boolean, remaining: number, retryAfter: number }}
 */
export function checkRateLimit(key, limit = 15, windowMs = 60000) {
  const now = Date.now();
  const record = rateLimitStore.get(key) || { timestamps: [] };

  // Evict timestamps outside the sliding window
  record.timestamps = record.timestamps.filter((ts) => now - ts < windowMs);

  if (record.timestamps.length >= limit) {
    const oldest = record.timestamps[0];
    const retryAfter = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfter,
    };
  }

  record.timestamps.push(now);
  rateLimitStore.set(key, record);

  // Periodic garbage collection to prevent memory leak
  if (rateLimitStore.size > 5000) {
    for (const [k, v] of rateLimitStore.entries()) {
      if (v.timestamps.length === 0 || now - v.timestamps[v.timestamps.length - 1] > windowMs * 2) {
        rateLimitStore.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: limit - record.timestamps.length,
    retryAfter: 0,
  };
}
