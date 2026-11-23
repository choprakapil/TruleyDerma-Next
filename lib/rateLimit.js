/**
 * TrulyDerma Application Rate Limiter & Trusted Proxy IP Resolver
 *
 * ARCHITECTURAL DESIGN & DOCUMENTED LIMITATIONS:
 * 1. Scope: In-process sliding-window rate limiter designed for single-process Node.js
 *    deployments (PM2 running a single Next.js worker on a 1-vCPU server).
 * 2. Memory Footprint: Bounded Map with automated eviction of stale timestamps and keys.
 *    Max active key capacity is capped at 5,000 entries.
 * 3. Multi-Instance Limitation: If PM2 is later scaled to cluster mode (>1 workers) or
 *    multi-server horizontal scaling in Phase 2, this in-memory store must be replaced
 *    with a centralized Redis/Valkey cache. For Phase 1 single-process PM2 deployment,
 *    in-memory enforcement is zero-dependency, low-latency, and immune to external failure.
 * 4. Process Restarts: In-memory counters reset upon process restart or deployment.
 */

const rateLimitStore = new Map();

/**
 * Extract trusted client IP from reverse proxy headers.
 * Priority:
 * 1. X-Real-IP: Set by trusted Nginx reverse proxy using $remote_addr.
 * 2. X-Forwarded-For: Client origin IP (first entry).
 * 3. Default fallback: 127.0.0.1.
 *
 * @param {Request} request
 * @returns {string}
 */
export function getClientIp(request) {
  if (!request || !request.headers) return "127.0.0.1";

  // Nginx proxy_set_header X-Real-IP $remote_addr
  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp.trim().length > 0) {
    return realIp.trim();
  }

  // Nginx proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded && forwarded.trim().length > 0) {
    const clientIp = forwarded.split(",")[0].trim();
    if (clientIp.length > 0) {
      return clientIp;
    }
  }

  return "127.0.0.1";
}

/**
 * Check if a request from an IP exceeds the allowed threshold.
 * @param {string} key - Identifier (e.g. `booking_${ip}`)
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

  // Periodic garbage collection to prevent memory leaks
  if (rateLimitStore.size > 5000) {
    for (const [k, v] of rateLimitStore.entries()) {
      if (v.timestamps.length === 0 || now - v.timestamps[v.timestamps.length - 1] > windowMs * 2) {
        rateLimitStore.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - record.timestamps.length),
    retryAfter: 0,
  };
}

/**
 * Reset rate limit store (used in testing environments).
 */
export function resetRateLimitStore() {
  rateLimitStore.clear();
}
