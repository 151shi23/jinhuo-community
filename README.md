<div align="center">

# 🔥 烬火社区

**下一代全栈社区引擎 —— 论坛、频道、实时群聊、游戏工坊、插件生态与 AI 安全防护一体化**

[![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![WebSocket](https://img.shields.io/badge/WebSocket-ws-FF6C37?logo=websocket&logoColor=white)](https://github.com/websockets/ws)
[![Node](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)

[功能模块](#-功能模块) · [技术栈](#-技术栈) · [快速开始](#-快速开始) · [环境变量](#-环境变量) · [项目结构](#-项目结构) · [部署](#-部署) · [文档索引](#-文档索引)

</div>

---

## 📖 项目简介

烬火社区（JinHuo Community）是一个面向游戏玩家与创作者的全栈社区平台。它不只是一个论坛：在帖子、频道、实时群聊之上，还叠加了**游戏工坊与成绩反作弊**、**插件运行时**、**赛事引擎**、**AI 助手**、**虚拟经济**与**多层次安全体系**，并以同一套账号、权限与数据模型串联起来。

项目采用 Next.js 16 App Router 全栈架构，当前包含 **150+ 页面路由**与 **420+ API 端点**，同时适配桌面端（侧边栏 + 右侧面板）与移动端（底部导航 + 单列）两套布局。

> 本仓库为公开镜像版本，所有密钥、生产域名与管理员账号均已替换为占位符，详见 [安全与配置说明](#-安全与配置说明)。

---

## ✨ 功能模块

### 社区核心

| 模块 | 说明 |
|------|------|
| 论坛 | 分区 / 分类 / 标签、发帖、Markdown 编辑器、评论盖楼、点赞、收藏、精选与置顶 |
| 频道 | 类 QQ 频道的层级频道体系，支持子频道、频道管理、频道专业版 |
| 实时群聊 | 基于 WebSocket 的在线聊天、在线用户列表、消息已读与聊天记录清理 |
| 内容中心 | 新闻资讯、小说阅读（卷 / 章）、短视频账号绑定、软件资源下载 |
| 用户体系 | 邮箱验证码注册登录、密码登录、资料与等级、签到、邀请活动、禁言与处罚记录 |
| 通知与运营 | 公告弹窗、站内通知、活动中心、兑换码、分享码、红包与抽奖 |

### 游戏与赛事

| 模块 | 说明 |
|------|------|
| 游戏工坊 | 作者上传游戏包 → 安检流水线 → 人工审核 → 上架 / 版本回滚，全流程留档 |
| 游戏运行时 | 沙箱 iframe + `jinhuo` 桥协议，父页下发身份 / 随机种子 / 物理参数 |
| 成绩反作弊 | 裁判引擎 AC01–AC06：凭证三重绑定、一次性会话、频次限制、分数增速、时长一致、物理上限；支持影子模式与调试豁免 |
| 上传安检 | R101–R304 规则注册表：路径穿越、文件类型、压缩炸弹、`eval`、外域请求、沙箱逃逸、桥协议缺失等，输出 block / warn / pass 三档结论 |
| 赛事系统 | 单败淘汰、双败淘汰、瑞士轮、小组循环 + 淘汰，支持自动赛制选择、种子与轮空、动态 / 固定赔率押注 |
| 排行榜 | 日榜 / 周榜 / 总榜，认证档位标记，官方游戏与工坊游戏分档 |

### 平台能力

| 模块 | 说明 |
|------|------|
| AEGIS 安全系统 | 17 维行为特征提取 → 三层神经网络风险评估 → 强化学习反馈闭环 → 分级功能限制（低 / 中 / 高 / 严重），配套管理面板与申诉 |
| 反爬与防护 | UA 黑名单、`sec-fetch` 行为特征、滑动窗口限流、Cloudflare Turnstile 人机验证、CSP 安全响应头 |
| 插件生态 | 30+ 钩子、沙箱运行时、权限分级（read / write / moderate / admin / system）、版本管理与审核状态机 |
| AI 助手 | SSE 流式输出、20+ 工具调用（查帖 / 搜 Wiki / 发帖 / 生图等）、全局串行队列限流、AI 生图 |
| 主题系统 | 主题商店 3.0、全要素颗粒化定制（背景 / 配色 / 字体 / 布局 / 组件）、节日主题与皮肤 |
| 虚拟经济 | 烬火币、商店、会员、任务中心、签到、红包、兑换码、广告奖励 |
| 支付 | 易付通 V2（RSA-SHA256 签名 / 验签、下单、查询、关闭、异步通知） |
| MC 生态 | 网页版 Minecraft（WebSocket → TCP 桥接）、模组排行榜、MC API / MCP、AstrBot 机器人账号绑定 |
| 开放能力 | 第三方 OAuth 应用、App AI 转发接口、软件资源分发接口、Android / 移动端 API |
| 管理后台 | 用户 / 帖子 / 评论 / 订单 / 公告 / 横幅 / 任务 / 游戏审核 / AEGIS 面板 / 插件 / 主题 / 终端 |

---

## 🧱 技术栈

| 层次 | 选型 |
|------|------|
| 框架 | Next.js 16（App Router、Route Handlers、Turbopack） |
| 视图 | React 19、Tailwind CSS 4、shadcn/ui、Radix UI、Lucide 图标 |
| 语言 | TypeScript 5 |
| 数据库 | PostgreSQL + Drizzle ORM / `coze-coding-dev-sdk` 数据访问层 |
| 实时通信 | `ws` + `express-ws`（HTTP 与 WebSocket 同端口） |
| 认证 | `jose`（JWT）、`bcryptjs`、邮箱验证码、OAuth 2.0（GitHub / QQ / 微信） |
| 存储 | S3 兼容对象存储（游戏包、图片、附件） |
| 邮件 | Nodemailer（SMTP，QQ / Gmail / 163 等） |
| AI | 兼容 OpenAI 协议的外部 LLM API，SSE 流式输出 |
| 支付 | 易付通 V2（RSA-SHA256） |
| 包管理 | pnpm（部署端依赖 `pnpm-lock.yaml` frozen-lockfile） |

### 运行时架构

```
┌──────────────────────────────────────────────────────────────┐
│                        浏览器 / 移动端 App                     │
│   论坛 · 频道 · 聊天 · 游戏 iframe · 主题商店 · 管理后台         │
└───────────────┬──────────────────────────────┬───────────────┘
                │ HTTPS (fetch)                │ WSS (ws)
┌───────────────▼──────────────┐  ┌────────────▼───────────────┐
│  Next.js App Router (5000)   │  │  Express + ws (server.js)   │
│  ├─ 页面 / Server Components │  │  ├─ 群聊实时消息            │
│  ├─ /api/* Route Handlers    │  │  ├─ 在线用户                │
│  └─ middleware 反爬 / 鉴权    │  │  └─ Minecraft TCP 桥接      │
└───────────────┬──────────────┘  └────────────┬───────────────┘
                │                              │
┌───────────────▼──────────────┐  ┌────────────▼───────────────┐
│  PostgreSQL                  │  │  S3 兼容对象存储            │
│  用户 / 帖子 / 游戏 / 赛事     │  │  游戏包 / 图片 / 附件       │
│  AEGIS 事件 / 插件 / 订单      │  └────────────────────────────┘
└──────────────────────────────┘
                │
┌───────────────▼──────────────────────────────────────────────┐
│ 外部服务：LLM API · SMTP · 易付通 · GitHub/QQ/微信 OAuth · Turnstile │
└──────────────────────────────────────────────────────────────┘
```

---

## 🚀 快速开始

### 环境要求

- Node.js **20+**（推荐 22 / 24）
- pnpm **9+**
- PostgreSQL **14+**
- 可选：S3 兼容存储（游戏包与图片上传）

### 本地运行

```bash
# 1. 克隆仓库
git clone https://github.com/151shi23/jinhuo-community.git
cd jinhuo-community

# 2. 安装依赖
pnpm install

# 3. 配置环境变量
cp .env.example .env
# 按需填写 DATABASE_URL、JWT_SECRET、SMTP_* 等

# 4. 启动开发服务器（默认 5000 端口）
pnpm dev

# 5. 需要 WebSocket 群聊 / 网页版 Minecraft 时，改用合并服务
pnpm dev:mc
```

打开 <http://localhost:5000> 即可访问。

### 常用脚本

| 命令 | 说明 |
|------|------|
| `pnpm dev` | 开发模式，端口 5000 |
| `pnpm dev:mc` | 开发模式 + WebSocket / Minecraft 桥接（`server.js`） |
| `pnpm build` | 生产构建 |
| `pnpm start` | 生产模式启动 Next.js |
| `pnpm start:mc` | 生产模式启动合并服务（HTTP + WebSocket） |
| `pnpm lint` | ESLint 检查 |

---

## 🔑 环境变量

完整清单见 [.env.example](./.env.example)，核心变量如下：

| 变量 | 必填 | 说明 |
|------|:---:|------|
| `DATABASE_URL` | ✅ | PostgreSQL 连接串 |
| `JWT_SECRET` | ✅ | JWT 签名密钥，建议 32 字节以上随机串 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | ✅ | 邮件服务器（QQ 邮箱为 `smtp.qq.com:465` + `true`） |
| `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | ✅ | 发件账号与**授权码**（不是登录密码） |
| `NEXT_PUBLIC_BASE_URL` | ⬜ | 站点公网地址，用于分享链接与回调 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | ⬜ | Cloudflare Turnstile 人机验证 |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | ⬜ | GitHub OAuth 登录 |
| `QQ_APP_ID` / `QQ_APP_KEY` / `WECHAT_APP_ID` / `WECHAT_APP_SECRET` | ⬜ | QQ / 微信登录 |
| `YIFUT_PID` / `YIFUT_MERCHANT_PRIVATE_KEY` / `YIFUT_PLATFORM_PUBLIC_KEY` | ⬜ | 易付通支付（未配置则支付模块不可用） |
| `AI_API_BASE_URL` / `AI_API_KEY` / `AI_MODEL` | ⬜ | AI 助手与生图（未配置则 AI 模块不可用） |
| `COZE_BUCKET_ENDPOINT_URL` / `COZE_BUCKET_NAME` | ⬜ | S3 兼容存储（游戏包 / 图片） |
| `ADMIN_EMAILS` | ⬜ | 管理员邮箱（逗号分隔，部分模块读取） |

> ⚠️ **管理员邮箱**：源码中默认使用 `example.com` 占位符，部署前请全局搜索并替换为你的真实管理员邮箱，否则后台鉴权不会生效。集中配置见 [`src/app/config/admin-emails.ts`](./src/app/config/admin-emails.ts)。

---

## 📂 项目结构

```
.
├── src/
│   ├── app/                 # App Router：页面 + 420+ API 路由
│   │   ├── admin/           # 管理后台
│   │   ├── api/             # Route Handlers（aegis · games · ai · payment …）
│   │   ├── games/           # 游戏中心 / 工坊 / 详情 / 游玩
│   │   ├── channels/        # 频道与频道聊天
│   │   ├── novels/          # 小说阅读
│   │   ├── theme-store-v3/  # 主题商店 3.0
│   │   └── ...
│   ├── components/          # UI 组件（desktop / navigation / games / ui …）
│   ├── lib/                 # 核心逻辑
│   │   ├── aegis/           # 特征提取 · 风险引擎 · 处罚与限制
│   │   ├── games/           # 裁判引擎 · 物理参数 · 上传安检
│   │   ├── security/        # JWT · 双鉴权 · 输入校验
│   │   ├── tournament/      # 赛制引擎与押注结算
│   │   ├── payment/         # 易付通 RSA 签名与验签
│   │   ├── oauth/           # 第三方 OAuth
│   │   └── theme-system/    # 主题与皮肤
│   ├── db/ · storage/       # 数据访问与持久化模型
│   └── hooks/               # use-device 等通用 Hooks
├── games/                   # 官方内置游戏（单文件零依赖）
├── public/                  # 静态资源
├── scripts/                 # 诊断与数据导出脚本
├── docs/                    # 开发与接口文档
├── .cozeproj/               # 部署脚本、原型与 E2E 探针
├── server.js                # Express + WebSocket 合并服务
└── next.config.ts           # 图片域名、CSP 等安全响应头
```

---

## 🛡️ 安全与配置说明

- **仓库已脱敏**：`.env` / `.env.production` 不在版本库中，所有密钥、生产域名、管理员邮箱、联系方式均已替换为占位符。
- **请勿提交密钥**：`.gitignore` 已忽略 `.env*`，仅保留 `.env.example`。
- **上线前轮换密钥**：若曾将真实配置打包分发，请重新生成 SMTP 授权码、OAuth Secret、支付私钥与 AI API Key。
- **分层防护**：中间件反爬与限流 → Turnstile 人机验证 → JWT 双鉴权 → AEGIS 行为风控 → 功能级处罚。
- **数据安全**：SQL 统一走参数化 / 转义封装，插件与游戏包运行在受限沙箱中。

---

## 🌐 部署

### 方式一：Node 自托管

```bash
pnpm install --frozen-lockfile
pnpm build
# 通过环境变量或 .env.production 注入配置（该文件不会进仓库）
pnpm start:mc          # HTTP + WebSocket 同端口
```

建议使用 Nginx / Cloudflare 反向代理，并为 WebSocket 开启 Upgrade 透传。反向代理与防火墙配置可参考 [CLOUDFLARE_FIREWALL_GUIDE.md](./CLOUDFLARE_FIREWALL_GUIDE.md)。

### 方式二：Coze 部署

仓库内置 `.coze` 与 `.cozeproj/scripts/*`（`dev_build.sh` / `dev_run.sh` / `deploy_build.sh` / `deploy_run.sh`），在平台侧配置环境变量后可直接构建部署；`deploy_run.sh` 会优先加载 `.env.production`，其次 `.env`。

---

## 📚 文档索引

| 文档 | 内容 |
|------|------|
| [AGENTS.md](./AGENTS.md) | 开发规范、数据库约定、AEGIS / 抽奖 / 赛事 / 插件等模块实现细节 |
| [烬火社区技术解析.md](./烬火社区技术解析.md) | 架构实践：中间件、AEGIS、插件系统、赛事引擎、SSE、网页版 MC |
| [DESIGN.md](./DESIGN.md) | 深色主题设计系统（配色、字体、圆角、动效与禁忌） |
| [docs/](./docs) | 各业务模块接口文档（认证、激活码、AI、支付、机器人、资源分发等） |
| [ANDROID_API.md](./ANDROID_API.md) / [MOBILE_DEV_API.md](./MOBILE_DEV_API.md) | 移动端 / Android 接入 |
| [MC_API_DOCS.md](./MC_API_DOCS.md) | Minecraft 相关接口 |
| [THIRD_PARTY_LOGIN.md](./THIRD_PARTY_LOGIN.md) | 第三方登录接入 |
| [CLOUDFLARE_FIREWALL_GUIDE.md](./CLOUDFLARE_FIREWALL_GUIDE.md) | Cloudflare 防火墙与真实 IP 配置 |

---

## ❓ 常见问题

**Q：登录收不到验证码邮件？**
检查 `SMTP_*` 是否齐全，QQ 邮箱需使用「授权码」而非登录密码；可访问 `/api/auth/check-smtp` 查看配置状态。

**Q：后台进不去？**
管理员邮箱目前是 `example.com` 占位符，请按 [安全与配置说明](#-安全与配置说明) 替换。

**Q：WebSocket / 群聊不工作？**
`pnpm dev` 只启动 Next.js；实时功能需使用 `pnpm dev:mc` 或部署时的 `pnpm start:mc`。

**Q：支付 / AI 功能报错？**
对应模块未配置 `YIFUT_*` 或 `AI_*` 环境变量时会主动禁用，补齐后重启即可。

---

## 📄 许可

本仓库暂未附带 `LICENSE` 文件，默认保留所有权利。如需二次开发、分发或商用，请先联系作者获取授权。

---

<div align="center">

**烬火不熄，创作不止。**

</div>
