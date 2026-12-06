// Provides a TTL cache for hot read endpoints such as /explore with automatic in-memory fallback.
// Designed so a Redis client can be plugged in via REDIS_URL without changing controller code.
const memoryStore = new Map();

export const getCached = (key) => {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
};

export const setCached = (key, value, ttlMs = 30000) => {
  memoryStore.set(key, { value, expiresAt: Date.now() + ttlMs });
};

export const invalidateCachePrefix = (prefix) => {
  for (const key of memoryStore.keys()) {
    if (key.startsWith(prefix)) {
      memoryStore.delete(key);
    }
  }
};
