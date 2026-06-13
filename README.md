# 今日热搜（mini-hot-hub）

聚合微博、知乎、B 站热搜 Top 10 的只读展示页。**学习项目，仅供非商用**。

仓库分为两部分：

| 目录 | 说明 | 技术栈 | 默认端口 |
|------|------|--------|----------|
| `client/` | 前端首页 | React + TypeScript + Vite | 5173 |
| `server/` | 后端 API | Node.js + Express + TypeScript | 3001 |

---

## 环境要求

- Node.js 18+（建议 18 或 20 LTS）
- npm 9+

---

## 1. 安装依赖

前端与后端依赖分开管理，需分别安装。

```bash
# 安装后端依赖
cd server
npm install

# 安装前端依赖
cd ../client
npm install
```

### 环境变量（可选）

两端均提供 `.env.example`，按需复制为 `.env`：

```bash
# server/.env
PORT=3001

# client/.env
VITE_API_BASE_URL=        # 开发留空，走 Vite 代理；生产填后端地址
VITE_GITHUB_REPO_URL=     # 可选，页脚 GitHub 链接
```

> 开发环境无需配置即可运行：后端默认监听 3001，前端通过 Vite 代理访问。

---

## 2. 同时启动前后端

需要**两个终端**，分别启动后端和前端。

**终端 A — 后端（3001）**

```bash
cd server
npm run dev
```

启动成功会输出：`Server listening on http://localhost:3001`，并打印每条请求日志。

**终端 B — 前端（5173）**

```bash
cd client
npm run dev
```

启动成功后打开浏览器访问：**http://localhost:5173/**

前端请求 `/api/*` 会经 Vite 代理转发到后端 `http://localhost:3001`，因此**必须先/同时启动后端**，否则页面会进入错误态。

### 可用接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/health` | 健康检查 |
| GET | `/api/hot` | 一次返回三平台聚合数据 `{ platforms: [...] }` |
| GET | `/api/hot/:source` | 单平台（`weibo` / `zhihu` / `bilibili`） |

> **三平台均为真实抓取数据**（带进程内缓存与失败降级），数据来源见下文「数据来源说明」。
> 首页对三平台**并行独立请求** `/api/hot/:source`，单卡失败不影响其余卡片。开发时可加 `?refresh=1` 跳过缓存强制刷新（单平台接口仅刷新该平台；聚合接口 `GET /api/hot?refresh=1` 会刷新全部）。

---

## 3. 构建与生产启动

```bash
# 后端：编译到 dist 后启动
cd server
npm run build
npm start

# 前端：构建静态产物到 dist
cd ../client
npm run build
npm run preview   # 本地预览构建产物
```

生产环境前端与后端分别部署（Vercel + Railway），前端通过 `VITE_API_BASE_URL` 在**构建时**写入后端地址，浏览器跨域直连后端，需后端 CORS 放行前端域名。

---

## 4. 部署说明（Day 19 草稿）

### 4.1 部署前检查表

上线前逐项确认（≥5 项）：

| # | 检查项 | 开发环境 | 生产环境 |
|---|--------|----------|----------|
| 1 | **前端构建** | `cd client && npm run build` 成功，生成 `client/dist/` | Vercel Build Command 同上 |
| 2 | **后端构建与启动** | `cd server && npm run build && npm start` 可监听 | Railway Start：`npm run build && npm start` |
| 3 | **API 地址** | `VITE_API_BASE_URL` 留空，走 Vite 代理 | 构建时填入 Railway HTTPS 地址，如 `https://xxx.up.railway.app` |
| 4 | **CORS** | 默认放行 `http://localhost:5173` | 后端 `ALLOWED_ORIGINS` 填 Vercel 域名（逗号分隔） |
| 5 | **端口** | 后端 `3001`，前端 `5173` | Railway 注入 `PORT`；Vercel 托管静态文件 |
| 6 | **缓存 TTL** | `CACHE_TTL_SECONDS` 300～600（默认 600） | 与页脚「约 10 分钟更新」文案一致 |
| 7 | **健康检查** | `GET /api/health` → `{ status: 'ok' }` | 部署后 curl 公网 `/api/health` |
| 8 | **敏感信息** | `.env` 不提交 Git | 生产禁用 Mock；Cookie 仅环境变量 |
| 9 | **三平台数据** | 本地三卡均有真实数据 | 公网 HTTPS 三平台非 Mock |
| 10 | **合规页脚** | 学习声明、非官方数据、联系邮箱 | 首页页脚固定展示 |

### 4.2 前端准备（Vercel）

```bash
cd client
npm install
npm run build
```

- 构建产物目录：`client/dist/`（含 `index.html` 与 `assets/`）
- 本地预览：`npm run preview` → 默认 http://localhost:4173
- **关键环境变量**（Vercel 项目 Settings → Environment Variables，**构建时**生效）：

| 变量 | 开发 | 生产 |
|------|------|------|
| `VITE_API_BASE_URL` | 留空 | Railway 后端 HTTPS 根地址 |
| `VITE_CACHE_TTL_MINUTES` | 10 | 与后端 TTL 一致（分钟） |
| `VITE_CONTACT_EMAIL` | 可选 | 页脚联系邮箱 |

> `VITE_*` 变量在 `npm run build` 时写入 JS bundle，改后需**重新构建**才生效。

**Vercel 配置建议**

| 项 | 值 |
|----|-----|
| Root Directory | `client` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm install` |

### 4.3 后端准备（Railway）

```bash
cd server
npm install
npm run build
npm start
```

- 启动入口：`node dist/index.js`（即 `npm start`）
- 本地验证：http://localhost:3001/api/health

**关键环境变量**（Railway Variables）：

| 变量 | 说明 | 示例 |
|------|------|------|
| `PORT` | 监听端口 | Railway 自动注入 |
| `NODE_ENV` | 运行环境 | `production` |
| `CACHE_TTL_SECONDS` | 缓存 TTL（秒） | `600`（300～600） |
| `ALLOWED_ORIGINS` | CORS 白名单（逗号分隔） | `https://your-app.vercel.app` |
| `FETCH_TIMEOUT_MS` | 上游超时 | `10000` |

可选：`WEIBO_COOKIE`、`ZHIHU_COOKIE`、`BILIBILI_RSSHUB_URL`（上游失败时兜底）。

**Railway 配置建议**

| 项 | 值 |
|----|-----|
| Root Directory | `server` |
| Build Command | `npm run build` |
| Start Command | `npm start` |

### 4.4 部署顺序

1. 先部署 **Railway 后端**，拿到公网 HTTPS 地址
2. 将地址写入 Vercel 的 `VITE_API_BASE_URL`，再部署 **Vercel 前端**
3. 在后端 `ALLOWED_ORIGINS` 加入 Vercel 域名
4. 浏览器访问 Vercel 首页，DevTools 确认三平台 `/api/hot/*` 200

### 4.5 海外节点风险（Q4）

Railway 默认区域可能为海外节点，访问微博/知乎/B 站上游偶发超时或空数据。若生产三平台频繁失败：

- 检查 Railway 区域与上游可达性
- 适当增大 `FETCH_TIMEOUT_MS`
- 可选配置各平台 Cookie 环境变量兜底
- 文档与页脚已声明数据延迟/非官方，请以各平台官方为准

### 4.6 根目录快捷脚本（可选）

仓库根目录 `package.json` 提供：

```bash
npm run dev:server    # 启动后端
npm run dev:client    # 启动前端
npm run build:client  # 前端构建
npm run build:server  # 后端编译
npm run start:server  # 后端生产启动（需先 build）
```

---

## 5. Day 20 部署上线实录（Vercel + Railway）

> 目标：获得公网 HTTPS 链接，他人可访问。前端托管 Vercel，后端托管 Railway，浏览器经 CORS 直连后端。

### 5.1 为部署新增的配置文件

| 文件 | 作用 |
|------|------|
| `server/railway.json` | 固定 Railway 构建/启动命令、健康检查路径 `/api/health`、失败重启策略 |
| `server/.nvmrc` + `server/package.json#engines` | 锁定 Node ≥20（本地 v24），避免平台默认版本与 TS 6 / ES2023 产物不兼容 |
| `client/vercel.json` | 指定 Vite 框架、`dist` 产物目录、SPA `rewrites`（任意路径回退 `index.html`） |
| `client/package.json#engines` | 同步锁定 Node ≥20 |

### 5.2 上线前本地验证（已通过）

```powershell
# 后端：编译 + 以 production 启动 + 健康检查
cd server; npm run build            # tsc 通过，产物 dist/index.js
$env:NODE_ENV="production"; $env:PORT="3999"; node dist/index.js
# 另开终端：Invoke-WebRequest http://localhost:3999/api/health → 200 {"status":"ok"}

# 前端：生产构建
cd client; npm run build           # tsc -b && vite build 通过，产物 dist/
```

### 5.3 部署步骤（按此顺序执行）

1. **推送代码到 GitHub**（仓库：`Ziki2026/mini-hot-hub`，分支 `master`）。
2. **后端（Railway）**：New Project → Deploy from GitHub repo → 选本仓库。
   - **Root Directory**：`server`
   - Build / Start：已由 `server/railway.json` 提供（`npm run build` / `npm start`）
   - **Variables**：`NODE_ENV=production`、`CACHE_TTL_SECONDS=600`、`FETCH_TIMEOUT_MS=10000`（`PORT` 由平台注入）
   - Settings → Networking → **Generate Domain**，记下形如 `https://xxx.up.railway.app`
   - 验证：浏览器打开 `https://xxx.up.railway.app/api/health` 应返回 `{"status":"ok"}`
3. **前端（Vercel）**：Add New Project → Import 本仓库。
   - **Root Directory**：`client`（Framework 自动识别 Vite，配置已在 `client/vercel.json`）
   - **Environment Variables**：`VITE_API_BASE_URL` = 上一步 Railway 地址（**末尾不要多余斜杠**）；可选 `VITE_GITHUB_REPO_URL`、`VITE_CACHE_TTL_MINUTES=10`、`VITE_CONTACT_EMAIL`
   - Deploy，获得 `https://xxx.vercel.app`
4. **回填 CORS**：在 Railway 的 `ALLOWED_ORIGINS` 填入 Vercel 域名（逗号分隔，可含 preview 域名），后端自动重启。
5. **串联验证**：浏览器打开 Vercel 站点 → F12 Network 确认三条 `/api/hot/:platform` 均为 **200**，三卡有真实数据。
   - `VITE_API_BASE_URL` 在**构建时**注入，改后需在 Vercel **Redeploy** 才生效。

> 提示：若手动部署遇阻，Railway 支持把 GitHub 仓库链接交给其官方 Agent 自动部署；Root Directory 仍需设为 `server`。

### 5.4 踩坑记录

| 现象 / 风险 | 原因 | 解决 |
|------|------|------|
| 本地用 `test -d` / `&&` 校验目录报 `InvalidEndOfLine` | 终端是 Windows **PowerShell**，不支持 Bash 语法 | 改用 `Test-Path`、`;` 分隔与 PowerShell 原生命令 |
| 担心平台 Node 版本过低导致 `tsc`（TS 6 / 产物 ES2023）构建失败 | Railway/Vercel 默认 Node 版本可能低于本地 v24 | 新增 `.nvmrc=22` 与 `engines.node>=20` 显式锁定 |
| 生产前端调用后端报 **CORS** | 后端 `ALLOWED_ORIGINS` 缺省仅放行 `http://localhost:5173` | 部署后必须把 Vercel 域名写入 `ALLOWED_ORIGINS` |
| 改了 `VITE_API_BASE_URL` 前端却没生效 | `VITE_*` 仅在**构建时**写入 bundle | 在 Vercel **Redeploy**；地址末尾不要带 `/` |
| Railway 海外节点访问微博/知乎/B 站偶发超时或空数据 | 上游对海外 IP 反爬 / 网络抖动 | 增大 `FETCH_TIMEOUT_MS`、配置各平台 Cookie 兜底（见 §4.5） |

### 5.5 线上链接

| 端 | 链接 |
|----|------|
| 前端（Vercel） | https://mini-hot-hub-liart.vercel.app |
| 后端 API 根（Railway） | https://mini-hot-hub-production-284f.up.railway.app |
| 后端健康检查 | https://mini-hot-hub-production-284f.up.railway.app/api/health |
| 单平台示例 | https://mini-hot-hub-production-284f.up.railway.app/api/hot/weibo |

> 部署于 2026-06-13 完成验证：前端三卡（微博/知乎/B站）均展示真实热榜，前后端经 CORS 串联成功，公网 HTTPS 可访问。
> 关键环境变量：Vercel `VITE_API_BASE_URL` = Railway API 根地址；Railway `ALLOWED_ORIGINS` = Vercel 前端域名。

---

## 数据来源说明

本项目后端通过 **Node 内置 `fetch` 请求各平台公开 JSON 接口**获取热搜数据，不解析 HTML 页面，不依赖第三方公共热榜 API。前端仅请求本服务 `/api/hot/:platform`，不直连各平台域名。

### 各平台数据获取方式

| 平台 | 主源（JSON 接口） | 备用 / 说明 | 实现文件 |
|------|-------------------|-------------|----------|
| 微博 | `GET https://weibo.com/ajax/side/hotSearch` | 先 `GET https://weibo.com/` 获取访客 Cookie；可选环境变量 `WEIBO_COOKIE` | `server/src/services/fetchers/weibo.ts` |
| 知乎 | `GET https://api.zhihu.com/topstory/hot-lists/total` | 移动端 App 接口，无需 Cookie；可选 `ZHIHU_COOKIE` | `server/src/services/fetchers/zhihu.ts` |
| B 站 | `GET https://app.bilibili.com/x/v2/search/trending/ranking` | 热搜榜（非视频排行榜 Top100）；可选 `BILIBILI_RSSHUB_URL` 走 RSSHub JSON Feed | `server/src/services/fetchers/bilibili.ts` |

各平台按平台独立缓存，key 为 `hot:weibo`、`hot:zhihu`、`hot:bilibili`。TTL 内命中缓存直接返回，**不重复请求上游**（日志可见 `[cache hit]`）。

### 更新频率（缓存 TTL）

| 项 | 说明 |
|----|------|
| 默认 TTL | **600 秒**（10 分钟） |
| 可配置 | 环境变量 `CACHE_TTL_SECONDS`，有效范围 **300～600 秒**（不足 300 按 300、超过 600 按 600） |
| 对用户呈现 | 接口字段 `updatedAt`（ISO 8601）表示该条缓存写入时间；前端展示「刚刚」或「更新于 x 分钟前」 |
| 开发强制刷新 | 非生产环境可对单平台接口加 `?refresh=1` 跳过缓存重新抓取 |

上游请求超时默认 **10 秒**，可通过 `FETCH_TIMEOUT_MS` 调整。

### 学习项目免责声明

1. **本项目为学习项目，仅供非商用**，不得用于商业运营、广告投放或任何营利性用途。
2. 数据来源于微博、知乎、B 站等平台的**公开页面/接口**，版权归各原平台所有；本项目不主张对热榜内容的任何权利。
3. 热榜数据经缓存与抓取策略处理，**可能存在延迟、缺失或与官方页面不一致**；请以各平台官方展示为准。
4. 请合理控制请求频率，勿对上游接口造成压力；接口路径与反爬策略可能随时变更，本项目不保证长期可用。
5. 本项目不收集、不存储用户个人信息；页脚合规文案与上述声明在首页固定展示。

---

## 微博真实数据接入记录（报错与解决）

接入微博真实热搜**不是一次成功**，主要踩到反爬与端口冲突两类问题，记录如下，便于日后接口变更时排查。

| 现象 / 报错 | 原因 | 解决方案 |
|------|------|----------|
| `HTTP 432`、`ok: -100`（提示需要登录） | 最初使用移动端接口 `m.weibo.cn` + 移动端 User-Agent，被反爬拦截并要求登录态 | 改用桌面端接口 `weibo.com/ajax/side/hotSearch` |
| 换接口后仍被拦截 | 该接口需要访客 Cookie 才能正常返回 | 两步走：先 `GET https://weibo.com/` 获取访客 Cookie，再携带 Cookie 请求热搜接口 |
| 端口冲突，两个后端抢占 3001 | 误启动了多个 `npm run dev` 残留进程 | `taskkill /PID <PID> /T /F` 清理后只保留单实例 |

**最终接入方式**

- 接口：`GET https://weibo.com/ajax/side/hotSearch`（桌面端，需访客 Cookie）。
- 解析字段：`data.realtime[]` 中的 `word`（标题）、`num`（热度）、`word_scheme`（用于拼接搜索链接），实现见 `server/src/services/fetchers/weibo.ts`。
- 失败降级：抓取异常时**不写缓存**，返回 `{ error: true, items: [], message }` 友好结构，前端据此展示错误态并提供「点击重试」。
- 缓存：成功结果写入进程内缓存（TTL，命中打印 `[cache hit]`），有效期内不重复打上游。

> 注：微博接口与反爬策略可能随时调整，若再次出现 `432` / 需要登录，优先检查 Cookie 获取是否失效、接口路径是否变更。

---

## 知乎真实数据接入记录（报错与解决）

接入知乎热榜同样**不是一次成功**，主要是鉴权与字段精度两类问题，记录如下。

| 现象 / 报错 | 原因 | 解决方案 |
|------|------|----------|
| 桌面接口 `www.zhihu.com/api/v3/feed/topstory/hot-lists/total` → `HTTP 401`（`AuthenticationError 101`） | 匿名访问需鉴权；首页 `GET /` 直接 `302` 跳转 `/signin`，且不下发关键的 `d_c0` 访客 Cookie，无法像微博那样靠访客 Cookie 拿数据 | 改用知乎移动端 App 接口 `api.zhihu.com/topstory/hot-lists/total`，携带 App 版 User-Agent 即可匿名返回 200 + 真实热榜 |
| 用 `target.id` 拼出的链接打不开 | `target.id` 为大整数，经 JSON 解析丢失精度（尾部被取整，如 `…7300` ≠ 真实 `…7269`） | 改为从 `target.url` 正则提取问题 id，再拼成 `https://www.zhihu.com/question/<id>` |

**最终接入方式**

- 接口：`GET https://api.zhihu.com/topstory/hot-lists/total`（移动端 App 接口，无需 Cookie；可选 `ZHIHU_COOKIE` 兜底）。
- 解析字段：`data[].target.title`（标题）、`data[].detail_text`（如「241 万热度」→ heat）、从 `data[].target.url` 提取问题 id 构造网页 URL，实现见 `server/src/services/fetchers/zhihu.ts`。
- 失败降级：与微博一致，抓取异常时不写缓存，返回 `{ error: true, items: [], message }`。
- 聚合隔离：`GET /api/hot` 对三平台**独立解析**，知乎失败时微博 / B 站仍正常返回，失败平台单独带 `error: true`。

> 注：知乎移动端接口若日后也收紧鉴权，可在 `.env` 配置 `ZHIHU_COOKIE` 兜底，或检查接口路径是否变更。

---

## 常见问题（FAQ）

### 端口被占用

启动报 `EADDRINUSE`（后端 3001），或 Vite 提示 `Port 5173 is in use, trying another one...` 自动改用 5174。

**查找并结束占用进程：**

Windows（PowerShell）：

```powershell
# 查出占用端口的 PID（以 3001 为例）
netstat -ano | findstr ":3001"
# 结束该进程
taskkill /PID <PID> /F
```

macOS / Linux：

```bash
lsof -i :3001
kill -9 <PID>
```

也可改用其它端口：

- 后端：设置环境变量 `PORT=3002` 再启动。
- 前端：`npm run dev -- --port 5174`。若前端端口变了，后端 CORS 白名单也要同步（见下一条）。

### 代理不生效 / 接口报错

典型表现：浏览器 Network 里 `/api/hot/...` 返回 **ECONNREFUSED**、404 或一直 pending，卡片进入错误态。

逐项排查：

1. **后端没启动**：最常见原因。确认终端 A 的 `npm run dev` 在运行、已输出 `Server listening on http://localhost:3001`。直接访问 http://localhost:3001/api/health 应返回 `{"status":"ok"}`。
2. **代理目标端口不匹配**：`client/vite.config.ts` 中 `server.proxy['/api'].target` 必须与后端实际端口一致（默认 `http://localhost:3001`）。若改过后端 `PORT`，这里也要改。
3. **改了配置没重启**：`vite.config.ts` 的修改需要**重启** `npm run dev` 才生效（HMR 不会重载代理配置）。
4. **前端用了绝对地址绕过代理**：开发环境应让 `VITE_API_BASE_URL` 留空，使请求走相对路径 `/api/...` 经代理；填了地址会直连后端从而触发跨域。
5. **CORS 报错（跨域）**：开发同源代理一般不触发。若前端端口非 5173，后端 `src/index.ts` 的 CORS `origin` 需加入该地址。

### 依赖安装失败 / 找不到模块

确认是在 `client/` 和 `server/` **各自目录**下执行 `npm install`（本仓库没有根级 workspace，根目录不安装依赖）。

---

## 目录结构

```
mini-hot-hub/
├── client/        # 前端（Vite + React + TS）
├── server/        # 后端（Express + TS）
├── PRD.md         # 产品需求
├── TECH_DESIGN.md # 技术设计
├── AGENTS.md      # 开发指令
└── README.md      # 本文件
```

---

## 合规声明

详见上文「[数据来源说明](#数据来源说明)」中的学习项目免责声明。首页页脚亦固定展示合规文案。
