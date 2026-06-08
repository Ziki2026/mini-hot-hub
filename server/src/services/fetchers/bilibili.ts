export interface BilibiliHotItem {
  rank: number;
  title: string;
  url: string;
}

/**
 * B 站热搜榜数据源（文档 §7.5）。
 *
 * 产品确认取**热搜榜**（搜索热词），而非视频排行榜 Top100。
 *
 * P0：App 端热搜榜接口 app.bilibili.com/x/v2/search/trending/ranking，
 *     携带桌面 User-Agent 即可匿名返回 code:0 + 真实热搜词（无需 Cookie）。
 * P1：仅当配置环境变量 BILIBILI_RSSHUB_URL 时，作为备用走 RSSHub 的 JSON Feed 输出。
 */
const BILIBILI_HOT_API = 'https://app.bilibili.com/x/v2/search/trending/ranking';

const DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const FETCH_TIMEOUT_MS = Number(process.env.FETCH_TIMEOUT_MS) || 10_000;

/**
 * P0 上游 JSON 结构（仅列出本 fetcher 解析用到的字段，便于日后接口变更时定位修改）：
 *
 * {
 *   code: 0,
 *   data: {
 *     list: [
 *       {
 *         position:      number    // -> rank（榜单位置）
 *         show_name:     string    // -> title（展示词，优先）
 *         keyword:       string    // 搜索词，用于构造搜索 URL；show_name 缺省时兜底为 title
 *         is_commercial: string    // "1" 为商业推广位，需过滤
 *       }
 *     ]
 *   }
 * }
 *
 * URL 构造：https://search.bilibili.com/all?keyword=<encodeURIComponent(keyword)>
 */
interface BilibiliTrendingItem {
  position?: number;
  show_name?: string;
  keyword?: string;
  is_commercial?: string;
}

interface BilibiliApiResponse {
  code?: number;
  message?: string;
  data?: {
    list?: BilibiliTrendingItem[];
  };
}

/** RSSHub 的 JSON Feed 输出结构（P1 备用，仅取标题与链接）。 */
interface RsshubJsonFeed {
  items?: Array<{ title?: string; url?: string; link?: string }>;
}

function baseHeaders(): Record<string, string> {
  return {
    'User-Agent': DESKTOP_USER_AGENT,
    Referer: 'https://www.bilibili.com/',
    Accept: 'application/json, text/plain, */*',
  };
}

function searchUrl(keyword: string): string {
  return `https://search.bilibili.com/all?keyword=${encodeURIComponent(keyword)}`;
}

/** P0：App 端热搜榜接口。 */
async function fetchFromApi(limit: number): Promise<BilibiliHotItem[]> {
  let res: Response;
  try {
    res = await fetch(`${BILIBILI_HOT_API}?limit=${Math.max(limit, 10)}`, {
      headers: baseHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`B 站热搜请求失败（网络或超时）：${reason}`);
  }

  if (!res.ok) {
    throw new Error(`B 站热搜接口返回异常状态码：HTTP ${res.status}`);
  }

  let json: BilibiliApiResponse;
  try {
    json = (await res.json()) as BilibiliApiResponse;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`B 站热搜响应解析失败（非合法 JSON）：${reason}`);
  }

  if (json.code !== 0) {
    throw new Error(`B 站热搜接口返回非成功码：code=${String(json.code)}（${json.message ?? '未知'}）`);
  }

  const list = json.data?.list;
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('B 站热搜响应结构异常：缺少 data.list');
  }

  const items: BilibiliHotItem[] = [];
  for (const raw of list) {
    if (raw.is_commercial === '1') {
      continue;
    }
    const keyword = raw.keyword?.trim();
    const title = raw.show_name?.trim() || keyword;
    if (!title || !keyword) {
      continue;
    }

    items.push({
      rank: items.length + 1,
      title,
      url: searchUrl(keyword),
    });

    if (items.length >= limit) {
      break;
    }
  }

  if (items.length === 0) {
    throw new Error('B 站热搜解析结果为空：未提取到有效词条');
  }

  return items;
}

/** P1：RSSHub JSON Feed 备用源（仅当配置 BILIBILI_RSSHUB_URL 时启用）。 */
async function fetchFromRsshub(url: string, limit: number): Promise<BilibiliHotItem[]> {
  const res = await fetch(url, {
    headers: { 'User-Agent': DESKTOP_USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`B 站 RSSHub 备用源返回异常状态码：HTTP ${res.status}`);
  }

  const feed = (await res.json()) as RsshubJsonFeed;
  const entries = feed.items;
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('B 站 RSSHub 备用源结构异常：缺少 items');
  }

  const items: BilibiliHotItem[] = [];
  for (const raw of entries) {
    const title = raw.title?.trim();
    const url = (raw.url ?? raw.link)?.trim();
    if (!title || !url) {
      continue;
    }
    items.push({ rank: items.length + 1, title, url });
    if (items.length >= limit) {
      break;
    }
  }

  if (items.length === 0) {
    throw new Error('B 站 RSSHub 备用源解析结果为空');
  }

  return items;
}

/**
 * 抓取 B 站热搜榜，解析为 { rank, title, url }[]。
 * 仅请求 JSON 接口，不解析 HTML 网页。
 * P0 失败且配置了 BILIBILI_RSSHUB_URL 时尝试 P1 备用源；均失败则抛出清晰错误。
 */
export async function fetchBilibiliHot(limit = 10): Promise<BilibiliHotItem[]> {
  try {
    return await fetchFromApi(limit);
  } catch (apiErr) {
    const rsshubUrl = process.env.BILIBILI_RSSHUB_URL?.trim();
    if (!rsshubUrl) {
      throw apiErr;
    }
    try {
      return await fetchFromRsshub(rsshubUrl, limit);
    } catch (rsshubErr) {
      const a = apiErr instanceof Error ? apiErr.message : String(apiErr);
      const b = rsshubErr instanceof Error ? rsshubErr.message : String(rsshubErr);
      throw new Error(`B 站热搜主源与备用源均失败：P0「${a}」；P1「${b}」`);
    }
  }
}
