import { Router } from 'express';
import { getCache, setCache } from '../cache/cache.js';
import { fetchWeiboHot } from '../services/fetchers/weibo.js';
import { fetchZhihuHot } from '../services/fetchers/zhihu.js';
import type { HotItem, PlatformHotSuccess, PlatformId } from '../types/hot.js';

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

interface PlatformMock {
  platform: PlatformId;
  platformName: string;
  items: HotItem[];
}

const WEIBO_MOCK_ITEMS: HotItem[] = [
  { rank: 1, title: '春日踏青好去处推荐', url: 'https://s.weibo.com/weibo?q=%E6%98%A5%E6%97%A5%E8%B8%8F%E9%9D%92' },
  { rank: 2, title: '国产科幻电影票房破十亿', url: 'https://s.weibo.com/weibo?q=%E5%9B%BD%E4%BA%A7%E7%A7%91%E5%B9%BB' },
  { rank: 3, title: '城市马拉松报名开启', url: 'https://s.weibo.com/weibo?q=%E9%A9%AC%E6%8B%89%E6%9D%BE' },
  { rank: 4, title: '新能源汽车补贴政策解读', url: 'https://s.weibo.com/weibo?q=%E6%96%B0%E8%83%BD%E6%BA%90%E6%B1%BD%E8%BD%A6' },
  { rank: 5, title: '高校毕业季就业形势分析', url: 'https://s.weibo.com/weibo?q=%E6%AF%95%E4%B8%9A%E5%AD%A3' },
  { rank: 6, title: '夏季防暑降温小贴士', url: 'https://s.weibo.com/weibo?q=%E9%98%B2%E6%9A%91' },
  { rank: 7, title: '热门综艺新一季官宣', url: 'https://s.weibo.com/weibo?q=%E7%BB%BC%E8%89%BA' },
  { rank: 8, title: 'AI 助手进入日常生活', url: 'https://s.weibo.com/weibo?q=AI%E5%8A%A9%E6%89%8B' },
  { rank: 9, title: '各地美食节开幕', url: 'https://s.weibo.com/weibo?q=%E7%BE%8E%E9%A3%9F%E8%8A%82' },
  { rank: 10, title: '周末天气预报一览', url: 'https://s.weibo.com/weibo?q=%E5%A4%A9%E6%B0%94%E9%A2%84%E6%8A%A5' },
];

const ZHIHU_MOCK_ITEMS: HotItem[] = [
  { rank: 1, title: '如何看待远程办公成为常态？', url: 'https://www.zhihu.com/question/10000001' },
  { rank: 2, title: '学习编程应该从哪门语言入手？', url: 'https://www.zhihu.com/question/10000002' },
  { rank: 3, title: '有哪些提升效率的工具值得推荐？', url: 'https://www.zhihu.com/question/10000003' },
  { rank: 4, title: '普通人如何开始理财规划？', url: 'https://www.zhihu.com/question/10000004' },
  { rank: 5, title: '为什么越来越多人选择极简生活？', url: 'https://www.zhihu.com/question/10000005' },
  { rank: 6, title: '考研和直接就业该如何选择？', url: 'https://www.zhihu.com/question/10000006' },
  { rank: 7, title: '有哪些被低估的城市旅行目的地？', url: 'https://www.zhihu.com/question/10000007' },
  { rank: 8, title: '如何培养长期阅读的习惯？', url: 'https://www.zhihu.com/question/10000008' },
  { rank: 9, title: '前端开发未来的发展方向是什么？', url: 'https://www.zhihu.com/question/10000009' },
  { rank: 10, title: '怎样平衡工作与生活？', url: 'https://www.zhihu.com/question/10000010' },
];

const BILIBILI_MOCK_ITEMS: HotItem[] = [
  { rank: 1, title: 'UP 主挑战 24 小时城市徒步', url: 'https://search.bilibili.com/all?keyword=%E5%9F%8E%E5%B8%82%E5%BE%92%E6%AD%A5' },
  { rank: 2, title: '十分钟看懂量子计算基础', url: 'https://search.bilibili.com/all?keyword=%E9%87%8F%E5%AD%90%E8%AE%A1%E7%AE%97' },
  { rank: 3, title: '手工复刻经典游戏场景', url: 'https://search.bilibili.com/all?keyword=%E6%89%8B%E5%B7%A5%E5%A4%8D%E5%88%BB' },
  { rank: 4, title: '家常菜教程：番茄牛腩', url: 'https://search.bilibili.com/all?keyword=%E7%95%AA%E8%8C%84%E7%89%9B%E8%85%A9' },
  { rank: 5, title: '新番动画本周高能回顾', url: 'https://search.bilibili.com/all?keyword=%E6%96%B0%E7%95%AA%E5%9B%9E%E9%A1%BE' },
  { rank: 6, title: '摄影入门：手机拍星空', url: 'https://search.bilibili.com/all?keyword=%E6%8B%8D%E6%98%9F%E7%A9%BA' },
  { rank: 7, title: 'Vlog：一日书店店员体验', url: 'https://search.bilibili.com/all?keyword=%E4%B9%A6%E5%BA%97%E5%BA%97%E5%91%98' },
  { rank: 8, title: '游戏速通世界纪录刷新', url: 'https://search.bilibili.com/all?keyword=%E6%B8%B8%E6%88%8F%E9%80%9F%E9%80%9A' },
  { rank: 9, title: '乐器教学：吉他弹唱入门', url: 'https://search.bilibili.com/all?keyword=%E5%90%89%E4%BB%96%E5%BC%B9%E5%94%B1' },
  { rank: 10, title: '科技发布会亮点汇总', url: 'https://search.bilibili.com/all?keyword=%E7%A7%91%E6%8A%80%E5%8F%91%E5%B8%83%E4%BC%9A' },
];

const PLATFORM_MOCKS: Record<PlatformId, PlatformMock> = {
  weibo: { platform: 'weibo', platformName: '微博', items: WEIBO_MOCK_ITEMS },
  zhihu: { platform: 'zhihu', platformName: '知乎', items: ZHIHU_MOCK_ITEMS },
  bilibili: { platform: 'bilibili', platformName: 'B站', items: BILIBILI_MOCK_ITEMS },
};

const PLATFORM_ORDER: PlatformId[] = ['weibo', 'zhihu', 'bilibili'];

function isValidPlatform(source: string): source is PlatformId {
  return source === 'weibo' || source === 'zhihu' || source === 'bilibili';
}

function buildPlatformResponse(mock: PlatformMock): PlatformHotSuccess {
  return {
    platform: mock.platform,
    platformName: mock.platformName,
    updatedAt: new Date().toISOString(),
    fromCache: false,
    items: mock.items,
  };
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
 * - B 站：暂用 Mock
 */
async function buildFreshPlatform(source: PlatformId): Promise<PlatformHotSuccess> {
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

  return buildPlatformResponse(PLATFORM_MOCKS[source]);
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

  if (!forceRefresh) {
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
