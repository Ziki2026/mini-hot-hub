import type { HotPlatform, PlatformHotError, PlatformHotSuccess } from '../types/hot';

const base = import.meta.env.VITE_API_BASE_URL ?? '';

export class HotApiError extends Error {
  readonly body: PlatformHotError | Record<string, unknown>;

  constructor(body: PlatformHotError | Record<string, unknown>) {
    super('message' in body && typeof body.message === 'string' ? body.message : '请求失败');
    this.name = 'HotApiError';
    this.body = body;
  }
}

export async function fetchHotPlatform(
  source: HotPlatform,
  limit = 10,
): Promise<PlatformHotSuccess> {
  const res = await fetch(`${base}/api/hot/${source}?limit=${limit}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new HotApiError(body);
  }
  return res.json() as Promise<PlatformHotSuccess>;
}

/** @deprecated 旧命名，保留兼容，等价于 fetchHotPlatform */
export const fetchPlatformHot = fetchHotPlatform;

const ALL_PLATFORMS: HotPlatform[] = ['weibo', 'zhihu', 'bilibili'];

/**
 * 一次获取三平台热榜。
 *
 * 注意：MVP 后端不提供 `GET /api/hot` 聚合接口（见 AGENTS §5.3），
 * 因此这里按文档约定用三个单平台接口并行请求实现，等价于“取全部”。
 */
export async function fetchAllHot(
  limit = 10,
): Promise<Record<HotPlatform, PlatformHotSuccess>> {
  const results = await Promise.all(
    ALL_PLATFORMS.map((platform) => fetchHotPlatform(platform, limit)),
  );

  return ALL_PLATFORMS.reduce(
    (acc, platform, index) => {
      acc[platform] = results[index];
      return acc;
    },
    {} as Record<HotPlatform, PlatformHotSuccess>,
  );
}
