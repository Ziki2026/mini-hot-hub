export interface ZhihuHotItem {
  rank: number;
  title: string;
  heat: string;
  url: string;
}

/**
 * 知乎热榜数据源（文档 §7.4）。
 *
 * 为什么不用桌面接口 www.zhihu.com/api/v3/feed/topstory/hot-lists/total：
 * 该接口匿名访问返回 HTTP 401（AuthenticationError 101），且首页 302 跳转登录、
 * 不下发关键的 d_c0 访客 Cookie，无法在无登录 MVP 中获取数据。
 *
 * 改用知乎移动端 App 接口 api.zhihu.com/topstory/hot-lists/total：
 * 携带 App 版 User-Agent 即可匿名返回 ok 200 + 真实热榜（无需 Cookie）。
 * 若日后该接口也需鉴权，可通过环境变量 ZHIHU_COOKIE 兜底（文档 P1）。
 */
const ZHIHU_HOT_API = 'https://api.zhihu.com/topstory/hot-lists/total';

const ZHIHU_APP_USER_AGENT =
  'com.zhihu.android/Futureve/6.31.0 Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36';

const FETCH_TIMEOUT_MS = Number(process.env.FETCH_TIMEOUT_MS) || 10_000;

/**
 * 上游 JSON 结构（仅列出本 fetcher 解析用到的字段，便于日后接口变更时定位修改）：
 *
 * {
 *   data: [
 *     {
 *       type: "hot_list_feed",
 *       target: {
 *         title: string         // -> title（问题标题）
 *         url:   string         // 形如 "https://api.zhihu.com/questions/<id>"，从中提取 id
 *         type:  string         // "question" 等
 *       },
 *       detail_text: string     // 形如 "241 万热度" -> heat
 *     }
 *   ]
 * }
 *
 * URL 构造：从 target.url 正则提取问题 id，拼为 https://www.zhihu.com/question/<id>。
 * 注意：target.id 为大整数，经 JSON 解析会丢失精度（尾部被取整），
 *       因此问题 id 必须从 target.url 字符串中提取，禁止使用 target.id。
 */
interface ZhihuTarget {
  title?: string;
  url?: string;
  type?: string;
}

interface ZhihuFeedItem {
  type?: string;
  target?: ZhihuTarget;
  detail_text?: string;
}

interface ZhihuApiResponse {
  data?: ZhihuFeedItem[];
  error?: { code?: number; name?: string; message?: string };
}

function baseHeaders(): Record<string, string> {
  return {
    'User-Agent': ZHIHU_APP_USER_AGENT,
    Accept: 'application/json, text/plain, */*',
  };
}

/** 从 target.url 提取问题 id 并构造网页版 URL；无法识别时返回空串（该条将被丢弃）。 */
function toQuestionUrl(apiUrl?: string): string {
  if (!apiUrl) {
    return '';
  }
  const match = apiUrl.match(/questions?\/(\d+)/);
  return match ? `https://www.zhihu.com/question/${match[1]}` : '';
}

/**
 * 抓取知乎热榜，解析为 { rank, title, heat, url }[]。
 * 仅请求 JSON 接口，不解析 HTML 网页。
 * 任意环节失败（网络、超时、状态码、结构异常、空结果）均抛出清晰错误。
 */
export async function fetchZhihuHot(limit = 10): Promise<ZhihuHotItem[]> {
  const cookie = process.env.ZHIHU_COOKIE?.trim();

  let res: Response;
  try {
    res = await fetch(`${ZHIHU_HOT_API}?limit=${Math.max(limit, 10)}`, {
      headers: cookie ? { ...baseHeaders(), Cookie: cookie } : baseHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`知乎热榜请求失败（网络或超时）：${reason}`);
  }

  if (!res.ok) {
    throw new Error(`知乎热榜接口返回异常状态码：HTTP ${res.status}`);
  }

  let json: ZhihuApiResponse;
  try {
    json = (await res.json()) as ZhihuApiResponse;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`知乎热榜响应解析失败（非合法 JSON）：${reason}`);
  }

  if (json.error) {
    throw new Error(
      `知乎热榜接口返回错误：${json.error.message ?? json.error.name ?? '未知'}（可能需要有效 Cookie）`,
    );
  }

  const data = json.data;
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('知乎热榜响应结构异常：缺少 data');
  }

  const items: ZhihuHotItem[] = [];
  for (const raw of data) {
    const title = raw.target?.title?.trim();
    const url = toQuestionUrl(raw.target?.url);
    if (!title || !url) {
      continue;
    }

    items.push({
      rank: items.length + 1,
      title,
      heat: raw.detail_text?.trim() ?? '',
      url,
    });

    if (items.length >= limit) {
      break;
    }
  }

  if (items.length === 0) {
    throw new Error('知乎热榜解析结果为空：未提取到有效词条');
  }

  return items;
}
