import type {
  HotAggregateResponse,
  HotPlatform,
  PlatformHotError,
  PlatformHotSuccess,
} from '../types/hot';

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

/**
 * 一次请求聚合接口 `GET /api/hot`，返回 { platforms: [...] }，
 * 并按 platform 归一为 Record 便于按卡片取用。
 */
export async function fetchAllHot(
  limit = 10,
): Promise<Record<HotPlatform, PlatformHotSuccess>> {
  const res = await fetch(`${base}/api/hot?limit=${limit}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new HotApiError(body);
  }

  const data = (await res.json()) as HotAggregateResponse;

  return data.platforms.reduce(
    (acc, platform) => {
      acc[platform.platform] = platform;
      return acc;
    },
    {} as Record<HotPlatform, PlatformHotSuccess>,
  );
}
