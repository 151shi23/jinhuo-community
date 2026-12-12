# 软件功能激活码系统 接入文档

> 面向安卓 App 开发者与社区管理员：说明「用户签到获得的激活码，如何在 App 中安全地一码解锁一次功能」——功能执行失败可回滚且不扣码，并发与重放均不会重复扣码。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v2.0 |
| 适用范围 | 软件端（安卓 App）对接 `/api/app/activation/*` 激活码校验与核销接口；管理侧激活码运营说明 |
| 更新日期 | 2026-12-12 |

## 1. 概述

### 1.1 能力简介

社区用户在网页端**每日签到**即可获得一个激活码，或在管理侧批量预生成的码池中自动领取一个。用户在 App 中输入激活码，经 **验证 → 执行功能 → 确认核销 / 回滚** 的流程，可**解锁一次**对应功能；若功能执行出错，调用回滚接口后激活码**不会被扣除**。

### 1.2 激活码从哪里来（双通道）

```text
通道 A：管理员批量预生成
  管理后台批量生成 N 个码 ──► 待领取池（未分配、来源标记为批量生成）

通道 B：用户签到实时生成
  用户每日签到 ──► 实时生成一个码，直接归属该用户

用户每日签到时的分配策略：
  ① 待领取池中有码 ──► 按 FIFO 自动分配一个给该用户（原子操作，并发安全）
  ② 待领取池为空   ──► 回退为实时生成
  一天一码：服务端保证同一用户同一自然日只会获得一个激活码
```

**App 端无感知**：无论码来自哪个通道，格式、核销流程、接口协议完全相同。

### 1.3 App 端两阶段核销流程

```text
┌──────────┐   ① verify（验证 + 锁定，返回 operation_token）
│ 安卓 App │ ────────────────────────────────────────► 服务端
│          │        （激活码进入 10 分钟锁定态）
│  执行功能 │
│          │   ②a 成功 ─► confirm（核销，扣除）        ─► 服务端
│          │   ②b 失败 ─► release（回滚，不扣除）      ─► 服务端
└──────────┘
   ※ App 若崩溃未调用任何接口 ─► 锁定 10 分钟后自动恢复可用（不扣除）
```

### 1.4 激活码状态机

```text
                    ┌──────────────┐
   verify 成功      │              │  confirm ─► redeemed（已核销，终态）
   active ─────────►│    locked    │
                    │  （10 分钟）  │  release / 锁定超时 ─► active
                    └──────────────┘

   active ──── 管理员作废 ────► revoked ──── 管理员恢复 ────► active
   redeemed 为终态，不可作废、不可恢复
```

| 状态 | 含义 | App verify 结果 |
|------|------|-----------------|
| `active` | 未使用（未被领取或已领取未使用） | 可正常验证 |
| `locked` | 正在被某次操作锁定中 | `LOCK_IN_PROGRESS` |
| `redeemed` | 已核销 | `ALREADY_REDEEMED` |
| `revoked` | 已被管理员作废 | `CODE_REVOKED` |

### 1.5 安全机制总览

| 机制 | 说明 |
|------|------|
| 密码学随机激活码 | 15 位大写字母与数字（去除易混淆的 I/O/0/1），组合空间超过 10^21，逐条枚举不可行 |
| HMAC-SHA256 请求签名 | App 持有 APP_SECRET，对每次请求签名；SECRET 不经网络传输 |
| 时间戳窗口 | 请求时间与服务器偏差超过 ±5 分钟直接拒绝 |
| nonce 防重放 | 每次请求必须携带全新随机 nonce，服务端一次性消费 |
| 请求体摘要绑定 | 签名覆盖 body 的 SHA-256，防篡改 |
| 恒定时间比较 | 签名比对采用恒定时间比较，防时序攻击 |
| 原子状态机 | 核销/回滚均为服务端原子条件更新，并发重复核销不可能发生 |
| 一次性 operation_token | verify 返回的令牌服务端仅保存哈希，confirm/release 必须精确匹配 |
| 多层限流 + 失败锁定 | verify 接口按 IP / APP 双层限流；连续失败 30 次封禁该 IP 15 分钟 |
| 哈希索引存储 | 服务端以激活码的哈希值作为查询索引，即使数据泄露也无法反推可用码 |
| 全量审计 | 每次验证/核销/回滚均记录审计日志（不含激活码明文） |

## 2. 基础信息

| 项 | 内容 |
|----|------|
| 基础地址 | `https://example.com`（部署变更后以最新下发的地址为准） |
| 接口路径前缀 | `/api/app/activation` |
| 请求方法 | 全部为 `POST` |
| 内容类型 | `Content-Type: application/json; charset=utf-8` |
| 鉴权方式 | HMAC-SHA256 请求签名（`APP_ID` + `APP_SECRET`），见第 3 节 |
| 响应格式 | JSON（UTF-8） |
| 凭证获取 | 由平台管理员在管理后台的「App 接入凭证」页面创建、查看与重置；也可由管理员通过管理侧接口下发（请求头携带管理员令牌 `Authorization: Bearer <ADMIN_TOKEN>`） |

> ⚠️ `APP_SECRET` 等同于密码：只能保存在 App 服务端配置或加固后的客户端安全区，禁止硬编码明文、禁止提交到代码仓库、禁止写入日志。一旦泄露，立即在管理后台「App 接入凭证」页面重置。

## 3. 通用约定

### 3.1 通用请求头

| Header | 必填 | 说明 | 示例 |
|--------|:----:|------|------|
| `Content-Type` | 是 | 固定 `application/json; charset=utf-8` | `application/json; charset=utf-8` |
| `X-Client-Type` | 是 | **固定值 `software`**。网关靠此头识别合法的软件端流量；缺失时会被反爬风控拦截（`BOT_DETECTED`）或触发额外限流 | `software` |
| `X-App-Id` | 是 | 管理员发放的 APP_ID | `<APP_ID>` |
| `X-Timestamp` | 是 | 当前毫秒时间戳 | `1730000000000` |
| `X-Nonce` | 是 | 16~64 位随机串，**每次请求必须不同**，仅允许 `A-Za-z0-9_-` | `<随机串>` |
| `X-Signature` | 是 | 按 3.2 算法计算的小写 hex 签名（64 字符） | `<签名值>` |

> ⚠️ **为什么必须带 `X-Client-Type: software`**：网关对无此头的请求会执行爬虫检测与访问限流。携带该头后，App 流量只受激活码接口自身的业务限流约束。

### 3.2 签名算法（所有 `/api/app/activation/*` 接口通用）

```text
body_hash  = SHA256_HEX( 原始请求体字节（UTF-8） )
canonical  = timestamp + "\n" + nonce + "\n" + body_hash
signature  = HMAC_SHA256_HEX( APP_SECRET, canonical )
```

- 输出统一为**小写十六进制**
- `body_hash` 必须基于**实际发送的原始字节**计算，签名与发送共用同一份字节
- `appSecret` 作为 HMAC 的密钥，不参与网络传输

### 3.3 nonce 与时间戳规则

| 项 | 规则 |
|----|------|
| nonce 长度 | 16~64 位，仅允许 `A-Za-z0-9_-` |
| nonce 唯一性 | 一次一用，服务端消费后即失效；重复使用返回 `REPLAY_DETECTED` |
| nonce 生成 | 使用安全随机源（如 `SecureRandom`、UUID 去横线），禁止自增、时间戳拼接等可预测方式 |
| 时间戳 | 毫秒级 Unix 时间戳，与服务端偏差不得超过 ±5 分钟，否则返回 `TIMESTAMP_EXPIRED` |
| 时间戳缓存 | 不可缓存复用；每次请求重新取当前时间 |

### 3.4 签名计算示例（命令行）

```bash
BODY='{"code":"ABCDE-FGHJK-LMNPQ"}'
TS=$(($(date +%s) * 1000))
NONCE=$(openssl rand -hex 16)

BODY_HASH=$(printf '%s' "$BODY" | openssl dgst -sha256 -hex | sed 's/^.* //')
CANONICAL=$(printf '%s\n%s\n%s' "$TS" "$NONCE" "$BODY_HASH")
SIGNATURE=$(printf '%s' "$CANONICAL" | openssl dgst -sha256 -hmac "<APP_SECRET>" -hex | sed 's/^.* //')

curl -X POST "https://example.com/api/app/activation/verify" \
  -H "Content-Type: application/json; charset=utf-8" \
  -H "X-Client-Type: software" \
  -H "X-App-Id: <APP_ID>" \
  -H "X-Timestamp: $TS" \
  -H "X-Nonce: $NONCE" \
  -H "X-Signature: $SIGNATURE" \
  -d "$BODY"
```

### 3.5 响应结构

所有业务接口返回 HTTP 200 + JSON，用 `success` 与 `code` 字段区分结果：

| 字段 | 类型 | 说明 |
|------|------|------|
| `success` | boolean | 是否成功，**以此字段判定成败**，不要只看 HTTP 状态码 |
| `code` | string | 结果码，成功为 `OK`，失败见第 6 节 |
| `message` | string | 面向用户的提示文案，可直接展示 |
| 其他字段 | — | 各接口专有，见第 5 节 |

### 3.6 错误响应规范

```json
{
  "success": false,
  "code": "SIGNATURE_MISMATCH",
  "message": "签名校验失败"
}
```

- 签名层与网关层错误使用 HTTP 401 / 403 状态码
- 限流类错误使用 HTTP 429
- 业务层错误统一为 HTTP 200 + `success: false` + 具体 `code`
- `code` 为稳定枚举，可据此做程序化分支；`message` 仅用于展示

### 3.7 限流

| 维度 | 阈值 | 触发后 |
|------|------|--------|
| 单 IP | verify 接口按 IP 限流 | HTTP 429，`code = RATE_LIMITED`，需退避重试 |
| 单 APP | verify 接口按 APP_ID 限流 | HTTP 429，`code = RATE_LIMITED`，需退避重试 |
| 失败次数 | 连续失败 30 次 | 该 IP 封禁 15 分钟，返回 `TOO_MANY_FAILURES` |

建议采用指数退避重试（首次 1s，之后倍增，最多 2~3 次），并避免在客户端形成并发风暴。

### 3.8 安卓 Kotlin 参考实现（可直接复制）

```kotlin
import java.security.SecureRandom
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import java.security.MessageDigest

object ActivationApiClient {
    // TODO: 由管理员发放的凭证，建议通过服务端下发或 NDK / 混淆保护
    private const val APP_ID = "<APP_ID>"
    private const val APP_SECRET = "<APP_SECRET>"
    private const val BASE_URL = "https://example.com"

    private val random = SecureRandom()
    private val noncePool = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-"

    private fun randomNonce(length: Int = 24): String =
        buildString { repeat(length) { append(noncePool[random.nextInt(noncePool.length)]) } }

    private fun sha256Hex(data: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(data)
            .joinToString("") { "%02x".format(it) }

    private fun hmacSha256Hex(key: String, data: String): String {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(key.toByteArray(Charsets.UTF_8), "HmacSHA256"))
        return mac.doFinal(data.toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it) }
    }

    /**
     * 发起带签名的 POST 请求
     * @param path     如 /api/app/activation/verify
     * @param jsonBody 紧凑 JSON 字符串（签名与发送共用同一份字节）
     */
    fun signedPost(path: String, jsonBody: String): String {
        val timestamp = System.currentTimeMillis().toString()
        val nonce = randomNonce()
        val bodyHash = sha256Hex(jsonBody.toByteArray(Charsets.UTF_8))
        val canonical = "$timestamp\n$nonce\n$bodyHash"
        val signature = hmacSha256Hex(APP_SECRET, canonical)

        val url = java.net.URL(BASE_URL + path)
        val conn = url.openConnection() as javax.net.ssl.HttpsURLConnection
        conn.requestMethod = "POST"
        conn.doOutput = true
        conn.connectTimeout = 10_000
        conn.readTimeout = 15_000
        conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
        conn.setRequestProperty("X-Client-Type", "software")
        conn.setRequestProperty("X-App-Id", APP_ID)
        conn.setRequestProperty("X-Timestamp", timestamp)
        conn.setRequestProperty("X-Nonce", nonce)
        conn.setRequestProperty("X-Signature", signature)
        conn.outputStream.use { it.write(jsonBody.toByteArray(Charsets.UTF_8)) }

        return conn.inputStream.bufferedReader().use { it.readText() }
    }

    /** 完整示例：验证 → 执行功能 → confirm / release */
    fun unlockFeature(code: String, runFeature: () -> Boolean): Boolean {
        // ① 验证并锁定
        val verifyResp = signedPost(
            "/api/app/activation/verify",
            """{"code":"$code"}"""
        )
        val verifyJson = org.json.JSONObject(verifyResp)
        if (!verifyJson.optBoolean("success")) {
            // CODE_NOT_FOUND / ALREADY_REDEEMED / CODE_REVOKED / LOCK_IN_PROGRESS ...
            return false
        }
        val operationToken = verifyJson.getString("operation_token")

        // ② 执行你的功能逻辑
        val featureOk = try { runFeature() } catch (e: Exception) { false }

        // ③ 成功核销 / 失败回滚（二选一，必须调用）
        val action = if (featureOk) "confirm" else "release"
        val payload = """{"operation_token":"$operationToken","reason":"${if (featureOk) "" else "feature failed"}"}"""
        signedPost("/api/app/activation/$action", payload)

        return featureOk
    }
}
```

> **重要**：签名必须基于**实际发送的原始字节**。示例中 body 与签名使用同一字符串，保证一致。

## 4. 接口清单

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| `POST` | `/api/app/activation/check` | 校验激活码（只读，不锁定） | HMAC 签名 |
| `POST` | `/api/app/activation/verify` | 验证并锁定，返回 `operation_token`（两阶段·第一阶段） | HMAC 签名 |
| `POST` | `/api/app/activation/confirm` | 确认核销（功能执行成功后调用） | HMAC 签名 |
| `POST` | `/api/app/activation/release` | 回滚释放（功能执行失败时调用，不扣除） | HMAC 签名 |

## 5. 接口详情

### 5.1 校验激活码（只读，不锁定）

**功能说明**：仅查询激活码当前状态，不改变任何状态，也不产生锁定。适用于输入框失焦时做一次即时校验。

**请求参数**

| 参数 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| `code` | string | 是 | 激活码，格式 `XXXXX-XXXXX-XXXXX` |

**请求示例**

```http
POST /api/app/activation/check HTTP/1.1
Host: example.com
Content-Type: application/json; charset=utf-8
X-Client-Type: software
X-App-Id: <APP_ID>
X-Timestamp: <毫秒时间戳>
X-Nonce: <随机串>
X-Signature: <签名值>

{"code":"ABCDE-FGHJK-LMNPQ"}
```

**成功响应**

```json
{"success": true, "valid": true, "redeemable": true, "status": "active", "feature": "default", "message": "激活码有效且可使用"}
```

```json
{"success": true, "valid": true, "redeemable": false, "status": "redeemed", "message": "激活码已被使用"}
```

```json
{"success": true, "valid": true, "redeemable": false, "status": "revoked", "message": "激活码已被作废"}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `valid` | boolean | 激活码是否存在 |
| `redeemable` | boolean | 当前是否可核销 |
| `status` | string | `active` / `locked` / `redeemed` / `revoked`；不存在时为 `NOT_FOUND` |
| `feature` | string | 该码解锁的功能标识 |

**失败响应**

```json
{"success": true, "valid": false, "redeemable": false, "status": "NOT_FOUND", "message": "激活码不存在"}
```

### 5.2 验证并锁定（两阶段·第一阶段）★核心接口

**功能说明**：验证激活码可用性并将其置为 `locked`（锁定 10 分钟），同时返回一次性 `operation_token`。App 必须在锁定有效期内执行功能，并在结束后调用 confirm 或 release。

**请求参数**

| 参数 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| `code` | string | 是 | 激活码，格式 `XXXXX-XXXXX-XXXXX` |
| `operation_id` | string | 否 | 业务幂等键（如业务订单号），同一业务操作重复提交时可据此识别 |

**请求示例**

```http
POST /api/app/activation/verify HTTP/1.1
Host: example.com
Content-Type: application/json; charset=utf-8
X-Client-Type: software
X-App-Id: <APP_ID>
X-Timestamp: <毫秒时间戳>
X-Nonce: <随机串>
X-Signature: <签名值>

{"code":"ABCDE-FGHJK-LMNPQ","operation_id":"biz-order-123"}
```

**成功响应**

```json
{
  "success": true,
  "code": "OK",
  "operation_token": "<OPERATION_TOKEN>",
  "lock_expires_in_ms": 600000,
  "feature": "default",
  "message": "验证成功，激活码已锁定，请执行功能后确认核销"
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `operation_token` | string | 128 位十六进制一次性令牌，**仅本次响应返回一次**，服务端只保存其哈希 |
| `lock_expires_in_ms` | number | 锁定时长（毫秒），超时未确认则自动恢复为 `active` |
| `feature` | string | 本次解锁的功能标识，App 据此决定解锁哪项功能 |

**失败响应**

```json
{
  "success": false,
  "code": "LOCK_IN_PROGRESS",
  "message": "激活码正在使用中，请稍后重试",
  "lock_remaining_ms": 423000
}
```

```json
{"success": false, "code": "CODE_REVOKED", "message": "激活码已失效，请联系管理员"}
```

```json
{"success": false, "code": "TOO_MANY_FAILURES", "message": "失败次数过多，请 15 分钟后再试"}
```

`code` 取值与处理建议见第 6 节。

### 5.3 确认核销（功能执行成功后调用）

**功能说明**：功能执行成功后提交核销，激活码由 `locked` 变为 `redeemed`（终态，不可再次使用）。

**请求参数**

| 参数 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| `operation_token` | string | 是 | verify 返回的一次性令牌 |

**请求示例**

```http
POST /api/app/activation/confirm HTTP/1.1
Host: example.com
Content-Type: application/json; charset=utf-8
X-Client-Type: software
X-App-Id: <APP_ID>
X-Timestamp: <毫秒时间戳>
X-Nonce: <随机串>
X-Signature: <签名值>

{"operation_token":"<OPERATION_TOKEN>"}
```

**成功响应**

```json
{ "success": true, "code": "OK", "redeemed": true, "message": "激活码已核销" }
```

```json
{ "success": true, "code": "OK", "redeemed": true, "idempotent": true }
```

> 第二行为网络重试导致的重复调用，服务端返回幂等成功（`idempotent: true`），**不会二次扣码**。

**失败响应**

```json
{ "success": false, "code": "ALREADY_RELEASED", "message": "本次操作已回滚，激活码已恢复可用，请重新验证" }
```

### 5.4 回滚释放（功能执行失败时调用 → 不扣除）

**功能说明**：功能执行失败时释放锁定，激活码回到 `active`，本次不计扣。

**请求参数**

| 参数 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| `operation_token` | string | 是 | verify 返回的一次性令牌 |
| `reason` | string | 否 | 回滚原因，用于审计 |

**请求示例**

```http
POST /api/app/activation/release HTTP/1.1
Host: example.com
Content-Type: application/json; charset=utf-8
X-Client-Type: software
X-App-Id: <APP_ID>
X-Timestamp: <毫秒时间戳>
X-Nonce: <随机串>
X-Signature: <签名值>

{"operation_token":"<OPERATION_TOKEN>","reason":"feature crashed"}
```

**成功响应**

```json
{ "success": true, "code": "OK", "released": true, "message": "激活码已恢复可用（本次未核销）" }
```

**失败响应**

```json
{ "success": false, "code": "NOT_LOCKED", "message": "没有匹配的锁定操作" }
```

> App 收到 `NOT_LOCKED` 时同样视为「未扣除」，无需特殊处理。

## 6. 错误码

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `BOT_DETECTED` | 403 | 请求被网关反爬风控拦截（缺少 `X-Client-Type: software` 或 UA 不合规） | 补齐请求头后重试 |
| `MISSING_SIGNATURE` | 401 | 缺少签名相关请求头 | 检查 5 个 `X-` 头是否齐全 |
| `INVALID_APP_ID` | 401 | APP_ID 格式非法或不存在 | 核对 `APP_ID` |
| `APP_DISABLED` | 403 | 客户端已被禁用 | 联系管理员 |
| `TIMESTAMP_EXPIRED` | 401 | 设备时间与服务端偏差超过 ±5 分钟 | 校准设备时间，勿缓存时间戳 |
| `INVALID_NONCE` | 401 | nonce 不符合 16~64 位 `[A-Za-z0-9_-]` | 使用安全随机串生成 |
| `REPLAY_DETECTED` | 401 | nonce 重复使用 | 每次请求重新生成 nonce |
| `SIGNATURE_MISMATCH` | 401 | 签名不匹配 | 检查 `APP_SECRET`、算法、body 字节一致性 |
| `INVALID_FORMAT` | 200 | 激活码格式不正确 | 本地按正则预校验 |
| `CODE_NOT_FOUND` | 200 | 激活码不存在或输错 | 提示用户检查输入 |
| `ALREADY_REDEEMED` | 200 | 激活码已被使用 | 提示激活码已失效 |
| `CODE_REVOKED` | 200 | 激活码已被管理员作废 | 提示「激活码已失效，请联系管理员」 |
| `LOCK_IN_PROGRESS` | 200 | 正在使用中（他人或上次操作未结束） | 读取 `lock_remaining_ms`，提示稍后重试 |
| `ALREADY_RELEASED` | 200 | 本次操作已回滚 | 重新 verify 后再执行功能 |
| `NOT_LOCKED` | 200 | 没有匹配的锁定（已核销 / 已回滚 / 令牌失效） | 视为未扣除，无需处理 |
| `RATE_LIMITED` | 429 | 触发接口限流 | 指数退避重试 |
| `TOO_MANY_FAILURES` | 429 | 失败次数过多，IP 被临时封禁 | 15 分钟后重试 |

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | — | 首个对外版本：签到获得激活码、verify / confirm / release 两阶段核销、HMAC-SHA256 签名接入 |
| v2.0 | 2026-12-12 | 激活码来源双通道（新增管理员批量预生成与待领取池）；新增 `revoked` 状态与管理侧作废/恢复能力，App 端新增错误码 `CODE_REVOKED`；管理后台新增激活码管理页面（批量生成、全链路追踪、导出）；**签名协议无变化，v1 接入方无需改动签名逻辑** |

## 8. 附录 A：接入 Checklist

- [ ] **本地预校验**：输入格式正则 `^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$`，减少无效请求
- [ ] **必带 `X-Client-Type: software`**：所有请求都要带（见 3.1），否则会被网关反爬/限流拦截
- [ ] **设备时间**：请求前确保系统时间准确（收到 `TIMESTAMP_EXPIRED` 时引导校时）
- [ ] **nonce 唯一**：使用安全随机源生成，禁止自增或复用时间戳
- [ ] **confirm / release 必达**：功能结束后无论成败都必须调用（建议持久化 pending 的 `operation_token`，崩溃恢复后补发 release 兜底；即使丢失，10 分钟后服务端也会自动恢复）
- [ ] **SECRET 保护**：勿硬编码明文常量；建议服务端下发或 NDK 存储 + 代码混淆
- [ ] **错误提示映射**：按第 6 节错误码表向用户展示友好文案（注意新增的 `CODE_REVOKED`）

## 9. 附录 B：常见问题

**Q：批量生成的码，用户怎么拿到？**

无需人工分发。用户每天在网页端签到时自动从待领取池领取一个（先进先出），码立即归属该用户，可在其「我的激活码」列表中查看。

**Q：池里的码会被领完吗？**

会。池空后签到回退为实时生成新码。管理员可在管理后台查看「待领取」数量并及时补充。

**Q：用户反馈码「已失效」但没被使用过？**

在管理后台查看该码状态：`revoked` 表示被作废（可恢复）；`redeemed` 表示已被使用，可进一步查看领取账号与使用时间。

**Q：App 收到 `CODE_REVOKED` 是什么情况？**

该码已被管理员作废。若属误操作，管理员可在管理后台恢复该码，App 重新 verify 即可正常使用。
