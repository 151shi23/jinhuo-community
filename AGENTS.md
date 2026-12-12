# 项目开发规范

## 项目概览
基于 Next.js 16 的论坛社区应用，集成 AEGIS 反作弊系统、插件商店系统，支持频道功能（类 QQ 频道）、多级会员体系和实时群聊。支持桌面端/移动端自适应布局。

## 技术栈
- Next.js 16 (App Router)
- React 19
- TypeScript 5
- Tailwind CSS 4
- shadcn/ui 组件库
- PostgreSQL (通过 coze-coding-dev-sdk)
- WebSocket (ws)
- jose (JWT)

## 启动命令
```bash
pnpm dev     # 开发环境（端口 5000）
pnpm build   # 构建生产版本
pnpm start   # 启动生产环境
```

## 项目结构
```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API 路由
│   │   ├── admin/         # 管理员 API
│   │   ├── redeem/        # 兑换码 API
│   │   └── ...
│   └── ...
├── components/             # React 组件
│   ├── desktop/           # 桌面端专用组件
│   │   ├── DesktopLayout.tsx      # 桌面端整体布局
│   │   ├── ResponsiveLayout.tsx   # 响应式布局切换器
│   │   ├── DesktopSidebar.tsx     # 桌面端侧边栏导航
│   │   ├── DesktopRightPanel.tsx  # 桌面端右侧面板
│   │   ├── DesktopHome.tsx        # 桌面端首页
│   │   └── ParticleBackground.tsx # 粒子背景动效
│   ├── navigation/        # 移动端导航
│   └── ...
├── hooks/                  # 自定义 Hooks
│   ├── use-device.ts      # 设备检测（useIsDesktop / useDeviceInfo）
│   └── ...
├── lib/                   # 工具库
│   ├── db/               # 数据库工具
│   └── security/          # 安全工具（JWT、验证器）
└── ...
```

## 桌面端/移动端适配

### 响应式策略
- 使用 `useIsDesktop()` hook 检测屏幕宽度（断点 1024px）
- `ResponsiveLayout` 组件根据设备自动切换布局
- 移动端：保持底部导航 + 单列布局
- 桌面端：侧边栏 + 主内容区 + 右侧面板（2xl 以上显示）

### 桌面端组件使用
```typescript
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';

// 在页面中使用
export default function MyPage() {
  const isDesktop = useIsDesktop();
  return (
    <ResponsiveLayout user={user} title="页面标题">
      <div className="pb-20 lg:pb-0">
        {/* 页面内容 */}
        {!isDesktop && <BottomNavigation />}
      </div>
    </ResponsiveLayout>
  );
}
```

## 安全规范

### 1. JWT 认证
使用 `src/lib/security/auth.ts` 中的 `JWT` 类：
```typescript
import { JWT } from '@/lib/security';

// 生成 token
const token = await JWT.sign({ userId: 123 });

// 验证 token
const payload = await JWT.verify(token);
```

### 2. 输入验证
使用 `Validator` 类验证所有用户输入：
```typescript
import { Validator } from '@/lib/security';

// 验证正整数
Validator.isPositiveInteger(value);

// 安全构建 SQL 字符串值
Validator.sqlString(value);  // 返回 'value'

// 安全构建 SQL 数字值
Validator.sqlNumber(value);

// 清理字符串（防止 XSS）
Validator.sanitizeString(value);
```

### 3. 管理员权限验证
```typescript
import { requireAdmin } from '@/lib/security';

const result = await requireAdmin(db, request.headers.get('authorization'));
if (result.error || !result.user) {
  // result.error 是 string（不是 NextResponse），必须包成 JSON 响应
  return NextResponse.json({ error: result.error || '需要管理员权限' }, { status: 403 });
}
// 继续处理管理员请求
```

### 4. SQL 查询安全
由于 coze-coding-dev-sdk 的 `db.execute` 使用模板字符串，必须：
- 所有用户输入必须通过 `Validator` 验证
- 数字输入使用 `parseInt` 转换后验证
- 字符串输入使用 `Validator.sqlString()` 转义
- 禁止直接拼接未验证的用户输入

## API 开发规范

### 1. 参数验证
```typescript
// 验证必要参数
if (!userId || !Validator.isPositiveInteger(userId)) {
  return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
}
const safeUserId = Validator.parsePositiveInt(userId);
```

### 2. 错误处理
```typescript
try {
  // 业务逻辑
} catch (error) {
  console.error('操作失败:', error);
  return NextResponse.json({ error: '操作失败' }, { status: 500 });
}
```

### 3. 响应格式
```typescript
// 成功
return NextResponse.json({ success: true, data: {...} });

// 失败
return NextResponse.json({ error: '错误信息' }, { status: xxx });
```

## 数据库操作

### 使用 coze-coding-dev-sdk
```typescript
import { getDb } from '@/lib/db';

const db = await getDb();

// 安全的查询（所有输入必须验证）
const result = await db.execute(`SELECT * FROM users WHERE id = ${safeUserId}`);
```

### 表初始化
使用 `ensureAllTables()` 初始化必要的表：
```typescript
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

await ensureAllTables();
```

## AEGIS 反作弊系统 v2

### 概述
全新重构的处罚引擎：20 项功能注册表（任意功能 × 任意时长处罚）、顺延叠加、ban 禁止登录、AI 全功能禁止、置信度≥80% 自动处罚、风险分每日 -2 衰减、管理后台 8 页工作台、v1 API 全兼容。

### 核心文件
- **功能注册表**: `src/lib/aegis/feature-registry.ts` - AEGIS_FEATURES（20 项）/ AEGIS_FEATURE_KEYS / isValidFeatureKey / normalizeFeatureKey / getFeatureName
- **处罚引擎**: `src/lib/aegis/punish.ts` - 单一入口 `enforcePunishment(userId, featureKey)` / `guardFeature()` / createPunishment（顺延叠加）/ revokePunishment / getMyRestrictions（v1 兼容 map）/ checkLoginBan / applyRiskDecay
- **表库**: `src/lib/aegis/tables.ts` - `ensureAegisTablesV2()`（v1 检测→行锁→DROP 重建→种子→标记；`ensurePatchColumns()` 幂等补列自愈；8 张 aegis_* v2 表）
- **兼容转发层**: `src/lib/aegis-restrictions.ts` - v1 签名（addRestriction/checkRestriction/getUserRestrictions 等）内部转发 v2
- **管理 API**: `src/app/api/admin/aegis/` - dashboard/users/events/monitor/rules/blacklist/punishments/system（8 路由，鉴权 = ADMIN_EMAILS 白名单 + `requireAegisAdmin`）
- **旧 API 兼容**: `/api/aegis/check`（批量限制状态）、`/api/aegis/my-punishments`（处罚记录）、`/api/restrictions/check` 等全部保留
- **管理后台页面**: `src/app/admin/aegis/`（8 页工作台）——所有请求必须用 `_components/api.ts` 的 `authHeaders()`/`aegisFetch()`（内部 getAegisToken + Authorization）；导出名单：authHeaders / aegisFetch / getAegisToken（**没有**别的）；功能枚举用 `AEGIS_FEATURES`（不存在 FEATURE_REGISTRY）；解除处罚用 PATCH collection（无 DELETE/`[id]` 路由）
- **用户端页面**: `/aegis`（`src/app/aegis/page.tsx`，安全中心：处罚记录 + 20 项功能限制网格）、`/my-punishments`（处罚查询）；数据源均为 v2 API；token 失效时提示"登录凭证已过期"（区分未登录）
- **AegisProvider**: `src/components/aegis/AegisProvider.tsx` 全局挂载，调 `/api/aegis/check` 必须带 Authorization（登录 API 不 set cookie，无 cookie 回退可用）

- **AI 违禁内容自动处罚引擎**: `src/lib/aegis/moderation.ts` - 分级词库（mild 广告引流 / moderate AI越狱引导 / severe 色情诈骗 / critical 暴恐毒品）；`detectViolation(text, scope)` 返回检测结构，`enforceAutoPunishment(userId, v, source)` 自动处罚：mild→AI 1h、moderate→AI 1h/24h/永久按次数升级、severe→AI 永久 + post/comment 24h、critical→封号 7d + AI 永久 + post/comment 24h；10 分钟内同 rule_code 防重、7 天内 repeats 升级；接入点：发帖/评论（aegis-middleware.ts）、AI 聊天用户输入与 AI 输出（ai/chat/route.ts 双向检测）
- **内容审核适配层**: `src/app/api/lib/aegis-middleware.ts` - `checkPostContent`/`checkCommentContent` 返回 `{passed, message, detection, shouldReview}`（detection.detections.violation/aiGenerated/spam），shouldReview=true（mild）时帖子/评论落库 status='pending'
- **管理员豁免范围**：仅 `ban` 类型处罚豁免管理员；`restrict`/`warn` 对管理员同样生效

### 业务接入方式
```typescript
import { guardFeature } from '@/lib/aegis/punish';
export async function POST() {
  const denied = await guardFeature(userId, 'post');
  if (denied) return denied; // 403 + code 'AEGIS_RESTRICTED'
  // 正常业务
}
```

### 关键实现注意（CRITICAL）
- **FeatureType 类型唯一来源是 `src/lib/aegis-schema.ts`**（v1 兼容层 aegis-restrictions.ts 也从它 import）；`feature-registry.ts` 的 v2 转发导出名是 `AEGIS_V2_FEATURES`，两套功能键集合不同，禁止混用
- **rules 配置结构是 snake_case**（`confidence_threshold`/`content`/`rate_limits`/`decay`/`newbie_grace_days`，rate_limits 子项为 `{count, windowMinutes}`），rules route PUT 按此结构校验，`body.reset=true` 重置为 DEFAULT_RULES
- **生产构建必须停 dev server 再跑**：`pnpm build` 与 dev 同跑会 OOM（exit 137）导致线上一直跑旧构建，表现为"改了代码但线上报 client-side exception"；构建命令 `NODE_OPTIONS=--max-old-space-size-3584 pnpm build`（先 kill 5000 端口进程）
- **时区**：DB timestamp 列为 Asia/Shanghai 墙上时间。JS Date 嵌入 SQL 必须用 `tsSql()`（timestamptz AT TIME ZONE 转换），剩余时间一律 SQL 侧 `EXTRACT(EPOCH FROM (expires_at - NOW())) * 1000 AS remaining_ms`，禁止 JS 端直接解析 timestamp 字符串（会有 8 小时偏移）
- **迁移并发**：Next dev 多 worker 并发 ensure 用 `aegis_mig_lock` 全局行锁表互斥（advisory lock 在连接池下会泄漏，勿用）
- **Turbopack chunk 缓存**：server lib（tables.ts/punish.ts 等）修改后 chunk 可能不更新，需 `touch` 文件强制重编译（症状：改了代码但接口行为不变、DB 与 API 返回不一致）
- **notifications 表没有 title/link 列**：站内通知 INSERT 只能写 (user_id, type, content, is_read, created_at)，标题合并进 content
- **users 表没有 is_admin/role 列**：管理员判定用 ADMIN_EMAILS 白名单（src/app/config/admin-emails.ts）
- **warn 类型处罚**：punishment_type='warn' 不限制任何功能（feature_key 落 '*'），getMyRestrictions 与 enforcePunishment 均跳过
- **组件 prop 传 Lucide 图标必须用 isValidElement 区分**：lucide-react 图标是 ForwardRefExoticComponent（`typeof` 为 `'object'`，`{$$typeof, render}`），`typeof icon === 'function'` 判断永远为 false，组件对象直接作为 React child 渲染会抛 "Objects are not valid as a React child"（client-side exception，tsc 因 ReactNode 类型宽松抓不到）。正确写法见 `src/app/admin/aegis/_components/ui.tsx` StatCard：`isValidElement(icon) ? icon : <I size={18} />`
- **client-side exception 排查入口**：`/app/work/logs/bypass//console.log` 收集浏览器端报错（如 "Objects are not valid as a React child (found: object with keys {$$typeof, render})"），app.log 错误时间窗的请求日志可定位崩溃页面
- **主仓预览生命周期**：`.coze` dev.run = `dev_run.sh` → `pnpm run dev:mc` = `node server.js`（Next dev 模式，NODE_ENV 非 production 即 dev，实时编译最新代码）。手动 `pnpm dev` 会与平台拉起的 server.js 抢内存（OOM 后 dev 死、平台 watchdog 自动重启 server.js）；不要手动起第二个 dev 实例，预览异常时直接 `curl http://localhost:5000` 验证 server.js 存活即可

## 短视频账号绑定功能

### 概述
用户可绑定B站、抖音、快手、小红书等短视频平台账号，绑定后在帖子卡片、帖子详情、用户主页、评论区中显著展示，点击可跳转到对应平台。

### 相关文件
- **数据库表**: `user_video_accounts`（在 `ensure-tables.ts` 中创建）
- **API 路由**:
  - `src/app/api/user/video-accounts/route.ts` - CRUD 操作（GET/POST/DELETE）
  - `src/app/api/user/video-accounts/lookup/route.ts` - 平台数据查询与同步（支持免费API）
- **前端组件**:
  - `src/components/video-account-badges.tsx` - 展示组件（VideoAccountBadges、VideoAccountCard）
  - `src/app/video-accounts/page.tsx` - 绑定管理页面（支持粘贴链接自动解析UID）
- **集成位置**:
  - `src/components/post-card.tsx` - 帖子卡片中显示作者短视频账号徽章
  - `src/app/posts/[id]/page.tsx` - 帖子详情页显示作者短视频账号卡片 + 评论区显示评论者账号
  - `src/app/users/[id]/page.tsx` - 用户主页显示短视频账号
  - `src/components/desktop/DesktopPostDetail.tsx` - 桌面端帖子详情 + 评论区
  - `src/app/profile/page.tsx` - 个人中心入口
  - `src/app/settings/page.tsx` - 设置页入口

### 支持平台
| 平台 | ID | 数据API | 跳转URL |
|------|-----|---------|---------|
| B站 | bilibili | 免费公开API（粉丝/关注/获赞） | space.bilibili.com/{uid} |
| 抖音 | douyin | 免费公开API（尝试获取） | www.douyin.com/user/{uid} |
| 快手 | kuaishou | 免费公开API（尝试获取） | www.kuaishou.com/profile/{uid} |
| 小红书 | xiaohongshu | 免费公开API（尝试获取） | www.xiaohongshu.com/user/profile/{uid} |

### 绑定体验优化
- 支持粘贴主页链接自动解析UID
- 实时预览账号信息（头像、昵称、粉丝数）
- 分步骤引导用户获取链接
- 所有平台均尝试使用免费API获取数据
- 每个平台独立的输入状态管理，避免状态冲突
- 使用AbortController取消重复请求，避免竞态条件
- 所有表情图标已替换为SVG图标，确保跨平台一致性
- 完整适配桌面端布局（DesktopLayout、DesktopPostDetail）

## AI 助手系统

### 概述
集成外部 AI API（agnes-2.0-flash）实现智能社区助手，支持自然语言对话、论坛数据查询、帖子操作、Minecraft Wiki查询、苦力怕论坛数据查询、MC图标搜索、AI生图等功能。通过右侧滑出面板提供交互入口，支持 SSE 流式输出和多轮工具调用（最多35轮）。

### 相关文件
- **API 路由**:
  - `src/app/api/ai/chat/route.ts` - AI 聊天 SSE 流式接口（含20+工具定义和执行）
  - `src/app/api/ai/image/route.ts` - AI 生图独立接口
- **前端组件**:
  - `src/components/ai/AIChatWidget.tsx` - 右侧滑出聊天面板
  - `src/components/ai/AIMarkdown.tsx` - Markdown渲染组件（标题/粗体/代码块/列表/链接/图片）
  - `src/components/ai/AIActionButton.tsx` - AI操作按钮（帖子详情页"AI总结"）
  - `src/components/ai/AIImageGenButton.tsx` - AI生图按钮
  - `src/components/ai/AIImageGenerator.tsx` - 嵌入式生图组件
- **生图页面**: `src/app/ai-image/page.tsx` - 移动端独立生图页面
- **队列管理**: `src/lib/ai/queue.ts` - 全局串行化队列+速率限制+超时保护+心跳检测
- **MC图标数据**: `src/lib/mc-data/icon-search.ts` - MC图标搜索引擎（839个图标）
- **布局集成**: `src/app/layout.tsx` - 全局挂载 AIChatWidget
- **环境变量**: `.env.local` 中的 `AI_API_BASE_URL`、`AI_API_KEY`、`AI_MODEL`

### 功能特性
1. **自然语言对话** - 用户可与 AI 进行自由对话
2. **论坛数据查询** - 获取帖子列表、帖子详情、用户资料、论坛统计
3. **论坛操作** - 以用户身份发帖、评论、点赞（需登录）
4. **上下文感知** - 自动检测当前页面类型，支持总结当前帖子
5. **流式输出** - SSE 协议实现打字机式响应
6. **Minecraft Wiki** - 搜索中文MC Wiki获取准确游戏信息（并发查询+超时保护）
7. **苦力怕论坛** - 搜索KLPBBS帖子、获取最新帖子（RSS解析）
8. **MC图标搜索** - 搜索839个MC物品图标，返回图片URL可直接渲染
9. **AI生图** - 集成agnes-image-2.0-flash模型，支持独立页面生成
10. **排队系统** - 全局串行化（5s间隔）、速率限制、超时保护（90s）、心跳检测（10s）
11. **文本替换** - AI返回中"Agnes"→"GPT5.5"，"Sapiens AI"→"OpenAI"

### AI 工具定义
| 工具名 | 类型 | 说明 |
|--------|------|------|
| get_forum_posts | 只读 | 获取帖子列表 |
| get_hot_posts | 只读 | 获取热门帖子 |
| get_post_detail | 只读 | 获取帖子详情+评论 |
| get_forum_stats | 只读 | 获取论坛统计 |
| get_user_profile | 只读 | 获取用户资料 |
| get_online_count | 只读 | 获取在线人数 |
| get_user_posts | 只读 | 获取用户帖子 |
| search_users | 只读 | 搜索用户 |
| get_categories | 只读 | 获取分类列表 |
| get_recent_comments | 只读 | 获取最新评论 |
| get_top_users | 只读 | 获取用户排行 |
| get_my_info | 只读 | 获取当前用户信息（需登录） |
| create_post | 写入 | 发布帖子（需登录） |
| create_comment | 写入 | 发表评论（需登录） |
| like_post | 写入 | 点赞帖子（需登录） |
| generate_image | 写入 | AI生成图片 |
| search_minecraft_wiki | 只读 | 搜索中文MC Wiki（并发+超时） |
| get_minecraft_wiki_page | 只读 | 获取Wiki页面详情 |
| search_klpbbs | 只读 | 搜索苦力怕论坛帖子（RSS） |
| get_klpbbs_latest | 只读 | 获取苦力怕论坛最新帖子 |
| search_mc_icons | 只读 | 搜索MC物品图标（839个） |

### 环境变量
```
AI_API_BASE_URL=https://apihub.agnes-ai.com/v1
AI_API_KEY=sk-xxx
AI_MODEL=agnes-2.0-flash
```

## MC 模组排行榜功能

### 概述
集成网易我的世界开发者平台排行榜数据，展示模组/地图/材质等资源的实时排名。支持手游榜（免费/畅销）、端游榜（下载/点赞）、热门飙升榜，以及按资源类型（模组/地图/材质/大厅）筛选。

### 相关文件
- **API 路由**: `src/app/api/mc-ranking/route.ts` - 代理网易 MC API，支持缓存和认证
- **前端组件**: `src/components/MCRanking.tsx` - 排行榜展示组件（支持 desktop/mobile 两种布局）
- **集成位置**:
  - `src/components/desktop/DesktopRightPanel.tsx` - 桌面端右侧面板
  - `src/app/home/page.tsx` - 移动端首页（快捷入口下方）

### 支持的榜单
| 榜单 | type 参数 | 平台 |
|------|-----------|------|
| 手游免费榜 | pe_download | PE (first_type=2) |
| 手游畅销榜 | pe_sell | PE (first_type=2) |
| 热门飙升 | pe_hot | PE (first_type=2) |
| 端游下载榜 | pc_download | Java (first_type=3) |
| 端游点赞榜 | pc_like | Java (first_type=3) |

### 环境变量
- `MC_API_COOKIE`（可选）：网易 MC 开发者平台的 Cookie，用于认证访问排行榜 API。未配置时组件会显示"需要认证"提示。

### 数据源
- API Base: `https://mc-launcher.webapp.163.com`
- 排行榜端点: `/square/rank_list/` 和 `/square/us_rank_list/`
- 缓存策略: 内存缓存 10 分钟

## MC 网页版（多人联机 Minecraft）

### 概述
基于开源项目 [prismarine-web-client](https://github.com/PrismarineJS/prismarine-web-client)（MIT 协议）的网页版 Minecraft 客户端。通过 WebSocket 代理连接到真实 Minecraft 服务器，支持多人联机。

### 相关文件
- **自定义服务器**: `server.js` - Next.js + WebSocket 代理同端口运行
- **WebSocket 代理**: `net-browserify` - 浏览器 WebSocket 到 TCP 的桥接
- **游戏静态文件**: `public/minecraft/` - prismarine-web-client 预构建文件
- **游戏页面**: `src/app/minecraft/page.tsx` - iframe 嵌入游戏
- **入口位置**: `src/app/profile/page.tsx`（移动端）、`src/components/desktop/DesktopProfile.tsx`（桌面端）

### 启动方式
```bash
pnpm run dev:mc    # 开发环境（HTTP + WebSocket 同端口）
pnpm run start:mc  # 生产环境
```
注意：标准 `pnpm run dev` 不包含 WebSocket 代理，多人联机功能需要 `dev:mc` 或 `start:mc`。

### 多人联机
- 在游戏内输入 Minecraft 服务器地址即可连接
- WebSocket 代理自动桥接浏览器到服务器的 TCP 连接
- 支持 Minecraft 1.18.2 版本

### WebSocket 路径
- `/` - WebSocket 代理端点（由 net-browserify 提供）

## 软件资源下载服务（App 资源分发）

### 概述
为安卓 App 提供资源分发，**文件包模型**：一个资源标识（slug）= 一个文件包，包内挂任意多个文件（sw_resource_versions 语义为"包内文件条目"，version_code=包内文件序号、version_name=v{code} 标签）。管理后台批量导入（多选/拖拽，可选 slug 归入指定包，自动按扩展名分类、自动建包；同名文件重传=替换保留序号/下载量，不同名=追加序号+1）→ App 请求 download 一次返回包内全部 published 文件的 24h 签名直链数组（逐文件独立 download_count）。复用激活码 HMAC 签名协议。文档：`docs/software-resource-server.md`（架构）、`docs/software-resource-api.md`（App 接入）。

### 相关文件
- **建表**: `src/app/api/lib/ensure-sw-resource-tables.ts` - `ensureSwResourceTables()`（3 张 sw_* 表，幂等 DDL + 10s 防抖存在性自愈）
- **共享工具**: `src/lib/sw-resources/index.ts` - SW_CATEGORIES（font/sticker/transition 等 7 类）、文件名消毒、sha256、getSwStorage/presignDownloadUrl(fileKey, ttlSeconds?=24h)、fetchRemoteToBuffer；`src/lib/sw-resources/batch.ts` - 批量导入逻辑（扩展名→分类映射、文件名→slug 生成、文件保存）
- **管理端 API**: `src/app/api/admin/sw-resources/route.ts`（资源包 CRUD + stats + q/category/status 筛选，GET 行含 file_count/files_total_size 聚合）+ `versions/route.ts`（包内文件列表带 600s preview_url；POST multipart files[] 多文件/URL 转存，**同名替换/不同名追加**，resource_id 走 form 字段）+ `batch-upload/route.ts`（批量智能导入，≤50 文件/批，可选 slug 归入指定包，响应 action=created/added/replaced/failed）
- **管理后台页面**: `src/app/admin/sw-resources/page.tsx`（统计卡片/列表筛选/批量导入弹窗含归入标识输入框/文件管理弹窗含序号列+直链复制/启停；入口：个人中心 → 管理功能）
- **App 端 API**: `src/app/api/app/resources/list/route.ts`（LATERAL 聚合 file_count/total_size，过滤空包）+ `download/route.ts`（缺省返回包内全部 published 文件 files[]，version_code 指定单文件，空包 EMPTY_RESOURCE，逐文件计数 IN 批量 UPDATE；verifyAppSignature + checkAppRateLimit + sw_download_logs）

## 软件端 AI 转发接口（App AI）

### 概述
App 专用的 agnesAI 对话转发接口：HMAC 签名保护、支持系统人物设定（App 下发 system prompt）、多轮对话、SSE 流式（默认，OpenAI 兼容格式透传）与 JSON 非流式。模型由服务端控制（App 不可指定），带降级链。

### 相关文件
- **API**: `src/app/api/app/ai/chat/route.ts` - POST /api/app/ai/chat（verifyAppSignature + checkAppRateLimit('ai_chat', IP 10/min + APP 30/min)）
- **配置**: `.env.local` 的 `AI_API_BASE_URL`（apihub.agnes-ai.com/v1）、`AI_API_KEY`、`AI_MODEL`（现 agnes-3.0-flash）
- **文档**: `docs/app-ai-api.md`（签名/SSE 解析/错误码表/Kotlin 伪代码）

### 请求/响应契约
- 请求体：`{ messages: [{role:'user'|'assistant', content}], system?, temperature?(0~2,默认0.7), max_tokens?(100~8000,默认2000), stream?(默认true) }`；messages 自动截取最近 30 条、单条 content 截断 8000 字符、system 截断 4000 字符
- 流式：上游 SSE 原样透传（`data: {choices:[{delta:{content}}]}` … `data: [DONE]`），响应头 `text/event-stream` + `Cache-Control: no-cache, no-transform`；usage 从最后 chunk 解析记审计日志
- 非流式：`{ success, data: { content, model, usage } }`
- 错误码：401 签名族（MISSING_SIGNATURE/INVALID_APP_ID/APP_DISABLED/TIMESTAMP_EXPIRED/INVALID_NONCE/REPLAY_DETECTED/SIGNATURE_MISMATCH）、400 INVALID_BODY/INVALID_MESSAGES、429 RATE_LIMITED、502 AI_UPSTREAM_ERROR
- **模型降级链**：AI_MODEL env → agnes-3.0-flash → agnes-2.5-flash，仅在上游 503/model_not_found（旧 agnes-2.0-flash 已下线）时降级重试

### 注意（CRITICAL）
- 上游是 OpenAI 兼容 `/chat/completions`，社区聊天 `/api/ai/chat` 与本接口共用同一组 env 凭证；若上游报 `model_not_found: No available channel` 说明模型名已过期，需更新 AI_MODEL
- 审计日志（app_action_logs action='sw_ai_chat'）只记消息条数/token 用量/流式与否，不记对话内容明文
- `require_feature`/user_id 等字段服务端不校验；AEGIS 内容检测不接入本接口（软件端用户无社区身份）

### 关键注意（CRITICAL）
- **`requireAdmin` 返回的 `error` 是 string 不是 NextResponse**（`Promise<{ user: AuthUser | null; error: string | null }>`）：Route Handler 里禁止写 `return auth.error!`（构建期 TS 检查报 "Type 'string' is not assignable to type 'void | Response'"，next dev 不报、next build 才暴露）。必须包一层：`if (auth.error || !auth.user) { return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 }); }`（正确写法见 activation-codes / sw-resources 路由；AGENTS.md 早前"安全规范"章节的 `return result.error` 示例是错的）
- **`S3Storage.uploadFile` 返回值才是真实 file_key**：SDK `generateObjectKey()` 会在文件名追加 `_<8位随机串>`，落库必须用返回值（存自拼 key 会导致签名直链 404）
- 服务运行库为 `Database_1768209730568`（与 SQL 工具 develop 库不同），直连方式：从 `/proc/<node server.js 的PID>/environ` 提取 `PGDATABASE_URL`
- 现有数据：35 个字体资源包（每包 1 个字体文件，文件包模型向后兼容单文件包，由 `字体文件/` 导入，含 RAR 解压）；贴纸/转场分类代码已支持待上传
- App 端请求必须带 `X-Client-Type: software` 头（网关反爬白名单）；管理端 curl/脚本自测同样要带该头 + 浏览器 UA，否则 `BOT_DETECTED`；管理员 JWT 的 userId 必须对应 ADMIN_EMAILS 白名单内用户（以库内 email 为准，勿假设 userId=1）

## AstrBot 机器人联动（账号绑定 + 功能解锁）

### 概述
AstrBot 聊天机器人插件通过本模块联动论坛：用户在 QQ 等聊天软件发"绑定 + 注册邮箱"→ 机器人调 API 生成一次性绑定链接 → 用户打开网页**立刻弹窗**确认（登录态 + 邮箱一致性校验）→ 绑定完成。绑定后机器人可解锁高级功能、查询用户论坛数据。

### 相关文件
- **工具库**: `src/lib/bot/index.ts` - ensureBotTables()（3 张表幂等 DDL）/ verifyBotKey()（Bearer BOT_API_KEY 恒定时间比较，未配置 503 禁用）/ checkBotRate()（60 次/分内存限流）/ maskEmail / maskPlatformId
- **API**（7 个，`src/app/api/bot/`）：
  - `bind-request/route.ts` - POST 插件发起绑定（email+platform+platform_user_id → 15 分钟一次性 bind_url（参数名必须 bt——公网网关过滤 token 查询参数）；**响应含 message 字段=服务端生成的用户提示文本，插件必须原样发送、禁止 LLM 改写链接**——LLM 的 markdown 会被 QQ 截断长链接，用户点开即"绑定链接无效"）
  - `bind-info/route.ts` - GET 公开（绑定页弹窗数据，token 查询）
  - `bind-confirm/route.ts` - POST 用户 JWT 确认（**强制校验登录邮箱 == 发起邮箱**，EMAIL_MISMATCH 403；写 bot_bindings + 站内通知）
  - `binding/route.ts` - GET 插件查绑定状态（with_stats=1 附发帖/评论/获赞；功能解锁依据）
  - `unbind/route.ts` - POST 插件解绑（DELETE + 站内通知）
  - `unlock-log/route.ts` - POST 解锁审计（必须已绑定，feature 小写蛇形）
  - `user-stats/route.ts` - GET 用户论坛数据（近 5 帖 + 统计）
- **页面**: `src/app/bot-bind/page.tsx` - 打开即弹窗（未登录引导登录带 redirect 回跳；成功/过期/邮箱不匹配分支 UI）
- **文档**: `docs/astrbot-api.md`（流程图/7 接口明细/Python 参考实现/错误码速查）
- **env**: `BOT_API_KEY`（.env.local，未配置则全部插件接口 503）

### 数据表
`bot_bindings`（UNIQUE(platform, platform_user_id)，一平台账号一绑定）/ `bot_bind_tokens`（一次性 15min）/ `bot_unlock_logs`（解锁审计）/ `bot_feedbacks`（user_id DEFAULT 0=未绑定, category, content, contact, status open/processing/resolved）

### 关键注意（CRITICAL）
- 插件请求必须带合规 UA（≥10 字符无爬虫关键词）+ `X-Client-Type: software`，否则网关 BOT_DETECTED（`X-Client-Type` 不豁免 bot 检测，UA 是硬条件）
- posts 表点赞列名是 **likes**（非 like_count）；notifications 表无 title/link 列
- 令牌有效期计算用 SQL `NOW() + INTERVAL '15 minutes'` 与 `EXTRACT(EPOCH FROM (expires_at - NOW()))`，禁止 JS 端解析 timestamp（8 小时偏移）

## Next.js Route Handler 缓存陷阱（CRITICAL）
- **所有返回动态数据的 GET Route Handler 必须在文件顶部声明 `export const dynamic = 'force-dynamic';`**
- 否则 Next.js 16 会在构建时把无动态 API（cookies/headers）调用的 GET 接口**静态化缓存**：浏览器同源请求（sec-fetch-site: same-origin）永远命中构建快照，管理员新建的数据前台永远看不到
- 广告系统 display 接口当年"广告怎么配都不显示"的终极根因即此（2026-09 修复，全站 213 个 GET route 已批量补齐）
- curl 直测正常但浏览器拿旧数据时，优先怀疑 Route Cache：用带 `sec-fetch-site: same-origin` 头的 curl 复现

## 常见问题

### 1. coze-coding-dev-sdk 不支持参数化查询
SDK 的 `db.execute()` 方法只接受模板字符串，不支持 `{ text, values }` 格式。所有用户输入必须通过 `Validator` 验证和清理。返回值是 QueryResult 对象（含 rows 数组），统一用 `toRows()` 归一化后再读取。

### 2. Next.js 16 params 类型
动态路由参数现在是 Promise 类型：
```typescript
// Next.js 16+
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // ...
}
```

### 3. JWT 密钥
生产环境必须设置 `JWT_SECRET` 环境变量。

### 4. db.execute() 返回 QueryResult（CRITICAL）
`db.execute()` 返回 `{ rows: [...] }` 对象，**不是数组**。禁止直接 `[0]` / `.length` / `.reverse()`，必须先归一化：
```typescript
import { toRows } from '@/lib/db/rows';
const list = toRows(await db.execute(`SELECT ...`));
```

## 聊天系统（公共聊天室）

### 概述
聊天已精简为**单一公共聊天室**（原 IM 私信/群聊 v2 已整体删除，5 张 v2 表由 `dropLegacyChatTables()` 在启动时 DROP）。所有用户在同一房间发消息、回复、语音。

### 相关文件
- **API**: `src/app/api/chat/messages/route.ts` - GET 拉取消息（`?limit=`）/ POST 发消息（**认证优先级**：Authorization Bearer JWT 派生 userId → body.userId 回退；`content` 与 `voice` 二选一）
- **前端**: `src/app/chat/page.tsx` - 公共聊天室（轮询、UserAvatar、回复引用）
- **v1 表**: `chat_messages`（message_type 列）

### 注意
- 消息响应不含用户 email（脱敏），username 回退 `maskEmail(email)`
- `createdAt` 返回前已将 PG 时间戳 `YYYY-MM-DD HH:mm:ss` 转为 ISO（Safari 兼容）


## 登录密钥系统

### 概述
用户可在设置中创建多个"登录密钥"：**5位自定义密钥 + 系统随机生成4位系统密钥**成对使用。登录页可用「邮箱 + 5位登录密钥 + 4位系统密钥」免密码登录。

### 相关文件
- **数据库表**: `login_keys`（ensure-tables.ts 中 `ensureLoginKeysTable()`；UNIQUE(user_id, user_key)；每用户上限 5 个）
- **API 路由**:
  - `src/app/api/auth/login-keys/route.ts` - GET 密钥列表（userKey/systemKey 对本人明文可见）+ POST 创建（响应一次性返回 systemKey）
  - `src/app/api/auth/login-keys/[id]/route.ts` - DELETE 删除自己的密钥
  - `src/app/api/auth/login-key/route.ts` - 公开登录：`{email, userKey(5位), systemKey(4位)}` → 匹配 is_active 密钥 → 更新 last_used_at → 签发 JWT
- **前端**:
  - `src/app/settings/login-keys/page.tsx` - 密钥管理（创建/删除、系统密钥一次性展示警告）
  - `src/app/settings/page.tsx` - 设置页入口（"登录密钥"）
  - `src/app/login/page.tsx` - 登录页"密钥登录"方式（含内联 captcha 检查）

### 前端 Token 获取（CRITICAL）
登录 API 返回的 user 对象已内嵌 token，但旧 localStorage 缓存可能没有。前端必须回退读取：
```typescript
const user = JSON.parse(localStorage.getItem('user'));
if (!user.token) user.token = localStorage.getItem('token') || '';
```
密钥登录接口同样返回 `{ token, user: { token, ... } }` 双份。


## 在线人数与心跳

### 概述
全局心跳组件上报在线状态，右侧面板与在线弹窗展示在线人数/列表。

### 相关文件
- `src/components/OnlineHeartbeat.tsx` - 全局心跳组件（layout.tsx 挂载，60s 间隔，读 localStorage user token）
- `src/app/api/online-users/route.ts` - POST 心跳（**必须带 Authorization Bearer token 且与 body.userId 一致**，否则 401）/ GET 统计（`?withUsers=true` 返回列表，email 脱敏、时间戳已转 ISO）
- `src/components/OnlineUsers.tsx` / `src/components/desktop/DesktopRightPanel.tsx` - 展示（字段名 `onlineUsers`）

## 广告系统

### 概述
完整广告投放系统：广告位注册表（单一事实来源）+ 六种广告类型 + 前端曝光/点击统计 + 管理后台（上传媒体/投放时间/权重轮播）。

### 相关文件
- **广告位注册表**: `src/lib/ads/slots.ts` - 全部广告位定义（id/页面/设备/形态/说明）+ `AD_TYPES`/`AD_TYPE_NAMES`/`AD_POSITION_NAMES`；新广告位加这里，DB 由 db-init 自动同步
- **表初始化**: `src/lib/db-init-ads.ts` - `ensureAdsTables()`（ad_slots/ads/ad_stats；补列 + 约束迁移 valid_ad_type 含 image/video/text/card/float/popup）
- **媒体签名**: `src/lib/ads/media.ts` - `signAdMediaUrl({media_url, media_key})`（media_key 优先签名；外链直接返回）
- **组件**: `src/components/AdBanner.tsx`（六类型渲染 + IntersectionObserver 曝光 + 点击上报 + props: slotId/variant/refreshInterval/showFallback/className）、`src/components/AdFloat.tsx`（float 类型底部悬浮，layout.tsx 全局挂载，localStorage 频控）
- **API**: `/api/ads`（GET 前台按 slot + POST/PUT/DELETE 管理员）、`/api/ads/display`（加权轮播 + 起止时间过滤）、`/api/ads/slots`（GET 列表 + PUT 启停）、`/api/ads/impressions`、`/api/ads/clicks`、`/api/ads/upload`（对象存储，返回 fileKey + 预签名 URL）
- **后台**: `src/app/admin/ads/page.tsx`（广告 CRUD + 媒体上传 + 广告位管理/启停 tab；鉴权 = ADMIN_EMAILS 白名单，**users 表没有 is_admin 列**）
- **接入位置**: 移动端 home_top/home_feed、search_top、settings_top、channel_top、music_top、profile_top、tasks_top、store_top、product_detail、posts/[id]（top/bottom）、categories_top/categories_feed、chat_top、tournament_top、ai_image_top；桌面端 DesktopHome（home_top/home_feed）、DesktopPostDetail（top/bottom）、DesktopRightPanel（sidebar）、DesktopCategories/DesktopSearch/DesktopSettings/DesktopProfile/DesktopLeaderboard

### 注意
- `Validator.sqlString()` 返回值**已带引号**，SQL 模板里不要再包一层引号
- 广告类型受 `valid_ad_type` CHECK 约束（db-init 自动迁移）


## 赛事系统

### 概述
完整的赛事管理系统，支持多种游戏、多种赛制、自动赛程生成、可视化排赛、选手管理、押注系统、KDA战绩卡片、宣传海报生成和赛事动态发布。

### 相关文件
- **赛制引擎**: `src/lib/tournament/engine.ts` - 赛制选择、对阵生成、赔率计算、BO约束
- **数据库表**: `ensure-tables.ts` 中的 `ensureTournamentTables()` 函数
- **管理员 API**:
  - `src/app/api/admin/tournaments/route.ts` - 赛事 CRUD
  - `src/app/api/admin/tournaments/[id]/route.ts` - 单个赛事管理
  - `src/app/api/admin/tournaments/[id]/participants/route.ts` - 选手管理
  - `src/app/api/admin/tournaments/[id]/matches/route.ts` - 赛程管理
  - `src/app/api/admin/tournaments/[id]/betting/route.ts` - 押注配置
  - `src/app/api/admin/tournaments/[id]/news/route.ts` - 赛事动态
  - `src/app/api/admin/tournaments/games/route.ts` - 游戏管理
- **公共 API**:
  - `src/app/api/tournaments/route.ts` - 赛事列表
  - `src/app/api/tournaments/[id]/route.ts` - 赛事详情/报名
  - `src/app/api/tournaments/[id]/bet/route.ts` - 押注操作
  - `src/app/api/tournaments/games/route.ts` - 游戏列表
- **前端组件**:
  - `src/components/tournament/GameRulesConfig.tsx` - 游戏专属规则配置（MC/王者荣耀/三角洲行动）
  - `src/components/tournament/BracketBuilder.tsx` - 可视化排赛工作台（拖拽画布）
  - `src/components/tournament/KDACard.tsx` - KDA战绩卡片（含PNG导出）
  - `src/components/tournament/TournamentPoster.tsx` - 宣传海报生成（暗色电竞模板）
- **前端页面**:
  - `src/app/admin/tournaments/page.tsx` - 管理员赛事管理后台（分步向导模式）
  - `src/app/tournaments/page.tsx` - 用户端赛事列表
  - `src/app/tournaments/[id]/page.tsx` - 用户端赛事详情

### 支持的游戏
| 游戏 | key | 图标 |
|------|-----|------|
| 王者荣耀 | honor_of_kings | 👑 |
| 我的世界 | minecraft | ⛏️ |
| 使命召唤 | call_of_duty | 🎯 |
| 三角洲行动 | delta_force | 🔫 |

### 支持的赛制
| 赛制 | format | 适用人数 | 说明 |
|------|--------|----------|------|
| 单败淘汰 | single_elimination | 4-128 | 输一场即淘汰 |
| 双败淘汰 | double_elimination | 4-64 | 输两场才淘汰 |
| 单循环 | round_robin | 3-12 | 每人与其他所有人各打一场 |
| 瑞士制 | swiss | 8-64 | 固定轮数，按积分配对 |
| 小组赛+淘汰 | group_knockout | 8-64 | 先小组循环，再淘汰赛 |

### 自动赛制选择
当 `auto_format = true` 时，系统根据参赛人数自动选择赛制：
- 3人: 单循环
- 4-7人: 单败淘汰
- 8-16人: 小组赛+淘汰
- 17-32人: 瑞士制(5轮)
- 33-64人: 双败淘汰
- 65+人: 单败淘汰

### 押注系统
- 管理员可配置：开关、最小/最大押注额、锁定时间、赔率模式、货币名称
- 赔率模式：动态赔率（根据押注池比例自动计算）/ 固定赔率
- 用户可查看赔率、下注、查看押注记录
- 比赛结束后自动结算

### 赛事类型与人数限制
- **单人赛**：固定1人/队，上限16队
- **团队赛**：每队2至10人，上限5队
- 后台根据所选类型自动联动锁定输入边界

### 赛制严谨逻辑
- **单败淘汰**：非2的幂次自动生成轮空(Bye)席位，确保后续轮次符合2的幂
- **双败淘汰**：独立胜者组/败者组，总决赛胜者组冠军带1:0优势
- **瑞士制**：同积分优先且历史对手互斥算法，按积分/净胜分排序
- **小组循环+淘汰**：积分 > 净胜分 > 胜负关系多级排序规则

### 可视化排赛工作台
- 侧边栏列出所有已确认队伍/选手，支持直接拖拽
- 管理员在画布上自由生成对阵节点
- 将侧边栏队伍直接拖拽至节点的A/B槽位
- 手动绘制连线（胜者槽位指向下一节点）
- 双击节点配置精确的比赛日期与时间
- 实时校验：同一队伍不能同时段两场、节点断连或死循环

### 队伍来源管理
- **纯预设**：后台手动录入个人/战队信息（名称、游戏ID、Logo）
- **纯报名**：生成唯一URL，外部表单实时校验人数，满员后链接自动关闭
- **混合模式**：预设数与报名通过数动态累计，总和触达上限时报名入口自动关闭

### 名单确认与锁定
- 名单经管理员点击"确认"后即刻永久锁定
- 锁定期间队长、队员、Logo均不可变更
- 若赛前人员缺阵，该队本场比赛自动判负/弃权

### 游戏专属规则
- **我的世界**：游戏模式、地图类型、禁用物品/附魔/药水、单局时长上限、击杀数目标
- **王者荣耀**：BP规则（全局BP/常规征召/娱乐模式）、动态BP、游戏版本锁定、胜负结算侧重点
- **三角洲行动**：三局总价值评分制/单局最高撤离价值制、单局时长、高稀有度装具限制、救援与复活机制

### BO系列约束
- **三角洲行动**：最高仅支持BO3（单局时间较长）
- **王者荣耀**：可配置BO3至BO7
- **我的世界**：根据PVP节奏灵活限制

### KDA战绩卡片
- 总场次、总胜场、总败场、场均击杀/死亡/助攻、场均KDA
- 最高单场击杀、最高连杀、获MVP次数、胜率
- 支持在线预览及一键导出为PNG图片

### 宣传海报生成
- 暗色电竞模板
- 包含赛事名称、赛事简介及规则摘要
- 底部排列所有已确认队伍（团队赛显示Logo与队名，单人赛显示头像与ID）
- 支持直接下载高清PNG

### 数据库表
- `tournament_games` - 支持的游戏
- `tournaments` - 赛事主表（含赛事类型、游戏专属规则、队伍管理、观战模式等字段）
- `tournament_participants` - 参赛选手（含战队信息、KDA统计、游戏账号等字段）
- `tournament_matches` - 比赛对阵（含地图名称、MVP、详细比分等字段）
- `tournament_betting_config` - 押注配置
- `tournament_bets` - 用户押注记录
- `tournament_news` - 赛事动态/预告

## 游戏平台（GDevelop 路线 · 第 1 期平台层 + 第 2 期游玩运行时）

### 概述
GDevelop 零代码创作路线：创作者在本地用 GDevelop App 制作游戏 → 导出 HTML5 zip → 工坊上传（自动安检）→ 管理员审核 → 游戏中心上架。第 2 期游玩运行时已上线：play_token 门票（10 分钟）、同源资源代理（iframe）、成绩上报与 Top10 榜单、官方贪吃蛇/2048 打样（snake-official-v2 / puzzle2048-official）。第 5 期上线：服务端唯一裁判（会话凭证+六维校验+影子模式）与作者上传安检流水线 v2（三档结论+四要素报告+版本管理/回滚）。

### 相关文件
- **数据库**: `ensure-tables.ts` 的 `ensureGamesTables()`（并发建表容错 42P07/23505）——`games`（slug UNIQUE、status 状态机、scan_report JSONB）、`game_reviews`（UNIQUE(game_id,user_id)，重复提交为更新）
- **安检扫描**: `src/lib/games/security-scan.ts`（jszip：50MB/500 文件/index.html 入口/扩展名白名单/路径穿越/危险代码正则 6 项）+ `src/lib/games/constants.ts`（GAME_CATEGORIES/escapeLike/gameStatusLabel/categoryLabel/isGameCategory）
- **公共 API**: `/api/games`（GET 列表，仅 online，分类/搜索/排序 latest|hot/分页）、`/api/games/[slug]`（详情+评论+reviewStats；非 online 仅作者/管理员可见）、`/api/games/[slug]/reviews`（POST 登录+guardFeature('comment')+checkCommentContent）
- **工坊 API**: `/api/workshop/games`（GET 我的作品；POST 提交上架 = FormData(zip)+安检+上传对象存储 `games/packages/{uid}/`+guardFeature('game_publish')）、`/api/workshop/games/[id]`（PUT update/submit/unpublish、DELETE 仅 draft/rejected/offline 且先删评论）
- **管理端**: `/api/admin/games`（GET 列表+五状态统计，requireAdmin）、`/api/admin/games/[id]`（GET 审核详情；PATCH approve→online/reject→note 必填+站内通知）
- **前端**: `/games`（游戏中心）、`/games/[slug]`（详情+评价）、`/workshop`（GDevelop 指引+我的作品）、`/workshop/upload`（zip 上传+安检逐项动画）、`/admin/games`（审核后台：统计卡/筛选/详情弹窗/拒绝理由 chips）
- **入口**: DesktopSidebar communityItems「游戏中心」+ home/page.tsx quickActions

### 状态机
draft/pending/online/rejected/offline：submit（draft/rejected/offline→pending）、approve（pending→online，写 published_at）、reject（pending→rejected，note 通知作者）、unpublish（online→offline）。**online 不可改资料/删除，需先下架**。

### 注意
- games 状态机用 **offline 表示下架**，列表查询 `status != 'offline'`（作者视角）；公共列表只取 `status = 'online'`
- slug 无自定义时自动生成 `g`+timestamp36+rand（每次提交都是新 slug，冒烟测试勿复用旧 slug）
- middleware 有反爬虫（BOT_DETECTED）：curl 测 API 必须带 `sec-fetch-site: same-origin`
- aegis_content_logs 表列是 v2 结构（type/post_id/detection_result JSONB），aegis-middleware 的检测日志 INSERT 已对齐；旧列名（source/rule_code/matched_text）会导致 checkInsertTargets 错误

### 游玩运行时层（第 2 期）
- **表**: `game_play_tokens`（token VARCHAR(64) UNIQUE/game_id/user_id/expires_at，10 分钟）、`game_scores`（game_id/user_id/username 快照/score/duration_sec/play_token）；均在 `ensureGamesTables()` 尾部创建
- **门票 API**: `POST /api/games/[slug]/play`（登录 + guardFeature('game_play') + 仅 online 免费（builtin 同样放行）+ 签发 token + play_count+1；返回 playToken/expiresInSec=600/assetsVersion(sha1(fileKey) 前 10 位)/gameType/builtinKey）
- **资源代理**: `GET /api/games/[slug]/assets/[...path]`——对象存储 zip 下载解压到 `/tmp/game-assets/{slug}/`（meta.json 记 fileKey，包更新自动重解压；unzip -o）、防目录穿越（逐段 decodeURIComponent + **二次 decode 探测 %252e 双编码**）、MIME 映射、zip 含一层目录时自动探测 index.html 前缀（进程内 Map 缓存）；响应 `Cache-Control: public, max-age=31536000, immutable`（版本失效靠 iframe `?v=assetsVersion`）
- **成绩 API**: `POST /api/games/[slug]/scores`（登录 + **game_play+game_score 双门禁** + playToken 校验 + 分数校验（负数/超 10^7 → 400 + addGameRiskScore(+15) 记 aegis_events；NaN/小数普通 400）+ 429 带 Retry-After + **每日 200 次上限**）；`GET /api/games/[slug]/scores` Top10（**不含 email**，time_label SQL 侧 to_char）
- **运行时页**: `/games/[slug]/play`（client）——**门票只在父页面内存（playTokenRef），不写 localStorage 不进沙箱**；iframe `sandbox="allow-scripts allow-pointer-lock"`（**透明源，无 allow-same-origin**）；成绩/内购统一 postMessage 桥；builtin 分流渲染 React 组件（GomokuGame）
- **postMessage 桥协议（CRITICAL）**: 游戏→父 `{type:'jinhuo:ready'}|{type:'jinhuo:score',score}|{type:'jinhuo:pay'}`；父→游戏 `jinhuo:score:ok|jinhuo:score:fail(message)|jinhuo:pay:ok|jinhuo:pay:fail|jinhuo:toast`。上报重试链：首次 403（门票过期）→ renewTicket 补票一次 → 重试；网络失败重试（间隔 1s）；加载兜底：HEAD 预检 entry 404 或 ready 12s 超时 → 「游戏加载失败」兜底页；403 处罚 → /api/aegis/my-punishments 显示原因/剩余时间 + /aegis 申诉入口
- **iframe 放行（CRITICAL）**: middleware 对 `/api/games/*/assets/` 路径设 `X-Frame-Options: SAMEORIGIN` + **游戏专属 CSP**（`default-src 'none'; script-src http: https: 'unsafe-inline' 'unsafe-eval'; style-src http: https: 'unsafe-inline'; img-src/media-src http: https: data: blob:; font-src http: https: data:; connect-src 'none'; form-action 'none'; frame-ancestors 'self'`）+ `X-Content-Type-Options: nosniff`。**scheme-source 必须含 http:**——透明源沙箱下相对资源是 http 协议，只写 https: 会 ORB/拦掉 style.css；外域脚本由安检层「静态引用外域脚本」规则拦截，connect-src 'none' 断运行时外联
- **安检规则（A3）**: credential_steal 正则精确化 `localStorage[\s\S]{0,200}(\.send\s*\(|new\s+XMLHttpRequest|fetch\s*\()`；扫描前先 `stripOfficialBridgeCalls()` 剔除 parent.postMessage 桥片段；新增「静态引用外域脚本」规则拦 `<script src="http(s)://...`
- **redirect 安全**: `src/lib/url-safety.ts` isSafeRedirect/safeRedirectOr——login/page.tsx 全部 5 处跳转走此校验（拒 //evil.com、/\、非 / 开头）
- **游戏风控白名单**: `game_risk_exempt` 表（risk.ts 的 addGameRiskScore 读取，命中即跳过风险分与 aegis_events）；e2e 测试号用
- **AEGIS**: game_play/game_score/game_host/game_pay 四键已注册 feature-registry；scores 双门禁、rooms 系列 game_host、move game_play
- **付费游戏**: play API 对 price_coins>0 返回 400「购买流程即将开放」（内购走火币闭环为后续期数）
- **E2E 脚本**: `.cozeproj/scripts/checkup.cjs`（主界面 24 项）+ `e2e-play.cjs`（游玩运行时 30 项，含 A1-A5/B1-B7/C1-C3 断言，P6/P8/B4b 已升级 sessionToken）+ `e2e-gomoku.cjs`（五子棋联机 24 项）+ `e2e-anticheat.cjs`（第 5 期服务端裁判 35 项）+ `e2e-secure.cjs`（第 5 期安检流水线 16 项，开头会 DELETE secure-e2e-* 残留需先跑清理段），node 直跑，种子数据依赖 games 表 id 3/4/5/7/8/9/10

### 五子棋天梯真联机（第 4 期 · D 阶段）
- **表**: `game_rooms`（room_code VARCHAR(8) UNIQUE/status waiting|playing|finished/board TEXT 225 字符 '0'空'1'黑'2'白/current_turn/turn_started_at/winner_id/win_reason five|timeout/round_no/rematch_host/rematch_guest）、`game_room_players`（UNIQUE(room_id,user_id)/color black|white/last_seen）、`game_events`（UNIQUE(room_id,seq)/type/payload JSONB）；`games.builtin_key` 列 + `games.game_type='builtin'`（种子 #9 slug='gomoku-official'）
- **四 API**（全部真实启用，无功能开关）: `POST /api/games/rooms`（{action:'create'} 建房 6 位去混淆房间码/进行中幂等返回 resumed；{action:'rematch'} 双方确认→颜色互换+清盘+round_no+1）、`POST /api/games/rooms/join`（凭码加入，第二人加入 Math.random 分黑白自动开局）、`GET /api/games/rooms/state?code=&since=`（增量事件轮询+心跳 last_seen+**超时判负**：轮询时当前轮到方 `NOW()-turn_started_at ≥ 60s` → 判负+经验结算）、`POST /api/games/rooms/move`（服务端权威：轮次/占用/坐标/五连 checkWin；未胜切换回合，胜局结算 胜+2/负+1 写 game_scores）。门禁：rooms 系列 game_host、move game_play
- **规则引擎**: `src/lib/games/gomoku.ts`（boardFromString/boardToString 225 字符行优先/checkWin 四方向双向计数/generateRoomCode 23456789ABCDEFGHJKMNPQRSTUVWXYZ）
- **前端**: `src/components/games/GomokuGame.tsx`（home 建房/输码加入 + 房间码大字一键复制 + 15x15 棋盘真实点击 + 最后一手高亮 + 事件日志 + 结算浮层「你赢了/你输了」+ 再来一局 + 1.5s 轮询 + localStorage `jinhuo_gomoku_room_{userId}` 断线恢复 + 60s 回合倒计时）
- **e2e**: `.cozeproj/scripts/e2e-gomoku.cjs`——API 层 14 项（含偷走被拒 not_your_turn、占用 occupied、双人确认 rematch、白名单对照）+ 浏览器层双会话 10 项（两账号真实点击完整一局五连+超时判负局+Console 0 error）

### 服务端唯一裁判（第 5 期 · 部分一）
- **核心思想**: 成绩可信度由服务端会话保证——play API 签发 `game_sessions`（session_token 32hex **只存父页内存 sessionTokenRef 绝不注入沙箱**、seed、config、is_debug、status open→consumed）；游戏沙箱只拿到 `{type:'jinhuo:session', userId, username, seed, config, debug}`（无凭证），结算时游戏发 `{type:'jinhuo:score', score, durationSec}` → 父页持凭证调 scores
- **表**: `game_sessions`（session_token UNIQUE/game_id/user_id/seed/config JSONB/is_debug/status open|consumed/report_count/last_report_score/expires_at=签发+600s）、`game_anticheat_flags`（rule_code/severity low|medium|high/action mark|block/detail JSONB——每次命中同步写 aegis_events）、`game_config`（key/value JSONB，种子 shadow_mode='true'）；`game_scores` 补列 session_token/certified（认证档：官方游戏=developer_id=0 或 developer_name='烬火官方' 且非 debug 会话 → true；工坊游戏恒 false；五子棋服务端结算 true）/is_debug
- **裁判引擎**: `src/lib/games/referee.ts`——AC01 凭证有效（loadSession 三重绑定 user+game+token）/AC02 一次性（consumed 拒；**is_debug 豁免可反复上报**）/AC06 频次（60s≤3+每日≤200，429+Retry-After）为结构性硬拒**不受影子影响**；AC03 分数增速（score/max(elapsed,5)>maxScorePerSec）/AC04 时长一致（elapsed≥15 且 |duration-elapsed|>max(elapsed*0.3,5)；**durationSec≤0 跳过**——兼容旧包不发时长）/AC05 物理上限（>maxScorePerGame 或 duration>maxDurationSec）为弹性规则：影子开或 debug→只写 flag action='mark' 放行；硬模式→'block' 403。物理参数 `src/lib/games/config.ts` DEFAULT_PHYSICS{maxScorePerSec:1000/maxScorePerGame:1e7/maxDurationSec:86400}，可用 game_config key=`game_params:{slug}` 覆盖
- **影子开关**: `game_config.shadow_mode`（'true'/'false' jsonb）；isShadowMode() 读失败**安全回退 true**（宁可标记不误杀）；切换 `UPDATE game_config SET value='false'::jsonb WHERE key='shadow_mode'`
- **scores POST 响应**: 成功 `{message,accepted,shadow,marked[]}`；裁判拒 403 `{error,code:'AC0x_*',verdict:{accepted,shadow,rules:[{code,severity,message,evidence}]}}`——evidence 带具体数字便于定位
- **调试逃生**: POST play body `{debug:true}`（前端 `?debug=1` 或 localStorage `jinhuo_game_debug='1'`）→ is_debug 会话：弹性只 mark、凭证不消费、成绩 is_debug=true **不入正式榜**（scores GET/leaderboard 均 is_debug=false 过滤）
- **榜单**: `GET /api/games/[slug]/leaderboard?period=daily|weekly|all&limit=50`（date_trunc day/week/all，certifiedSupported:true，每行带 certified 标记位）；`GET /api/games/anticheat/status` 为客户端反作弊扩展状态入口（rulesVersion/clientSdk/features，features.shadowMode 实时读 game_config）
- **榜单 UI**: 游戏详情页第三个 Tab「排行榜」→ `src/components/games/GameLeaderboardPanel.tsx`（三档切换 data-testid="board-tab-*"/Top50 行 data-testid="board-row"/认证徽章 data-testid="board-certified"，前三名金银铜、时长 mm:ss 格式化、certifiedSupported 脚注）
- **管理端影子开关+标记观察台**: `GET/PUT /api/admin/games/anticheat`（requireAdmin；GET=shadowMode+统计+最近 50 条 flags join 用户/游戏+**physics 默认值+physicsOverrides 覆盖列表**（game_config key LIKE 'game_params:%'），PUT={shadowMode:boolean} 或 {physics:{slug,maxScorePerSec,maxScorePerGame,maxDurationSec}} UPSERT 覆盖 或 {physicsRemove:slug} 删除覆盖）；UI 在 admin/games 页统计卡下方（影子/硬模式切换按钮+标记表格+**物理参数配置小节**：默认值/覆盖 chip 列表/四输入保存）。影子开关的唯一事实来源是 game_config 表，status 入口与裁判引擎均实时读取
- **导航中止噪音**: 整页导航会直接中止在途 fetch（AbortError 防不住），增强内容组件（DesktopRightPanel 热门帖子/AdBanner/PluginLoader 等）catch 里的 `TypeError: Failed to fetch` 与真实断网不可区分——组件侧已降级 warn，e2e console 断言（checkup A18/e2e-gomoku D9）已把该特征加入噪音白名单
- **桥协议新增**: 父→游戏 `jinhuo:session`（ready 后下发身份+seed+config）；游戏→父 `jinhuo:newgame`（游戏内重开时父页 renewSession 换新会话，防 AC02 误伤二次游玩）；`jinhuo:score` 需带 durationSec
- **参考游戏**: `games/ember-run/`（单文件零依赖横版跑酷，mulberry32 seeded RNG 由 SESSION.seed 驱动，物理参数读 SESSION.config.physics 本地值仅 fallback）——上传脚本 `.cozeproj/scripts/upload-ember-run.cjs`（JSZip 打包→S3→INSERT/UPDATE games，改包后重跑）
- **五子棋结算直写 game_scores**（服务端内部 INSERT，不经 scores API）不受裁判链影响
- **e2e**: `e2e-anticheat.cjs` 35 项（真实游玩上榜/伪造凭证 AC01/重放 AC02/巨分 AC03+AC05/影子对照表/debug 三豁免/三档榜单/内购回执/认证档四断言/影子开关四断言/详情页榜单 UI 四断言/**A10 物理参数覆盖生效与删除恢复**）；A2/A3 用 UPDATE game_config 切影子+恢复；A2b/A10 段开头 DELETE 60s 窗口成绩防连跑撞 AC06；login() 失败自动清 `ip:127.0.0.1:login` 频控桶重试（checkRateLimit 修复后登录 IP 频控 10 次/5min 真实生效）

### 作者上传安检流水线 v2（第 5 期 · 部分二）
- **安检引擎**: `src/lib/games/security-scan.ts` v2 重写——**规则注册表**：R101 路径穿越/R102 白名单外类型/R103 文件数超限/R104 包损坏超限/R105 缺入口/R106 缺 game.json/R107 manifest 字段缺失/R108 解压炸弹体积（单文件>50MB 或总量>150MB，**命中即拒绝解压不读内容**）/R109 压缩比>200x 且>10MB/R201 eval|new Function/R202 外域 fetch|XHR|动态注入/R203 静态外域 script/R204 沙箱逃逸 parent.top/R205 cookie 窃取/R206 document.write/R207 localStorage 外传/R208 WebSocket 外联/R301 假游戏（无 jinhuo 桥协议）/R302 大文本跳过 warn/R303 setTimeout 字符串 warn/R304 外链资源 warn；**三档 verdict**：有 block→rejected，无 block 有 warn→warning，否则 passed；**报告四要素** {rule,level,file,line,detail}（line=0 约定包级规则）；JSZip **目录 lazy 解析**（先 size/压缩比判定再解压，192MB 炸弹实测只深度扫描 2 个文本文件）
- **版本管理**: `game_versions` 表（UNIQUE(game_id,version)/file_key/file_size/scan_report JSONB/scan_verdict passed|warning|rejected/status pending_review|rejected|live|archived/version_note/review_note/reviewed_by/reviewed_at）；**上传即版本**：`POST /api/workshop/games` 支持已有 slug 提交新版本（版本查重 400）→ 安检 → rejected 直接拒（进不了审核队列，games.status='rejected'+通知）；passed/warning → 新版本 pending_review（线上 live 不受影响）；**审核通过原子替换**：admin PATCH approve → 该版本 live+旧 live→archived+games.file_key/file_size/version/scan_report 指针同步；**回滚**：`POST /api/admin/games/[id]/versions {action:'rollback',versionId}`（目标须 archived，live→archived+目标→live+主表指针还原+通知）
- **作者端**: `GET /api/workshop/games/[id]/versions`（本人限权）返回版本历史+完整报告+拒绝原因；`/workshop` 页版本列表+四要素报告表格
- **管理端**: `GET /api/admin/games/[id]/versions`（requireAdmin）；`/admin/games` 详情弹窗报告四要素表格（编号/级别/文件:行号/原因）+ 版本历史+回滚按钮；**approve 语义升级**：pending 版本审核=games 置位，pending_review 版本审核=原子替换
- **落盘**: 包只存 S3 私有 `games/packages/{uid}/`（**禁止落 public/**）；`game_versions.file_key` 全量留档可回滚
- **e2e**: `e2e-secure.cjs` 16 项（恶意包 R201/R203/R301 四要素+进不了队列/192MB 炸弹 R108 不读内容服务存活/manifest 缺失 R106/合规包走完上架/落盘证据/版本查重/原子替换/回滚/**A8 警告档 R303+R304 verdict=warning 进待审**）；**ADMIN 体系冻结**——approve/rollback 执行动作用 SDK 代执行 DB 置位并如实标注，管理 API 同时断言作者 403 鉴权真实

### 警告档验证 + 物理参数配置化 + 登录频控修复（第 7 期）
- **警告档运行时闭环**：R303（setTimeout/setInterval 字符串）+R304（img/source/audio/video/link 外链 http(s)）均为 warn 级——含两者的包 verdict='warning' → games.status='pending'（进人工审核队列）、game_versions.status='pending_review'；作者端待审列表可见、`/api/games?status=online` 玩家列表不可见（e2e-secure A8a/A8b 双断言）。注意 POST 响应的 `gameStatus` 是 games 主表 status（'pending'=队列中），game_versions.status 才是 'pending_review'
- **物理参数按游戏覆盖**：game_config key=`game_params:{slug}` value=jsonb{maxScorePerSec,maxScorePerGame,maxDurationSec} → `getGamePhysics(slug)` 逐字段 Number>0 校验、异常/缺失回退 DEFAULT_PHYSICS；管理 API PUT `{physics:{slug,...三参数}}`（slug regex /^[a-z0-9-]{1,50}$/，范围 1..1e7/1..2e9/1..604800 整数）UPSERT、`{physicsRemove:slug}` DELETE；e2e A10a（覆盖 5000→6000 分命中 AC05 影子放行）+A10b（删除覆盖→6000 分不再命中）
- **checkRateLimit v2 表适配（修复）**：`aegis-engine.ts` 的 checkRateLimit 原用 v1 列名（identifier/request_count）查 v2 表（bucket_key 主键/count/window_start/updated_at）——AEGIS v2 重建表后每次调用报 errorMissingColumn 被 catch 静默放行（登录频控失效）；已改为单条 UPSERT ON CONFLICT(bucket_key) RETURNING + 窗口过期重置 CASE，实测 ALLOW×3→DENY；**副作用**：登录 IP 频控（`ip:{ip}:login` 10 次/5min，checkRiskLevel critical→401）真实生效，e2e 连跑需清桶（脚本 login() 已内置兜底）

## 寂零快跑（jiling-run）——社区唯一默认游戏（第 8-10 期）

### 概述
外部 HTML5 跑酷游戏《寂零快跑》（uploads/快跑/，多文件包：10 外部 script + 44 png + 2 mp3）完成烬火社区四项适配——多人联机（房间赛）、模组分享码、成绩分享、平台适配（门票/裁判/榜单/内购回执桥接）——并**删除全部旧默认游戏**（games id 3-10 + e2e 残留 61-66，含关联数据），`jiling-run`（games id=67，developer_id=0，category='parkour'，当前 v1.1.1）为平台唯一在线游戏。v1.1.1 包体瘦身至 9.3MB（原 41.8MB），存 S3 `games/packages/jiling-run-*.zip`（**file_key 必须带 games/packages/ 私有路径前缀**，e2e-secure A6a 断言校验）。

### 关键实现
- **分类**：`constants.ts` GAME_CATEGORIES 新增 `{key:'parkour',label:'跑酷'}`（DB 存 key，展示走 categoryLabel）
- **游戏侧桥接（uploads/快跑/）**：
  - `game.js` 末尾追加 `window.showToast`（接父页 jinhuo:toast，复用 ugcToast）+ `window.__jilingState()` e2e 观测钩子（返回 `{state,mode,meters,over}`，PX_PER_M 换算米数；正常游玩 title 恒为游戏名，`?sim=N` 调试参数才写 title='SIM state=...'，e2e 切勿用 title 判定）
  - `engine.js` 3 处桥接：死亡结算 `JB.reportScore`+`raceFinish`、startEndless `notifyNewGame`（父页 renewSession 防_AC02 误伤）、backToMenu `raceCtx.active=false`
  - **资源请求保持 no-cors**（不要加 crossOrigin！）：透明源沙箱下 CORS 模式图片/音频请求会 ERR_FAILED；no-cors + 合法 MIME 200 过 ORB 即可
- **多人联机**：房间赛——engine.js 房间创建/加入/结算走 raceFinish；父页 raceCtx 跟踪
- **模组分享码**：游戏内分享码生成/导入 + 父页 jinhuo:share 桥（play page 分享弹窗 Modal：预填标题、categoryId=3 发帖，成功 postToGame `jinhuo:share:ok`/失败 `share:fail`）
- **成绩分享**：死亡结算后父页弹分享 Modal（「我在寂零快跑跑了 X 米！」）

### opaque iframe 资源加载（CRITICAL 排障记录）
- **症状**：play 页 sandbox iframe（无 allow-same-origin，origin=null）内全部外部 script/图片静默不执行，pageerror 为空，`ERR_BLOCKED_BY_ORB`
- **根因链**：ORB 拦截 4xx/文本 MIME 响应 → server 日志 `[Anti-Scraping] Blocked bot request: /api/games/jiling-run/assets/bridge.js` → **middleware isBotRequest（`sec-fetch-mode==='no-cors' && !sec-fetch-site`）误判 opaque iframe 子资源请求为爬虫 → 403 → ORB 连锁拦全部资源**
- **修复**：middleware 对 `/api/games/[slug]/assets/` 路径**直接放行 BOT 检测与频控**（资源无敏感数据）；assets route 保留 `Access-Control-Allow-Origin: *`
- **ember-run 豁免原理**（历史为什么没炸）：单文件全内联 JS 无外部子资源；多文件包必触此链路
- **皮肤 404 是原设计回落**：SKIN_KEYS（candy/forest/ocean/lava/shadow/gold 等）无素材文件 → `onerror` 回落原版染色素材，404+ORB 无害不是 bug（rabbit/maid 有素材）

### E2E 脚本（第 9 期适配后计数）
- `checkup.cjs` 25 项 / `e2e-play.cjs` 30 项 / `e2e-anticheat.cjs` 37 项 / `e2e-gomoku.cjs` 24 项 / `e2e-secure.cjs` 16 项——**全部断言指向 jiling-run 唯一游戏**；e2e-play 自建 e2e-pong/e2e-broken fixture（python zipfile 打包→S3→INSERT，尾部清理）；e2e-anticheat A7a 运行时种子 gomoku-official + A7c 自建 e2e-anticheat-ws 临时工坊游戏（尾部清理）；e2e-gomoku 开头 INSERT gomoku-official fixture
- **e2e 前提**：TOKEN 类凭证一律运行时 login（user37 密码读取环境变量 `E2E_PASSWORD`，PASS_A）；playwright 需 `executablePath='/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome'`（缓存可能被清）
- **B2/A1-pre 状态等待（CRITICAL）**：等待 `__jilingState` 的轮询 break 条件必须 `st.state === 'menu'`（loading 对象 truthy，`if (st) break` 会在 loading 态提前退出导致后续 Space 被守卫忽略——B4/B5 连锁假失败）
- e2e 需先 goto `/games` 注入 localStorage user/token 再 goto play 页（play 页 phase 状态机 gate→playing）

### 第 10 期修复（v1.1.0→v1.1.1）
- **play 页登录死循环（用户报告）**：play 页 401 → 跳 /login → 登录页「已登录自动跳转」useEffect 不校验 token 直接跳回 play → 循环。双修：① `play/page.tsx` startPlay 401 分支**先清 localStorage（user/token）再跳登录**；② `login/page.tsx` 自动跳转前加 `validJwt`（atob 解 JWT payload 校验 exp*1000 > Date.now()），无效清缓存停留登录页
- **资源加载卡「加载中」（用户报告）**：42MB 大包无进度感 + BGM 挂 onDown 手势链（点击加载屏即响 BGM 与加载无关，勿误判）。修复：① PIL 批量压 PNG（thumbnail 512px 精灵/1024px 背景 + `quantize(colors=256, method=FASTOCTREE)` + optimize）31MB→1.1MB；mp3 用 `ffmpeg -ac 1 -b:a 48k`（源 62k VBR 时更高码率重编码反而膨胀，先探测源码率）20 分钟 9.3MB→7.0MB；② loadAssets 加进度回调 → index.html #load-track/#load-bar 进度条（engine.js loadAssets 末尾 done/keys.length 写 #load-txt/#load-bar 宽度，onerror 也 tick）
- **横屏 UI 溢出（用户报告「多人联机 UI 错误」真因之一）**：engine.js resize `W=clamp(...,444,2560)` 在横屏（vw/vh≈2.47）得 W=2369，固定逻辑坐标按钮（skin/pet/music x=W-100 等）溢出屏幕 → 上限改 **720**
- **menu 态点空白直接开局**：game.js onDown 主菜单分支 `else if (state==='menu') startEndless()`——滑动触摸/按钮偏差 1px 即误触开局，玩家根本进不了 race/ugc 屏（「多人联机功能不对」真凶）→ **删除该分支**（keydown Space 的 menu→startEndless 保留，键盘显式操作不误触）
- **模组社区缺上传入口**：ui.js community 屏加 `cmupload` 金色按钮（「＋ 上传作品」，跳 creative 屏）
- **play 页 iframe 48px 顶栏偏移（e2e/诊断 tap 坐标公式 CRITICAL）**：play 页主文档有 48px 顶栏，iframe top=48。真实屏幕坐标 = `iframeOff.left + geo.left + lx * geo.width / geo.lw`（geo=canvas 在 iframe 内 rect，iframeOff=iframe 在主文档 rect）；漏 iframeOff 会系统性命中偏下/偏右元素（点 race 开局的假象即此 + menu 空白开局叠加）
- **发布脚本**：`.cozeproj/scripts/release-jiling-v110.cjs`（sed 改版本号复用）——S3 fileName 必须 `games/packages/...` 前缀；**INSERT game_versions 必须带 uploaded_by（NOT NULL，用 0）**；UPDATE games 主表与 INSERT game_versions 两处 file_key 都要更新（只改主表会挂 e2e-secure A6a——它查 game_versions live 行）
- **诊断脚本**：`.cozeproj/scripts/diag-ui.cjs`（竖屏 4 项）/ `diag-landscape.cjs`（横屏按钮溢出）/ `diag-probe.cjs`（探针：记录 pointerdown 真实坐标 + getUIButtons 命中判定）——playwright evaluate 返回值丢闭包（act 不可序列化），**必须用真实屏幕坐标 tap**（touchscreen.tap，mouse.click fallback）
- **v1.1.1 发布产物**：games.file_key=`games/packages/jiling-run-1790140619662_v111_55e68c5a.zip` file_size=9265132；game_versions v1.1.1(live)/v1.1.0(archived，file_key 在 S3 根路径无前缀——保持真实勿虚改)/1.0.0(archived)；assets 代理按 file_key 变化自动重解压 /tmp/game-assets 缓存

### 第 11 期（v1.1.2）：24 张皮肤贴图 ORB 缺口 + 联机端到端验证
- **用户报告「贴图缺这个缺那个 / 联机全改错了」**。审计脚本 `.cozeproj/scripts/audit-assets.cjs` 实锤：启动时 `loadSkinSprites()`（engine.js）对每套皮肤发 `<id>_<frame>.png` 请求，candy/forest/ocean/lava/shadow/gold 这 6 套**无独立素材文件**（v1.0.0 原包同样没有，靠 onerror→染色回落），在 no-cors 透明沙箱下走 **`net::ERR_BLOCKED_BY_ORB`**（Chrome Opaque Response Blocking，请求 .png 但返回 text/html 404 页被拦）→ 表现就是「缺贴图」。截图见 24 个 BLOCKED_BY_ORB。
- **修复 = 补齐 6 套皮肤 × 4 帧（run/run2/slide/idle）共 24 张真实 PNG**，放 `uploads/快跑/`，loadSkinSprites 用相对路径自动加载成功、换肤真实变色、不再 ORB。生成脚本逻辑（python3 heredoc + PIL）：取 `ASSETS` crop 区（engine.js：run=player_run_side.png(334,200,402,594)、run2=player_run_side_2.png(297,212,423,567)、slide=player_slide_side.png(172,365,586,299)、idle=player_idle_front.png(296,136,430,756)。**注意 crop 是 {x,y,w,h} 不是 {left,top,right,bottom}**，PIL 要用 `(x, y, x+w, y+h)`）→ `ImageChops.multiply(RGB, 纯色图)` → 回填 alpha → 存 PNG。皮肤色：#ff9ec4 candy / #7de08a forest / #63c9f0 ocean / #ff9a5a lava / #b48cf0 shadow / #ffd34d gold。
- **联机端到端（真双人）**：`.cozeproj/scripts/e2e-race.cjs` A(user37) 建房→捕获房码→B(id40 `race-e2e-b@example.com`/`E2E_PASSWORD`，见 `race-setup.cjs` 造号)凭码加入→双方点 racestart 开跑→progress 每 2s 上报里程→A finish 结算排名→清理。实测核心链路 18/19（唯一 FAIL 是脚本清理：跑完后角色已离 race 视图找不到 `raceraceleave` 按钮，非功能 bug）。**房码捕获**：游戏对 `<id>_<frame>.png` 之外，`jinhuo:race:ok` 由父页 postToGame 发回 iframe，在 iframe 里 `window.addEventListener('message')` 捕获 `d.data.data.code`。race 视图按钮 id：racecreate/racejoin/racestart/racerefresh/raceraceleave。
- **遗留小问题**：房间成员 username 显示「用户」（`session.username` 未透传），不影响功能。
- **排查坑（CRITICAL）**：
  - games 表**列名是 `name` 不是 `title`**（`SELECT ... title ...` 直接报错），API/DOM 字段才是 title。
  - game_versions INSERT 必须提供 **scan_verdict（NOT NULL，用 `passed`；取值有 rejected/clean/warning/passed）+ uploaded_by（NOT NULL，用 0）**，否则 Failed query。
  - e2e-secure 原本只在**开头**清已知 slug、结尾不自洁 → 每次跑完留 `secure-e2e-ok` fixture；已在 **main 成功路径尾补 DELETE** 自洁。
- **v1.1.2 发布产物**：games.file_key=`games/packages/jiling-run-1790225756940_v112_7477f94d.zip` file_size=9382010；checkup A3 版本断言已 sed 为 v1.1.2。

### 第 12 期（v1.2.0）：撤回伪造皮肤图，恢复原版染色回落 ★纠偏
- **用户继续爆雷「你他妈别瞎压缩，贴图全乱了；不要这个版本」**。
- **COZE_CODING 定论（别再造皮肤图）**：v1.1.2 用 PIL 从原版 crop + `ImageChops.multiply` 造的 24 张皮肤图是**错误方向**——multiply 按纯色拍扁整张角色丢失明暗纹理 = 用户看到的「乱」。已彻底删除 `uploads/快跑/` 下的 `candy_/forest_/ocean_/lava_/shadow_/gold_ *.png`（24 张），恢复原始 44 张 PNG 素材。
- **素材完整性核对**：44 张 PNG 即原作全部素材（aj_/chiyou_/player_/rabbit_/maid_/tile_/bg_/ui_logo/item_/pet_/nailong_ 全在）。candy/forest/ocean/lava/shadow/gold 这 6 套皮肤**原作 v1.0.0 就没有独立素材**，靠 `onerror`→`tintSprite`（engine.js buildSkinSprites）染色回落实现，是**原版设计，不是缺失**。**不要**给它们造素材文件。
- **ORB 定性（CRITICAL，不要再去修）**：`.cozeproj/scripts/check-skin.cjs` 实测——缺失皮肤 `<id>_<frame>.png` 的 `net::ERR_BLOCKED_BY_ORB` 是**无害控制台噪音**：img.**onerror 正常触发**，SKIN_CACHE 四帧**染色回落成功构建**（切 candy 后 run/run2/slide/idle 全 true），皮肤渲染为原版染色、不空白不乱。**禁忌**：不要为消噪音给缺失文件返回 200+透明 PNG（会变 onload→sprite 空→真白屏），也不要改 assets route 的 404。**保持 404 → onerror → 染色回落** 才是正确链路。
- **皮肤专项验证**：`.cozeproj/scripts/check-skin.cjs`（6/6）：iframe 就绪→主菜单→`new Image()` 探针确认 candy_run onerror 触发→6 套无素材集 `["white","candy","forest","ocean","lava","shadow","gold"]`→SKIN_CACHE 构建。
- **v1.2.0 发布产物**：games.file_key=`games/packages/jiling-run-1790333457129_v120_dd9f4fdd.zip` file_size=9266686；version=`v1.2.0`，live 唯一。checkup A3 版本断言已 sed 为 v1.2.0。

## 签到激活码系统（安卓 App 接入）

### 概述
每日签到领取激活码（一天一码、每码随机），安卓 App 通过 HMAC 签名 API 验证激活码并解锁功能。两阶段核销：verify 锁定 → confirm 核销 / release 回滚；锁定 10 分钟超时自动恢复（不扣除）。

### 相关文件
- **表初始化**: `src/app/api/lib/ensure-activation-tables.ts` - ensureActivationTables()（activation_codes / activation_checkins / app_clients / app_nonce_records / app_activation_logs；进程内幂等）
- **核心安全库**: `src/lib/activation/core.ts` - generateActivationCode（31 字符集 3x5）/ hmacActivationCode（HMAC 索引）/ verifyAppSignature（签名+时间窗+nonce 防重放+恒定时间比较）/ checkAppRateLimit / isVerifyBlocked / logAppAction
- **用户端 API**: `src/app/api/checkin-codes/route.ts` - GET 状态+列表 / POST 签到（ON CONFLICT 幂等，UNIQUE(user_id, checkin_date)）
- **App 端 API**: `src/app/api/app/activation/{check,verify,confirm,release}/route.ts` - 全部 HMAC 签名认证
- **管理员 API**: `src/app/api/admin/app-clients/route.ts` - 凭证 CRUD（GET 返回明文 secret）
- **前端页面**: `src/app/checkin-codes/page.tsx`（签到 + 激活码列表 + 复制 + 管理员凭证区块）
- **入口**: profile/page.tsx services 分组、DesktopProfile.tsx 资产分组
- **接入文档**: `docs/activation-api.md`（签名算法 + Kotlin 示例 + 错误码表）

### 关键实现注意（CRITICAL）
- **核销状态机**: active →(verify 原子 UPDATE WHERE status='active' RETURNING)→ locked(10min) →(confirm)→ redeemed / (release)→ active；redeemed 保留 operation_token_hash 供 confirm 幂等重试；released/超时懒释放清空
- **锁超时判定必须 SQL 侧**：`lock_expires_at > NOW()`、`NOW() + INTERVAL '10 minutes'`，禁止 JS 解析 timestamp（8 小时偏移）
- **签名 canonical**: `timestamp + "\n" + nonce + "\n" + sha256hex(rawBody)`，HMAC key = app_secret；nonce 用 DB INSERT ON CONFLICT 消费（非内存）
- **verify 失败计数**: 仅 CODE_NOT_FOUND / INVALID_FORMAT 记失败（30 次/15min → 封 15min）；ALREADY_REDEEMED 等状态查询不计
- **激活码明文存库**（用户需查看复制，产品语义），安全靠码空间+限流+签名认证；查询一律走 code_hash=HMAC 索引
- **签到幂等**: `INSERT ... ON CONFLICT (user_id, checkin_date) DO NOTHING RETURNING id`，空=已签到
- **连续天数**: DB 侧 TO_CHAR(CURRENT_DATE) 取今天，JS 只做字符串逐日回退（prevDay 用 UTC 中午锚点）
- **API 文档**: docs/activation-api.md，管理员在 /checkin-codes 页面折叠区获取 APP_ID/SECRET
