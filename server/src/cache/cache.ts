interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();

const TTL_MIN_SECONDS = 300;
const TTL_MAX_SECONDS = 600;
const TTL_DEFAULT_SECONDS = 600;

function clampTtl(ttlSec: number): number {
  if (!Number.isFinite(ttlSec)) {
    return TTL_DEFAULT_SECONDS;
  }
  return Math.min(TTL_MAX_SECONDS, Math.max(TTL_MIN_SECONDS, Math.floor(ttlSec)));
}

/** 默认 TTL：读 CACHE_TTL_SECONDS，缺省 600，再 clamp 到 300～600。 */
export function getDefaultTtlSeconds(): number {
  const raw = process.env.CACHE_TTL_SECONDS;
  const parsed = raw != null ? Number(raw) : NaN;
  return clampTtl(Number.isFinite(parsed) ? parsed : TTL_DEFAULT_SECONDS);
}

/** 读取缓存；命中且未过期返回数据，否则返回 null（过期则顺带删除）。 */
export function getCache<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) {
    return null;
  }

  if (Date.now() >= entry.expiresAt) {
    store.delete(key);
    return null;
  }

  return entry.data as T;
}

/** 写入缓存；ttlSec 省略时用默认 TTL，最终统一 clamp 到 300～600。 */
export function setCache<T>(key: string, data: T, ttlSec?: number): void {
  const ttl = clampTtl(ttlSec ?? getDefaultTtlSeconds());
  store.set(key, { data, expiresAt: Date.now() + ttl * 1000 });
}

/** 删除指定 key（测试或手动失效用）。 */
export function deleteCache(key: string): void {
  store.delete(key);
}

/** 清空全部缓存（测试用）。 */
export function clearCache(): void {
  store.clear();
}
