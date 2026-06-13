import type {
  HotAggregateResponse,
  HotPlatform,
  PlatformCardState,
  PlatformHotEntry,
  PlatformHotError,
  PlatformHotFetchError,
  PlatformHotSuccess,
} from '../types/hot';
import { PLATFORM_ERROR_MESSAGE } from '../components/HotCard/platformConfig';

const base = import.meta.env.VITE_API_BASE_URL ?? '';

export class HotApiError extends Error {
  readonly body: PlatformHotError | Record<string, unknown>;

  constructor(body: PlatformHotError | Record<string, unknown>) {
    super('message' in body && typeof body.message === 'string' ? body.message : '请求失败');
    this.name = 'HotApiError';
    this.body = body;
  }
}

function buildQuery(limit: number, refresh: boolean): string {
  const params = new URLSearchParams({ limit: String(limit) });
  if (refresh && import.meta.env.DEV) {
    params.set('refresh', '1');
  }
  return params.toString();
}

function isFetchError(entry: PlatformHotEntry): entry is PlatformHotFetchError {
  return 'error' in entry && entry.error === true;
}

export function entryToCardState(entry: PlatformHotEntry): PlatformCardState {
  if (isFetchError(entry)) {
    return {
      loading: false,
      error: entry.message || PLATFORM_ERROR_MESSAGE[entry.platform],
      data: null,
    };
  }

  return {
    loading: false,
    error: null,
    data: entry,
  };
}

export async function fetchHotPlatform(
  source: HotPlatform,
  limit = 10,
  refresh = false,
): Promise<PlatformHotSuccess> {
  const res = await fetch(`${base}/api/hot/${source}?${buildQuery(limit, refresh)}`);
  const body = (await res.json().catch(() => ({}))) as
    | PlatformHotSuccess
    | (PlatformHotError & { error?: unknown });

  if (!res.ok || (body as { error?: unknown }).error) {
    throw new HotApiError(body as unknown as Record<string, unknown>);
  }
  return body as PlatformHotSuccess;
}

/** @deprecated 旧命名，保留兼容，等价于 fetchHotPlatform */
export const fetchPlatformHot = fetchHotPlatform;

/** 一次请求聚合接口 GET /api/hot，按 platform 归一为卡片状态。 */
export async function fetchAllHot(
  limit = 10,
  refresh = false,
): Promise<Record<HotPlatform, PlatformCardState>> {
  const res = await fetch(`${base}/api/hot?${buildQuery(limit, refresh)}`);
  const body = (await res.json().catch(() => ({}))) as HotAggregateResponse | Record<string, unknown>;

  if (!res.ok) {
    throw new HotApiError(body as Record<string, unknown>);
  }

  const data = body as HotAggregateResponse;
  const initial = {} as Record<HotPlatform, PlatformCardState>;

  for (const entry of data.platforms ?? []) {
    initial[entry.platform] = entryToCardState(entry);
  }

  return initial;
}
