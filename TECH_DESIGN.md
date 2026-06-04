# 《今日热搜》技术设计说明书（TECH_DESIGN）

| 属性 | 内容 |
|------|------|
| 产品名称 | 今日热搜 |
| 文档版本 | v1.0.2 |
| 日期 | 2026-05-29 |
| 文档类型 | 技术设计（TECH_DESIGN） |
| 关联文档 | [PRD.md](./PRD.md)、[REQ-SPEC.md](./REQ-SPEC.md) |
| 确认记录 | 2026-05-29 按架构师默认方案人工确认（Q1～Q10） |

---

## 1. 设计目标与约束

### 1.1 目标

在 MVP 范围内实现：三平台热搜只读聚合、分平台缓存与降级、响应式首页、HTTPS 公网可访问，并满足学习/非商用合规要求。

### 1.2 已确认的技术决策（Q1～Q10）

| 编号 | 决策 |
|------|------|
| Q1 | 仓库结构：`mini-hot-hub/{client,server}` |
| Q2 | 前端三卡并行请求 `GET /api/hot/:platform` |
| Q3 | 后端 Express **全 TypeScript** |
| Q4 | 后端优先海外部署（Railway 等），README 说明国内站可达性风险 |
| Q5 | 微博/知乎先无 Cookie；失败时通过环境变量 `WEIBO_COOKIE` / `ZHIHU_COOKIE` 备用 |
| Q6 | B 站：优先官方/社区 JSON，失败再 RSSHub 类 JSON 中转 |
| Q7 | 无 UI 库；CSS Modules；平台标识用内联 SVG |
| Q8 | GitHub 公开仓库；生产用平台默认子域；页脚 GitHub 链接用环境变量可选 |
| Q9 | MVP 不做手动刷新、不做第三方热榜 API fallback、不做卡片内滚动 |
| Q10 | API 字段统一 SRS 命名：`platform` / `platformName` / `items`，不用 `source` / `listName` |

### 1.3 非目标（MVP）

- 登录、订阅、热度展示、历史榜、暗色模式、第 4 平台
- 对外公开 API 文档、Redis 多实例、前端轮询/手动刷新
- 第三方公共热榜 API 作为主数据源或 fallback

---

## 2. 系统架构

### 2.1 逻辑架构

**两条独立链路**（生产环境）：

1. **静态资源**：浏览器 → Vercel（`index.html`、JS、CSS）
2. **热榜 API**：浏览器 → Railway（`fetch(`${VITE_API_BASE_URL}/api/hot/...`)`），**不经过 Vercel 反代**；`VITE_API_BASE_URL` 仅在 **Vercel 构建时** 写入前端 bundle，运行时由浏览器直连后端，需后端 CORS 放行前端域名。

开发环境：静态由 Vite 提供；API 走 `vite.config.ts` 将 `/api` 代理到 `localhost:3001`，一般无需配置 `VITE_API_BASE_URL`。

```
                    ┌─────────────────────────────────────────┐
                    │              Browser (访客)              │
                    └───────────────┬─────────────┬───────────┘
                                    │             │
               ① HTTPS 静态资源      │             │  ② HTTPS API ×3（并行）
               index.html / *.js     │             │  GET /api/hot/{weibo|zhihu|bilibili}
                                    ▼             ▼
                    ┌───────────────────┐   ┌───────────────────┐
                    │  Vercel (client)  │   │ Railway (server)  │
                    │  React 构建产物    │   │ Express + TS      │
                    │  (无业务 API)      │   │ ┌───────────────┐ │
                    └───────────────────┘   │ │ Cache (Map)   │ │
                                            │ │ TTL / 单飞    │ │
         构建时注入 ─────────────────────────│ └───────────────┘ │
         VITE_API_BASE_URL → JS 内常量      └─────────┬─────────┘
                                                      │ ③ fetch JSON (10s)
                              ┌───────────────────────┼───────────────────────┐
                              ▼                       ▼                       ▼
                         微博 upstream            知乎 upstream           B 站 upstream
                         (Cookie 备用)            (Cookie 备用)           (RSSHub 备用)
```

```mermaid
flowchart LR
  subgraph client_side [访客浏览器]
    B[Browser]
  end
  subgraph vercel [Vercel]
    V[静态资源 dist]
  end
  subgraph railway [Railway]
    E[Express API]
    C[(内存缓存 Map)]
    E --> C
  end
  subgraph upstream [上游]
    W[微博 JSON]
    Z[知乎 JSON]
    BI[B 站 JSON]
  end
  B -->|① 加载页面/JS| V
  B -->|② CORS API 直连| E
  E -->|③ 未命中缓存时| W
  E --> Z
  E --> BI
```

#### 业务数据路径（一句话）

**访客浏览器（内嵌 React SPA）→ Express `GET /api/hot/:platform` →（先）内存缓存 →（未命中/过期时）fetch 微博 / 知乎 / B 站 JSON**

口语里常说的「浏览器 → React 前端 → Express」在实现上等价于上式，但 **React 不是独立网络节点**：没有 React 服务器、MVP 不做 SSR；Vercel 只下发静态 bundle，挂载与 `fetch` 均在**同一浏览器进程**内完成。

| 常见误解 | 实际 |
|----------|------|
| React 前端 = 多一跳 HTTP 服务 | ❌ SPA 在浏览器执行，API 由浏览器直连 Railway |
| 每次打开页面都打上游 | ❌ TTL 内命中缓存则不 fetch |
| API 经 Vercel 转发 | ❌ 生产环境浏览器直连后端（CORS） |

#### 生产 vs 开发

| 环境 | 静态资源 | 热榜 API | React 运行位置 |
|------|----------|----------|----------------|
| **生产** | 浏览器 → Vercel | 浏览器 → Railway Express | 浏览器（加载 Vercel 上的 JS） |
| **开发** | 浏览器 → Vite `5173` | 浏览器 → Vite 代理 → `localhost:3001` | 浏览器（Vite HMR） |

#### 端到端时序（生产，单平台）

```mermaid
sequenceDiagram
    participant U as 访客浏览器
    participant V as Vercel 静态
    participant SPA as React SPA（浏览器内）
    participant E as Express /api/hot
    participant C as 内存缓存
    participant UP as 上游 JSON

    U->>V: ① GET index.html / *.js
    V-->>U: 构建产物
    Note over U,SPA: React 在浏览器挂载，非独立服务
    U->>SPA: ② 挂载完成
    SPA->>E: GET /api/hot/weibo?limit=10
    E->>C: ③ 查缓存
    alt TTL 命中
        C-->>E: items + updatedAt
        E-->>SPA: 200 fromCache=true
    else 过期或未命中
        E->>UP: ④ fetch（10s，单飞）
        UP-->>E: JSON
        E->>C: 写入缓存
        E-->>SPA: 200 fromCache=false
    end
    SPA-->>U: 渲染 HotCard
```

### 2.2 核心请求时序（单平台）

```mermaid
sequenceDiagram
    participant FE as 前端 HotCard
    participant API as Express /api/hot/:platform
    participant Cache as PlatformCache
    participant Fetcher as PlatformFetcher
    participant UP as 上游 JSON

    FE->>API: GET /api/hot/weibo?limit=10
    API->>Cache: get(weibo)
    alt 缓存未过期
        Cache-->>API: hit { items, updatedAt }
        API-->>FE: 200 fromCache=true stale=false
    else 缓存过期或不存在
        API->>Cache: acquireLock(weibo) 单飞
        Fetcher->>UP: fetch (timeout 10s)
        alt 成功
            UP-->>Fetcher: JSON
            Fetcher-->>Cache: set fresh
            Cache-->>API: { items, updatedAt }
            API-->>FE: 200 fromCache=false
        else 失败且有旧缓存
            Cache-->>API: stale entry
            API-->>FE: 200 stale=true + items
        else 失败且无缓存
            API-->>FE: 503 FETCH_FAILED
        end
        API->>Cache: releaseLock(weibo)
    end
```

### 2.3 首页加载时序

前端 `HomePage` 挂载后，`Promise.all` 并行三请求（各自独立状态机，互不影响）：

1. `GET /api/hot/weibo?limit=10`
2. `GET /api/hot/zhihu?limit=10`
3. `GET /api/hot/bilibili?limit=10`

单卡 Loading → 根据响应进入 Success / Stale / Error。

---

## 3. 仓库与目录结构

```
mini-hot-hub/
├── client/                      # Vite + React + TypeScript
│   ├── index.html
│   ├── vite.config.ts           # dev proxy /api → localhost:3001
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── api/
│       │   └── hot.ts             # fetchPlatformHot(platform)
│       ├── types/
│       │   └── hot.ts             # HotItem, PlatformHotResponse, ...
│       ├── components/
│       │   ├── Layout/
│       │   │   ├── Layout.tsx
│       │   │   └── Layout.module.css
│       │   ├── HotCard/
│       │   │   ├── HotCard.tsx
│       │   │   ├── HotCard.module.css
│       │   │   ├── HotCardSkeleton.tsx
│       │   │   └── PlatformIcon.tsx   # SVG
│       │   └── Footer/
│       │       ├── Footer.tsx
│       │       └── Footer.module.css
│       ├── hooks/
│       │   └── useRelativeTime.ts     # 「更新于 x 分钟前」
│       ├── utils/
│       │   └── formatUpdatedAt.ts
│       ├── styles/
│       │   └── global.css
│       └── mock/                    # USE_MOCK 联调（仅开发）
│           └── hot.mock.ts
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── src/
│       ├── index.ts                 # 入口、中间件、listen
│       ├── app.ts                   # Express app 组装
│       ├── config.ts                # 环境变量解析与校验
│       ├── routes/
│       │   ├── hot.ts               # /api/hot/:platform
│       │   └── health.ts            # /api/health
│       ├── services/
│       │   ├── hotService.ts        # 缓存 + 单飞 + 编排
│       │   └── fetchers/
│       │       ├── types.ts         # FetcherResult, PlatformId
│       │       ├── weibo.ts
│       │       ├── zhihu.ts
│       │       └── bilibili.ts      # 主源 + RSSHub fallback
│       ├── cache/
│       │   ├── platformCache.ts     # Map + TTL 判断
│       │   └── inflightLock.ts      # 单飞锁
│       ├── middleware/
│       │   ├── cors.ts
│       │   ├── securityHeaders.ts
│       │   └── errorHandler.ts
│       └── utils/
│           ├── httpClient.ts        # fetch + timeout + UA
│           ├── normalize.ts           # rank 连续、去重、trim title
│           └── logger.ts
├── docs/
│   ├── PRD.md
│   ├── REQ-SPEC.md
│   └── TECH_DESIGN.md               # 本文档
└── README.md
```

**说明**：文档与 SRS 中的 `apps/web` 命名在本项目中映射为 `client/`、`server/`，功能等价。

---

## 4. 数据模型

### 4.1 共享类型（前后端对齐）

```typescript
// types/hot.ts（client 与 server 各一份或通过 shared 包复制，MVP 允许重复定义保持简单）

export type PlatformId = 'weibo' | 'zhihu' | 'bilibili';

export interface HotItem {
  rank: number;      // 从 1 开始连续
  title: string;     // trim，后端建议 ≤ 200 字符
  url: string;       // 合法 https? URL
}

export interface PlatformHotSuccess {
  platform: PlatformId;
  platformName: string;   // 微博 | 知乎 | B站
  updatedAt: string;        // ISO 8601，最近一次成功写入缓存的时间
  fromCache: boolean;
  stale?: boolean;          // true = 抓取失败但返回了过期缓存
  items: HotItem[];
}

export interface PlatformHotError {
  platform: PlatformId;
  platformName: string;
  error: 'FETCH_FAILED' | 'INVALID_PLATFORM';
  message: string;          // 用户可读，无堆栈
}
```

### 4.2 缓存条目（仅服务端）

```typescript
interface CacheEntry {
  items: HotItem[];
  updatedAt: string;       // 写入时刻 ISO
  expiresAt: number;       // Date.now() + TTL ms
}

// Map key: `hot:weibo` | `hot:zhihu` | `hot:bilibili`
```

### 4.3 数据质量规则

| 规则 | 实现位置 |
|------|----------|
| `rank` 从 1 连续编号 | `normalize.assignRanks()` |
| 同 `url` 去重，保留靠前排名 | `normalize.dedupeByUrl()` |
| `title` trim，空标题丢弃 | fetcher + normalize |
| `items.length` ≤ `limit`（默认 10，最大 20） | hotService + query `limit` |
| URL 必须 `http:` 或 `https:` | fetcher 校验，非法丢弃 |

---

## 5. API 设计

### 5.0 接口 JSON 示例速览

| 接口 | HTTP | 场景 | 小节 |
|------|------|------|------|
| `GET /api/hot/:platform` | 200 | 成功（缓存命中或刚刷新） | §5.1.1 |
| `GET /api/hot/:platform` | 200 | Stale 降级（有旧缓存） | §5.1.2 |
| `GET /api/hot/:platform` | 400 | 非法 `platform` | §5.1.3 |
| `GET /api/hot/:platform` | 503 | 抓取失败且无缓存 | §5.1.4 |
| `GET /api/health` | 200 | 探活 | §5.2 |

以下示例字段与 §4 类型定义一致；`items` 在 MVP 默认返回 10 条，示例为便于阅读仅列 2 条。

### 5.1 `GET /api/hot/:platform`

| 项 | 说明 |
|----|------|
| path | `platform` ∈ `weibo` \| `zhihu` \| `bilibili` |
| query | `limit` 默认 10，最大 20（`Math.min(parseInt, 20)`） |

#### 5.1.1 成功 200（正常 / 缓存命中）

`stale` 省略或 `false`。`fromCache: true` 表示 TTL 内直接读缓存；`false` 表示本次响应来自刚完成的刷新。

```json
{
  "platform": "weibo",
  "platformName": "微博",
  "updatedAt": "2026-05-29T08:00:00.000Z",
  "fromCache": true,
  "stale": false,
  "items": [
    {
      "rank": 1,
      "title": "示例热搜词条 A",
      "url": "https://s.weibo.com/weibo?q=%E7%A4%BA%E4%BE%8BA"
    },
    {
      "rank": 2,
      "title": "示例热搜词条 B",
      "url": "https://s.weibo.com/weibo?q=%E7%A4%BA%E4%BE%8BB"
    }
  ]
}
```

**刚刷新成功**（字段相同，仅标志不同）：

```json
{
  "platform": "zhihu",
  "platformName": "知乎",
  "updatedAt": "2026-05-29T08:05:12.000Z",
  "fromCache": false,
  "items": [
    {
      "rank": 1,
      "title": "如何看待某技术趋势",
      "url": "https://www.zhihu.com/question/12345678"
    }
  ]
}
```

#### 5.1.2 成功 200（Stale 降级）

上游抓取失败，但存在**历史成功**写入的缓存条目。HTTP 仍为 **200**（非 503），前端进入 Stale 态并展示「数据可能不是最新」。

```json
{
  "platform": "bilibili",
  "platformName": "B站",
  "updatedAt": "2026-05-29T07:50:00.000Z",
  "fromCache": true,
  "stale": true,
  "items": [
    {
      "rank": 1,
      "title": "示例 B 站热搜",
      "url": "https://search.bilibili.com/all?keyword=%E7%A4%BA%E4%BE%8B"
    },
    {
      "rank": 2,
      "title": "另一条热搜",
      "url": "https://search.bilibili.com/all?keyword=test"
    }
  ]
}
```

#### 5.1.3 失败 400（非法平台）

```json
{
  "error": "INVALID_PLATFORM",
  "message": "platform 必须为 weibo、zhihu 或 bilibili"
}
```

#### 5.1.4 失败 503（无缓存可降级）

从未成功抓取过，或仅有不可用空缓存时返回。前端 HotCard 进入 **Error** 态。

```json
{
  "platform": "weibo",
  "platformName": "微博",
  "error": "FETCH_FAILED",
  "message": "暂时无法获取微博热搜，请稍后再试"
}
```

### 5.2 `GET /api/health`

**成功 200**

```json
{
  "status": "ok",
  "timestamp": "2026-05-29T08:00:00.000Z"
}
```

用于 Railway/Uptime 探活。

### 5.3 可选聚合接口（MVP 不实现）

`GET /api/hot` 不在 MVP 实现；若后续需要，由 `hotService.getAll()` 内部 `Promise.allSettled` 三平台即可。

### 5.4 Mock 策略

| 环境 | `USE_MOCK` | 行为 |
|------|------------|------|
| 开发 | `true` | fetcher 返回 `client/src/mock` 同源静态数据 |
| 生产 | **必须为 false** | `config.ts` 启动时若 `NODE_ENV=production && USE_MOCK=true` 则 **process.exit(1)** |

---

## 6. 缓存与单飞锁

### 6.1 分平台独立缓存

- 三平台各一条 `CacheEntry`，互不影响。
- TTL：`CACHE_TTL_SECONDS`，默认 **300**，合法范围 300～600（启动时 clamp）。

### 6.2 读路径

```
getHot(platform, limit):
  entry = cache.get(platform)
  if entry && now < entry.expiresAt:
    return { ...entry, fromCache: true, stale: false }
  // 过期或 miss → 进入刷新
  return refresh(platform, limit)
```

### 6.3 刷新路径（含单飞）

```
refresh(platform, limit):
  if !inflightLock.tryAcquire(platform):
    await inflightLock.wait(platform)   // 等待进行中的刷新
    return buildResponseFromCache(platform)  // 可能 fresh 或 stale

  try:
    data = await fetcher.fetch(platform)     // 10s timeout
    cache.set(platform, data)
    return { fromCache: false, stale: false, ... }
  catch (err):
    log.error(platform, err)
    staleEntry = cache.getStale(platform)    // 忽略 expiresAt
    if staleEntry:
      return { fromCache: true, stale: true, ... }
    throw FetchFailed
  finally:
    inflightLock.release(platform)
```

### 6.4 Stale 语义

| 场景 | `stale` | `fromCache` | HTTP |
|------|---------|-------------|------|
| TTL 内命中 | false | true | 200 |
| 过期后刷新成功 | false | false | 200 |
| 过期后刷新失败，有历史 | true | true | 200 |
| 从未成功且无缓存 | — | — | 503 |

### 6.5 性能目标

- 缓存命中：无上游请求，目标 P95 < 200ms（同区域）。
- 冷启动：最多一次上游请求/平台/单飞窗口。

---

## 7. 平台 Fetcher 设计

### 7.1 公共 Fetcher 接口

```typescript
interface PlatformFetcher {
  readonly id: PlatformId;
  readonly displayName: string;
  fetch(limit: number): Promise<HotItem[]>;
}
```

### 7.2 HTTP 客户端

- `node-fetch` 或 Node 18+ 原生 `fetch`。
- `AbortSignal.timeout(10_000)`（NFR-P2）。
- 统一 `User-Agent`：`Mozilla/5.0 (compatible; TodayHot/1.0; +https://github.com/<owner>/repo)`（学习项目标识，可配置）。
- 可选请求头：`Cookie` 来自环境变量（仅微博/知乎）。

### 7.3 微博 `weibo.ts`

| 优先级 | 数据源 | 说明 |
|--------|--------|------|
| P0 | `https://weibo.com/ajax/side/hotSearch` | JSON，解析 `data.realtime` 或等价结构 |
| P1 | 若 403/空且配置了 `WEIBO_COOKIE` | 带 Cookie 重试一次 |
| 失败 | — | 抛错，走 Stale/503 |

**URL 构造示例**：`https://s.weibo.com/weibo?q={encodeURIComponent(word)}` 或接口返回的 `link`。

**风险**：海外 IP、反爬。README 部署章节说明。

### 7.4 知乎 `zhihu.ts`

| 优先级 | 数据源 | 说明 |
|--------|--------|------|
| P0 | `https://www.zhihu.com/api/v3/feed/topstory/hot-lists/total` | 无 Cookie 优先 |
| P1 | 失败且存在 `ZHIHU_COOKIE` | 带 Cookie 重试 |
| 解析 | `data[].target.title_area.text`、`link.url` 等字段（实现时按实际 JSON 调整） |

**URL**：问题页 `https://www.zhihu.com/question/{id}` 或接口给出的 `url`。

### 7.5 B 站 `bilibili.ts`

| 优先级 | 数据源 | 说明 |
|--------|--------|------|
| P0 | 社区验证的 B 站热搜 JSON（如热搜榜接口，实现阶段在 README 记录最终 URL） | 产品确认为**热搜榜**，非排行榜 Top100 |
| P1 | RSSHub JSON 路线（自建 RSSHub 实例或公共端点，**仅作备用**，需在 env 配置 `BILIBILI_RSSHUB_URL`） | 仍由本服务 fetch，不算第三方热榜 API |

### 7.6 开发 Mock

`USE_MOCK=true` 时，fetcher 直接返回固定 10 条，不访问上游。

---

## 8. 前端设计

### 8.1 页面结构

```
Layout
├── Header          # 「今日热搜」+ 可选副标题
├── Main (grid)     # 3 × HotCard
└── Footer          # 合规三行 + 可选 GitHub
```

### 8.2 响应式

| 断点 | 布局 |
|------|------|
| `< 768px` | 单列，`grid-template-columns: 1fr` |
| `≥ 768px` | 三列，`repeat(3, 1fr)`，gap 16～24px |

### 8.3 HotCard 状态机

```typescript
type CardState = 'loading' | 'success' | 'stale' | 'error';

// 判定
// loading: 请求进行中
// success: 200 && !stale
// stale:   200 && stale === true
// error:   非 200 或网络错误
```

| 状态 | UI |
|------|-----|
| loading | `HotCardSkeleton`（3～5 行骨架） |
| success | `<ol>` 列表，rank + `<a target="_self">` |
| stale | 同 success + 顶部小字「数据可能不是最新」 |
| error | 卡片内文案，不白屏整页 |

### 8.4 时间展示

- 输入：`updatedAt`（ISO）。
- `formatUpdatedAt(updatedAt)`：
  - `delta < 60s` →「刚刚」
  - 否则 →「更新于 {floor(delta/60000)} 分钟前」
- 可用 `useRelativeTime` 每分钟刷新文案（非轮询 API）。

### 8.5 API 层 `client/src/api/hot.ts`

```typescript
const base = import.meta.env.VITE_API_BASE_URL ?? '';  // 开发空串走 proxy

export async function fetchPlatformHot(
  platform: PlatformId,
  limit = 10
): Promise<PlatformHotSuccess> {
  const res = await fetch(`${base}/api/hot/${platform}?limit=${limit}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new HotApiError(body);
  }
  return res.json();
}
```

### 8.6 视觉规范（今日头条式启发）

- 背景浅灰 `#f5f5f5`，卡片白底圆角 8px，轻阴影。
- 平台色：微博 `#ff8200`、知乎 `#0084ff`、B站 `#fb7299`（头部色条或图标）。
- 标题 16px/行高 1.5，过长 `text-overflow: ellipsis` 单行截断。
- 无暗色模式、无卡内 `max-height` 滚动（MVP）。

### 8.7 平台图标

`PlatformIcon.tsx` 内联 SVG，尺寸 24×24，`aria-hidden`；平台名以文字为主。

---

## 9. 后端 Express 设计

### 9.1 中间件顺序

```
securityHeaders → cors → express.json() → routes → errorHandler
```

### 9.2 CORS

- `ALLOWED_ORIGINS` 逗号分隔，例：`https://xxx.vercel.app,http://localhost:5173`
- 生产禁止 `*`，开发可允许 localhost。

### 9.3 安全头（NFR-S3）

```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
```

### 9.4 日志

- 成功刷新：`info` platform、条数、耗时、fromCache。
- 失败：`error` platform、时间、错误 message（无堆栈给前端）。
- TTL 命中不打上游（可用 `debug` 级别记录 cache hit）。

### 9.5 路由伪代码

```typescript
// routes/hot.ts
router.get('/hot/:platform', async (req, res, next) => {
  const platform = req.params.platform as PlatformId;
  if (!isValidPlatform(platform)) {
    return res.status(400).json({ error: 'INVALID_PLATFORM', message: '...' });
  }
  const limit = clampLimit(req.query.limit);
  try {
    const body = await hotService.getHot(platform, limit);
    res.json(body);
  } catch (e) {
    if (e instanceof FetchFailed) {
      return res.status(503).json({ platform, platformName, error: 'FETCH_FAILED', message: e.message });
    }
    next(e);
  }
});
```

---

## 10. 配置与环境变量

### 10.1 后端（`server/.env`）

| 变量 | 必填 | 默认 | 说明 |
|------|------|------|------|
| `PORT` | 否 | 3001 | 本地与 Railway 注入 |
| `NODE_ENV` | 建议 | development | production 禁 Mock |
| `CACHE_TTL_SECONDS` | 否 | 300 | clamp 300～600 |
| `DEFAULT_LIMIT` | 否 | 10 | 与 query limit 上限 20 配合 |
| `USE_MOCK` | 生产必填 false | false | |
| `ALLOWED_ORIGINS` | 生产建议 | — | CORS |
| `ZHIHU_COOKIE` | 否 | — | 知乎备用 |
| `WEIBO_COOKIE` | 否 | — | 微博备用 |
| `BILIBILI_RSSHUB_URL` | 否 | — | B站备用 RSSHub 完整 URL |
| `FETCH_TIMEOUT_MS` | 否 | 10000 | 上游超时 |

### 10.2 前端（`client/.env`）

| 变量 | 说明 |
|------|------|
| `VITE_API_BASE_URL` | 生产为 Railway 域名，如 `https://xxx.up.railway.app`；开发留空走 proxy |
| `VITE_GITHUB_REPO_URL` | 可选，页脚链接 |

### 10.3 Vite 开发代理

```typescript
// vite.config.ts
server: {
  proxy: {
    '/api': { target: 'http://localhost:3001', changeOrigin: true },
  },
},
```

---

## 11. 部署设计

### 11.1 组件映射

| 组件 | 平台 | 构建/启动 |
|------|------|-----------|
| client | Vercel | `npm run build` → `dist` 静态 |
| server | Railway | `npm run build && npm start`（`node dist/index.js`） |

### 11.2 环境配置清单

**Vercel**

- `VITE_API_BASE_URL` = Railway 公网 URL
- `VITE_GITHUB_REPO_URL` = 仓库地址（可选）

**Railway**

- `PORT`（平台注入）
- `NODE_ENV=production`
- `USE_MOCK=false`
- `ALLOWED_ORIGINS` = Vercel 预览/生产域名
- 按需 `ZHIHU_COOKIE` / `WEIBO_COOKIE`

### 11.3 海外部署说明（Q4）

在 README **部署** 章节固定说明：

1. Railway 默认区域可能为海外，访问微博/知乎/B站偶发超时或空数据。
2. 缓解：增大 TTL 减少重试；配置 Cookie；B站走 RSSHub 备用。
3. 若长期不可用，建议换国内 PaaS（如部分国内云函数）— 属运维文档，非代码强制。

### 11.4 HTTPS

- Vercel / Railway 默认 TLS，无需自签。
- 前端仅通过 HTTPS 调用后端 API。

---

## 12. 错误与降级矩阵

| # | 场景 | 后端 | 前端卡片 |
|---|------|------|----------|
| E1 | 单平台上游超时 | Stale 或 503 | Stale 列表或 Error 文案 |
| E2 | 另两平台正常 | 200 | 仅失败卡异常 |
| E3 | 非法 platform | 400 | 不应发生（硬编码三平台） |
| E4 | 前端网络/CORS | — | 三卡 Error + 可显示「无法连接服务」 |
| E5 | 上游空列表 | 视为失败 | 同 E1 |
| E6 | 生产 Mock 开启 | 启动失败 | — |
| E7 | TTL 内重复请求 | 仅读缓存 | 正常展示 |

---

## 13. 测试与验收

### 13.1 单元/集成（建议）

| 模块 | 用例 |
|------|------|
| `normalize` | rank 连续、url 去重、title trim |
| `platformCache` | TTL 命中/过期、stale 读取 |
| `inflightLock` | 并发 10 请求仅 1 次上游 |
| fetcher | Mock JSON  fixture 解析 |

### 13.2 手工验收（对齐 PRD §12）

- [ ] 桌面三列、移动单列，每卡 10 条 rank/title/url
- [ ] 生产三平台真实数据，`USE_MOCK=false`
- [ ] 5 分钟内重复请求日志无上游（cache hit）
- [ ] 「更新于 x 分钟前」/「刚刚」正确
- [ ] 单平台断网/错误：另两卡正常；Stale/Error 文案正确
- [ ] 页脚：学习、非商用、数据来源/版权
- [ ] 公网 HTTPS；`GET /api/health` 200

### 13.3 日志验证 TTL

本地连续两次 `curl /api/hot/weibo`，第二次应出现 `fromCache: true` 且无 fetcher 日志。

---

## 14. 里程碑与任务拆分

| 阶段 | 交付 | 关键文件 |
|------|------|----------|
| **M1** | 单平台（建议 B 站）抓取 + normalize + cache + `/api/hot/bilibili` | `bilibili.ts`, `platformCache.ts`, `hotService.ts` |
| **M2** | 三 fetcher + 单飞 + Stale + 503 + health | `weibo.ts`, `zhihu.ts`, `inflightLock.ts` |
| **M3** | 前端首页 + 三卡并行 + 状态机 + Footer | `HotCard.tsx`, `App.tsx`, `Footer.tsx` |
| **M4** | Vercel + Railway + README + 验收 | 环境变量、部署文档 |

---

## 15. 风险与技术债

| 风险 | 设计应对 | 后续迭代 |
|------|----------|----------|
| 上游 JSON 变更 | fetcher 模块化，单测 fixture | 快速改 parser |
| 海外 IP 限流 | Cookie、TTL、文档 | 国内部署 |
| 微博反爬 | Cookie env，不 HTML 爬虫 | — |
| 单实例内存缓存 | 接受 MVP | Redis |
| 无手动刷新 | 用户刷新页面 | 前端 refresh 按钮 |
| 类型重复 | client/server 各一份 types | 抽 `packages/shared` |

---

## 16. 需求追溯

| PRD/SRS 条目 | 本文档章节 |
|--------------|------------|
| F1 首页展示 | §8 |
| F2 抓取与标准化 | §7、§4 |
| F3 分平台缓存 | §6 |
| F4 降级 | §6.4、§12 |
| F5 页脚 | §8.1 |
| §7 接口 | §5 |
| NFR 性能/安全 | §6.5、§9、§11 |
| 里程碑 M1～M4 | §14 |

---

## 17. 修订记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v1.0 | 2026-05-29 | 初版：基于 PRD/SRS + Q1～Q10 默认确认 |
| v1.0.1 | 2026-05-29 | §2.1 澄清 React 为浏览器 SPA、业务数据路径与生产/开发对照 |
| v1.0.2 | 2026-05-29 | §5 补全接口 JSON 示例（200 成功/Stale、400、503）及速览表 |

---

**文档结束**
