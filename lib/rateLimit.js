/**
 * TrulyDerma Application Rate Limiter & Trusted Proxy IP Resolver
 *
 * ARCHITECTURAL DESIGN & DOCUMENTED LIMITATIONS:
 * 1. Scope & Execution Mode:
 *    - In-process sliding-window rate limiter designed specifically for single-process
 *      Node.js deployments under PM2 (1 Next.js worker on TrulyDerma's 1-vCPU VPS).
 *    - In single-process mode (`exec_mode: "fork"`), this in-memory Map provides zero-latency,
 *      zero-dependency, and network-partition-immune rate limiting.
 *    - THREAT MODEL CLARIFICATION: This is strictly an APPLICATION-LEVEL throttle against
 *      scripted abuse, rapid-fire form spam, and credential-stuffing attacks. It is NOT
 *      volumetric DDoS protection. Volumetric layer-3/4 and layer-7 floods must be mitigated
 *      at edge CDN / reverse-proxy (Nginx limit_req) or OS firewall (ufw/iptables) layers.
 *
 * 2. Multi-Process / Cluster Mode Limitation:
 *    - In PM2 cluster mode (`exec_mode: "cluster"`, `-i max`), each worker process maintains
 *      its own independent Node.js memory space. Request rate limits would effectively be
 *      multiplied by the number of cluster workers (e.g. 2 workers = 20 req/min).
 *    - When horizontal scaling or PM2 clustering is implemented in Phase 2, this in-memory
 *      store MUST be transitioned to a centralized atomic store (e.g. Redis / Valkey).
 *
 * 3. Process Restart & Deployment State Loss:
 *    - In-memory rate limiting state is ephemeral. Whenever PM2 restarts the process
 *      (`pm2 restart`, `pm2 reload`, system reboot, or zero-downtime deployment),
 *      the `rateLimitStore` Map resets to empty. This is standard and acceptable for Phase 1
 *      mitigation against automated web scrapers and credential-stuffing attacks.
 *
 * 4. Memory Footprint & Capacity Eviction Strategy:
 *    - Maximum capacity is strictly bounded at 5,000 active keys (MAX_RATE_LIMIT_KEYS).
 *    - Eviction Strategy (Two-Tier):
 *      Tier 1 (Stale TTL Sweep): Before adding a new key at capacity, iterate the store
 *      and evict entries whose sliding-window timestamps have all expired.
 *      Tier 2 (Strict LRU Eviction): If the store remains at capacity (e.g. during an
 *      active flood with 5,000+ distinct keys within the sliding window), evict the
 *      oldest inserted/accessed key (LRU) from the head of the Map.
 *    - Under no circumstance can `rateLimitStore.size` exceed 5,000 entries.
 *
 * 5. Trusted Proxy & Client IP Verification:
 *    - Next.js application binds strictly to loopback (`127.0.0.1:3000`).
 *    - All incoming external traffic passes through the local Nginx reverse proxy.
 *    - Nginx is explicitly configured with `proxy_set_header X-Real-IP $remote_addr;`.
 *      Because Nginx unconditionally overwrites any incoming `X-Real-IP` header with the
 *      actual TCP socket remote_addr of the connecting client, `X-Real-IP` is trusted.
 *    - Attacker-controllable headers such as `X-Forwarded-For` are NOT trusted because
 *      untrusted clients can inject arbitrary or spoofed IP chains unless meticulously
 *      filtered by upstream proxies.
 */

export const MAX_RATE_LIMIT_KEYS = 5000;

const rateLimitStore = new Map();

/**
 * Extract trusted client IP from reverse proxy headers.
 * Priority:
 * 1. X-Real-IP: Set and overwritten by trusted Nginx reverse proxy using $remote_addr.
 * 2. Fallback: 127.0.0.1 for local test suites or internal loopback requests.
 *
 * Note: X-Forwarded-For is deliberately NOT trusted to prevent header spoofing.
 *
 * @param {Request} request
 * @returns {string}
 */
export function getClientIp(request) {
  if (!request || !request.headers) return "127.0.0.1";

  // Nginx proxy_set_header X-Real-IP $remote_addr (always overwritten by Nginx)
  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp.trim().length > 0) {
    return realIp.trim();
  }

  // Fallback for local unit tests and direct connections
  return "127.0.0.1";
}

/**
 * Evict stale or least recently used entries to ensure capacity <= MAX_RATE_LIMIT_KEYS.
 * @param {number} now
 * @param {number} windowMs
 */
function evictCapacity(now, windowMs) {
  // Tier 1: Stale TTL sweep
  for (const [k, v] of rateLimitStore.entries()) {
    if (!v.timestamps || v.timestamps.length === 0 || now - v.timestamps[v.timestamps.length - 1] >= windowMs) {
      rateLimitStore.delete(k);
    }
  }

  // Tier 2: Strict LRU eviction if still at or above maximum capacity
  while (rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
    const oldestKey = rateLimitStore.keys().next().value;
    if (oldestKey === undefined) break;
    rateLimitStore.delete(oldestKey);
  }
}

/**
 * Check if a request exceeds the allowed rate limit within the sliding window.
 * @param {string} key - Unique rate-limiting identifier (e.g. `booking_${ip}`)
 * @param {number} limit - Maximum requests allowed within window
 * @param {number} windowMs - Time window in milliseconds (default: 60s)
 * @returns {{ allowed: boolean, remaining: number, retryAfter: number }}
 */
export function checkRateLimit(key, limit = 15, windowMs = 60000) {
  const now = Date.now();
  const isExisting = rateLimitStore.has(key);
  const record = isExisting ? rateLimitStore.get(key) : { timestamps: [] };

  // Filter timestamps within sliding window
  record.timestamps = record.timestamps.filter((ts) => now - ts < windowMs);

  if (record.timestamps.length >= limit) {
    const oldest = record.timestamps[0];
    const retryAfter = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    // Re-set to maintain LRU access order
    rateLimitStore.delete(key);
    rateLimitStore.set(key, record);
    return {
      allowed: false,
      remaining: 0,
      retryAfter,
    };
  }

  // Ensure store does not exceed capacity before adding a new key
  if (!isExisting && rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
    evictCapacity(now, windowMs);
  }

  record.timestamps.push(now);
  // Re-insert at end of Map to maintain LRU access order
  rateLimitStore.delete(key);
  rateLimitStore.set(key, record);

  return {
    allowed: true,
    remaining: Math.max(0, limit - record.timestamps.length),
    retryAfter: 0,
  };
}

/**
 * Get the current number of active rate-limit keys in memory.
 * @returns {number}
 */
export function getRateLimitStoreSize() {
  return rateLimitStore.size;
}

/**
 * Check if a specific rate-limit key is currently present in the in-memory store.
 * @param {string} key
 * @returns {boolean}
 */
export function hasRateLimitKey(key) {
  return rateLimitStore.has(key);
}

/**
 * Reset the entire in-memory rate limit store (for test suites and isolation).
 */
export function resetRateLimitStore() {
  rateLimitStore.clear();
}
