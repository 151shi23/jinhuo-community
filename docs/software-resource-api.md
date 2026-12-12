# 软件资源下载 — App 端接入文档

> 版本：v3（文件包模型）· 依据服务端实际代码整理
> 服务端实现状态：**已上线**
> 适用对象：安卓 App 开发者
> 架构与实现细节：`docs/software-resource-server.md` ｜ 激活码体系：`docs/activation-api.md`

---

## 0. 一句话模型

**一个资源标识（slug）= 一个文件包**。App 请求一次 `download` 接口，即可拿到该标识下**全部已发布文件**的 24 小时签名直链，每个文件独立下载、独立校验、独立计数。

---

## 1. 接口总览

```
① POST /api/app/resources/list      拉取资源包清单（包级统计，不含下载链接，可选）
② POST /api/app/resources/download  按 slug 换取包内全部文件的签名直链（核心）
③ GET  {download_url}               逐文件直连对象存储下载（原生支持 Range 断点续传）
```

①② 均要求 HMAC 签名，与激活码 API 同一套协议；③ 为纯对象存储 HTTP GET，无需签名头。

## 2. 接入准备

### 2.1 凭证

| 项 | 说明 |
|----|------|
| APP_ID | 联系管理员签发，格式 `community-app-` + 8 位 hex（如 `community-app-4d46b90d`）；服务端按 `^[a-z0-9-]{8,64}$` 校验 |
| APP_SECRET | 与 APP_ID 成对签发，64 位 hex，保存在服务端 `app_clients` 表，**不经网络传输** |

### 2.2 请求头（4 个签名头 + 1 个身份头）

| 请求头 | 必填 | 说明 |
|--------|------|------|
| `X-App-Id` | 是 | 你的 APP_ID |
| `X-Timestamp` | 是 | 当前毫秒时间戳，服务端允许 **±5 分钟** 偏差 |
| `X-Nonce` | 是 | 16~64 位随机串，字符集 `[A-Za-z0-9_-]`，**一次一用**（服务端入库去重，重复 → `REPLAY_DETECTED`） |
| `X-Signature` | 是 | 签名值，见下节算法 |
| `X-Client-Type: software` | 强烈建议 | **网关放行头**：携带后绕过反爬检测与网关限速直接放行；不带该头时，若 User-Agent 触发爬虫特征（如 curl/python-requests 默认 UA）会被网关以 403 `BOT_DETECTED` 拦截。`x-software-version` 或 `x-app-version` 头任一携带同样可放行 |

### 2.3 签名算法

```
body_hash  = SHA256_HEX(原始请求体 UTF-8 字节)      // 请求体为空串时即 SHA256("")，同样成立
canonical  = timestamp + '\n' + nonce + '\n' + body_hash
signature  = HMAC_SHA256_HEX(APP_SECRET, canonical)  // 64 位小写 hex
```

- 签名串与激活码 API 唯一差异：无 `path` 行（资源接口不参与路径签名）
- **请求体必须字节级一致**：签名对原始 body 计算，序列化后多一个空格都会 `SIGNATURE_MISMATCH`
- 服务端使用恒定时间比较防时序攻击

### 2.4 Kotlin 签名参考实现

```kotlin
fun signedRequest(path: String, bodyJson: String): Request {
    val ts = System.currentTimeMillis().toString()
    val nonce = UUID.randomUUID().toString().replace("-", "")   // 32 位 hex，符合 16~64 位要求
    val bodyHash = MessageDigest.getInstance("SHA-256")
        .digest(bodyJson.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
    val mac = Mac.getInstance("HmacSHA256")
    mac.init(SecretKeySpec(APP_SECRET.toByteArray(Charsets.UTF_8), "HmacSHA256"))
    val sig = mac.doFinal("$ts\n$nonce\n$bodyHash".toByteArray(Charsets.UTF_8))
        .joinToString("") { "%02x".format(it) }
    return Request.Builder().url(BASE_URL + path)
        .header("Content-Type", "application/json")
        .header("X-Client-Type", "software")       // 网关放行头
        .header("X-App-Id", APP_ID)
        .header("X-Timestamp", ts)
        .header("X-Nonce", nonce)
        .header("X-Signature", sig)
        .post(bodyJson.toRequestBody("application/json".toMediaType()))
        .build()
}
```

## 3. 接口详情

### 3.1 拉取资源包清单（可选）

`POST /api/app/resources/list`

用途：展示资源商店/检查哪些包有更新。响应**不含下载链接**（直链统一走 3.2 按需获取，避免清单被缓存后链接过期）。

```jsonc
// 请求体（字段均可选，也可空 body）
{ "category": "font",                     // 按分类过滤，非法值会被忽略
  "slugs": ["mc-ui-pack"] }               // 只查指定包，最多取前 50 个；全部非法则视为未过滤

// 响应
{ "success": true, "data": { "resources": [ {
    "slug": "mc-ui-pack",
    "name": "MC UI 素材包",                // 资源包显示名
    "category": "sticker",                 // font/sticker/transition/software-pack/data-pack/plugin/other
    "description": "主界面按钮与图标素材",
    "require_feature": null,               // 非空 = 提示 App 先激活该功能（服务端暂不强制校验）
    "file_count": 3,                       // 包内已发布文件数
    "total_size_bytes": 2048000,           // 包内文件总大小
    "files_updated_at": "2026-10-09 15:20" // 包内容最近一次入库时间（服务器时区 Asia/Shanghai）
} ] } }
```

过滤规则（服务端实际行为）：

- 只返回上架中（`active`）的资源包；**包内没有任何已发布文件的包不会出现**
- 排序：`sort_order` 升序，其次资源创建顺序；单次最多 200 个包

### 3.2 获取包内文件直链（核心）

`POST /api/app/resources/download`

```jsonc
// 请求体
{ "slug": "mc-ui-pack",          // 必填；服务端会 trim 并转小写；格式 ^[a-z0-9][a-z0-9_-]{1,63}$
  "version_code": 2,             // 可选；缺省 = 包内全部已发布文件；指定 = 仅该序号文件
  "user_id": 10086,              // 可选，社区用户 id（仅统计，正整数才记录）
  "app_version_code": 45 }       // 可选，App 当前版本号（仅统计）

// 响应（缺省模式：一次返回包内全部已发布文件）
{ "success": true, "data": {
    "slug": "mc-ui-pack",
    "name": "MC UI 素材包",
    "require_feature": null,
    "total_files": 3,
    "total_size_bytes": 2048000,
    "expires_in": 86400,                 // 直链有效期：24 小时（固定值，秒）
    "files": [                           // 按包内序号 seq 升序
      {
        "file_id": 101,
        "seq": 1,                        // 包内文件序号（从 1 开始）
        "version_name": "v1",            // 文件标签，恒等于 "v{seq}"
        "file_name": "btn_home.png",     // App 保存用文件名，包内唯一，服务端已消毒
        "file_size_bytes": 10240,
        "file_sha256": "ab12…64位hex",    // 下载完成后本地校验
        "download_url": "https://…签名直链…"
      },
      { "file_id": 102, "seq": 2, "version_name": "v2",
        "file_name": "btn_back.png", "file_size_bytes": 8192,
        "file_sha256": "cd34…", "download_url": "https://…" },
      { "file_id": 103, "seq": 3, "version_name": "v3",
        "file_name": "icon_star.png", "file_size_bytes": 6144,
        "file_sha256": "ef56…", "download_url": "https://…" }
    ] } }

// 指定 version_code 时：data 结构不变，files 数组只含该文件（单元素），HTTP 仍为 200
```

服务端动作顺序：签名校验 → 限流 → slug 校验 → 资源包存在性/状态检查 → 查询已发布文件 → 逐文件生成 24h 直链 → 写下载日志 → 逐文件 `download_count + 1`。

要点（服务端实际行为）：

- **每个文件的 `download_count` 独立累加**，管理员后台可按文件查看下载量
- `require_feature` 只是提示字段，服务端当前**不校验**激活状态，由 App 端自行保证先激活再下载
- 直链由对象存储签发，过期后 403/404，重新调本接口换新即可；**不要缓存直链超过 24h**
- 空 body 可通过（签名按空串计算），但 `slug` 缺失会返回 `INVALID_SLUG`

### 3.3 直链下载（对象存储）

- 标准 HTTP GET，无需任何签名头
- 原生支持 `Range: bytes=offset-` 请求 → 断点续传；弱网大文件建议边下边写
- 下载完成本地计算 SHA256 与 `file_sha256` 比对，不一致则删除重下

## 4. 下载器实现要点（Kotlin 伪代码）

```kotlin
// 1) 一次拉包，拿到包内全部文件直链
val dl = post("/api/app/resources/download", """{"slug":"$slug"}""")

// 2) 遍历文件逐个处理（差量更新：按 文件名+sha256 命中即跳过）
for (f in dl.data.files) {
    val local = File(context.getExternalFilesDir("resources/$slug"), f.file_name)
    if (local.exists() && sha256Of(local) == f.file_sha256) continue   // 已是最新

    // 3) OkHttp 直连下载，中断后换新直链 + Range 续传
    http.download(f.download_url, tmpFile)

    // 4) 完整性校验后才落盘
    check(sha256Of(tmpFile) == f.file_sha256)
    tmpFile.renameTo(local)
}
```

- **差量更新天然支持**：管理端重传同名文件 = 替换内容（seq 不变、sha256 变化），App 按 `(file_name, file_sha256)` 比对即可只下变更文件；新增文件 = 追加新 seq，直接出现在下一次拉包结果里
- `file_name` 服务端已做路径穿越消毒，但仍建议 App 端拼接路径时只用文件名本身（`File(dir, file_name)`）
- 统计用 `user_id` 建议传社区用户 id（App 登录用户），便于后台对账

## 5. 限流（服务端实际值）

双层限流（IP 维度 + APP_ID 维度），独立窗口各 60 秒，超出返回 429 `RATE_LIMITED`：

| 接口 | IP 维度 | APP_ID 维度 |
|------|---------|-------------|
| `resources/list` | 30 次/分钟 | 60 次/分钟 |
| `resources/download` | 20 次/分钟 | 60 次/分钟 |

另注意网关层（middleware）：携带 `X-Client-Type: software` 的请求**不占**网关 60 次/分钟限速；不带该头的外部请求要过爬虫特征检测 + 网关限速，容易被误伤。

## 6. 错误码总表（以服务端实际返回为准）

签名/身份类（`verifyAppSignature` 返回）：

| code | HTTP | 含义 / 处理建议 |
|------|------|----------------|
| `MISSING_SIGNATURE` | 401 | 缺任一签名头（X-App-Id/X-Timestamp/X-Nonce/X-Signature） |
| `INVALID_APP_ID` | 401 | APP_ID 格式非法，或不存在于服务端 `app_clients` 表 |
| `APP_DISABLED` | 403 | 该 APP 已被管理员禁用，联系管理员 |
| `TIMESTAMP_EXPIRED` | 401 | 设备时钟偏差超过 ±5 分钟，做 NTP 校时 |
| `INVALID_NONCE` | 401 | nonce 不符合 16~64 位 `[A-Za-z0-9_-]` |
| `REPLAY_DETECTED` | 401 | nonce 重复使用，每次请求必须重新生成 |
| `SIGNATURE_MISMATCH` | 401 | 签名不匹配：核对 canonical 拼接顺序（`\n` 分隔）与请求体字节一致性 |

业务类：

| code | HTTP | 含义 / 处理建议 |
|------|------|----------------|
| `INVALID_SLUG` | 200 | slug 格式非法（注意：业务码是 200 HTTP） |
| `NOT_FOUND` | 404 | 资源包不存在（或已删除） |
| `RESOURCE_DISABLED` | 200 | 资源包已下架（注意：业务码是 200 HTTP） |
| `EMPTY_RESOURCE` | 404 | 包内没有已发布文件（全被下架或包为空） |
| `VERSION_NOT_FOUND` | 404 | 指定的 version_code 不存在或已下架 |
| `RATE_LIMITED` | 429 | 双层限流触发，退避重试 |
| `SERVER_ERROR` | 500 | 服务端异常，稍后重试 |

**判定成功的方式：先看 `success === true`，再取 `data`**；不要只依赖 HTTP 状态码（部分业务错误是 200）。

## 7. 接入 Checklist

- [ ] 5 个请求头全部携带（尤其 `X-Client-Type: software`，否则可能被网关 403）
- [ ] nonce 每次请求重新生成（16~64 位；UUID 去横线即可）
- [ ] 请求体与签名计算使用同一份原始字节
- [ ] 清单轮询间隔 ≥ 60s（IP 维度 30/min）
- [ ] 遍历 `files[]` 逐文件下载，SHA256 校验通过后才落盘
- [ ] 按 `(file_name, file_sha256)` 做本地命中判断，实现差量更新
- [ ] 直链不持久化（或按 24h 过期处理），过期重新调 ② 换取
- [ ] `require_feature` 非空的包：App 端先引导完成激活码激活，再展示下载入口
- [ ] 成功判断以 `success` 字段为准，不要只看 HTTP 状态码

## 8. 管理侧速览（供联调对账）

- 管理后台：`/admin/sw-resources`（需管理员账号登录，个人中心 → 管理功能 → 软件资源管理）
- 批量导入：多选/拖拽上传，可填 slug 归入指定包；自动按扩展名分类（font/sticker/transition/software-pack 等）
- 文件管理弹窗：包内文件列表（序号/大小/SHA256/下载量/状态）+ 下架/恢复 + **直链复制**（10 分钟预览直链，方便快速自测，正式发放一律走 ② 接口的 24h 直链）
- 单个表单文件 ≤ 100MB；更大文件由管理员走 URL 转存
