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

/** GET /api/hot 聚合接口响应 */
export interface HotAggregateResponse {
  platforms: PlatformHotSuccess[];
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
  error: string | null;
  data: PlatformHotSuccess | null;
}
