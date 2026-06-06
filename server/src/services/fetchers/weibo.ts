export interface WeiboHotItem {
  rank: number;
  title: string;
  heat: string;
  url: string;
}

/**
 * 微博热搜数据源（桌面 ajax 接口，文档 §7.3 P0）。
 *
 * 为什么不用移动端 m.weibo.cn realtimehot：该容器需登录态，
 * 无 Cookie 返回 HTTP 432，带访客 Cookie 返回 ok:-100 跳转登录，无法用于无登录 MVP。
 *
 * 本接口仅需一个「访客 Cookie」：先 GET 首页拿 Set-Cookie，再带上调用 ajax 接口即可 ok:1。
 */
const WEIBO_HOME = 'https://weibo.com/';
const WEIBO_HOT_API = 'https://weibo.com/ajax/side/hotSearch';

const DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const FETCH_TIMEOUT_MS = Number(process.env.FETCH_TIMEOUT_MS) || 10_000;

/**
 * 上游 JSON 结构（仅列出本 fetcher 解析用到的字段，便于日后接口变更时定位修改）：
 *
 * {
 *   ok: 1,
 *   data: {
 *     realtime: [
 *       {
 *         word:        string         // -> title（热搜词，不含 # #）
 *         num:         number         // -> heat（热度值）
 *         word_scheme: string         // 形如 "#词#"，用于构造搜索 URL；缺省时用 "#word#" 兜底
 *       }
 *     ]
 *   }
 * }
 *
 * URL 构造：https://s.weibo.com/weibo?q=<encodeURIComponent(word_scheme)>
 * 注意：realtime 中可能混入广告/推广位（flag/icon_desc 等），通过是否存在 word 过滤。
 */
interface WeiboRealtimeItem {
  word?: string;
  num?: number;
  word_scheme?: string;
}

interface WeiboApiResponse {
  ok?: number;
  data?: {
    realtime?: WeiboRealtimeItem[];
  };
}

function baseHeaders(): Record<string, string> {
  return {
    'User-Agent': DESKTOP_USER_AGENT,
    Referer: WEIBO_HOME,
    Accept: 'application/json, text/plain, */*',
  };
}

/**
 * 获取访客 Cookie：优先用环境变量 WEIBO_COOKIE（文档 P1），
 * 否则 GET 微博首页从 Set-Cookie 提取。失败返回空串（仍尝试无 Cookie 请求）。
 */
async function resolveCookie(): Promise<string> {
  const envCookie = process.env.WEIBO_COOKIE?.trim();
  if (envCookie) {
    return envCookie;
  }

  try {
    const res = await fetch(WEIBO_HOME, {
      headers: { 'User-Agent': DESKTOP_USER_AGENT },
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const setCookies = res.headers.getSetCookie?.() ?? [];
    // 仅取 "key=value" 部分，拼成 Cookie 请求头。
    return setCookies.map((c) => c.split(';', 1)[0]).join('; ');
  } catch {
    return '';
  }
}

/**
 * 抓取微博热搜，解析为 { rank, title, heat, url }[]。
 * 仅请求 JSON 接口，不解析 HTML 网页。
 * 任意环节失败（网络、超时、状态码、结构异常、空结果）均抛出清晰错误。
 */
export async function fetchWeiboHot(limit = 10): Promise<WeiboHotItem[]> {
  const cookie = await resolveCookie();

  let res: Response;
  try {
    res = await fetch(WEIBO_HOT_API, {
      headers: cookie ? { ...baseHeaders(), Cookie: cookie } : baseHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`微博热搜请求失败（网络或超时）：${reason}`);
  }

  if (!res.ok) {
    throw new Error(`微博热搜接口返回异常状态码：HTTP ${res.status}`);
  }

  let json: WeiboApiResponse;
  try {
    json = (await res.json()) as WeiboApiResponse;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`微博热搜响应解析失败（非合法 JSON）：${reason}`);
  }

  if (json.ok !== 1) {
    throw new Error(`微博热搜接口返回非成功标志：ok=${String(json.ok)}（可能需要有效 Cookie）`);
  }

  const realtime = json.data?.realtime;
  if (!Array.isArray(realtime) || realtime.length === 0) {
    throw new Error('微博热搜响应结构异常：缺少 data.realtime');
  }

  const items: WeiboHotItem[] = [];
  for (const raw of realtime) {
    const title = raw.word?.trim();
    if (!title) {
      continue;
    }

    const scheme = raw.word_scheme?.trim() || `#${title}#`;
    const url = `https://s.weibo.com/weibo?q=${encodeURIComponent(scheme)}`;

    items.push({
      rank: items.length + 1,
      title,
      heat: raw.num != null ? String(raw.num) : '',
      url,
    });

    if (items.length >= limit) {
      break;
    }
  }

  if (items.length === 0) {
    throw new Error('微博热搜解析结果为空：未提取到有效词条');
  }

  return items;
}
