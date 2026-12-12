# 软件端 AI API 接入文档（Android）

> 面向安卓客户端开发者的 AI 对话接口接入指南。
> 本接口是**论坛平台专供软件端（App）的 AI 转发通道**，与社区网页版 AI（烬火社区助手 / 论坛工具）完全隔离：独立提示词体系、无任何论坛工具注入、人设完全由 App 控制。

---

## 一、接口概述

| 项 | 值 |
|----|----|
| 接口地址 | `POST {域名}/api/app/ai/chat` |
| 当前域名 | `https://your-app.dev.coze.site`（部署变更后以最新为准） |
| 鉴权方式 | HMAC-SHA256 请求签名（AppId + AppSecret） |
| 响应格式 | 默认 SSE 流式（打字机效果）；`stream:false` 返回完整 JSON |
| 上游模型 | 服务端控制，**App 不可指定**；带自动降级链 |
| 限流 | 同一 IP 10 次/分钟 + 同一 App 30 次/分钟 |

**能力边界**：
- ✅ 多轮对话、系统人物设定（system prompt）、自定义温度与长度
- ✅ 流式输出（逐字上屏）
- ❌ 不提供论坛操作工具（发帖/查询等），纯文本对话
- ❌ 不允许 App 指定模型名

---

## 二、接入准备

### 2.1 获取凭证

向论坛管理方申请，获得一对凭证：

```
appId    = community-app-xxxxxxxx        （格式：community-app- + 8 位十六进制）
appSecret = 64 位十六进制字符串           （务必保存在 App 服务端或加固存储，禁止明文硬编码在客户端代码仓库）
```

### 2.2 网关放行要求（重要，缺一会被 403 拦截）

平台网关有反爬检测，安卓请求必须同时满足：

1. **User-Agent 长度 ≥ 10 字符**，且不含以下关键词（不区分大小写）：
   `bot` / `crawler` / `spider` / `scraper` / `curl` / `wget` / `python-requests` / `httpclient` / `java/` / `go-http-client` / `node-fetch` / `axios` / `scrapy` / `phantomjs` / `headless` / `selenium` / `puppeteer` / `playwright`
   - ⚠️ 若 App 内嵌 WebView 或使用特殊 HTTP 栈，检查其默认 UA
   - 建议：显式设置 `User-Agent: 你的App名/版本 (Android)`，如 `MyReader/1.2 (Android 14)`
2. 请求头携带 `X-Client-Type: software`（用于网关识别软件端流量）

被拦截时返回 `403 {"error":"Access denied","code":"BOT_DETECTED"}`。

---

## 三、签名算法

每个请求需要 4 个签名相关头：

| 请求头 | 说明 |
|--------|------|
| `X-App-Id` | 分配的 appId |
| `X-Timestamp` | 当前毫秒时间戳（与服务端偏差 ≤ 5 分钟） |
| `X-Nonce` | 随机串，16~64 位，仅允许 `A-Za-z0-9_-`，**一次一用**（重复使用返回 REPLAY_DETECTED） |
| `X-Signature` | 签名，计算方式见下 |

**签名串拼接**（三行，用 `\n` 分隔）：

```
stringToSign = timestamp + "\n" + nonce + "\n" + sha256Hex(rawBody)
signature    = hmacSha256Hex(appSecret, stringToSign)   // 小写 hex
```

其中 `rawBody` 是**实际发送的 HTTP 请求体原始字节**（UTF-8）。

> ⚠️ 最常见的接入错误：先序列化 JSON 拿去签名，发送时又重新序列化一遍——两次序列化字段顺序不同导致签名不符（SIGNATURE_MISMATCH）。正确做法：**序列化一次得到 ByteArray，签名与发送共用它**。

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

---

## 四、接口定义

### 4.1 请求体

```jsonc
{
  "messages": [                                       // 必填，最多 30 条（超出自动截取最近 30 条）
    { "role": "user", "content": "你好" },
    { "role": "assistant", "content": "……" },         // 多轮历史按时间顺序传入
    { "role": "user", "content": "给我讲个故事" }
  ],
  "system": "你是小星，阅读App的智能助手，回答温柔简短",  // 强烈建议传，见 4.4 人物设定
  "temperature": 0.7,                                 // 可选，0~2，默认 0.7（越高越随机）
  "max_tokens": 2000,                                 // 可选，100~8000，默认 2000
  "stream": true                                      // 可选，默认 true
}
```

| 字段 | 类型 | 必填 | 约束 | 非法行为 |
|------|------|:----:|------|----------|
| `messages` | array | 是 | 每条 `role` ∈ {user, assistant}，`content` 非空字符串，单条超 8000 字符自动截断 | HTTP 400 `INVALID_MESSAGES` |
| `system` | string | 否 | ≤ 4000 字符（超长截断），注入为对话首条系统消息 | 非字符串则忽略 |
| `temperature` | number | 否 | 0~2，越界自动钳制 | 非数字用默认值 |
| `max_tokens` | number | 否 | 100~8000，越界自动钳制 | 非数字用默认值 |
| `stream` | boolean | 否 | — | 非布尔按默认 true |

### 4.2 流式响应（`stream: true`，推荐）

响应头：`Content-Type: text/event-stream`

内容为 **OpenAI 兼容 SSE**，按行解析：

```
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

### 4.3 非流式响应（`stream: false`）

```jsonc
// 成功
{
  "success": true,
  "data": {
    "content": "从前有一座山……",         // 完整回复文本
    "model": "agnes-3.0-flash",
    "usage": { "prompt_tokens": 45, "completion_tokens": 120, "total_tokens": 165 }
  }
}

// 失败（HTTP 状态码为 400/401/403/429/502，见错误码表）
{
  "success": false,
  "code": "RATE_LIMITED",
  "message": "请求过于频繁，请稍后再试"
}
```

### 4.4 人物设定（system）

- `system` 由 **App 端下发**（开发者控制），终端用户输入走 `messages`，两者互不干扰，用户无法通过对话修改它
- **[重要] 上游模型出厂人设**：不传 `system` 时模型会自称 **"Agnes-3.0-flash，由 Sapiens AI 开发"**——这是模型供应商的出厂设定，并非平台注入。**建议每次调用都传 `system`** 并明确指定助手名字与定位（如"你是小星，XX App 的智能助手"），实测可 100% 覆盖，模型不再自称 Agnes
- 多角色玩法：不同功能页下发不同 `system`（翻译助手 / 角色扮演 / 客服 / 学习辅导…）

---

## 五、Kotlin 完整接入代码

依赖：OkHttp（无需额外 SSE 库）。协程中调用。

```kotlin
class AppAiClient(
    private val baseUrl: String,       // 例：https://44e50670-....dev.coze.site
    private val appId: String,
    private val appSecret: String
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
    private val ai = AppAiClient(BASE_URL, APP_ID, APP_SECRET)
    private val history = mutableListOf<Pair<String, String>>()

    /** UI 层观察 stateFlow 即可实现打字机效果 */
    private val _streamingText = MutableStateFlow("")
    val streamingText: StateFlow<String> = _streamingText

    fun send(userInput: String) = viewModelScope.launch {
        history.add("user" to userInput)
        _streamingText.value = ""
        ai.chatStream(
            system = "你是小星，阅读App的智能助手，回答温柔简短",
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

---

## 六、错误码总表

### 6.1 网关层

| HTTP | code | 原因 | App 处理建议 |
|------|------|------|--------------|
| 403 | `BOT_DETECTED` | UA 缺失/过短/含爬虫关键词 | 检查 User-Agent 设置（见 2.2） |

### 6.2 签名层（均为 401，APP_DISABLED 为 403）

| code | 原因 | 处理 |
|------|------|------|
| `MISSING_SIGNATURE` | 缺少任一签名头 | 检查 4 个 X- 头是否都带上 |
| `INVALID_APP_ID` | appId 格式非法或不存在 | 核对 appId |
| `APP_DISABLED` | 应用被停用（403） | 联系管理方 |
| `TIMESTAMP_EXPIRED` | 与服务端时差超 ±5 分钟 | **同步设备时间**；勿缓存 timestamp |
| `INVALID_NONCE` | nonce 不符合 16~64 位 `[A-Za-z0-9_-]` | 用 UUID 去横线（32 位） |
| `REPLAY_DETECTED` | nonce 重复使用 | **每次请求重新生成 nonce**（禁止复用随机源） |
| `SIGNATURE_MISMATCH` | 签名计算不符 | 99% 是 rawBody 不一致：确认签名与发送用同一份字节；确认 HMAC 输出为小写 hex |

### 6.3 业务层

| HTTP | code | 原因 | App 处理建议 |
|------|------|------|--------------|
| 400 | `INVALID_BODY` | 请求体不是合法 JSON | 检查序列化 |
| 400 | `INVALID_MESSAGES` | messages 缺失/为空/全部非法 | 至少传一条 role=user |
| 429 | `RATE_LIMITED` | 触发限流（IP 10 次/分 或 APP 30 次/分） | 提示"稍后再试"；加指数退避重试 |
| 502 | `AI_UPSTREAM_ERROR` | 上游模型服务异常 | 提示"AI 繁忙，请重试"；可 2~3 秒后重试一次 |
| 200 | `success:false` | 少数兜底错误 | **以 success 字段判定成败**，勿只看 HTTP 状态 |

---

## 七、注意事项与最佳实践

1. **每次请求都要重新签名**：timestamp、nonce 均不可复用；不要做"预签名缓存"
2. **设备时间**：用户手机时间不准会触发 `TIMESTAMP_EXPIRED`，可在收到该错误时用服务器时间校准（或提示用户检查时间设置）
3. **流式 UI**：`onDelta` 回调在 IO 线程，更新 UI 必须切主线程（Flow/LiveData 自动处理）
4. **超时设置**：read 超时建议 ≥ 120 秒（长回复生成需要时间）；连接超时 15 秒足够
5. **多轮管理**：App 自己维护 history 数组（含 assistant 回复），单次请求最多带 30 条，超出服务端只取最近 30 条；建议 App 侧也做本地截断以省流量
6. **密钥安全**：appSecret 不入库、不打日志；建议放 BuildConfig 混淆或由 App 后端代理签名
7. **模型由服务端控制**：请求中传 `model` 字段会被忽略；服务端带自动降级链（主模型 → agnes-3.0-flash → agnes-2.5-flash），上游个别渠道下线时自动切换，App 无感知
8. **重试策略**：仅对 `AI_UPSTREAM_ERROR` 与网络异常重试（最多 2 次）；签名类错误重试无意义
9. **不要依赖论坛能力**：本接口是纯对话通道，AI 不会也不能替用户发帖/查帖子

---

## 八、接入 Checklist

- [ ] 拿到 appId / appSecret，安全存储
- [ ] 请求头四件套：`User-Agent`（合规）、`X-Client-Type: software`、签名四头
- [ ] 签名实现：sha256 → hmac → 小写 hex；rawBody 只序列化一次
- [ ] 每次请求传 `system`（覆盖出厂 Agnes 人设）
- [ ] 流式解析：按行读、`data: ` 前缀、判空 choices、`[DONE]` 结束
- [ ] 错误处理：按 code 分支提示；429/502 可重试，401 检查签名
- [ ] 超时：connect 15s / read 120s
- [ ] 联调通过后再接入生产域名
