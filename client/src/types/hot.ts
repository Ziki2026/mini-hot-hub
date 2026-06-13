export type HotPlatform = 'weibo' | 'zhihu' | 'bilibili';

export interface HotItem {
  rank: number;
  title: string;
  url: string;
  heat?: string | number;
}

export interface PlatformHotSuccess {
  platform: HotPlatform;
  platformName: string;
  updatedAt: string;
  fromCache: boolean;
  stale?: boolean;
  items: HotItem[];
}

export interface PlatformHotError {
  platform: HotPlatform;
  platformName: string;
  error: 'FETCH_FAILED' | 'INVALID_PLATFORM';
  message: string;
}

/** 单平台抓取失败降级体（200 + error: true） */
export interface PlatformHotFetchError {
  platform: HotPlatform;
  platformName: string;
  error: true;
  items: [];
  message: string;
}

export type PlatformHotEntry = PlatformHotSuccess | PlatformHotFetchError;

/** GET /api/hot 聚合接口响应 */
export interface HotAggregateResponse {
  platforms: PlatformHotEntry[];
}

/** mock 里模拟单平台失败 */
export interface MockPlatformError {
  error: true;
  message: string;
}

export type MockPlatformEntry = PlatformHotSuccess | MockPlatformError;

export interface HotMockFile {
  weibo: MockPlatformEntry;
  zhihu: MockPlatformEntry;
  bilibili: MockPlatformEntry;
}

export interface PlatformCardState {
  loading: boolean;
  retrying?: boolean;
  error: string | null;
  data: PlatformHotSuccess | null;
}
