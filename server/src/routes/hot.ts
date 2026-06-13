import { Router } from 'express';
import { getCache, setCache } from '../cache/cache.js';
import {
  shouldBypassCache,
  throwIfDevMockFail,
} from '../config/devFail.js';
import { fetchBilibiliHot } from '../services/fetchers/bilibili.js';
import { fetchWeiboHot } from '../services/fetchers/weibo.js';
import { fetchZhihuHot } from '../services/fetchers/zhihu.js';
import type { PlatformHotSuccess, PlatformId } from '../types/hot.js';

const router = Router();

const PLATFORM_NAME: Record<PlatformId, string> = {
  weibo: '微博',
  zhihu: '知乎',
  bilibili: 'B站',
};

const PLATFORM_FETCH_ERROR: Record<PlatformId, string> = {
  weibo: '暂时无法获取微博热搜，请稍后再试',
  zhihu: '暂时无法获取知乎热榜，请稍后再试',
  bilibili: '暂时无法获取 B 站热搜，请稍后再试',
};

const PLATFORM_ORDER: PlatformId[] = ['weibo', 'zhihu', 'bilibili'];

function isValidPlatform(source: string): source is PlatformId {
  return source === 'weibo' || source === 'zhihu' || source === 'bilibili';
}

// 抓取失败时的降级体：仍为 200，但带 error: true，前端据此展示错误态。
interface PlatformErrorResponse {
  platform: PlatformId;
  platformName: string;
  error: true;
  items: [];
  message: string;
}

function cacheKey(source: PlatformId): string {
  return `hot:${source}`;
}

/**
 * 生成单平台最新数据：
 * - 微博：调用真实 fetcher fetchWeiboHot()
 * - 知乎：调用真实 fetcher fetchZhihuHot()
 * - B 站：调用真实 fetcher fetchBilibiliHot()
 */
async function buildFreshPlatform(source: PlatformId): Promise<PlatformHotSuccess> {
  throwIfDevMockFail(source);

  if (source === 'weibo') {
    const items = await fetchWeiboHot();
    return {
      platform: 'weibo',
      platformName: PLATFORM_NAME.weibo,
      updatedAt: new Date().toISOString(),
      fromCache: false,
      items,
    };
  }

  if (source === 'zhihu') {
    const items = await fetchZhihuHot();
    return {
      platform: 'zhihu',
      platformName: PLATFORM_NAME.zhihu,
      updatedAt: new Date().toISOString(),
      fromCache: false,
      items,
    };
  }

  const items = await fetchBilibiliHot();
  return {
    platform: 'bilibili',
    platformName: PLATFORM_NAME.bilibili,
    updatedAt: new Date().toISOString(),
    fromCache: false,
    items,
  };
}

/**
 * 解析单平台数据（命中缓存 → 真实抓取 → 失败降级），永不抛出。
 * 既供单平台接口使用，也供聚合接口逐平台独立调用：
 * 某平台失败仅返回该平台的 error 体，不影响其余平台。
 */
async function resolvePlatform(
  source: PlatformId,
  forceRefresh: boolean,
): Promise<PlatformHotSuccess | PlatformErrorResponse> {
  const key = cacheKey(source);

  if (!shouldBypassCache(source, forceRefresh)) {
    const cached = getCache<PlatformHotSuccess>(key);
    if (cached) {
      console.log(`[cache hit] ${key}`);
      return { ...cached, fromCache: true };
    }
  }

  try {
    const fresh = await buildFreshPlatform(source);
    setCache(key, fresh);
    return fresh;
  } catch (err) {
    // 抓取失败不写缓存（下次请求会重试上游）；返回友好降级结构。
    console.error(`[fetch failed] ${key}: ${err instanceof Error ? err.message : String(err)}`);
    return {
      platform: source,
      platformName: PLATFORM_NAME[source],
      error: true,
      items: [],
      message: PLATFORM_FETCH_ERROR[source],
    };
  }
}

function isForceRefresh(refresh: unknown): boolean {
  // 仅开发用：?refresh=1 强制跳过缓存，重新生成。
  return refresh === '1' && process.env.NODE_ENV !== 'production';
}

// 聚合接口：返回三平台数组，每个平台独立解析。
// 单平台失败只返回该平台的 error 体（error: true），成功平台正常返回，互不影响。
// 注意：本接口在 AGENTS §0/§5.3 中被列为 MVP 禁止项，此处按用户明确指示覆盖实现。
router.get('/hot', async (req, res) => {
  const forceRefresh = isForceRefresh(req.query.refresh);
  const platforms = await Promise.all(
    PLATFORM_ORDER.map((id) => resolvePlatform(id, forceRefresh)),
  );
  res.json({ platforms });
});

router.get('/hot/:source', async (req, res) => {
  const { source } = req.params;

  if (!isValidPlatform(source)) {
    // 文档 §5.1.3 规定为 400 INVALID_PLATFORM，此处按用户明确指示改为 404。
    res.status(404).json({
      error: 'INVALID_PLATFORM',
      message: 'platform 必须为 weibo、zhihu 或 bilibili',
    });
    return;
  }

  const result = await resolvePlatform(source, isForceRefresh(req.query.refresh));
  res.json(result);
});

export default router;
