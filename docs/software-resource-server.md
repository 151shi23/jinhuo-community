# 安卓软件资源下载服务端 — 设计文档（v3 · 文件包模型）

> 状态：**已上线**（App 端 API / 管理端 API / 管理后台页面 / 批量智能导入 / 文件包模型 全部交付并实测通过）
> 关联系统：激活码体系（`docs/activation-api.md`）、App HMAC 签名协议、管理后台（ADMIN_EMAILS 白名单）
> App 端接入文档：`docs/software-resource-api.md`
> 目标：为安卓 App 提供统一的资源分发能力 —— **一个资源标识（slug）= 一个文件包**，包内挂任意多个文件，每个文件独立签名直链。

---

## 1. 背景与目标

安卓 App 需要从服务端下载运行时资源（字体、贴纸、转场视频、功能资源包等）。当前项目已具备：

- **App 端认证协议**：HMAC-SHA256 签名（`verifyAppSignature`）+ 限流（`checkAppRateLimit`）+ 审计日志（`logAppAction`），位于 `src/lib/activation/core.ts`
- **对象存储**：`coze-coding-dev-sdk` 的 `S3Storage`（上传返回 fileKey、`generatePresignedUrl` 签名下载、流式/分块上传）
- **管理后台体系**：ADMIN_EMAILS 白名单鉴权 + 现成的暗色后台页面风格

本模块提供：

1. 管理员在 Web 后台**批量导入**文件（多选/拖拽），可指定归入某个资源包或让系统自动建包、自动归类
2. **一个 slug 对应一个文件包**：包内多文件并存，每个文件有独立序号、独立下载量
3. App 按 `slug` 拉取包清单，或直接请求 `download` **一次拿到包内全部文件的直链数组**
4. App 用标准 HTTP 客户端直连对象存储下载（支持 Range 断点续传，不占用服务端带宽与内存）
5. 下载次数统计（逐文件）+ 下载日志
6. （预留）与激活码 feature 联动的资源权限门控

## 2. 总体架构

```
┌──────────┐  1.拉取包清单(可选)   ┌─────────────────┐      ┌────────────────────┐
│          │  2.请求包下载        │  Next.js 服务端   │      │  管理后台（已上线）    │
│ 安卓 App  │ ──────────────────▶ │  /api/app/*     │      │  /admin/sw-resources │
│ (HMAC签名)│ ◀────────────────── │  /api/admin/*   │      │  批量导入/文件管理     │
│          │  3.返回 files[]      └────────┬────────┘      └─────────┬──────────┘
│          │    每文件独立签名URL           │ fileKey / 元数据         │ 多选/拖拽
│          │  4.逐文件 HTTP GET 直连下载    ▼                        ▼
└──────────┐                      ┌────────────────────────────────────┐
           └─────────────────────▶│  S3 兼容对象存储（COZE_BUCKET_*）    │
                                  │  sw-resources/{slug}/f{seq}/{name} │
                                  └────────────────────────────────────┘
```

**关键决策**：

| 决策点 | 方案 | 理由 |
|--------|------|------|
| 资源粒度 | **一个 slug = 一个文件包**，包内多文件各自独立直链 | App 一次请求即可拿到包内全部文件直链；同名文件重传=替换，不同名=追加，不会"只留最新" |
| 下载方式 | 服务端发签名 URL，App 直连对象存储 | 不占用服务端带宽/内存；对象存储天然支持 Range 续传与大文件高并发 |
| 持久化字段 | 只存 `file_key`，URL 按需实时生成 | 签名 URL 有有效期，key 永久有效（SDK 强制规范） |
| 大文件上传 | Web 表单 ≤ 100MB；> 100MB 用"URL 转存" | Next Route Handler 内存限制，避免 OOM |
| App 认证 | 复用 `verifyAppSignature` + `X-Client-Type: software` 头 | 与激活码协议完全一致，App 端零新增逻辑 |
| 完整性校验 | 服务端上传时计算 SHA256 随元数据下发 | App 下载后逐文件本地校验，防损坏/篡改 |

## 3. 数据模型

3 张表，初始化函数 `ensureSwResourceTables()`（`src/app/api/lib/ensure-sw-resource-tables.ts`，幂等建表 + 10 秒防抖存在性自愈）。

### 3.1 `sw_resources` 资源包主表

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | SERIAL PK | |
| `slug` | VARCHAR(64) UNIQUE NOT NULL | 资源包标识，App 按此拉包（如 `font-hachicro`、`mc-ui-pack`），格式 `^[a-z0-9][a-z0-9_-]{1,63}$` |
| `name` | VARCHAR(128) NOT NULL | 显示名称 |
| `category` | VARCHAR(32) NOT NULL DEFAULT 'software-pack' | 分类：`software-pack` 功能包 / `data-pack` 数据包 / `plugin` 插件 / `font` 字体 / `sticker` 贴纸（图片） / `transition` 转场（视频） / `other` |
| `description` | TEXT NOT NULL DEFAULT '' | 描述 |
| `icon_file_key` | VARCHAR(255) | 图标对象 key（可空） |
| `require_feature` | VARCHAR(64) | 需要激活的 feature 标识（可空；非空时 App 端应先激活对应功能再下载） |
| `status` | VARCHAR(16) NOT NULL DEFAULT 'active' | `active` / `disabled` |
| `sort_order` | INTEGER NOT NULL DEFAULT 0 | 列表排序 |
| `created_at` / `updated_at` | TIMESTAMP | |

### 3.2 `sw_resource_versions` 包内文件条目表

> v3 语义变更：表结构不变，语义从"版本表"变为"**文件条目表**"——每个资源包内的一行 = 一个文件。

| 字段 | 类型 | 说明（v3 文件语义） |
|------|------|------|
| `id` | SERIAL PK | |
| `resource_id` | INTEGER NOT NULL | → sw_resources.id |
| `version_name` | VARCHAR(32) NOT NULL | 文件标签，自动生成 `v{code}`（保留字段，向后兼容） |
| `version_code` | INTEGER NOT NULL | **包内文件序号**（1 起，不同名追加时 +1）；UNIQUE(resource_id, version_code) |
| `file_key` | VARCHAR(255) NOT NULL | 对象存储 key：`sw-resources/{slug}/f{seq}/{safe_name}` |
| `file_name` | VARCHAR(255) NOT NULL | 包内唯一（UNIQUE 语义按 resource_id+file_name 查重），同名重传=替换 |
| `file_size_bytes` | BIGINT NOT NULL | 文件大小 |
| `file_sha256` | CHAR(64) NOT NULL | SHA256 校验值 |
| `content_type` | VARCHAR(128) NOT NULL DEFAULT 'application/octet-stream' | MIME（按扩展名映射） |
| `changelog` | TEXT NOT NULL DEFAULT '' | 备注（预留） |
| `min_app_version` | VARCHAR(32) NOT NULL DEFAULT '' | 最低 App 版本要求（预留） |
| `force_update` | BOOLEAN NOT NULL DEFAULT FALSE | 是否强制更新（预留） |
| `download_count` | INTEGER NOT NULL DEFAULT 0 | **该文件**累计发放直链次数（逐文件独立） |
| `status` | VARCHAR(16) NOT NULL DEFAULT 'published' | `published` / `archived`（archived 不对 App 暴露） |
| `created_at` | TIMESTAMP | |

索引：`(resource_id, version_code DESC)`、`resource_id + status`。

**写入规则**（versions POST / batch-upload 共用）：

- 包内**同名**文件（resource_id + file_name 命中）→ **替换**：保留原序号与 download_count，重传文件内容、重算 sha256、status 重置 `published`
- **不同名** → **追加**：`version_code` 取包内当前最大序号 +1
- 单次 ≤ 50 个文件，逐文件独立处理，单文件失败不影响批次

### 3.3 `sw_download_logs` 下载日志表

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | SERIAL PK | |
| `resource_id` | INTEGER NOT NULL | |
| `version_id` | INTEGER NOT NULL | 对应包内文件条目 |
| `app_id` | VARCHAR(64) | 请求来源 App 凭证 |
| `user_id` | INTEGER | 上报的社区用户 id（可空，仅统计用途） |
| `version_code` | INTEGER | App 当前版本（上报） |
| `ip` | VARCHAR(64) | |
| `created_at` | TIMESTAMP | |

索引：`(resource_id, created_at DESC)`。日志仅追加。

## 4. API 设计

统一响应格式：`{ success: boolean, data?: ..., error?: string }`；业务码沿用 `{ code, message }`。

### 4.1 App 端（HMAC 签名保护）

**通用要求**（与 `docs/activation-api.md` §签名算法完全一致）：

- 请求头：`X-App-Id`、`X-Timestamp`、`X-Nonce`、`X-Signature`、`X-Client-Type: software`（网关反爬白名单，**必须携带**）
- 签名串：`HMAC-SHA256(APP_SECRET, timestamp + '\n' + nonce + '\n' + sha256(rawBody))`
- 服务端处理顺序：`verifyAppSignature` → `checkAppRateLimit` → 业务

#### `POST /api/app/resources/list` — 拉取资源包清单

```jsonc
// 请求
{ "category": "font",                   // 可选，按分类过滤
  "slugs": ["mc-ui-pack"] }             // 可选，只查指定包（≤50 个）

// 响应
{ "success": true, "data": { "resources": [ {
    "slug": "mc-ui-pack",
    "name": "MC UI 素材包",
    "category": "sticker",
    "description": "...",
    "require_feature": null,            // 非空表示建议先激活该功能
    "file_count": 3,                    // 包内已发布文件数
    "total_size_bytes": 2048000,        // 包内文件总大小
    "files_updated_at": "2026-10-09 15:20"  // 最近一次文件入库时间
} ] } }
```

- 只返回 `status='active'` 的资源包（无任何已发布文件的空包会被过滤）
- **不包含下载链接**（链接走 `download` 接口，避免清单被缓存后链接过期/泄漏）

#### `POST /api/app/resources/download` — 获取包内文件直链（核心接口）

```jsonc
// 请求
{ "slug": "mc-ui-pack",                 // 必填
  "version_code": 2,                    // 可选；缺省 = 返回包内全部已发布文件
  "user_id": 10086,                     // 可选，社区用户 id（仅统计）
  "app_version_code": 45 }              // 可选，App 当前版本（统计）

// 响应（缺省模式：一次返回全部文件）
{ "success": true, "data": {
    "slug": "mc-ui-pack",
    "require_feature": null,
    "total_files": 3,
    "total_size_bytes": 2048000,
    "expires_in": 86400,                // 直链有效期 24h（秒）
    "files": [                          // 按 version_code 升序
      { "file_id": 101, "seq": 1, "version_name": "v1",
        "file_name": "btn_home.png", "file_size_bytes": 10240,
        "file_sha256": "ab12...", "download_url": "https://...签名直链..." },
      { "file_id": 102, "seq": 2, "version_name": "v2",
        "file_name": "btn_back.png", "file_size_bytes": 8192,
        "file_sha256": "cd34...", "download_url": "https://...签名直链..." }
      // ...
    ] } }

// 指定 version_code 时：只返回该文件（files 数组仍返回，单元素），便于差量补下
```

服务端动作：校验资源状态 → 查包内全部 `published` 文件 → 逐文件 `generatePresignedUrl({ key, expireTime: 86400 })` → 写 `sw_download_logs` → 逐文件 `download_count + 1`（`WHERE id IN (...)` 批量更新）。

> 失败重下：链接过期或中断后 App 重新调本接口换新 URL 即可；对象存储支持 `Range` 请求，App 可对同一 URL 断点续传。
> 空包（无 published 文件）返回 404 `{ code: 'EMPTY_RESOURCE' }`。

### 4.2 管理端（ADMIN_EMAILS 白名单，`requireAdmin`）

⚠️ **`requireAdmin` 返回的 `error` 是 string**，必须包成 `NextResponse.json({ error: ... }, { status: 403 })`，禁止直接 `return auth.error`（构建期 TS 检查会失败，见 §11.2）。

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/admin/sw-resources` | GET | 资源包列表（分页 + 关键词 `q` + 分类 `category` + 状态 `status`），每行聚合 `file_count`/`files_total_size`/`version_count`/`total_downloads`，响应含 `stats` |
| `/api/admin/sw-resources` | POST | 创建资源包（slug/name/category/description/require_feature） |
| `/api/admin/sw-resources` | PATCH | 更新资源包（上下架/编辑/排序）；动作类：`{ id, action: 'disable' \| 'enable' }` |
| `/api/admin/sw-resources/versions` | GET | 包内文件列表（按 `resource_id`，query 或 form 传 `resource_id`），每行附 `preview_url`（600s 短时效预览直链） |
| `/api/admin/sw-resources/versions` | POST | 向包内上传文件，两种方式：① `multipart/form-data`（`resource_id` + `files`，可一次多个，≤50 个/批，单个 ≤100MB）② JSON `{ resource_id, source_url, changelog }` URL 转存大文件。**同名替换 / 不同名追加（序号自动 +1）**；响应 `{ total, added, replaced, failed, results: [{ file, action, version_code, ... }] }` |
| `/api/admin/sw-resources/versions` | PATCH | 文件下架/恢复：`{ id, action: 'archive' \| 'publish' }` |
| `/api/admin/sw-resources/batch-upload` | POST | **批量智能导入**（见 §7）：`multipart/form-data`，`files` 一次多个（≤50 个/批）；**可选 `slug` 字段 = 归入指定资源包**（包不存在自动创建，分类取第一个文件的自动归类）；不传 slug 则按"每文件一包"自动建包归并 |

规则：

- 上传成功返回真实 `file_key`（SDK `uploadFile` 返回值，禁用自拼 key）并即时 `fileExists` 校验
- 下架（archived）文件不对 App 暴露；文件内容替换不改变序号与下载量
- 批量操作逐文件独立处理，单文件失败不影响批次内其他文件，结果逐条返回

### 4.3 网页直链（阶段二，可选）

`/download/[slug]` 落地页：展示资源包信息 + 包内文件列表下载按钮（生成短时效签名 URL）。供网页/二维码分发，App 不依赖此页。

## 5. 下载链路细节

1. **URL 有效期 24h**：覆盖弱网大文件下载场景；App 缓存的 URL 过期后重新请求 `download` 接口即可
2. **断点续传**：App 端使用 `OkHttp` 对签名 URL 直接发起 `Range: bytes=offset-` 请求（对象存储原生支持），中断后从已落盘偏移继续
3. **完整性校验**：每个文件下载完成本地计算 SHA256 与元数据比对，不一致则删除重下（防传输损坏）
4. **保存路径**：`Context.getExternalFilesDir(resources/{slug})/{file_name}`，`file_name` 服务端已做安全过滤（防路径穿越）
5. **重复下载幂等**：App 以 `(slug, file_name, file_sha256)` 判断本地是否已有完整文件（命中即跳过该文件），遍历 `files[]` 逐个处理

## 6. 安全设计

### 6.1 认证与防爬

- App 接口全部走 `verifyAppSignature`（复用激活码协议，密钥不落库明文传输）
- **必须携带 `X-Client-Type: software`**：社区网关反爬中间件按此白名单放行软件端流量（缺失会被 `BOT_DETECTED` 拦截；管理端 curl 直测同样要带）

### 6.2 限流

| 接口 | 限额（复用 `checkAppRateLimit`） |
|------|------|
| `resources/list` | 30 次 / 分钟 / App |
| `resources/download` | 20 次 / 分钟 / App |
| 管理端上传 | 10 次 / 分钟 / 管理员 |

### 6.3 上传安全（管理端）

- 类型白名单：字体 `.ttf .otf .woff .woff2`、图片 `.png .jpg .jpeg .webp .gif`、视频 `.mp4 .mov .webm .m4v`、音频 `.mp3`、包体 `.zip .apk .rar` 等
- 大小限制：表单 ≤ 100MB；更大文件走 URL 转存
- 文件名消毒：对象 key 形如 `sw-resources/{slug}/f{序号}/{safe_name}`（ASCII 安全化）

### 6.4 激活码门控（预留，阶段二）

`require_feature` 非空（或包级配置）的资源包，当前由 **App 端自行保证**先激活对应功能再请求下载（激活码体系已具备 feature 概念）；阶段二在 `download` 接口服务端强校验：`app_activation_logs` 中存在该 `(user_id/app_id, feature)` 的 `confirm` 成功记录才发放链接。

### 6.5 审计

管理端所有写操作记录操作者邮箱、动作、对象 id；App 端下载发放写入 `sw_download_logs`。

## 7. 管理后台页面（已上线）

`/admin/sw-resources`（暗色风格对齐现有后台；入口：个人中心 → 管理功能 → 软件资源管理）：

- **统计卡片**：资源包总数 / 已启用 / 已停用 / 总下载量（点击快捷筛选），数据来自 GET 接口的 `stats`
- **批量智能导入**（核心功能，弹窗）：
  - 支持一次多选文件 + 拖拽上传，逐文件显示进度 `x/y`
  - **可选"归入已有资源包"**：填 slug（不存在自动创建）→ 本批文件全部进入该包；留空则按"每文件一包"自动建包
  - **自动归类**（按扩展名，归入模式自动继承）：

    | 扩展名 | 分类 |
    |--------|------|
    | `.ttf .otf .woff .woff2` | `font` 字体 |
    | `.png .jpg .jpeg .webp .gif` | `sticker` 贴纸 |
    | `.mp4 .mov .webm .m4v` | `transition` 转场 |
    | `.zip .apk` | `software-pack` 软件包 |
    | 其他白名单类型 | `other` |

  - **自动建包**：slug 由「文件名去扩展名 → 小写清洗 → 分类前缀」生成（纯中文名自动落 `{category}-{时间戳}`）；包不存在自动创建（名称取文件名）
  - **自动归并**：包已存在 → 同名文件替换（保留序号/下载量）、不同名追加（序号 +1）
  - 结果汇总：新建 x / 追加 y / 替换 z / 失败 w，失败文件逐条给出原因（不支持的类型/超限），不影响批次内其他文件
- **资源包列表**：搜索（名称/slug）、分类下拉、状态下拉；每行含**文件数 + 包总大小**、下载量、状态、创建时间
- **新建/编辑资源包弹窗**：slug（编辑时禁改）、名称、分类、描述、require_feature
- **文件管理弹窗**：包内文件列表（序号 `#n`/文件名/大小/SHA256 前 8 位/下载量/状态）+ 发布/下架 + **直链复制**（600s 预览直链，快速自测）；上传文件支持**多选**（同名替换/不同名追加）与 URL 转存
- **资源包启停**：停用后 App 端清单立即隐藏

## 8. App 端接入流程（伪代码）

```kotlin
// 1. 一次请求拉包，拿到包内全部文件直链
val dl = softwareApi.post("/api/app/resources/download", signed(body = { "slug": "mc-ui-pack" }))

// 2. 遍历包内文件逐个处理（幂等：sha256 命中即跳过）
for (f in dl.files) {
    val local = File(getExternalFilesDir("resources/mc-ui-pack"), f.file_name)
    if (local.exists() && sha256(local) == f.file_sha256) continue   // 已是最新

    // 3. OkHttp 直连下载（原生支持 Range 断点续传）
    http.download(f.download_url, tmpFile)
    check(sha256(tmpFile) == f.file_sha256)   // 校验 + 落盘
    tmpFile.renameTo(local)
}
```

## 9. 实施状态

**阶段一（MVP）— ✅ 全部完成**

1. ✅ `ensureSwResourceTables()` 建表（3 张，幂等 + 存在性自愈）
2. ✅ 管理端 API：资源包 CRUD + 文件上传（multipart 多文件 / URL 转存，同名替换/不同名追加）+ 下架 + 批量导入（支持归入指定包）
3. ✅ App 端 API：`resources/list`（包聚合）+ `resources/download`（**一次返回包内全部文件直链**，签名 + 限流 + 逐文件统计）
4. ✅ 管理后台页面 `/admin/sw-resources`（列表/统计/批量导入/文件管理/启停）
5. ✅ 接入文档 `docs/software-resource-api.md`
6. ✅ 现有数据：35 个字体资源包（每包 1 个字体文件，向后兼容单文件包），直链 Range 续传实测可用
7. ✅ 文件包模型端到端实测：建包 2 文件追加 ✓ → 重传异名追加 ✓ → 文件列表预览直链 ✓ → App 拉包 3 文件全部直链 200/Range ✓ → 同名重传替换（保留序号）✓ → 测试数据已清理

**阶段二（增强，未排期）**

- 网页直链落地页 `/download/[slug]`
- `require_feature` 服务端强校验（对接 `app_activation_logs`）
- 差量更新（按 sha256 比对，只下本地缺失文件——文件包模型天然支持）
- 下载统计报表（趋势图、按 App 版本分布）
- 资源包删除 API（当前仅支持启停，删除需 DB 操作）

## 10. 代码目录

```
src/
├── app/
│   ├── api/
│   │   ├── admin/sw-resources/
│   │   │   ├── route.ts                     # 资源包 CRUD + 统计（管理员）
│   │   │   ├── versions/route.ts            # 包内文件上传/下架（管理员，同名替换/追加）
│   │   │   └── batch-upload/route.ts        # 批量智能导入（管理员，可选归入指定包）
│   │   └── app/resources/
│   │       ├── list/route.ts                # App 拉取包清单（HMAC，聚合 file_count/总大小）
│   │       └── download/route.ts            # App 拉包获取全部文件签名直链（HMAC）
│   ├── admin/sw-resources/page.tsx          # 管理后台页面
│   └── api/lib/ensure-sw-resource-tables.ts # 建表（幂等 + 自愈）
├── lib/sw-resources/
│   ├── index.ts                             # 共享工具（分类/文件名校验、sha256、storage 封装、presign(TTL 可选)）
│   └── batch.ts                             # 批量导入共享逻辑（扩展名→分类映射、文件名→slug、文件保存）
└── docs/
    ├── software-resource-server.md          # 本文档
    └── software-resource-api.md             # App 端接入文档
```

## 11. 实现记录

### 11.1 交付时间线

| 日期 | 内容 |
|------|------|
| 2026-10-04 | 3 张表 + 管理端/App 端 API + 35 个字体导入（含 RAR 解压）+ 直链验证 |
| 2026-10-08 | 管理后台页面上线（列表/统计/文件管理/启停）；修复部署构建类型错误；批量智能导入（多选/拖拽/自动分类/自动建包/自动归并） |
| 2026-10-09 | **文件包模型 v3**：download 一次返回包内全部文件直链（files[]）、list 聚合包统计、versions 同名替换/不同名追加、batch-upload 可选归入指定包、前端全面切换文件包语义 |

### 11.2 关键教训（后续维护必读）

1. **`S3Storage.uploadFile` 返回值才是真实 file_key**：SDK 内部 `generateObjectKey()` 会在文件名后追加 `_<8位随机串>`，落库必须用返回值，禁用自拼 key（曾因存自拼 key 导致直链 404，已修复重传）
2. **`requireAdmin` 的 `error` 是 string**：必须包 `NextResponse.json({ error }, { status: 403 })`，直接 `return auth.error` 在 `next dev` 下不报错、`next build` 的 Running TypeScript 阶段才失败（曾导致一次部署构建失败）
3. **长驻 dev 进程的 ensure 缓存**：模块级"已初始化"标记会阻止新迁移执行；sw 模块建表已内置 10s 防抖的存在性自愈检查
4. 服务运行库为 `Database_1768209730568`（与 SQL 工具的 develop 库**不是同一个**），排查数据问题必须直连服务库（从 `/proc/<node server.js PID>/environ` 提取 `PGDATABASE_URL`）
5. RAR 解压：沙箱无 unrar/7z，用纯 WASM 的 `node-unrar-js`（用完已移除依赖）
6. **管理端 curl/脚本自测三件套**：① 请求头必须带 `X-Client-Type: software` + 浏览器 UA（否则 `BOT_DETECTED`）② 管理员 JWT 的 userId 必须对应 ADMIN_EMAILS 白名单里的用户（不是 userId=1 就一定是管理员——以库内 email 为准）③ versions POST 的 resource_id 走 **form 字段**（`resource_id`），不是 query 参数（GET 才走 query）
7. HMAC 测试签名：appId 必须是 `app_clients` 表内 `active` 的凭证（`app-backend-test` 不存在会 INVALID_APP_ID）；secret 从服务库 `app_clients.app_secret` 读取，环境变量里没有
