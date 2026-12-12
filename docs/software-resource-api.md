# 软件资源下载 API — App 端接入指南

> 一句话定位：面向安卓 App 开发者，说明如何通过签名接口拉取资源包清单、按资源标识换取包内全部文件的短期下载直链，并完成支持断点续传与完整性校验的下载。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v3.0 |
| 适用范围 | 安卓 App（Kotlin / Java）对接资源分发接口：资源包清单查询、包内文件直链获取、直链下载 |
| 更新日期 | 2026-12-12 |
| 关联文档 | 服务端校验与分发约定见 `software-resource-server.md`；签名协议与激活码接口一致，见 `activation-api.md` |

## 1. 概述

**一个资源标识（slug）= 一个文件包。** App 请求一次 `download` 接口，即可拿到该标识下全部已发布文件的 24 小时签名直链，每个文件独立下载、独立校验、独立计数。

| 能力 | 说明 |
|------|------|
| 资源包清单 | 按分类或指定标识拉取资源包，返回包级统计而不返回链接 |
| 包内直链 | 一次换取包内全部已发布文件的签名直链，也可只取单个文件 |
| 直链下载 | App 直连下载地址，支持 `Range` 断点续传，不占用分发服务带宽与内存 |
| 差量更新 | 以「文件名 + SHA256」判断本地是否最新，命中即跳过，只下变更文件 |

接入要点：

- 每次请求都必须携带完整的签名头，`nonce` 一次一用
- 请求体与签名使用同一份原始字节，序列化多一个空格都会签名失败
- 下载完成后务必校验 SHA256，校验通过后再落盘
- 直链不要长期缓存，过期后重新调用 `download` 换取
- 判断成功以 `success` 字段为准，部分业务错误返回的 HTTP 状态是 200

## 2. 基础信息

| 项 | 内容 |
|----|------|
| 基础地址 | `https://example.com`（示例地址，实际地址以签发方提供为准） |
| 鉴权方式 | HMAC-SHA256 请求签名（`APP_ID` + `APP_SECRET`） |
| 请求格式 | `Content-Type: application/json`，UTF-8 |
| 响应格式 | JSON，结构见 3.3 |
| 直链下载 | 标准 HTTP GET，无需携带签名头 |
| 传输协议 | HTTPS |

### 2.1 凭证

| 凭证 | 说明 |
|------|------|
| `APP_ID` | 由管理方签发，形如 `app-1a2b3c4d`，格式要求 `^[a-z0-9-]{8,64}$` |
| `APP_SECRET` | 与 `APP_ID` 成对签发，64 位小写 hex，仅保存在 App 与签发方，不经网络传输 |

两个凭证均不得硬编码在可反编译的明文资源中，建议在构建期注入或由安全配置下发。

### 2.2 通用请求头

| 请求头 | 必填 | 说明 |
|--------|------|------|
| `X-App-Id` | 是 | 你的 `APP_ID` |
| `X-Timestamp` | 是 | 当前毫秒时间戳，与服务端时差不得超过 ±5 分钟 |
| `X-Nonce` | 是 | 16~64 位随机串，字符集 `[A-Za-z0-9_-]`，一次一用（重复使用返回 `REPLAY_DETECTED`） |
| `X-Signature` | 是 | 签名值，64 位小写 hex，算法见 3.1 |
| `X-Client-Type` | 强烈建议 | 固定 `software`，用于软件端流量识别；未携带时，若 `User-Agent` 带有爬虫特征（如 curl、python-requests 默认 UA）可能被拦截为 `BOT_DETECTED`。`X-Software-Version` 或 `X-App-Version` 任一携带同样可达到识别效果 |

## 3. 通用约定

### 3.1 签名算法

```text
body_hash = SHA256_HEX(原始请求体 UTF-8 字节)        // 请求体为空串时即 SHA256("")，同样成立
canonical = timestamp + '\n' + nonce + '\n' + body_hash
signature = HMAC_SHA256_HEX(APP_SECRET, canonical)   // 64 位小写 hex
```

- 资源接口的签名字符串不包含请求路径，与激活码接口的唯一差异即为此
- 签名对原始请求体计算，**请求体必须字节级一致**，否则返回 `SIGNATURE_MISMATCH`
- `timestamp` 使用毫秒，`nonce` 每次请求重新生成

### 3.2 签名参考实现（Kotlin）

```kotlin
fun signedRequest(path: String, bodyJson: String): Request {
    val ts = System.currentTimeMillis().toString()
    val nonce = UUID.randomUUID().toString().replace("-", "")   // 32 位 hex，满足 16~64 位要求
    val bodyHash = MessageDigest.getInstance("SHA-256")
        .digest(bodyJson.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
    val mac = Mac.getInstance("HmacSHA256")
    mac.init(SecretKeySpec(APP_SECRET.toByteArray(Charsets.UTF_8), "HmacSHA256"))
    val sig = mac.doFinal("$ts\n$nonce\n$bodyHash".toByteArray(Charsets.UTF_8))
        .joinToString("") { "%02x".format(it) }
    return Request.Builder().url(BASE_URL + path)
        .header("Content-Type", "application/json")
        .header("X-Client-Type", "software")
        .header("X-App-Id", APP_ID)
        .header("X-Timestamp", ts)
        .header("X-Nonce", nonce)
        .header("X-Signature", sig)
        .post(bodyJson.toRequestBody("application/json".toMediaType()))
        .build()
}
```

### 3.3 响应结构

成功：

```json
{ "success": true, "data": { } }
```

失败：

```json
{ "success": false, "code": "错误码", "message": "错误描述" }
```

- `success` 是唯一的成功判定字段，务必先判断它再读取 `data`
- 部分业务错误（如 `INVALID_SLUG`、`RESOURCE_DISABLED`）的 HTTP 状态为 200，只依据 HTTP 状态码会误判为成功

### 3.4 限流

双层限流，IP 维度与 `APP_ID` 维度各自独立计数，窗口 60 秒，超出返回 429 `RATE_LIMITED`：

| 接口 | IP 维度 | APP_ID 维度 |
|------|---------|-------------|
| `/api/app/resources/list` | 30 次/分钟 | 60 次/分钟 |
| `/api/app/resources/download` | 20 次/分钟 | 60 次/分钟 |

携带 `X-Client-Type: software` 的请求不占用网关侧的通用限速；未携带时还需通过爬虫特征检测，容易被误拦截。清单轮询间隔建议 ≥ 60 秒。

### 3.5 直链约定

- 直链有效期固定 24 小时（`expires_in: 86400`），由服务端按请求实时签发，**不要持久化或长期缓存**
- 直链过期后返回 403/404，重新调用 `download` 换取新链接即可
- 直链不需要签名头，可直接交给系统下载器或 OkHttp 使用
- 直链支持 `Range: bytes=offset-` 断点续传

## 4. 接口清单

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/app/resources/list` | 拉取资源包清单（包级统计，不含下载链接，可选） | HMAC 签名 |
| POST | `/api/app/resources/download` | 按 slug 换取包内全部文件的签名直链（核心） | HMAC 签名 |
| GET | `{download_url}` | 逐文件直连下载（支持 Range 断点续传） | 直链自带授权 |

## 5. 接口详情

### 5.1 拉取资源包清单

`POST /api/app/resources/list`

**功能说明**：展示资源商店或检查哪些包有更新。响应不含下载链接，直链统一按需获取，避免清单被缓存后链接过期。

请求参数（JSON Body，字段均可选，也可传空对象）：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `category` | string | 否 | 按分类过滤，枚举：`font` / `sticker` / `transition` / `software-pack` / `data-pack` / `plugin` / `other`；非法值会被忽略 |
| `slugs` | string[] | 否 | 只查询指定资源包，最多取前 50 个；全部非法时视为未过滤 |

请求示例：

```json
{ "category": "font", "slugs": ["mc-ui-pack"] }
```

成功响应字段（`data.resources[]`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `slug` | string | 资源包标识 |
| `name` | string | 资源包显示名 |
| `category` | string | 分类枚举值 |
| `description` | string | 描述 |
| `require_feature` | string \| null | 非空表示建议先激活该功能再下载（服务端当前不强制校验） |
| `file_count` | number | 包内已发布文件数 |
| `total_size_bytes` | number | 包内文件总大小（字节） |
| `files_updated_at` | string | 包内容最近一次更新时间，格式 `YYYY-MM-DD HH:mm`，服务器时区 UTC+8 |

成功响应示例：

```json
{
  "success": true,
  "data": {
    "resources": [
      {
        "slug": "mc-ui-pack",
        "name": "MC UI 素材包",
        "category": "sticker",
        "description": "主界面按钮与图标素材",
        "require_feature": null,
        "file_count": 3,
        "total_size_bytes": 2048000,
        "files_updated_at": "2026-10-09 15:20"
      }
    ]
  }
}
```

失败响应示例：

```json
{ "success": false, "code": "SIGNATURE_MISMATCH", "message": "签名校验失败" }
```

过滤与排序规则：

- 只返回已上架的资源包；包内没有任何已发布文件的包不会出现
- 排序按管理端设定的排序值升序，其次按创建顺序
- 单次最多返回 200 个包

### 5.2 获取包内文件直链

`POST /api/app/resources/download`

**功能说明**：核心接口。按 `slug` 返回包内全部已发布文件的签名直链；传入 `version_code` 时只返回该文件。

请求参数（JSON Body）：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `slug` | string | 是 | 资源包标识，服务端会去除首尾空白并转小写，格式 `^[a-z0-9][a-z0-9_-]{1,63}$` |
| `version_code` | number | 否 | 缺省返回包内全部已发布文件；指定时只返回该序号的文件 |
| `user_id` | number | 否 | 社区用户 ID，仅用于统计，正整数才记录 |
| `app_version_code` | number | 否 | App 当前版本号，仅用于统计 |

请求示例：

```json
{ "slug": "mc-ui-pack", "version_code": 2, "user_id": 10086, "app_version_code": 45 }
```

成功响应字段（`data`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `slug` | string | 资源包标识 |
| `name` | string | 资源包显示名 |
| `require_feature` | string \| null | 需要先激活的功能标识，可为空 |
| `total_files` | number | 返回的文件数 |
| `total_size_bytes` | number | 返回文件总大小（字节） |
| `expires_in` | number | 直链有效期（秒），固定 86400 |
| `files[].file_id` | number | 文件 ID |
| `files[].seq` | number | 包内序号，从 1 开始 |
| `files[].version_name` | string | 文件标签，等于 `v{seq}` |
| `files[].file_name` | string | 保存用文件名，包内唯一，服务端已消毒 |
| `files[].file_size_bytes` | number | 文件大小（字节） |
| `files[].file_sha256` | string | 文件 SHA256（64 位小写 hex），下载完成后校验 |
| `files[].download_url` | string | 签名直链 |

成功响应示例（缺省模式，返回包内全部文件）：

```json
{
  "success": true,
  "data": {
    "slug": "mc-ui-pack",
    "name": "MC UI 素材包",
    "require_feature": null,
    "total_files": 3,
    "total_size_bytes": 2048000,
    "expires_in": 86400,
    "files": [
      {
        "file_id": 101,
        "seq": 1,
        "version_name": "v1",
        "file_name": "btn_home.png",
        "file_size_bytes": 10240,
        "file_sha256": "ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12",
        "download_url": "https://example.com/download/signed-token-1"
      },
      {
        "file_id": 102,
        "seq": 2,
        "version_name": "v2",
        "file_name": "btn_back.png",
        "file_size_bytes": 8192,
        "file_sha256": "cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34",
        "download_url": "https://example.com/download/signed-token-2"
      },
      {
        "file_id": 103,
        "seq": 3,
        "version_name": "v3",
        "file_name": "icon_star.png",
        "file_size_bytes": 6144,
        "file_sha256": "ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56",
        "download_url": "https://example.com/download/signed-token-3"
      }
    ]
  }
}
```

指定 `version_code` 时 `data` 结构不变，`files` 数组只含该文件（单元素），HTTP 状态仍为 200。

失败响应示例：

```json
{ "success": false, "code": "EMPTY_RESOURCE", "message": "该资源包暂无可下载文件" }
```

服务端处理顺序：签名校验 → 限流 → `slug` 校验 → 资源包存在性与状态检查 → 查询已发布文件 → 逐文件签发 24 小时直链 → 写下载记录 → 逐文件下载计数累加。

要点：

- 每个文件的下载量独立累加，按文件维度统计
- `require_feature` 仅为提示字段，服务端当前不校验激活状态，需由 App 端保证先激活再下载
- 空请求体可通过（签名按空串计算），但缺少 `slug` 会返回 `INVALID_SLUG`

### 5.3 直链下载

`GET {download_url}`

**功能说明**：按 `download_url` 直接下载单个文件，无需任何签名头。

请求示例：

```http
GET /download/signed-token-1 HTTP/1.1
Host: example.com
Range: bytes=0-
```

客户端处理约定：

- 标准 HTTP GET，直链本身即授权凭据，不要附加签名头
- 支持 `Range: bytes=offset-` 断点续传，弱网或大文件建议边下边写
- 下载完成后本地计算 SHA256 与 `file_sha256` 比对，不一致则删除重下
- 保存路径只使用 `file_name` 本身拼接（`File(dir, file_name)`），不要信任额外路径片段

下载器实现要点（Kotlin 伪代码）：

```kotlin
// 1) 一次拉包，拿到包内全部文件直链
val dl = post("/api/app/resources/download", """{"slug":"$slug"}""")

// 2) 遍历文件逐个处理（差量更新：文件名 + sha256 命中即跳过）
for (f in dl.data.files) {
    val local = File(context.getExternalFilesDir("resources/$slug"), f.file_name)
    if (local.exists() && sha256Of(local) == f.file_sha256) continue   // 已是最新

    // 3) 直连下载，中断后重新换取直链并 Range 续传
    http.download(f.download_url, tmpFile)

    // 4) 完整性校验通过后才落盘
    check(sha256Of(tmpFile) == f.file_sha256)
    tmpFile.renameTo(local)
}
```

- 差量更新天然支持：管理端重传同名文件即替换内容（序号不变、SHA256 变化），App 按 `(file_name, file_sha256)` 比对即可只下变更文件；新增文件表现为追加新序号，直接出现在下一次拉包结果中
- `user_id` 建议传社区登录用户 ID，便于后台对账

## 6. 错误码

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `MISSING_SIGNATURE` | 401 | 缺少任一签名头（`X-App-Id` / `X-Timestamp` / `X-Nonce` / `X-Signature`） | 检查请求头构造逻辑 |
| `INVALID_APP_ID` | 401 | `APP_ID` 格式非法或凭证不存在 | 核对签发的 `APP_ID` |
| `TIMESTAMP_EXPIRED` | 401 | 与本服务时差超过 ±5 分钟 | 校准设备时钟（NTP）后重试 |
| `INVALID_NONCE` | 401 | `nonce` 不符合 16~64 位 `[A-Za-z0-9_-]` | 使用 UUID 去横线或等价随机串 |
| `REPLAY_DETECTED` | 401 | `nonce` 重复使用 | 每次请求重新生成 `nonce` |
| `SIGNATURE_MISMATCH` | 401 | 签名不匹配 | 核对 canonical 拼接顺序（`\n` 分隔）与请求体字节一致性 |
| `APP_DISABLED` | 403 | 凭证已被停用 | 联系签发方确认状态 |
| `BOT_DETECTED` | 403 | 请求带有爬虫特征被拦截 | 携带合规 `User-Agent` 与 `X-Client-Type: software` |
| `INVALID_SLUG` | 200 | `slug` 格式非法 | 按 `^[a-z0-9][a-z0-9_-]{1,63}$` 传参，请求体不要为空缺 `slug` |
| `RESOURCE_DISABLED` | 200 | 资源包已下架 | 从清单中移除该包，或提示稍后再试 |
| `NOT_FOUND` | 404 | 资源包不存在或已删除 | 重新拉取清单刷新本地缓存 |
| `EMPTY_RESOURCE` | 404 | 包内没有已发布文件 | 提示暂无可用文件 |
| `VERSION_NOT_FOUND` | 404 | 指定的 `version_code` 不存在或已下架 | 去掉 `version_code` 重新拉取全部文件 |
| `RATE_LIMITED` | 429 | 触发限流 | 指数退避后重试，并降低轮询频率 |
| `SERVER_ERROR` | 500 | 服务端异常 | 稍后重试，持续失败联系签发方 |

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | 2026-10-04 | 首版：按 `slug` + `version_code` 获取单个文件直链 |
| v3.0 | 2026-12-12 | 文件包模型：`download` 一次返回包内全部文件直链，`list` 聚合包级统计，支持按 `version_code` 单文件获取；文档按对外模板重整并统一脱敏示例 |
