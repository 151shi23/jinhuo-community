# 软件端 AI 对话接口 接入文档

> 面向安卓客户端开发者：说明如何在 App 中通过 `POST /api/app/ai/chat` 接入大模型对话能力（流式 / 非流式），解决「不暴露任何平台内部能力、人设完全由 App 控制」的 AI 转发对接问题。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v1.0 |
| 适用范围 | 软件端（Android App）对接 `/api/app/ai/chat` AI 对话接口 |
| 更新日期 | 2026-12-12 |

## 1. 概述

### 1.1 能力简介

本接口是平台面向**软件端（App）**的 AI 转发通道，与社区网页端 AI 助手完全隔离：独立提示词体系、不注入任何社区/论坛工具、助手人设完全由 App 端控制。

### 1.2 能力边界

- ✅ 多轮对话、系统人物设定（system prompt）、自定义温度与长度
- ✅ 流式输出（逐字上屏）
- ❌ 不提供社区/论坛操作工具（发帖、查询等），纯文本对话
- ❌ 不允许 App 指定模型名

### 1.3 与网页端 AI 的关系

| 维度 | 本接口（App） | 网页端 AI |
|------|---------------|-----------|
| 提示词体系 | 独立，仅使用 App 下发的 `system` | 平台预置 |
| 工具注入 | 无 | 平台内置工具 |
| 模型选择 | 服务端控制 | 服务端控制 |
| 鉴权 | HMAC 签名（APP_ID + APP_SECRET） | 平台登录态 |

## 2. 基础信息

| 项 | 内容 |
|----|------|
| 基础地址 | `https://example.com`（部署变更后以最新下发的地址为准） |
| 接口地址 | `POST https://example.com/api/app/ai/chat` |
| 鉴权方式 | HMAC-SHA256 请求签名（APP_ID + APP_SECRET） |
| 内容类型 | 请求 `application/json; charset=utf-8`；响应见 5.3 / 5.4 |
| 响应格式 | 默认 SSE 流式（打字机效果）；`stream: false` 返回完整 JSON |
| 上游模型 | 服务端控制，**App 不可指定**；服务端配置了多上游降级链 |
| 限流 | 同一 IP 10 次/分钟 + 同一 App 30 次/分钟 |

### 2.1 获取凭证

向平台管理员申请，获得一对凭证：

```text
APP_ID     = <APP_ID>        （由管理员分配的应用标识）
APP_SECRET = <APP_SECRET>    （由管理员分配的高强度密钥）
```

> ⚠️ `APP_SECRET` 务必保存在 App 服务端或加固存储中，禁止明文硬编码在客户端代码仓库，禁止写入日志。

### 2.2 网关放行要求（重要，缺失任一条件会被 403 拦截）

平台网关有反爬检测，App 请求必须同时满足：

1. **User-Agent 长度 ≥ 10 字符**，且不含以下关键词（不区分大小写）：
   `bot` / `crawler` / `spider` / `scraper` / `curl` / `wget` / `python-requests` / `httpclient` / `java/` / `go-http-client` / `node-fetch` / `axios` / `scrapy` / `phantomjs` / `headless` / `selenium` / `puppeteer` / `playwright`
   - ⚠️ 若 App 内嵌 WebView 或使用特殊 HTTP 栈，检查其默认 UA
   - 建议：显式设置 `User-Agent: <App名>/<版本> (Android)`，如 `MyApp/1.2 (Android 14)`
2. 请求头携带 `X-Client-Type: software`（用于网关识别软件端流量）

被拦截时返回：

```http
403 Forbidden

{"error":"Access denied","code":"BOT_DETECTED"}
```

## 3. 通用约定

### 3.1 通用请求头

| Header | 必填 | 说明 | 示例 |
|--------|:----:|------|------|
| `Content-Type` | 是 | 固定 `application/json; charset=utf-8` | `application/json; charset=utf-8` |
| `User-Agent` | 是 | 长度 ≥ 10 字符，不含爬虫关键词（见 2.2） | `MyApp/1.2 (Android 14)` |
| `X-Client-Type` | 是 | 固定值 `software`，网关识别软件端流量 | `software` |
| `X-App-Id` | 是 | 管理员分配的 APP_ID | `<APP_ID>` |
| `X-Timestamp` | 是 | 当前毫秒时间戳（与服务端偏差 ≤ 5 分钟） | `1730000000000` |
| `X-Nonce` | 是 | 随机串，16~64 位，仅允许 `A-Za-z0-9_-`，**一次一用** | `<随机串>` |
| `X-Signature` | 是 | 按 3.2 计算的小写 hex 签名（64 字符） | `<签名值>` |

### 3.2 签名算法

每个请求需要 4 个签名相关头：`X-App-Id`、`X-Timestamp`、`X-Nonce`、`X-Signature`。

**签名串拼接**（三行，用 `\n` 分隔）：

```text
body_hash    = SHA256_HEX( 原始请求体字节（UTF-8） )
stringToSign = timestamp + "\n" + nonce + "\n" + body_hash
signature    = HMAC_SHA256_HEX( APP_SECRET, stringToSign )   // 小写 hex
```

其中 `rawBody` 是**实际发送的 HTTP 请求体原始字节**（UTF-8）。

> ⚠️ 最常见的接入错误：先序列化 JSON 拿去签名，发送时又重新序列化一遍——两次序列化字段顺序不同导致签名不符（`SIGNATURE_MISMATCH`）。正确做法：**序列化一次得到 ByteArray，签名与发送共用它**。

**Kotlin 实现**：

```kotlin
object Signer {
    private fun sha256Hex(data: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(data)
            .joinToString("") { "%02x".format(it) }

    private fun hmacSha256Hex(secret: String, message: String): String {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(secret.toByteArray(Charsets.UTF_8), "HmacSHA256"))
        return mac.doFinal(message.toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it) }
    }

    /** 返回签名所需的 4 个头 */
    fun headers(appId: String, appSecret: String, rawBody: ByteArray): Map<String, String> {
        val ts = System.currentTimeMillis().toString()
        val nonce = UUID.randomUUID().toString().replace("-", "")   // 32 位，符合规则
        val sign = hmacSha256Hex(appSecret, "$ts\n$nonce\n${sha256Hex(rawBody)}")
        return mapOf(
            "X-App-Id" to appId,
            "X-Timestamp" to ts,
            "X-Nonce" to nonce,
            "X-Signature" to sign
        )
    }
}
```

### 3.3 nonce 与时间戳规则

| 项 | 规则 |
|----|------|
| nonce 长度 | 16~64 位，仅允许 `A-Za-z0-9_-` |
| nonce 唯一性 | 一次一用，重复使用返回 `REPLAY_DETECTED` |
| nonce 生成 | 每次请求重新生成（如 UUID 去横线，32 位） |
| 时间戳 | 毫秒级 Unix 时间戳，与服务端偏差 ≤ 5 分钟，否则返回 `TIMESTAMP_EXPIRED` |
| 时间戳缓存 | 不可缓存或复用 |

### 3.4 响应结构

| 场景 | 结构 |
|------|------|
| 流式（`stream: true`） | `text/event-stream`，逐行 `data: <JSON>`，以 `data: [DONE]` 结束 |
| 非流式（`stream: false`） | `{ "success": true, "data": { "content": "...", "model": "...", "usage": {...} } }` |
| 失败 | `{ "success": false, "code": "...", "message": "..." }` |

### 3.5 错误响应规范

```json
{
  "success": false,
  "code": "RATE_LIMITED",
  "message": "请求过于频繁，请稍后再试"
}
```

- 网关层与签名层使用 HTTP 401 / 403
- 限流与上游异常使用 HTTP 429 / 502
- 少数兜底错误可能返回 HTTP 200 + `success: false`，**务必以 `success` 字段判定成败**，不要只看 HTTP 状态码

### 3.6 限流

| 维度 | 阈值 |
|------|------|
| 单 IP | 10 次/分钟 |
| 单 App | 30 次/分钟 |

触发限流返回 HTTP 429 + `code = RATE_LIMITED`，建议提示用户稍后再试并配合指数退避。

## 4. 接口清单

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| `POST` | `/api/app/ai/chat` | AI 对话（流式 / 非流式由 `stream` 控制） | HMAC 签名 |

## 5. 接口详情

### 5.1 功能说明

单轮请求内携带完整对话历史，服务端直接转发至上游模型并返回回答；支持 SSE 流式逐字返回，也支持一次性返回完整 JSON。无会话状态，上下文由 App 端维护。

### 5.2 请求参数

```json
{
  "messages": [
    { "role": "user", "content": "你好" },
    { "role": "assistant", "content": "……" },
    { "role": "user", "content": "给我讲个故事" }
  ],
  "system": "你是小助手，本 App 的智能助手，回答温柔简短",
  "temperature": 0.7,
  "max_tokens": 2000,
  "stream": true
}
```

**字段约束**

| 字段 | 类型 | 必填 | 约束 | 非法行为 |
|------|------|:----:|------|----------|
| `messages` | array | 是 | 每条 `role` ∈ {user, assistant}，`content` 非空字符串，单条超 8000 字符自动截断 | HTTP 400 `INVALID_MESSAGES` |
| `system` | string | 否 | ≤ 4000 字符（超长截断），注入为对话首条系统消息 | 非字符串则忽略 |
| `temperature` | number | 否 | 0~2，越界自动钳制 | 非数字用默认值 |
| `max_tokens` | number | 否 | 100~8000，越界自动钳制 | 非数字用默认值 |
| `stream` | boolean | 否 | 默认 `true` | 非布尔按默认 true |

补充说明：

- `messages` 最多 30 条，超出自动截取最近 30 条
- 多轮历史按时间顺序传入（`user` / `assistant` 交替）
- `temperature` 默认 0.7（越高越随机），`max_tokens` 默认 2000
- 传 `model` 字段会被忽略，模型由服务端控制

### 5.3 请求示例

```http
POST /api/app/ai/chat HTTP/1.1
Host: example.com
Content-Type: application/json; charset=utf-8
User-Agent: MyApp/1.2 (Android 14)
X-Client-Type: software
X-App-Id: <APP_ID>
X-Timestamp: <毫秒时间戳>
X-Nonce: <随机串>
X-Signature: <签名值>

{"messages":[{"role":"user","content":"你好"}],"system":"你是小助手，本 App 的智能助手，回答温柔简短","temperature":0.7,"max_tokens":2000,"stream":true}
```

### 5.4 流式响应（`stream: true`，推荐）

响应头：`Content-Type: text/event-stream`

内容为 **OpenAI 兼容 SSE**，按行解析：

```text
data: {"choices":[{"delta":{"content":"从前"}}]}
data: {"choices":[{"delta":{"content":"有一座"}}]}
…（逐字/逐词输出）
data: {"choices":[{"delta":{},"finish_reason":"stop"}], "usage": {...}}
data: [DONE]
```

- 每行以 `data: ` 开头；取其后 JSON 中 `choices[0].delta.content`，**顺序拼接**即全文
- `data: [DONE]` 表示结束
- 部分行的 `delta` 可能不含 `content`（如结束帧），直接跳过
- 上游偶发在 JSON 中返回空 `choices`（如心跳帧），需判空防越界

### 5.5 非流式响应（`stream: false`）

```json
{
  "success": true,
  "data": {
    "content": "从前有一座山……",
    "model": "<上游模型标识>",
    "usage": { "prompt_tokens": 45, "completion_tokens": 120, "total_tokens": 165 }
  }
}
```

```json
{
  "success": false,
  "code": "RATE_LIMITED",
  "message": "请求过于频繁，请稍后再试"
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `data.content` | string | 完整回复文本 |
| `data.model` | string | 实际响应的上游模型标识（仅供排查参考，App 不应依赖） |
| `data.usage` | object | token 用量：`prompt_tokens` / `completion_tokens` / `total_tokens` |

### 5.6 人物设定（system）

- `system` 由 **App 端下发**（开发者控制），终端用户输入走 `messages`，两者互不干扰，用户无法通过对话修改它
- **上游模型的出厂人设**：不传 `system` 时，模型可能自称其出厂设定的身份（这是模型供应商的出厂行为，并非平台注入）。**建议每次调用都传 `system`** 并明确指定助手名字与定位（如「你是小助手，本 App 的智能助手」），实测可稳定覆盖出厂人设
- 多角色玩法：不同功能页下发不同 `system`（翻译助手 / 角色扮演 / 客服 / 学习辅导…）

### 5.7 Kotlin 完整接入代码

依赖：OkHttp（无需额外 SSE 库），协程中调用。

```kotlin
class AppAiClient(
    private val baseUrl: String,       // 例：https://example.com
    private val appId: String,         // <APP_ID>
    private val appSecret: String      // <APP_SECRET>
) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(120, TimeUnit.SECONDS)     // AI 生成时间较长，read 超时要给足
        .build()

    private val json = Json { ignoreUnknownKeys = true }

    /** 统一组装请求（签名 + 网关放行头） */
    private fun buildRequest(body: ByteArray): Request {
        val signHeaders = Signer.headers(appId, appSecret, body)
        val rb = Request.Builder()
            .url("$baseUrl/api/app/ai/chat")
            .header("User-Agent", "MyApp/1.0 (Android)")     // 网关要求：≥10字符且无爬虫关键词
            .header("X-Client-Type", "software")             // 网关要求：软件端标识
            .post(body.toRequestBody("application/json".toMediaType()))
        signHeaders.forEach { (k, v) -> rb.header(k, v) }
        return rb.build()
    }

    // ---------- 非流式 ----------
    suspend fun chat(
        system: String,
        history: List<Pair<String, String>>,   // (role, content)，role = "user"/"assistant"
        temperature: Double = 0.7,
        maxTokens: Int = 2000
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = buildJsonObject {
                put("stream", false)
                put("system", system)
                put("temperature", temperature)
                put("max_tokens", maxTokens)
                put("messages", buildJsonArray {
                    history.forEach { (role, content) ->
                        addJsonObject { put("role", role); put("content", content) }
                    }
                })
            }.toString().toByteArray(Charsets.UTF_8)        // 序列化一次，签名与发送共用

            client.newCall(buildRequest(payload)).execute().use { resp ->
                val text = resp.body!!.string()
                val root = json.parseToJsonElement(text).jsonObject
                if (root["success"]?.jsonPrimitive?.booleanOrNull == true) {
                    root["data"]!!.jsonObject["content"]!!.jsonPrimitive.content
                } else {
                    val code = root["code"]?.jsonPrimitive?.contentOrNull ?: "UNKNOWN"
                    val msg = root["message"]?.jsonPrimitive?.contentOrNull ?: "请求失败"
                    throw AiApiException(resp.code, code, msg)
                }
            }
        }
    }

    // ---------- 流式：onDelta 在子线程回调，切主线程再更新 UI ----------
    suspend fun chatStream(
        system: String,
        history: List<Pair<String, String>>,
        temperature: Double = 0.7,
        maxTokens: Int = 2000,
        onDelta: (String) -> Unit
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = buildJsonObject {
                put("stream", true)
                put("system", system)
                put("temperature", temperature)
                put("max_tokens", maxTokens)
                put("messages", buildJsonArray {
                    history.forEach { (role, content) ->
                        addJsonObject { put("role", role); put("content", content) }
                    }
                })
            }.toString().toByteArray(Charsets.UTF_8)

            client.newCall(buildRequest(payload)).execute().use { resp ->
                check(resp.isSuccessful) {
                    val err = json.parseToJsonElement(resp.body!!.string()).jsonObject
                    throw AiApiException(resp.code,
                        err["code"]?.jsonPrimitive?.contentOrNull ?: "UNKNOWN",
                        err["message"]?.jsonPrimitive?.contentOrNull ?: "请求失败")
                }
                val full = StringBuilder()
                resp.body!!.source().use { src ->
                    while (true) {
                        val line = src.readUtf8Line() ?: break
                        if (!line.startsWith("data: ")) continue
                        val data = line.removePrefix("data: ").trim()
                        if (data == "[DONE]") break
                        val delta = runCatching {
                            val choices = json.parseToJsonElement(data)
                                .jsonObject["choices"]?.jsonArray ?: return@runCatching null
                            choices.firstOrNull()?.jsonObject
                                ?.get("delta")?.jsonObject
                                ?.get("content")?.jsonPrimitive?.contentOrNull
                        }.getOrNull() ?: continue          // 心跳/结束帧等无内容行直接跳过
                        full.append(delta)
                        onDelta(delta)                     // 逐字上屏
                    }
                }
                full.toString()
            }
        }
    }
}

class AiApiException(val httpStatus: Int, val code: String, message: String) : Exception(message)
```

**ViewModel 用法示例**：

```kotlin
class ChatViewModel : ViewModel() {
    private val ai = AppAiClient(BASE_URL, APP_ID, APP_SECRET)   // 常量取占位符配置值
    private val history = mutableListOf<Pair<String, String>>()

    /** UI 层观察 stateFlow 即可实现打字机效果 */
    private val _streamingText = MutableStateFlow("")
    val streamingText: StateFlow<String> = _streamingText

    fun send(userInput: String) = viewModelScope.launch {
        history.add("user" to userInput)
        _streamingText.value = ""
        ai.chatStream(
            system = "你是小助手，本 App 的智能助手，回答温柔简短",
            history = history.toList(),
            onDelta = { delta -> _streamingText.value += delta }   // 已在子线程，Flow 自动切线程
        ).onSuccess { full ->
            history.add("assistant" to full)
        }.onFailure { e ->
            // 按 code 提示用户：签名错误找服务端、429 提示稍后再试、502 提示网络/服务波动
        }
    }
}
```

## 6. 错误码

### 6.1 网关层

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `BOT_DETECTED` | 403 | UA 缺失 / 过短 / 含爬虫关键词，请求被反爬拦截 | 检查 User-Agent 与 `X-Client-Type`（见 2.2） |

### 6.2 签名层

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `MISSING_SIGNATURE` | 401 | 缺少任一签名头 | 检查 4 个 `X-` 头是否都带上 |
| `INVALID_APP_ID` | 401 | APP_ID 格式非法或不存在 | 核对 `APP_ID` |
| `APP_DISABLED` | 403 | 应用被停用 | 联系管理员 |
| `TIMESTAMP_EXPIRED` | 401 | 与服务端时差超过 ±5 分钟 | **同步设备时间**；勿缓存 timestamp |
| `INVALID_NONCE` | 401 | nonce 不符合 16~64 位 `[A-Za-z0-9_-]` | 用 UUID 去横线（32 位） |
| `REPLAY_DETECTED` | 401 | nonce 重复使用 | **每次请求重新生成 nonce**（禁止复用随机源） |
| `SIGNATURE_MISMATCH` | 401 | 签名计算不符 | 99% 是 rawBody 不一致：确认签名与发送用同一份字节；确认 HMAC 输出为小写 hex |

### 6.3 业务层

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `INVALID_BODY` | 400 | 请求体不是合法 JSON | 检查序列化 |
| `INVALID_MESSAGES` | 400 | messages 缺失 / 为空 / 全部非法 | 至少传一条 `role=user` |
| `RATE_LIMITED` | 429 | 触发限流（IP 10 次/分 或 APP 30 次/分） | 提示「稍后再试」；加指数退避重试 |
| `AI_UPSTREAM_ERROR` | 502 | 上游模型服务异常 | 提示「AI 繁忙，请重试」；可 2~3 秒后重试一次 |
| `success: false` | 200 | 少数兜底错误 | **以 `success` 字段判定成败**，勿只看 HTTP 状态 |

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | 2026-12-12 | 首次对外发布：`POST /api/app/ai/chat` 对话接口，支持 SSE 流式与非流式返回、`system` 人设控制、HMAC-SHA256 签名鉴权 |

## 8. 附录 A：注意事项与最佳实践

1. **每次请求都要重新签名**：timestamp、nonce 均不可复用；不要做「预签名缓存」
2. **设备时间**：用户手机时间不准会触发 `TIMESTAMP_EXPIRED`，可在收到该错误时用服务器时间校准（或提示用户检查时间设置）
3. **流式 UI**：`onDelta` 回调在 IO 线程，更新 UI 必须切主线程（Flow / LiveData 自动处理）
4. **超时设置**：read 超时建议 ≥ 120 秒（长回复生成需要时间）；连接超时 15 秒足够
5. **多轮管理**：App 自己维护 history 数组（含 assistant 回复），单次请求最多带 30 条，超出服务端只取最近 30 条；建议 App 侧也做本地截断以省流量
6. **密钥安全**：APP_SECRET 不入库、不打日志；建议放 BuildConfig 混淆或由 App 后端代理签名
7. **模型由服务端控制**：请求中传 `model` 字段会被忽略；服务端配置了多上游自动降级链，个别渠道异常时自动切换，App 无感知
8. **重试策略**：仅对 `AI_UPSTREAM_ERROR` 与网络异常重试（最多 2 次）；签名类错误重试无意义
9. **不要依赖社区能力**：本接口是纯对话通道，AI 不会也不能替用户发帖 / 查帖

## 9. 附录 B：接入 Checklist

- [ ] 拿到 `APP_ID` / `APP_SECRET`，安全存储
- [ ] 请求头齐备：`User-Agent`（合规）、`X-Client-Type: software`、签名四头
- [ ] 签名实现：sha256 → hmac → 小写 hex；rawBody 只序列化一次
- [ ] 每次请求传 `system`（避免模型沿用出厂人设）
- [ ] 流式解析：按行读、`data: ` 前缀、判空 `choices`、`[DONE]` 结束
- [ ] 错误处理：按 `code` 分支提示；429 / 502 可重试，401 检查签名
- [ ] 超时：connect 15s / read 120s
- [ ] 联调通过后再切换到生产地址
