export type PlatformId = 'weibo' | 'zhihu' | 'bilibili';

export interface HotItem {
  rank: number;
  title: string;
  url: string;
  heat?: string | number;
}

export interface PlatformHotSuccess {
  platform: PlatformId;
  platformName: string;
  updatedAt: string;
  fromCache: boolean;
  stale?: boolean;
  items: HotItem[];
}

export interface PlatformHotError {
  platform: PlatformId;
  platformName: string;
  error: 'FETCH_FAILED' | 'INVALID_PLATFORM';
  message: string;
}
