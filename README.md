<div align="center">

# 🔥 烬火社区 · JinHuo Community

**下一代全栈社区引擎 —— 论坛、频道、实时群聊、游戏工坊、插件生态与 AI 安全防护一体化**

[![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![WebSocket](https://img.shields.io/badge/WebSocket-ws-FF6C37?logo=websocket&logoColor=white)](https://github.com/websockets/ws)
[![Node](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)

[项目简介](#-项目简介) · [规模数据](#-规模数据) · [功能模块](#-功能模块详解) · [技术栈](#-技术栈) · [系统架构](#-系统架构) · [数据模型](#-数据模型) · [快速开始](#-快速开始) · [环境变量](#-环境变量) · [部署](#-部署) · [开发规范](#-开发规范) · [文档索引](#-文档索引)

</div>

---

## 📖 项目简介

**烬火社区**是一个面向游戏玩家与创作者的全栈社区平台。它不只是一个论坛：在帖子、频道、实时群聊之上，还叠加了**游戏工坊与成绩反作弊**、**插件运行时**、**赛事引擎**、**AI 助手**、**主题商店 3.0**、**虚拟经济**与**多层次安全体系**，并以同一套账号、权限与数据模型串联起来。

项目基于 **Next.js 16 App Router** 构建，前后端同仓、同端口部署：

- 页面与 API 都跑在 Next.js（默认 `5000` 端口）
- 实时能力（群聊、在线状态、Minecraft TCP 桥接）由 `server.js` 的 Express + `ws` 提供，与 HTTP 同端口
- 数据库为 PostgreSQL，统一通过 Drizzle ORM 与 `coze-coding-dev-sdk` 访问
- 桌面端（侧边栏 + 主内容 + 右侧面板）与移动端（底部导航 + 单列）两套布局自动切换，断点 `1024px`

> 本仓库为**公开镜像版本**，所有密钥、生产域名与管理员账号均已替换为占位符。部署前请阅读 [安全与配置说明](#-安全与配置说明)。

---

## 📊 规模数据

| 指标 | 数量 | 说明 |
|------|-----:|------|
| 页面路由 | **151** | `src/app/**/page.tsx` |
| API 端点 | **423** | `src/app/api/**/route.ts` |
| 数据表 | **294** | `src/storage/database/shared/schema.ts` 中的 `pgTable` 定义 |
| UI 组件文件 | **122** | `src/components/**` |
| 核心工具模块 | **80+** | `src/lib/**` |
| 可处罚功能 | **25** | AEGIS 功能注册表（发帖、评论、AI、支付、游戏…） |
| 插件钩子 | **30+** | `plugin:beforeLoad`、`post:afterCreate` 等 |
| 主题可调参数 | **100+** | 主题商店 3.0（另有 80+ 特效、23 种动画） |
| 成长等级 | **8** | 新手村民 → 永恒之星 |
| 赛事赛制 | **4** | 单败 / 双败 / 瑞士 / 小组循环 + 淘汰 |
| 管理后台页面 | **30** | 覆盖用户、内容、游戏、AEGIS、插件、主题等 |

---

## 🧩 功能模块详解

### 1️⃣ 社区与内容

#### 论坛与帖子

- 分区 / 分类 / 话题（`topics`、`post_topics`）与标签体系
- 发帖支持 Markdown（`@uiw/react-md-editor`）、图片、视频、话题、投票、@提醒
- 评论盖楼、楼中楼、点赞、收藏、打赏（`post_tips`）、浏览量去重统计
- 精选、置顶、举报（`reports`）与社区评审团仲裁（`jurors` / `review_tasks` / `juror_assignments`）
- 帖子装扮（`user_post_skins`）、字体大小（`user_font_sizes`）、装备态（`user_equipped_*`）
- 发帖 / 编辑 / 草稿 / 分享页（`share/post/[id]`）

#### 频道（类 QQ 频道）

- 频道组（`channel_groups`）→ 频道（`channels`）→ 子频道（`sub_channels`）三级结构
- 频道成员、角色、邀请（`channel_members` / `channel_invites` / `channel_admins`）
- 频道内发帖（`channel_posts`）、评论、公告、设置（`channel_settings`）
- 频道管理页、频道创建向导、频道专业版入口

#### 频道 Pro（付费频道）

- 认证（`channel_pro_certifications`）、订阅（`channel_pro_subscriptions`）、欠费（`channel_pro_arrears`）、封禁（`channel_pro_bans`）
- 频道内看板（`boards`）、群聊（`chat`）、成员管理、商店与商品订单（`channel_products` / `channel_product_orders`）
- 频道 Pro 配置与 37 个专用 API 端点

#### 实时群聊与私信

- 公共聊天室：WebSocket 实时收发、在线用户（`online_users`）、已读状态（`chat_reads`）、定时清理
- 私信（`private_messages` + 附件）、消息通知（`notifications`）
- 浏览器端封装：`src/lib/ws-client.ts`、`chat-websocket.ts`

#### 内容频道

| 模块 | 页面 | 能力 |
|------|------|------|
| 小说 | `/novels`、`/novels/[id]`、章节阅读 / 新建 / 编辑 / 打赏 / 审核 / 管理 | 卷章结构、作者中心、打赏（`novels/[id]/tip`）、审核流 |
| 新闻 | `/news`、`/news/[id]` | 富文本资讯、管理员发布 |
| 资源区 | `/resources`、`/resources/[id]`、`/resources-doc` | 软件 / 工具资源分发与文档 |
| 短视频账号 | `/video-accounts` | B 站 / 抖音 / 快手账号绑定与徽章展示 |
| 音乐 | `/music` | 曲库（`music_tracks`）、收藏、全局播放状态、免责声明 |
| 搜索 | `/search` | 帖子 / 用户 / 游戏聚合搜索，记录检索词（`search_records`） |
| 文档中心 | `/docs` | 站内文档树（`doc_sections` / `docs` / `doc_categories`），内置论坛指南、火币、插件开发文档 |

### 2️⃣ 用户与成长体系

- **账号**：邮箱验证码注册登录（`verification_codes`）、密码登录、游客模式、登录密钥（`api_keys`）
- **第三方登录**：GitHub / QQ / 微信 OAuth，绑定邮箱（`/auth/bind-email`）、授权管理（`/settings/oauth`）
- **等级**：8 级成长体系，经验来自签到、访问、发帖、评论、获赞与连续签到奖励

| 等级 | 名称 | 所需经验 |
|-----:|------|--------:|
| 1 | 新手村民 | 0 |
| 2 | 见习冒险者 | 50 |
| 3 | 熟练工匠 | 150 |
| 4 | 资深探险家 | 350 |
| 5 | 社区长老 | 700 |
| 6 | 传奇大师 | 1200 |
| 7 | 神话缔造者 | 2000 |
| 8 | 永恒之星 | 3500 |

- **签到与积分**：每日签到（`user_sign_ins`）、积分流水（`point_histories` / `pointhistories`）、连续签到奖励
- **任务中心**：任务（`tasks`）、提交（`task_submissions`）、失败记录（`user_task_failures`）、领取奖励
- **邀请体系**：邀请码（`invitation_codes`）、绑定记录（`invitation_bind_records`）、里程碑（`invitation_milestones`）、邀请抽奖
- **勋章与身份**：管理员 / 审核员 / 技术支持 / 吉祥物等徽章，频道认证标识

### 3️⃣ 虚拟经济与商业化

| 模块 | 能力 |
|------|------|
| 烬火币 | 余额、充值（`/fire-coins/recharge`）、支付结果、扫码、转账、红包（`fire-coin-packets`）、碎片与兑换记录 |
| 商店 | 商品（`products`）、订单（`orders`）、购买记录、库存与图片键迁移 |
| 会员 / 付费墙 | 会员权益、付费购买（`paywall_purchases`） |
| 任务与广告 | 看广告领币（`video_ads` / `ad_views` / `ad_clicks` / `ad_slots`）、每日观看上限 |
| 兑换码 | 兑换码生成与核销（`redeem`、`checkin-codes`、`/redeem`） |
| 激活码 | 软件激活码体系（`activation_codes`、`app_clients`、`app_activation_logs`、HMAC 校验） |
| 打赏 / 请咖啡 | 帖子打赏、`/coffee` 请作者喝咖啡 |
| 活动玩法 | 集福卡（`fortune_cards`）、新春翻牌（`new_year_flip`）、新年图标领取、抽奖（`lottery`）、红包 |

### 4️⃣ 游戏中心与工坊

#### 玩家侧

- 游戏列表、详情、标签与评测（`game_reviews`）、评分与榜单
- 游玩页 `/games/[slug]/play`：沙箱 iframe + `jinhuo` 桥协议
- 联机房间（`game_race_rooms` / `game_race_members`）、UGC 关卡码（`game_ugc_codes`）、五子棋服务端对战
- 游戏内购与买断解锁（`game_pay`）

#### 作者侧（游戏工坊）

```
上传 zip → 安全扫描（R101–R304）→ 三档结论 → 人工审核 → 上架 / 原子替换 / 回滚
```

| 阶段 | 说明 |
|------|------|
| 安检引擎 | `src/lib/games/security-scan.ts`：规则编号 + 级别 + 文件名 + 行号四要素报告 |
| 结论分档 | `passed` 进人工审核 / `warning` 进待审并标记 / `rejected` 直接拒绝并告知原因 |
| 版本管理 | `game_versions`：上传即版本，UNIQUE(game_id, version)，审核通过原子替换 live 版本 |
| 回滚 | 目标版本须为 `archived`，回滚同时还原主表指针与包地址 |
| 存储 | 游戏包只存 S3 私有目录 `games/packages/{uid}/`，禁止落 `public/` |

**安检规则分组（节选）**

| 分组 | 规则 |
|------|------|
| 沙箱逃逸 | R204 操纵父页 / iframe 逃逸 |
| 数据外传 | R202 外域请求、R203 外域脚本、R205 Cookie 窃取、R206 `document.write`、R207 凭证外传、R208 WebSocket 外连 |
| 假游戏 | R301 未接入桥协议（缺 `jinhuo:ready` / `jinhuo:score`） |
| 资源滥用 | R103 文件数超限、R104 包体超限、R108 解压炸弹、R109 压缩比炸弹、R102 白名单外类型 |
| 代码执行 | R201 `eval` / `new Function` |
| 文件系统 | R101 路径穿越、R105 缺入口、R106 缺 `game.json`、R107 manifest 缺失 |
| 提示类 | R302 大文本跳过、R303 `setTimeout` 字符串、R304 外链资源 |

#### 成绩反作弊（裁判引擎）

`src/lib/games/referee.ts` 是成绩写入的唯一入口：

| 规则 | 校验内容 | 类型 |
|------|----------|------|
| AC01 | 会话存在 / 归属本人 / 属于本游戏 / 未过期 | 硬拒 |
| AC02 | 一次性消费，重放一律拒绝（`is_debug` 豁免） | 硬拒 |
| AC06 | 频次：60 秒 ≤ 3 次、每日 ≤ 200 次 | 硬拒 |
| AC03 | 分数增速 ≤ `maxScorePerSec` | 弹性 |
| AC04 | 自报时长与会话时长偏差 ≤ 30% + 5s | 弹性 |
| AC05 | 分数与时长不超过物理上限 | 弹性 |

- **影子模式**：`game_config.shadow_mode='true'` 时弹性规则只写标记（`game_anticheat_flags`）不拒收，默认开启，便于灰度
- **物理参数覆盖**：`game_params:{slug}` 可按游戏覆写 `maxScorePerSec` / `maxScorePerGame` / `maxDurationSec`
- **榜单**：日榜 / 周榜 / 总榜，认证档（官方游戏或服务端结算）单独标记
- **桥协议**：`jinhuo:session`（身份 + seed + 物理参数）、`jinhuo:newgame`、`jinhuo:score`（含 `durationSec`）

### 5️⃣ 赛事系统

`src/lib/tournament/engine.ts` 支持四种赛制，并可按人数自动选择：

| 赛制 | 说明 |
|------|------|
| 单败淘汰 | 非 2 的幂自动补轮空（Bye），种子优先避开首轮相遇 |
| 双败淘汰 | 胜者组 / 败者组独立维护，总决赛胜者组冠军带 1:0 优势 |
| 瑞士制 | 同积分优先配对、历史对手互斥、按积分 / 净胜分排序，固定轮次结算 |
| 小组循环 + 淘汰 | 小组内循环 → 积分 / 净胜分 / 胜负关系三级排序 → 交叉淘汰 |

- **自动赛制**：≤3 人循环、≤7 人单败、≤16 人小组淘汰、≤32 人瑞士、≤64 人双败
- **押注系统**：动态赔率（按押注池比例）与固定赔率，可配置开关、最小 / 最大押注额、锁盘时间、货币名称
- **游戏规则配置**：BO 限制、禁用物品 / 附魔、全局 BP、版本锁定、评分制等按游戏差异化
- **页面**：`/tournaments`、`/tournaments/[id]`、`/tournaments/register`，管理端赛事配置

### 6️⃣ AEGIS 安全体系

AEGIS 是贯穿全站的智能风控与处罚系统，分为**五层**：

```
① 接入层   反爬中间件 · 滑动窗口限流 · Turnstile 人机验证 · CSP
② 感知层   17 维行为特征提取（频率/内容/账号年龄/历史违规/活跃模式/IP 信誉…）
③ 决策层   三层神经网络（17 → 64 → 6）风险评估，输出 ALLOW → BAN 六档动作
④ 处置层   统一处罚引擎 enforce()，按风险等级施加功能级限制
⑤ 学习层   管理员纠正 → 反向传播更新权重 → 模型反馈闭环
```

#### 风险等级与限制时长

| 等级 | 限制时长 |
|------|---------:|
| low | 1 小时 |
| medium | 6 小时 |
| high | 24 小时 |
| critical | 168 小时（严重转人工） |

#### 25 项可处罚功能（功能注册表）

| 分类 | 功能 |
|------|------|
| 内容 | 发帖、评论、上传文件、创建频道、小说发布、游戏上架、游戏成绩 |
| 社交 | 点赞、投票、聊天室发言、打赏 |
| AI | AI 助手对话、AI 生图 |
| 交易 | 商店购买、兑换码、看广告领币、任务领奖、抽奖、赛事押注 |
| 游戏 | 游戏游玩、联机、游戏内购 |
| 其他 | OAuth 应用创建、插件上架、资源下载 |

#### 内容审核自动处罚

| 级别 | 典型内容 | 处置 |
|------|----------|------|
| mild | 广告引流、轻微辱骂 | 禁 AI 功能 1 小时 |
| moderate | AI 越狱引导、提示词注入 | 禁 AI 1h，二次 24h，三次起永久 |
| severe | 色情 / 诈骗 / 教唆 / 严重辱骂 | 禁 AI 永久 + 禁发帖评论 24h |
| critical | 暴恐 / 毒品 / 枪支 / 儿童相关 | 封号 7 天起，累犯升级至永久 |

#### 配套能力

- 设备指纹（`aegis_device_fingerprints`）、团伙识别（`aegis_gang_detections`）、水军检测（`aegis_water_army_detections`）、蜜罐（`aegis_honey_pots`）
- 行为基线（`aegis_behavior_baselines`）、延迟决策（`aegis_delayed_decisions`）、误判纠正（`aegis_correction_logs`）
- 申诉（`aegis_appeals`）、处罚记录（`/my-punishments`）、操作审计（`aegis_operation_logs`）
- **管理面板（8 页）**：总览、事件、监控、规则、处罚、黑名单、用户、系统配置

### 7️⃣ 插件生态

- **钩子系统**：30+ 钩子覆盖页面渲染、内容 CRUD、登录注册、导航与侧边栏渲染等
- **权限分级**：`read` / `write` / `moderate` / `admin` / `system`，加载时校验
- **沙箱运行时**：`src/lib/plugin-runtime.ts` 提供受控上下文——数据库查询与事务、论坛 API、模板渲染、Toast / Modal、跨插件调用、日志
- **生命周期**：`draft → pending → approved → rejected / taken_down / banned`
- **数据模型**：`plugins`、`plugin_versions`、`plugin_hooks`、`plugin_apis`、`plugin_permissions`、`plugin_purchases`、`plugin_reviews`、`plugin_logs`、`user_installed_plugins`
- **页面**：`/plugins`、`/plugins/[slug]`、`/plugins/create`、`/plugins/my`，管理端 `/admin/plugins/review`

### 8️⃣ 主题系统（主题商店 3.0）

- **颗粒化定制**：背景、配色、字体、布局、导航、按钮、卡片、输入框、悬浮按钮等全局到元素级
- **参数体系**：100+ 可调参数（颜色 / 渐变 / 图片 / 滑块 / 数值 / 枚举 / 开关 / 文本）+ 80+ 特效 + 23 种动画
- **主题商店**：浏览、详情、上传、我的主题（`theme-store-v3/*`），管理端主题编辑器
- **配套**：自定义界面配置（`docs/custom-interface.md`）、春节主题（`NEWYEAR_THEME.md`）、帖子皮肤、字体大小、ZHONGKAO 主题 Hook
- **渲染引擎**：`src/lib/theme-system/theme-engine.ts`、参数定义 `theme-params.ts`（65KB）

### 9️⃣ AI 能力

| 能力 | 说明 |
|------|------|
| 对话助手 | `/ai`，SSE 流式输出，打字机效果，带重试与心跳保活 |
| 工具调用 | 20+ 工具：查帖 / 热帖 / 帖子详情 / 论坛统计 / 用户资料 / MC Wiki / KLPBBS / MC 图标搜索 / 发帖 / 评论 / 点赞 / 生图 等 |
| 限流队列 | 全局串行，最小间隔 5s、每分钟 ≤ 5 次；生图独立队列每分钟 ≤ 3 次 |
| 记忆系统 | 上下文记忆 + 长期知识库（用户上传文档） |
| 布局修改 | AI 按指令修改页面布局元素（临时 sessionStorage / 永久 localStorage + 服务端） |
| AI 生图 | `/ai-image`，独立队列与结果展示 |
| 软件端转发 | `/api/app/ai/chat` 为 Android 客户端提供 AI 转发（App Key 鉴权） |

### 🔟 开放平台与外部集成

| 集成 | 能力 | 文档 |
|------|------|------|
| OAuth 2.0 服务端 | 第三方应用注册、授权码、Access Token、授权管理（`oauth_applications` / `oauth_*` 表） | [docs/OAUTH_SYSTEM.md](./docs/OAUTH_SYSTEM.md) |
| 开放平台 | 开发者、应用、Token、API 日志、日统计（`open_*` 表） | — |
| 移动端 / Android | 客户端登录、AI 转发、资源下载 | [ANDROID_API.md](./ANDROID_API.md)、[MOBILE_DEV_API.md](./MOBILE_DEV_API.md) |
| 软件资源分发 | 文件包模型、版本与下载统计 | [docs/software-resource-api.md](./docs/software-resource-api.md) |
| AstrBot 机器人 | 账号绑定、功能解锁、赌场 / 股市经济设计 | [docs/astrbot-api.md](./docs/astrbot-api.md) |
| Minecraft | 网页版 MC（WebSocket → TCP 桥）、模组排行榜、MC API / MCP、指令与任务 | [MC_API_DOCS.md](./MC_API_DOCS.md) |
| 渠道运营 | 抖音内嵌、春晚直播弹窗、IndexNow 提交、B 站直播状态 | [docs/douyin-embed-guide.md](./docs/douyin-embed-guide.md) |

### 1️⃣1️⃣ 管理后台（30 页）

| 分组 | 页面 |
|------|------|
| 内容 | 论坛管理、帖子审核（`moderate/posts`）、评论、公告（含编辑 / 新建）、横幅、指南页、小说审核、新闻 |
| 用户 | 用户管理、审核员、封禁用户、激活码、兑换码 |
| 游戏 | 游戏审核与版本回滚、赛事配置、UGC 资源 |
| 安全 | AEGIS 总览 / 事件 / 监控 / 规则 / 处罚 / 黑名单 / 用户 / 系统 |
| 平台 | 插件审核、主题编辑器、OAuth 应用、视频广告、软件资源、邮件、系统终端（仅超级管理员） |

> 管理端鉴权采用「`ADMIN_EMAILS` 名单 + 后端 `requireAdmin` 双重校验」，两者缺一不可。

### 1️⃣2️⃣ 数据与推荐

数据模型层已包含推荐系统相关表（`mkl_*`）：

- 用户画像、行为日志、内容特征、兴趣问卷与兴趣向量
- 推荐缓存、推荐历史、冷启动池、训练数据、用户-帖子交互
- 帖子特征向量（`post_feature_vectors`）

以及风控旁路体系（`skyeye_*`）：风险画像、行为日志、风险事件、规则、黑白名单、设备指纹与申诉。

---

## 🧱 技术栈

| 层次 | 选型 | 说明 |
|------|------|------|
| 框架 | Next.js 16（App Router） | Server Components、Route Handlers、`middleware.ts` 安全拦截 |
| 视图 | React 19 + Tailwind CSS 4 + shadcn/ui + Radix UI | Lucide 图标、`class-variance-authority`、`tailwind-merge` |
| 语言 | TypeScript 5 | 全量类型定义，`tsconfig` 路径别名 `@/*` |
| 数据 | PostgreSQL + Drizzle ORM + `coze-coding-dev-sdk` | `drizzle-kit` 迁移，294 张表 |
| 实时 | `ws` + `express-ws` | HTTP 与 WebSocket 同端口（`server.js`） |
| 认证 | `jose`（JWT）+ `bcryptjs` + OAuth 2.0 | 双鉴权：JWT + 邮箱 / 第三方绑定 |
| 存储 | S3 兼容对象存储 | 游戏包、图片、附件、资源文件 |
| 邮件 | Nodemailer | SMTP 465/587，QQ / Gmail / 163 |
| AI | OpenAI 兼容协议 + SSE | 流式对话、工具调用、生图 |
| 支付 | 易付通 V2 | RSA-SHA256 签名 / 验签、下单、查询、关闭、回调 |
| 安全 | Turnstile + 自研反爬 + CSP | 人机验证、限流、UA / 行为特征识别 |
| 构建 | Turbopack / `next build` + pnpm | 部署端 `frozen-lockfile` |

---

## 🏗️ 系统架构

### 运行时拓扑

```
┌─────────────────────────────────────────────────────────────────────┐
│                       浏览器 / Android 客户端                        │
│  论坛 · 频道 · 群聊 · 游戏 iframe · 主题商店 · AI · 管理后台          │
└──────────────┬────────────────────────────────────┬─────────────────┘
               │ HTTPS fetch                        │ WSS
┌──────────────▼──────────────────┐   ┌─────────────▼─────────────────┐
│ Next.js 16 App Router (:5000)   │   │ Express + ws (server.js)       │
│ ├─ 151 页面 / Server Components │   │ ├─ 群聊消息广播                │
│ ├─ 423 API Route Handlers       │   │ ├─ 在线用户与已读              │
│ ├─ middleware：反爬 / 限流 / 鉴权│   │ ├─ Minecraft TCP 桥接          │
│ └─ next.config：CSP / 图片域名   │   │ └─ /api/vm/net/connect 代理     │
└──────────────┬──────────────────┘   └─────────────┬─────────────────┘
               │                                    │
┌──────────────▼──────────────────┐   ┌─────────────▼─────────────────┐
│ PostgreSQL                      │   │ S3 兼容对象存储                │
│ 294 表：用户/内容/频道/游戏/     │   │ 游戏包 · 图片 · 附件 · 资源     │
│ 赛事/插件/经济/AEGIS/开放平台    │   └───────────────────────────────┘
└──────────────┬──────────────────┘
               │
┌──────────────▼─────────────────────────────────────────────────────┐
│ 外部服务                                                            │
│ LLM API · SMTP · 易付通 · GitHub/QQ/微信 OAuth · Cloudflare Turnstile │
└────────────────────────────────────────────────────────────────────┘
```

### 一次请求的典型链路

```
浏览器
  → middleware.ts         UA / sec-fetch 检测、限流、CSP
  → Route Handler         参数校验（Validator）→ JWT 解析（dual-auth）
  → AEGIS.enforce()       功能级处罚校验（25 项注册表）
  → 业务逻辑               Drizzle / getDb 查询，S3 读写
  → 响应                   { success: true, data } | { error }
```

---

## 🗄️ 数据模型

294 张表按域划分（表名为代码中的实际命名）：

| 域 | 代表表 |
|----|--------|
| 用户与认证 | `users`（业务主表）、`verification_codes`、`api_keys`、`github_oauth_sessions`、`oauth_binding_display`、`notification_settings` |
| 帖子与内容 | `posts`、`post_comments`、`post_images`、`post_videos`、`post_tips`、`post_views`、`post_topics`、`topics`、`comments`、`comment_violations` |
| 频道 | `channels`、`channel_groups`、`sub_channels`、`channel_members`、`channel_admins`、`channel_posts`、`channel_products`、`channel_pro_*` |
| 聊天与私信 | `chat_messages`、`chat_reads`、`private_messages`、`private_message_attachments`、`online_users` |
| 游戏 | `games`、`game_versions`、`game_reviews`、`game_config`、`game_race_rooms`、`game_race_members`、`game_ugc_codes` |
| 赛事 | `tournament_participants`、`tournament_betting_config` |
| AEGIS | `aegis_risk_profiles`、`aegis_behavior_logs`、`aegis_risk_events`、`aegis_risk_rules`、`aegis_user_restrictions`、`aegis_appeals`、`aegis_device_fingerprints`、`aegis_honey_pots`、`aegis_gang_detections` |
| 插件 | `plugins`、`plugin_versions`、`plugin_hooks`、`plugin_apis`、`plugin_permissions`、`plugin_logs` |
| 经济与商城 | `products`、`orders`、`rewards`、`reward_histories`、`point_histories`、`paywall_purchases`、`fire_coin_*` |
| 活动 | `user_sign_ins`、`fortune_card_*`、`new_year_flip_records`、`lottery_records`、`invitation_*` |
| 文档 | `docs`、`doc_sections`、`doc_categories` |
| 开放平台 | `open_developers`、`open_apps`、`open_tokens`、`open_api_logs`、`oauth_applications`、`oauth_access_tokens` |
| 推荐 | `mkl_user_profiles`、`mkl_user_behaviors`、`user_interest_vectors`、`post_feature_vectors`、`mkl_recommendation_cache` |

建表方式：业务代码内的 `ensure*Tables()`（如 `ensureAllTables()`、`ensureChannelProTables()`、`ensureMemoryTables()`）负责幂等初始化，配合 `src/db/migrations/*.sql` 与 `drizzle-kit`。

---

## 📂 目录结构

```
.
├── src/
│   ├── app/                        # 151 页面 + 423 API
│   │   ├── (社区) home · posts · channels · channel-pro · chat · novels · news
│   │   ├── (游戏) games · games/[slug]/play · workshop · tournaments
│   │   ├── (经济) store · fire-coins · fortune-cards · tasks · redeem · invite-activity
│   │   ├── (安全) aegis · my-punishments · moderate · admin/aegis/*
│   │   ├── (平台) plugins · theme-store-v3 · docs · resources · ai · ai-image
│   │   ├── admin/                  # 30 个管理页面
│   │   └── api/                    # 423 个 Route Handler
│   ├── components/                 # 122 个组件文件
│   │   ├── desktop/                # 桌面布局：侧边栏 / 右栏 / 粒子背景
│   │   ├── navigation/             # 移动端底部导航
│   │   ├── games/ · aegis/ · ai/ · novels/ · oauth/ · tournament/ · theme-store-v3/
│   │   └── ui/                     # shadcn/ui 基础组件
│   ├── lib/                        # 核心领域逻辑（80+ 文件）
│   │   ├── aegis/                  # 特征注册表 · 处罚引擎 · 内容审核 · 建表
│   │   ├── games/                  # 裁判 · 安检 · 物理参数 · 五子棋
│   │   ├── tournament/             # 赛制引擎
│   │   ├── theme-system/           # 主题参数 / 引擎 / 类型
│   │   ├── plugin-runtime.ts       # 插件沙箱运行时
│   │   ├── payment/ · oauth/       # 支付与第三方登录
│   │   ├── security/               # JWT · Validator · 双鉴权 · 限流 · 隐私
│   │   ├── ai/                     # 队列 · 记忆 · 布局修改
│   │   └── db-*.ts · mc-*.ts       # 领域数据访问与 MC 集成
│   ├── storage/database/shared/    # Drizzle schema（294 表）与关系
│   ├── db/                         # SQL 迁移脚本
│   └── hooks/                      # use-device · use-themes · use-guest-mode 等
├── games/                          # 官方游戏（ember-run：单文件零依赖）
├── public/                         # 静态资源、验证文件
├── scripts/                        # 诊断与数据导出（aegis-diagnose、export-db）
├── docs/                           # 19 份模块 / 接口 / 设计文档
├── .cozeproj/                      # 部署脚本、HTML 原型、E2E 探针（e2e-*.cjs）
├── server.js                       # Express + WebSocket + MC TCP 桥
├── next.config.ts                  # 图片域名、CSP、压缩
├── src/middleware.ts               # 反爬 / 限流 / 鉴权
└── .env.example                    # 全量环境变量示例
```

---

## 🚀 快速开始

### 环境要求

| 依赖 | 版本 |
|------|------|
| Node.js | 20+（推荐 22 / 24） |
| pnpm | 9+ |
| PostgreSQL | 14+（推荐 16） |
| S3 兼容存储 | 可选，用于游戏包 / 图片 |

### 本地运行

```bash
# 1. 克隆
git clone https://github.com/151shi23/jinhuo-community.git
cd jinhuo-community

# 2. 安装依赖
pnpm install

# 3. 准备环境变量
cp .env.example .env
# 至少填写 DATABASE_URL、JWT_SECRET、SMTP_*

# 4. 启动（默认 5000 端口）
pnpm dev

# 需要群聊 / 在线状态 / 网页版 MC 时：
pnpm dev:mc
```

访问 <http://localhost:5000>。首次访问可调用 `/api/ensure-all-tables` 初始化缺失的表。

### 脚本

| 命令 | 说明 |
|------|------|
| `pnpm dev` | Next.js 开发服务器（Turbopack，端口 5000） |
| `pnpm dev:mc` | `node server.js`：HTTP + WebSocket + Minecraft 桥接 |
| `pnpm build` | 生产构建 |
| `pnpm start` | 生产模式（Next.js，端口 5000） |
| `pnpm start:mc` | 生产模式（合并服务，推荐线上使用） |
| `pnpm lint` | ESLint 检查 |

---

## 🔑 环境变量

完整清单与注释见 [.env.example](./.env.example)。

### 必填

| 变量 | 说明 |
|------|------|
| `DATABASE_URL` | PostgreSQL 连接串，如 `postgresql://user:pass@host:5432/db` |
| `JWT_SECRET` | JWT 签名密钥，建议 32 字节以上随机串，泄露等于全站失守 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | 邮件服务器（QQ 邮箱：`smtp.qq.com` / `465` / `true`） |
| `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | 发件账号与授权码（QQ 邮箱填授权码，不是登录密码） |

### 站点与验证

| 变量 | 说明 |
|------|------|
| `NEXT_PUBLIC_BASE_URL` | 站点公网地址，用于分享链接、OAuth 回调 |
| `COZE_PROJECT_DOMAIN_DEFAULT` | 兼容部署平台的项目域名，缺省回退 `NEXT_PUBLIC_BASE_URL` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile 人机验证 |
| `ADMIN_EMAILS` | 管理员邮箱（逗号分隔，部分模块读取） |

### 第三方登录

| 变量 | 说明 |
|------|------|
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth |
| `QQ_APP_ID` / `QQ_APP_KEY` / `QQ_CALLBACK_URL` | QQ 互联 |
| `WECHAT_APP_ID` / `WECHAT_APP_SECRET` / `WECHAT_CALLBACK_URL` | 微信开放平台 |

### 业务能力

| 变量 | 说明 |
|------|------|
| `YIFUT_PID` / `YIFUT_PLATFORM_PUBLIC_KEY` / `YIFUT_MERCHANT_PRIVATE_KEY` / `YIFUT_NOTIFY_URL` / `YIFUT_RETURN_URL` | 易付通支付，未配置则支付模块不可用 |
| `AI_API_BASE_URL` / `AI_API_KEY` / `AI_MODEL` | OpenAI 兼容 LLM，未配置则 AI 与生图不可用 |
| `COZE_BUCKET_ENDPOINT_URL` / `COZE_BUCKET_NAME` | S3 兼容存储（游戏包、图片、附件） |
| `ACTIVATION_HMAC_KEY` | 软件激活码 HMAC 密钥 |
| `AEGIS_SECRET` / `AEGIS_INTERNAL_KEY` / `AEGIS_SYSTEM_TOKEN` | AEGIS 内部调度与签名 |
| `BOT_API_KEY` / `CHAT_CLEAR_SECRET` | 机器人接口与聊天清理鉴权 |
| `BING_WEBMASTER_API_KEY` / `MC_API_COOKIE` | IndexNow 提交、MC 数据抓取 |

---

## 🌐 部署

### 方式一：Node 自托管（推荐）

```bash
pnpm install --frozen-lockfile
pnpm build

# 通过平台环境变量或 .env.production 注入配置
pnpm start:mc        # HTTP + WebSocket 同端口（默认 5000）
```

Nginx 要点：

- 反向代理 `5000`，并透传 WebSocket：`proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";`
- 开启 HTTPS，否则 Turnstile、OAuth 回调与支付回调均不可用
- 真实 IP 还原与 Cloudflare 网段配置见 [CLOUDFLARE_FIREWALL_GUIDE.md](./CLOUDFLARE_FIREWALL_GUIDE.md)

### 方式二：Coze 平台

仓库内置 `.coze` 与 `.cozeproj/scripts/`：

| 脚本 | 作用 |
|------|------|
| `dev_build.sh` / `dev_run.sh` | 开发构建与启动 |
| `deploy_build.sh` / `deploy_run.sh` | 生产构建与启动；`deploy_run.sh` 优先加载 `.env.production`，其次 `.env`，未找到则提示在平台配置 |

在平台侧配置环境变量后即可构建部署；Node 运行时要求见 `.coze`（`nodejs-24`）。

---

## 🛠️ 开发规范

### 认证与权限

```ts
import { JWT, requireAdmin } from '@/lib/security';

const token = await JWT.sign({ userId: 123 });
const payload = await JWT.verify(token);

const result = await requireAdmin(db, request.headers.get('authorization'));
if (result.error || !result.user) {
  return NextResponse.json({ error: result.error || '需要管理员权限' }, { status: 403 });
}
```

### 输入校验与 SQL 安全

```ts
import { Validator } from '@/lib/security';

if (!Validator.isPositiveInteger(userId)) {
  return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
}
const safeId = Validator.parsePositiveInt(userId);
const safeText = Validator.sqlString(rawText);   // 字符串转义
const safeNum = Validator.sqlNumber(rawNumber);  // 数字校验
```

> `db.execute` 使用模板字符串，**禁止拼接未校验的用户输入**；字符串走 `Validator.sqlString()`，数字先用 `parseInt` 再校验。

### 响应格式

```ts
// 成功
return NextResponse.json({ success: true, data: { ... } });
// 失败
return NextResponse.json({ error: '错误信息' }, { status: 400 });
```

### 响应式约定

- `useIsDesktop()` 判定断点 `1024px`
- 移动端：底部导航 + 单列；桌面端：侧边栏 + 主内容 + 右侧面板（`2xl` 以上显示）
- 布局切换统一走 `ResponsiveLayout`

### 设计系统

| 令牌 | 值 |
|------|-----|
| 页面底色 | `#0f1117` |
| 卡片底色 | `#181b22` |
| 悬停 / 激活 | `#1a1f2b` |
| 边框 | `#23272f` |
| 主强调 | `#f59e0b`（琥珀金） |
| 成功 / 错误 | `#22c55e` / `#ef4444` |
| 正文 / 辅助 | `#e5e7eb` / `#9ca3af` |

- 圆角：卡片 `rounded-xl`、按钮 `rounded-lg`、标签 `rounded-full`
- 动效：150–200ms，入场用 opacity + translateY
- 禁止：彩虹渐变、大面积白色背景、emoji 充当功能图标

完整规范见 [DESIGN.md](./DESIGN.md) 与 [AGENTS.md](./AGENTS.md)。

---

## 🛡️ 安全与配置说明

1. **仓库已脱敏**：`.env` / `.env.production` 不在版本库；密钥、生产域名、管理员邮箱、联系方式均替换为占位符。
2. **请勿提交密钥**：`.gitignore` 忽略 `.env*`，仅保留 `.env.example`。
3. **上线前轮换**：若曾分发含真实配置的代码包，请重置 SMTP 授权码、OAuth Secret、支付私钥与 AI API Key。
4. **管理员邮箱**：默认是 `example.com` 占位符，部署前全局搜索替换；集中配置在 [`src/app/config/admin-emails.ts`](./src/app/config/admin-emails.ts)，鉴权判断分散在 20+ 路由中，建议一并核对。
5. **分层防护**：中间件反爬限流 → Turnstile → JWT 双鉴权 → AEGIS 行为风控 → 功能级处罚 → 审计日志。
6. **沙箱边界**：插件运行在受控上下文，游戏包运行在 iframe 并强制桥协议；上传包先过安检再进审核队列。

---

## 📚 文档索引

| 文档 | 内容 |
|------|------|
| [AGENTS.md](./AGENTS.md) | 开发规范（JWT / 校验 / 管理员 / SQL / 响应）、AEGIS v2、短视频绑定、AI、MC 排行、网页版 MC、资源分发、AstrBot、抽奖、赛事、插件、游戏安检与裁判、主题商店 |
| [烬火社区技术解析.md](./烬火社区技术解析.md) | 架构实践：反爬中间件、AEGIS 神经网络、插件系统、赛事引擎、SSE 流式 AI、网页版 Minecraft、设计系统 |
| [DESIGN.md](./DESIGN.md) | 深色主题设计系统：配色、文字层级、圆角阴影、动效与设计禁忌、登录页规范 |
| [NEWYEAR_THEME.md](./NEWYEAR_THEME.md) | 春节主题与新年活动视觉规范 |
| [UPDATE_ALL_PAGES_THEME.md](./UPDATE_ALL_PAGES_THEME.md) | 全站页面主题改造说明 |
| [ANDROID_API.md](./ANDROID_API.md) / [MOBILE_DEV_API.md](./MOBILE_DEV_API.md) | Android / 移动端接入 |
| [MC_API_DOCS.md](./MC_API_DOCS.md) | Minecraft 数据接口 |
| [THIRD_PARTY_LOGIN.md](./THIRD_PARTY_LOGIN.md) | 第三方登录接入 |
| [CLOUDFLARE_FIREWALL_GUIDE.md](./CLOUDFLARE_FIREWALL_GUIDE.md) | Cloudflare 防火墙、真实 IP、WAF 规则 |
| [docs/OAUTH_SYSTEM.md](./docs/OAUTH_SYSTEM.md) | OAuth 2.0 第三方授权系统开发者文档 |
| [docs/activation-api.md](./docs/activation-api.md) | 软件功能激活码系统接入（v2） |
| [docs/app-ai-api.md](./docs/app-ai-api.md) | 软件端 AI API 接入（Android） |
| [docs/astrbot-api.md](./docs/astrbot-api.md) | AstrBot 机器人联动（绑定 + 功能解锁） |
| [docs/bot-casino-design.md](./docs/bot-casino-design.md) | AstrBot 赌场 / 股市经济系统设计 |
| [docs/software-resource-api.md](./docs/software-resource-api.md) | 软件资源下载 App 端接入 |
| [docs/software-resource-server.md](./docs/software-resource-server.md) | 软件资源下载服务端设计（v3 文件包模型） |
| [docs/custom-interface.md](./docs/custom-interface.md) | 自定义界面配置 |
| [docs/SMTP_CONFIG.md](./docs/SMTP_CONFIG.md) | SMTP 邮件服务配置（QQ / Gmail / 163） |
| [docs/DEPLOY_ENV_CONFIG.md](./docs/DEPLOY_ENV_CONFIG.md) | 部署环境变量配置指南 |
| [docs/douyin-embed-guide.md](./docs/douyin-embed-guide.md) | 抖音内嵌视频配置 |
| [docs/spring-festival-live-*.md](./docs) | 春晚直播弹窗配置与测试 |
| [docs/time-api-usage.md](./docs/time-api-usage.md) | 时间 API 校准 |
| [docs/Minecraft_Wiki_数据分析.md](./docs/Minecraft_Wiki_数据分析.md) | 中文 MC Wiki API 分析 |
| [docs/网易__我的世界_开发者数据接口解析.md](./docs/网易__我的世界_开发者数据接口解析.md) | 网易 MC 开发者后台接口解析 |

---

## ❓ 常见问题

**Q：登录收不到验证码邮件？**
检查 `SMTP_*` 是否齐全；QQ 邮箱必须使用「授权码」而非登录密码。可访问 `/api/auth/check-smtp` 查看逐项配置状态。

**Q：后台进不去 / 页面空白？**
管理员邮箱仍是 `example.com` 占位符，请替换为你的真实邮箱；同时确认后端 `requireAdmin` 与前端 `ADMIN_EMAILS` 名单一致。

**Q：群聊、在线人数、网页版 MC 不工作？**
这些依赖 `server.js`，请使用 `pnpm dev:mc` / `pnpm start:mc`，并在反向代理放行 WebSocket Upgrade。

**Q：支付或 AI 功能报错？**
未配置 `YIFUT_*` 或 `AI_*` 时会主动禁用相关能力，补齐环境变量并重启即可。

**Q：游戏成绩被判作弊 / 上传被拒？**
成绩走 AC01–AC06 裁判链，可在管理端查看 `game_anticheat_flags`；上传被拒请对照安检报告四要素（规则号 / 级别 / 文件 / 行号）。

**Q：数据库表缺失？**
调用 `/api/ensure-all-tables` 幂等建表，或执行 `src/db/migrations/*.sql`。

---

## 📄 许可

本仓库暂未附带 `LICENSE` 文件，默认保留所有权利。如需二次开发、分发或商用，请先联系作者获取授权。

---

<div align="center">

**烬火不熄，创作不止。**

</div>
