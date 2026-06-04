import type { HotPlatform } from '../../types/hot';

export interface PlatformConfig {
  sourceName: string;
  listName: string;
  color: string;
}

export const PLATFORM_CONFIG: Record<HotPlatform, PlatformConfig> = {
  weibo: { sourceName: '微博', listName: '热搜榜', color: '#ff8200' },
  zhihu: { sourceName: '知乎', listName: '热榜', color: '#0084ff' },
  bilibili: { sourceName: 'B站', listName: '热搜榜', color: '#fb7299' },
};

export const PLATFORM_ERROR_MESSAGE: Record<HotPlatform, string> = {
  weibo: '暂时无法获取微博热搜，请稍后再试',
  zhihu: '暂时无法获取知乎热榜，请稍后再试',
  bilibili: '暂时无法获取 B 站热搜，请稍后再试',
};
