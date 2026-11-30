/**
 * Mock next/headers for isolated route handler integration tests in Node.js
 */

const cookieJar = new Map();

export function cookies() {
  return {
    get(name) {
      const entry = cookieJar.get(name);
      return entry ? { name, value: entry.value } : undefined;
    },
    set(name, value, options = {}) {
      cookieJar.set(name, { value, options });
    },
    delete(name) {
      cookieJar.delete(name);
    },
    has(name) {
      return cookieJar.has(name);
    },
  };
}

export function headers() {
  return new Headers();
}

export function getCookieDetails(name) {
  return cookieJar.get(name);
}

export function resetCookies() {
  cookieJar.clear();
}
