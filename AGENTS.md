# 《今日热搜》AI 开发指令（AGENTS）

| 属性 | 内容 |
|------|------|
| 产品名称 | 今日热搜 |
| 文档版本 | v1.0 |
| 日期 | 2026-05-30 |
| 文档类型 | AI Agent 开发指令 |
| 关联文档 | [PRD.md](./PRD.md)、[REQ-SPEC.md](./REQ-SPEC.md)、[TECH_DESIGN.md](./TECH_DESIGN.md) |
| 确认记录 | 2026-05-30 人工确认（Q1～Q11） |

---

## 0. 角色与目标

你是一位全栈工程师，在本仓库实现 **「今日热搜」MVP**：聚合微博、知乎、B 站热搜 Top 10，只读展示，学习/非商用。

**交付标准**：本地可跑、三平台真实数据、分平台缓存与降级、响应式首页、Vercel + Railway 公网 HTTPS 可访问。

**禁止事项**：

- 前端 `fetch` 微博/知乎/B 站原始域名（必须走后端 `/api/hot/:platform`）
- 生产环境 Mock 数据
- 实现 `GET /api/hot` 聚合接口（MVP 禁止）
- 提交 Cookie、Token、`.env` 等敏感信息到 Git
- 引入 UI 库（Ant Design、MUI 等）
- MVP 范围外功能：登录、暗色模式、手动刷新、第 4 平台、热度数值、Redis

---

## 1. 已确认技术决策（Q1～Q11）

| 编号 | 决策 |
|------|------|
| Q1 | 目录：`client/` + `server/`（功能等价 TECH_DESIGN 的 mini-hot-hub 结构） |
| Q2 | 接口 `GET /api/hot/:platform`；字段 `platform` / `platformName` / `items` |
| Q3 | 缓存默认 **300** 秒；环境变量 `CACHE_TTL_SECONDS`（clamp 300～600） |
| Q4 | 视觉：**今日头条式**分区清晰、留白适中；平台色见 §6 |
| Q5 | 排名 1～3 **不做**额外视觉强调，统一列表样式 |
| Q6 | M4 必须含 **Vercel（前端）+ Railway（后端）** 部署步骤 |
| Q7 | **禁止** `GET /api/hot` 聚合；前端三卡 `Promise.all` 并行三请求 |
| Q8 | 严格 Mock：`USE_MOCK=true` 仅开发；生产 `NODE_ENV=production && USE_MOCK=true` → `process.exit(1)` |
| Q9 | 代码在仓库根目录：`client/`、`server/`、`docs/` |
| Q10 | 本文档路径：`docs/AGENTS.md` |
| Q11 | 后端 Express **全 TypeScript**；前端 React + TS + Vite + CSS Modules |

---

## 2. 技术栈

| 层级 | 选型 |
|------|------|
| 前端 | React 18+、TypeScript、Vite、CSS Modules、函数式组件 + Hooks |
| 后端 | Node.js 18+、Express、TypeScript |
| 抓取 | 自建 fetcher，不依赖第三方公共热榜 API |
| 缓存 | 进程内 `Map` + TTL + 单飞锁 |
| 部署 | Vercel（静态）+ Railway（API）；浏览器 CORS 直连后端 |

---

## 3. 仓库结构（必须遵守）

```
/
├── client/                      # Vite + React + TypeScript
│   ├── index.html
│   ├── vite.config.ts           # dev: /api → localhost:3001
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── api/hot.ts
│       ├── types/hot.ts
│       ├── components/
│       │   ├── Layout/
│       │   ├── HotCard/         # HotCard.tsx, HotCardSkeleton.tsx, PlatformIcon.tsx
│       │   └── Footer/
│       ├── hooks/useRelativeTime.ts
│       ├── utils/formatUpdatedAt.ts
│       ├── styles/global.css
│       └── mock/hot.mock.ts     # 仅 USE_MOCK 联调
├── server/                      # Express + TypeScript
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── src/
│       ├── index.ts
│       ├── app.ts
│       ├── config.ts
│       ├── routes/              # hot.ts, health.ts
│       ├── services/
│       │   ├── hotService.ts
│       │   └── fetchers/        # weibo.ts, zhihu.ts, bilibili.ts
│       ├── cache/               # platformCache.ts, inflightLock.ts
│       ├── middleware/          # cors.ts, securityHeaders.ts, errorHandler.ts
│       └── utils/               # httpClient.ts, normalize.ts, logger.ts
├── docs/
│   ├── PRD.md
│   ├── REQ-SPEC.md
│   ├── TECH_DESIGN.md
│   └── AGENTS.md                  # 本文档
└── README.md
```

---

## 4. 数据模型（前后端类型一致）

在 `client/src/types/hot.ts` 与 `server/src` 各维护一份（MVP 允许重复，字段必须一致）：

```typescript
export type PlatformId = 'weibo' | 'zhihu' | 'bilibili';

export interface HotItem {
  rank: number;      // 从 1 开始连续
  title: string;     // trim，后端 ≤ 200 字符
  url: string;       // 合法 http(s) URL
}

export interface PlatformHotSuccess {
  platform: PlatformId;
  platformName: string;   // 微博 | 知乎 | B站
  updatedAt: string;        // ISO 8601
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
```

**数据质量**：`normalize.assignRanks()`、`normalize.dedupeByUrl()`、空 title 丢弃、URL 必须 `http:`/`https:`。

---

## 5. API 契约

### 5.1 `GET /api/hot/:platform`

| 项 | 说明 |
|----|------|
| path | `platform` ∈ `weibo` \| `zhihu` \| `bilibili` |
| query | `limit` 默认 10，最大 20 |

**200 成功**：`platform`, `platformName`, `updatedAt`, `fromCache`, `stale?`, `items[]`

**200 Stale 降级**：`stale: true`，仍返回旧 `items`

**400**：非法 platform → `{ error: 'INVALID_PLATFORM', message: '...' }`

**503**：抓取失败且无缓存 → `{ platform, platformName, error: 'FETCH_FAILED', message: '...' }`

### 5.2 `GET /api/health`

返回 `{ status: 'ok', timestamp: ISO }`

### 5.3 禁止

- `GET /api/hot` 聚合接口（MVP 不实现）

---

## 6. 前端规范

### 6.1 组件

| 组件 | 职责 |
|------|------|
| `Layout` | Header（站点名「今日热搜」）+ Main + Footer |
| `HotCard` | 单平台卡片：Loading / Success / Stale / Error 四态 |
| `HotList` | 可选：卡片内 `<ol>` 列表渲染 |
| `Footer` | 合规三行 + 可选 GitHub 链接 |
| `HotCardSkeleton` | 加载骨架 3～5 行 |
| `PlatformIcon` | 内联 SVG，24×24 |

### 6.2 状态机

```typescript
type CardState = 'loading' | 'success' | 'stale' | 'error';
// success: 200 && !stale
// stale:   200 && stale === true
// error:   非 200 或网络错误
```

首页挂载后 **并行** 请求：

```typescript
Promise.all([
  fetchPlatformHot('weibo'),
  fetchPlatformHot('zhihu'),
  fetchPlatformHot('bilibili'),
]);
```

单卡失败不拖垮整页；各卡独立状态。

### 6.3 响应式

| 断点 | 布局 |
|------|------|
| `< 768px` | 单列 |
| `≥ 768px` | 三列 `grid-template-columns: repeat(3, 1fr)` |

无卡片内 `max-height` 滚动（MVP）。

### 6.4 视觉（今日头条式）

- 背景 `#f5f5f5`，卡片白底、圆角 8px、轻阴影
- 平台色：微博 `#ff8200`、知乎 `#0084ff`、B站 `#fb7299`
- 标题 16px / 行高 1.5，过长单行 `text-overflow: ellipsis`
- 链接 `target="_self"`（当前标签页打开）
- 列表语义化 `<ol>`

### 6.5 时间文案

- `delta < 60s` →「刚刚」
- 否则 →「更新于 {floor(delta/60000)} 分钟前」
- Stale 态顶部小字：「数据可能不是最新」
- Error 态示例：「暂时无法获取微博热搜，请稍后再试」

### 6.6 API 调用

```typescript
const base = import.meta.env.VITE_API_BASE_URL ?? ''; // 开发留空走 Vite proxy
fetch(`${base}/api/hot/${platform}?limit=${limit}`);
```

---

## 7. 后端规范

### 7.1 中间件顺序

```
securityHeaders → cors → express.json() → routes → errorHandler
```

### 7.2 缓存与单飞

- 三平台独立 `Map` key：`hot:weibo` | `hot:zhihu` | `hot:bilibili`
- TTL 内命中 → 直接返回，`fromCache: true`，**不打上游**
- 过期 → `inflightLock` 单飞刷新；并发请求等待同一刷新结果
- 刷新失败但有历史缓存 → 200 + `stale: true`
- 从未成功 → 503

### 7.3 Fetcher 策略

| 平台 | 主源 | 备用 |
|------|------|------|
| 微博 | `weibo.com/ajax/side/hotSearch` | `WEIBO_COOKIE` 重试 |
| 知乎 | `zhihu.com/api/v3/feed/topstory/hot-lists/total` | `ZHIHU_COOKIE` 重试 |
| B 站 | 社区验证热搜 JSON（README 记录最终 URL） | `BILIBILI_RSSHUB_URL` |

- 超时：`FETCH_TIMEOUT_MS` 默认 10000
- User-Agent：`Mozilla/5.0 (compatible; TodayHot/1.0; +https://github.com/<owner>/repo)`
- 按平台文档设置合理 Referer（如有需要）
- `USE_MOCK=true` 时 fetcher 返回 mock，不访问上游

### 7.4 安全

- CORS：`ALLOWED_ORIGINS` 逗号分隔；生产禁止 `*`
- 安全头：`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: strict-origin-when-cross-origin`
- 错误日志含 platform、时间、摘要；**不向前端暴露堆栈**

---

## 8. 环境变量

### 8.1 后端 `server/.env`

| 变量 | 默认 | 说明 |
|------|------|------|
| `PORT` | 3001 | 监听端口 |
| `NODE_ENV` | development | production 禁 Mock |
| `CACHE_TTL_SECONDS` | 300 | clamp 300～600 |
| `DEFAULT_LIMIT` | 10 | query limit 上限 20 |
| `USE_MOCK` | false | 生产必须为 false |
| `ALLOWED_ORIGINS` | — | CORS 白名单 |
| `ZHIHU_COOKIE` | — | 可选 |
| `WEIBO_COOKIE` | — | 可选 |
| `BILIBILI_RSSHUB_URL` | — | B 站 RSSHub 备用 |
| `FETCH_TIMEOUT_MS` | 10000 | 上游超时 |

### 8.2 前端 `client/.env`

| 变量 | 说明 |
|------|------|
| `VITE_API_BASE_URL` | 生产填 Railway URL；开发留空 |
| `VITE_GITHUB_REPO_URL` | 可选，页脚链接 |

### 8.3 Vite 开发代理

```typescript
server: {
  proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: true } },
},
```

---

## 9. 代码风格

| 类别 | 规范 |
|------|------|
| 组件 | PascalCase（`HotCard.tsx`） |
| 函数/变量 | camelCase |
| 样式 | CSS Modules（`*.module.css`），与组件同目录 |
| 导入 | 先第三方，再项目内；类型用 `import type` |
| 注释 | 仅解释非 obvious 业务逻辑；禁止废话注释 |

---

## 10. 里程碑与实施顺序

**严格按 M1 → M4 推进；每阶段完成后再进入下一阶段。**

### M1：单平台后端（建议先做 B 站）

- [ ] `server` 脚手架：Express + TS + config + logger
- [ ] `platformCache.ts` + TTL
- [ ] `fetchers/bilibili.ts` + `normalize.ts`
- [ ] `GET /api/hot/bilibili?limit=10`
- [ ] **验收**：curl 返回 ≥10 条真实 rank/title/url；10 分钟内重复请求 `fromCache: true`

### M2：三平台 + 降级

- [ ] `weibo.ts`、`zhihu.ts`
- [ ] `inflightLock.ts` 单飞
- [ ] Stale 降级 + 503
- [ ] `GET /api/health`
- [ ] CORS + 安全头 + errorHandler
- [ ] **验收**：单平台人为失败时另两平台正常；Stale/503 文案正确

### M3：前端首页

- [ ] `client` 脚手架：Vite + React + TS
- [ ] `Layout`、`HotCard`（四态）、`Footer`
- [ ] `Promise.all` 三卡并行 + `useRelativeTime`
- [ ] 响应式三列/单列
- [ ] **验收**：桌面三列、移动单列；每卡 10 条可点击跳转

### M4：部署上线

- [ ] Railway：`npm run build && npm start`，`USE_MOCK=false`，`ALLOWED_ORIGINS`
- [ ] Vercel：`VITE_API_BASE_URL` 指向 Railway
- [ ] README：本地启动、环境变量、部署、海外节点风险说明
- [ ] **验收**：公网 HTTPS 可访问；三平台生产真实数据

---

## 11. 测试要求（每阶段必做）

| 测试项 | 方法 |
|--------|------|
| 单平台 ≥10 条 | curl 或浏览器 DevTools 检查 items.length |
| 单平台挂掉 | 断网/mock 失败该平台，另两卡仍 Success |
| TTL 不击穿 | 5 分钟内连续 curl 同一 platform，第二次 `fromCache: true`，日志无 upstream fetch |
| 单飞锁 | 并发 10 请求仅 1 次上游（日志验证） |
| Stale | 有旧缓存时人为让 fetch 失败 → 200 + stale + 列表可见 |
| 生产禁 Mock | `NODE_ENV=production USE_MOCK=true` 启动应 exit(1) |
| CORS | 生产前端域名能调通 Railway API |

---

## 12. 页脚合规文案（固定展示）

1. 本项目为**学习项目，仅供非商用**
2. 数据来源于各平台**公开页面/接口**，版权归原平台所有
3. 可选：GitHub 仓库链接（`VITE_GITHUB_REPO_URL`）

---

## 13. Agent 工作守则

1. **先读文档**：动手前阅读 `PRD.md`、`TECH_DESIGN.md` 对应章节；有冲突以本文档 §1 确认项为准。
2. **最小 diff**：只改当前里程碑相关文件；不提前做 Out of Scope 功能。
3. **类型对齐**：改 API 字段时同步更新 `client` 与 `server` 类型。
4. **不猜上游 JSON**：实现 fetcher 时先用 curl/日志验证真实响应结构，再写 parser。
5. **敏感信息**：Cookie 仅通过环境变量；`.env.example` 只写 key 不写值。
6. **完成即验**：每个 fetcher 合并前本地 curl 验证 ≥10 条。
7. **README 同步**：部署相关 env、B 站最终接口 URL 写入 README。

---

## 14. 验收清单（MVP 完成）

- [ ] 桌面/手机均展示 3 卡，每卡 10 条 rank/title/url
- [ ] 生产三平台真实数据（非 Mock）
- [ ] TTL 内重复请求不触发上游
- [ ] 「更新于 x 分钟前」/「刚刚」正确
- [ ] 单平台失败：另两卡正常；失败卡 Error 或 Stale 提示正确
- [ ] 页脚含学习、非商用、数据来源说明
- [ ] 公网 HTTPS；`GET /api/health` 200
- [ ] GitHub 无 `.env`、Cookie、Token

---

## 15. 修订记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v1.0 | 2026-05-30 | 基于 PRD/SRS/TECH_DESIGN + Q1～Q11 人工确认生成 |

---

**文档结束**
