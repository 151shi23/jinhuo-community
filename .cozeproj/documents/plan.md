# AEGIS 反作弊系统全面重构计划

## 概述

对现有 AEGIS 智能安全系统进行现代化全面重构：**全新重建表库**（DROP 全部 13 张旧表，历史数据清零）、**建立全站功能处罚体系**（管理员可对任意单一功能下达限制处罚，覆盖发帖/评论/点赞/购买/AI助手对话等全部功能）、**重构管理员后台为多页面工作台**（拆解 2431 行单文件）、并**保证与现有论坛全功能兼容**（旧 API 端点响应结构不变，内容检测能力保留）。平台：web。

## 现状问题

| 问题 | 现状 |
|------|------|
| 表库分散 | 13 张表分散在 3 个初始化文件（init-aegis-tables / aegis-security-tables / api/lib/aegis-tables），无单一事实来源 |
| 处罚粒度粗 | 仅 6 种功能类型（upload/post/channel/like/comment/ad_reward），无法覆盖购买、AI 对话、聊天室等 |
| 处罚未落地 | AegisGuard 组件存在但业务页面未接入；业务 API 无强制校验，限制形同虚设 |
| 后台难维护 | /admin/aegis 单文件 2431 行 + 9 个 Tab，无法深度链接 |
| 鉴权散落 | ADMIN_EMAILS 在多处硬编码重复定义 |

## 技术方案

| 维度 | 选择 | 理由 |
|------|------|------|
| 框架 | Next.js 16 App Router 多页面（/admin/aegis 子路由） | 与项目栈一致，支持深度链接与独立加载 |
| 数据库 | PostgreSQL via coze-coding-dev-sdk 原生 SQL | 项目规范；所有输入经 Validator 校验 |
| 表定义 | 单一事实来源 `src/lib/aegis/tables.ts` | 消除 3 处重复初始化，启动时自动同步 |
| 处罚引擎 | `enforce(featureKey, userId)` 单一入口模式 | 业务 API 一行接入，低侵入兼容 |
| 功能注册表 | DB 表 + 代码注册表双轨 | 新增功能自动可被处罚，管理员可勾选 |
| 管理后台 | 组件化拆分，每页 <400 行 | 可维护性；复用 requireAdmin 统一鉴权 |
| 前端处罚体验 | AegisProvider 改造 + Guard 接入业务入口 | 被处罚用户在入口处直接看到限制状态与倒计时 |

## 新表库设计（全新重建）

```
aegis（新库 8 张，替代旧 13 张）
├── aegis_punishments        处罚记录（核心）
├── aegis_feature_registry   可处罚功能注册表（核心）
├── aegis_events             风险事件流
├── aegis_user_profiles      用户风险画像（风险分/信誉分/统计）
├── aegis_access_lists       黑白名单（合并原 ip_bans + blacklist + whitelist）
├── aegis_rate_limits        速率限制
├── aegis_config             系统配置 KV（规则阈值/引擎开关）
└── aegis_audit_logs         管理员操作审计
```

### 字段示例

**aegis_punishments**（统一处罚：功能限制/警告/封禁）
```
id, user_id, punishment_type(warn|restrict|ban),
feature_key(post|comment|like|purchase|ai_chat|...|'*'表示全功能),
reason, risk_level(low|medium|high|critical),
duration_hours(NULL=永久), expires_at, status(active|expired|revoked),
is_auto(系统自动|管理员手动), created_by, created_at, revoked_by, revoked_at, revoke_reason
```
> 时长粒度：duration 支持分钟/小时/天任意换算，管理员可禁任意功能 × 任意时间（30分钟级短罚到永久长罚自由组合）

**aegis_feature_registry**（全站可处罚功能）
```
feature_key, name(发帖), category(内容|交易|AI|社交|系统),
api_patterns(POST /api/posts), frontend_entry(发帖按钮), is_punishable, is_active, sort_order
```

**内置注册功能清单**（20 项，全部纳入）：
post 发帖 / comment 评论 / like 点赞 / upload 上传 / channel_create 创建频道 / ad_reward 广告奖励 / purchase 商店购买 / ai_chat AI助手对话 / ai_image AI生图 / chat_send 聊天室发言 / redeem 兑换码兑换 / tournament_bet 赛事押注 / novel_publish 小说发布 / resource_download 资源下载 / tip 打赏 / lottery 抽奖 / task_claim 任务领奖 / plugin_publish 插件上架 / poll_vote 投票 / oauth_app OAuth应用创建

## 功能模块

### 1. 表库重建（`src/lib/aegis/tables.ts`）
- `dropLegacyTables()`：DROP 全部旧 13 张表（user_feature_restrictions、aegis_learning_data、aegis_behavior_patterns、aegis_user_profiles、aegis_model_history、aegis_security_events、aegis_ip_bans、aegis_rate_limits、aegis_user_risk_cache、aegis_ddos_logs、aegis_config 等）
- `ensureAegisTables()`：建 8 张新表 + 索引 + 种子功能注册表（幂等，启动时调用）

### 2. 核心引擎（`src/lib/aegis/`）
- `feature-registry.ts`：功能清单常量 + DB 注册表同步 + 校验
- `punish.ts`：处罚核心（**自动+人工混合触发**）
  - `enforce(featureKey, userId)` → 命中处罚返回结构化 403 响应（含处罚原因/剩余时间/处罚编号），未命中返回 null
  - `addPunishment` / `revokePunishment` / `listPunishments` / `expireSweep`（惰性过期）
  - 自动触发：风险引擎判定达标即按等级自动处罚，默认时长**标准档**：low 1h / medium 6h / high 24h / critical 7天+人工复核队列（管理员可在规则页调整各档时长或关闭总开关）
  - 置信度门槛：检测结果置信度 ≥ 阈值（默认 80%，可配置）才自动执行处罚；低于阈值仅记录告警事件供管理员查看，不自动罚
  - 通知联动：处罚创建/解除时复用现有 notifications 模块发送站内通知（含处罚原因与到期时间）
  - 叠加规则：同一功能已有生效处罚时再次处罚 → 到期时间**顺延叠加**（原到期时间 + 新时长；对永久处罚叠加仍为永久）
  - 组合方式：各功能独立限制 + 「全功能」快捷项（feature_key='*'，除登录外全部禁止，与单功能项互斥）
  - 任意组合：管理员可为单个用户**勾选任意功能组合 × 任意时长**（分钟级短罚到永久长罚自由填写），处罚粒度无限制
  - 封禁联动：ban 类型对接现有 banned-users 模块 → **禁止登录**，登录页展示封禁原因与到期时间；ban 等效于全功能限制
  - ai_chat 限制粒度：完全禁止 AI 对话（查询与写操作均拦截）
- `risk-engine.ts`：整合原风险评估 + 行为特征（保留五维模型与置信度逻辑，迁移至新表）
- 风险分恢复：时间衰减（每天自动 -2 分）+ 正常贡献行为加分（发帖/评论获赞等），风险用户页可见分数变化
- `content-check.ts`：原 aegis-middleware 内容检测（AI生成/垃圾/违规）原样保留并接入新事件表
- 兼容层：`/api/aegis/*`、`/api/restrictions/*` 全部旧端点保留，响应结构不变，内部转发新引擎；`FEATURE_TYPES` 旧 6 种 key 不变并扩充新 key

### 3. 业务 API 接入（全站强制校验）
| API 路由 | feature_key |
|----------|-------------|
| POST /api/posts、/api/comments、/api/likes | post / comment / like |
| 商店购买接口（实施时定位具体 order 路由） | purchase |
| /api/ai/chat、/api/ai/image | ai_chat / ai_image |
| /api/chat/messages | chat_send |
| 兑换码 / 赛事押注 / 小说 / 资源下载等 | redeem / tournament_bet / novel_publish / resource_download |
| /api/auth/*（登录入口，对接 banned-users） | ban 封禁登录检查 |

### 4. 管理员后台多页面工作台（`src/app/admin/aegis/`）
```
/admin/aegis/layout.tsx            左侧导航工作台壳
/admin/aegis/page.tsx              仪表盘（重写）
/admin/aegis/punishments/page.tsx  处罚中心（新建，核心）
/admin/aegis/users/page.tsx        风险用户
/admin/aegis/events/page.tsx       风险事件
/admin/aegis/blacklist/page.tsx    黑白名单
/admin/aegis/rules/page.tsx        规则与阈值配置
/admin/aegis/monitor/page.tsx      自动监控中心
/admin/aegis/system/page.tsx       系统状态
components/                        每页独立子组件（10+ 文件）
```
管理员 API：`/api/admin/aegis/*` 重构为 punish CRUD / access-list / config / stats 分组，统一 `requireAdmin` 鉴权。

### 5. 前端处罚体验（`src/components/aegis/`）
- AegisProvider：批量拉取当前用户全功能限制状态（响应结构兼容）
- AegisGuard / RestrictionBanner：接入发帖、评论、购买、AI 面板、聊天室等入口；被限制功能入口**置灰可见 + 处罚原因 + 剩余时间倒计时**，点击弹窗说明（不隐藏入口，保证可发现性）
- 业务 API 返回 403 处罚结构时统一 Toast 提示
- 新增「处罚状态」页（个人中心入口）：展示当前用户全部生效处罚、原因与剩余倒计时

## 是否有原型设计

是

## 实施步骤

1. **阶段一：原型设计** — 加载 design-canvas 技能，按 web 规范设计 AEGIS 管理后台多页面工作台原型（优先：工作台布局+仪表盘、处罚中心、风险事件/黑白名单；深色琥珀主题对齐 DESIGN.md），完成后交用户验收确认，确认后进入开发
2. **重建表库** — 编写 `src/lib/aegis/tables.ts`：DROP 13 张旧表 → 创建 8 张新表 + 索引 + 功能注册表种子数据，接入启动初始化链
3. **核心引擎重构** — 实现 `feature-registry.ts` / `punish.ts`（enforce 处罚引擎）/ 迁移风险引擎与内容检测至 `src/lib/aegis/`，保持旧 API 兼容代理
4. **全站 API 接入处罚** — 在 posts/comments/likes/store/ai/chat/redeem/tournament 等业务路由头部插入 enforce 强制校验，重构 `/api/admin/aegis/*` 管理员 API 分组
5. **后台工作台骨架与核心页** — 新建 `/admin/aegis` 多页面布局（左侧导航）+ 仪表盘 + 处罚中心（创建处罚：选用户→勾选功能→时长→原因；列表/解除/筛选），删除旧 2431 行单文件
6. **后台其余页面** — 风险用户 / 风险事件 / 黑白名单 / 规则配置 / 自动监控 / 系统状态页组件化实现
7. **前端处罚体验** — 改造 AegisProvider 与 Guard 组件，接入发帖/评论/购买/AI/聊天室等业务入口的置灰+倒计时展示与 403 Toast；新增个人中心「处罚状态」页
8. **验证与交付** — test_run 全量验证（静态检查 + 全部 API 冒烟测试，覆盖率 100%）+ 日志健康检查，输出接口核对清单

## 页面规格

##### @nav(aegis-admin-sidebar)
> type: sidebar
> platform: web

- @page(/aegis-admin-dashboard) 仪表盘
- @page(/aegis-admin-punishments) 处罚中心
- @page(/aegis-admin-users) 风险用户
- @page(/aegis-admin-events) 风险事件
- @page(/aegis-admin-blacklist) 黑白名单
- @page(/aegis-admin-rules) 规则配置
- @page(/aegis-admin-monitor) 自动监控
- @page(/aegis-admin-system) 系统状态

> 实际路由为 /admin/aegis 及其子路由，原型以单级路径表达。侧边栏底部显示 AEGIS 版本徽标与引擎运行状态灯。

##### @page(/aegis-admin-dashboard) 仪表盘

**核心职责**：一屏总览安全态势，快速跳转处置。
**访问路径**：管理员后台侧边栏默认页。
**布局**：顶部 4 个统计卡（活跃处罚/今日风险事件/风险用户/拦截次数）→ 中部风险趋势图（7日事件折线）+ 风险等级分布 → 底部最新处罚列表（5 条）+ 待处理事件列表。
**列表项字段**（最新处罚）：用户 / 处罚功能 / 类型 / 剩余时间 / 操作人。
**状态**：加载态骨架屏；空态"暂无数据"。
**交互说明**

| 元素 | 动作 | 响应 | 传参 | 备注 |
|------|------|------|------|------|
| 统计卡 | 点击 | 跳转对应页面 | — | — |
| 处罚条目 | 点击"解除" | 弹 @modal(confirm-revoke) | punishment_id | 仅 status=active |
| 待处理事件 | 点击 | 跳转 @page(/aegis-admin-events) | — | 高亮该条 |
| 刷新按钮 | 点击 | 重新拉取统计 | — | — |

##### @page(/aegis-admin-punishments) 处罚中心

**核心职责**：创建、查看、解除针对单一功能的用户处罚。
**访问路径**：侧边栏"处罚中心"。
**布局**：顶部"新增处罚"主按钮 → 筛选栏（状态/功能/类型/搜索用户）→ 处罚列表表格（分页）。
**列表项字段**：ID / 用户(头像+邮箱) / 功能徽章 / 类型(警告·限制·封禁) / 原因 / 风险等级 / 时长与剩余时间 / 来源(自动·手动) / 操作人 / 状态 / 操作(解除·详情)。
**状态**：空态"暂无处罚记录"；错误态 Toast。
**弹窗 create-punishment**（新增处罚，三步表单）：
- 第一步：搜索并选择用户（邮箱/昵称模糊搜索）
- 第二步：功能多选网格（20 项功能任意勾选组合 + "全功能"快捷项，互斥）、处罚类型（警告/限制/封禁）、时长（快捷档 30分钟/1h/6h/24h/3天/7天/30天/永久 + **自定义任意时长**：分钟/小时/天三种单位自由输入）、风险等级、处罚原因（必填，附**常用原因快捷模板**一键填入：刷屏灌水/广告推销/违规内容/恶意攻击/滥用AI/其他）
- 第三步：确认摘要 → 提交后列表刷新
**弹窗 confirm-revoke**：确认解除处罚（填解除原因）。
**交互说明**

| 元素 | 动作 | 响应 | 传参 | 备注 |
|------|------|------|------|------|
| 新增处罚 | 点击 | 打开 @modal(create-punishment) | — | — |
| 功能复选项 | 点击 | 选中/取消，支持多选 | — | 全功能项互斥 |
| 时长选项 | 点击 | 选中；"自定义"展开小时数输入 | — | — |
| 处罚条目"解除" | 点击 | 打开 @modal(confirm-revoke) | punishment_id | 仅 active |
| 处罚条目"详情" | 点击 | 展开行内详情（完整原因/审计轨迹） | — | — |
| 筛选器 | 变更 | 过滤列表 | — | 状态/功能/类型/关键词 |
| 分页 | 点击 | 切换页 | — | — |

##### @page(/aegis-admin-users) 风险用户

**核心职责**：按风险分排查用户并快捷发起处罚。
**布局**：风险等级筛选 Tab（全部/严重/高危/中危/低危）→ 用户卡列表（头像/邮箱/风险分进度条/违规统计/封禁状态）→ 每卡"处罚"快捷按钮跳 @page(/aegis-admin-punishments) 预填该用户。
**列表项字段**：用户 / 风险分 / 信誉分 / 违规次数 / 警告次数 / 活跃处罚数 / 最近风险事件。
**交互说明**

| 元素 | 动作 | 响应 | 传参 | 备注 |
|------|------|------|------|------|
| 等级 Tab | 点击 | 过滤列表 | level | — |
| 用户卡"处罚" | 点击 | 跳转处罚中心并预填用户 | user_id | — |
| 用户卡 | 点击 | 展开该用户事件时间线 | — | — |

##### @page(/aegis-admin-events) 风险事件

**核心职责**：浏览与处置全部风险事件流。
**布局**：筛选栏（等级/状态/类型/时间）→ 事件列表（等级色条 + 标题 + 用户 + 分值影响 + 时间）→ 行内操作（标记已处理/升级为处罚）。
**列表项字段**：等级 / 标题 / 描述 / 用户 / 事件类型 / 分值影响 / 状态 / 时间。
**交互说明**

| 元素 | 动作 | 响应 | 传参 | 备注 |
|------|------|------|------|------|
| 事件"升级处罚" | 点击 | 打开 @modal(create-punishment) 预填用户与原因 | user_id, event_id | — |
| 事件"标记已处理" | 点击 | 更新状态 | event_id | — |
| 筛选器 | 变更 | 过滤列表 | — | — |

##### @page(/aegis-admin-blacklist) 黑白名单

**核心职责**：管理 IP/设备/用户 维度黑名单与白名单。
**布局**：Tab（黑名单/白名单）→ 添加表单（类型/目标值/原因/永久或期限）→ 列表（目标值/类型/原因/到期/操作）。
**交互说明**

| 元素 | 动作 | 响应 | 传参 | 备注 |
|------|------|------|------|------|
| 添加按钮 | 点击 | 校验后新增并刷新 | — | — |
| 条目"删除" | 点击 | @modal(confirm-delete) 确认后删除 | item_id | — |

##### @page(/aegis-admin-rules) 规则配置

**核心职责**：配置自动处罚策略与引擎开关。
**布局**：分组表单卡（自动处罚：总开关 + 各风险等级默认限制时长 low/medium/high/critical；速率限制：窗口/次数；引擎开关：自动监控/内容检测/LLM检测；功能注册表：各功能启用状态开关）。
**交互说明**

| 元素 | 动作 | 响应 | 传参 | 备注 |
|------|------|------|------|------|
| 保存配置 | 点击 | 校验后保存，Toast 成功 | — | — |
| 功能开关 | 点击 | 立即启停该功能可处罚性 | feature_key | — |

##### @page(/aegis-admin-monitor) 自动监控

**核心职责**：全自动风控引擎状态与流水线可视化。
**布局**：引擎总开关卡 → 五步流水线图（请求拦截→风险评估→置信度计算→自动决策→执行处罚，各步运行状态灯）→ 今日自动处置统计（自动限制数/拦截数/人工介入数/误报反馈）→ 自动监控日志表。
**交互说明**

| 元素 | 动作 | 响应 | 传参 | 备注 |
|------|------|------|------|------|
| 引擎总开关 | 点击 | 启停自动引擎 | — | 二次确认 |
| 日志条目 | 点击 | 展开完整决策上下文 | — | — |

##### @page(/aegis-admin-system) 系统状态

**核心职责**：表库健康与 API 健康巡检。
**布局**：表状态网格（8 张新表：存在性/行数/最近写入）→ API 健康列表（各 /api/aegis 端点探活）→ 环境信息（版本/构建）。
**交互说明**

| 元素 | 动作 | 响应 | 传参 | 备注 |
|------|------|------|------|------|
| 重新检测 | 点击 | 全量巡检刷新 | — | — |
| 表卡片 | 点击 | 展示该表索引与容量详情 | — | — |

##### @page(/my-punishments) 处罚状态（用户端）

**核心职责**：被处罚用户查看自己全部生效处罚与倒计时。
**访问路径**：个人中心「处罚状态」入口。
**布局**：生效处罚卡片列表（功能名/类型徽章/原因/剩余倒计时进度条）→ 历史处罚折叠列表。
**列表项字段**：功能 / 处罚类型 / 原因 / 生效时间 / 剩余时间 / 来源（系统自动·管理员）。
**状态**：空态"当前没有任何处罚，请遵守社区规范"。
**交互说明**

| 元素 | 动作 | 响应 | 传参 | 备注 |
|------|------|------|------|------|
| 处罚卡 | 点击 | 展开完整处罚说明 | — | — |
| 返回 | 点击 | 返回个人中心 | — | — |
