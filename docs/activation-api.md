# 软件功能激活码系统 — 接入文档（v2）

> 版本：v2 ｜ 更新日期：2026-10-04
>
> 本文档面向**安卓 App 开发者**与**社区管理员**。
> 社区用户在网页端**每日签到**获得激活码（或自动领取管理员预生成的激活码），在 App 中输入激活码即可**解锁一次**对应功能；若功能运行出错，调用回滚接口，激活码**不会被扣除**。

## v2 变更记录（相对 v1）

| 变更 | 说明 |
|------|------|
| 激活码来源双通道 | 新增**管理员批量预生成**模式：码进入待领取池，用户签到时自动分配；池空时回退为签到实时生成（v1 行为，完全兼容） |
| 新增状态 `revoked` | 管理员可作废任意未使用的激活码，App 端 verify 返回新错误码 `CODE_REVOKED`；作废可恢复 |
| 管理后台 | 新增 `/admin/activation-codes`：批量生成（单次 1~500）、全链路追踪（生成者 / 领取账号 / 使用状态）、作废/恢复、导出 TXT |
| 签名协议 | **无变化**，v1 接入的 App 无需修改签名逻辑 |

---

## 1. 系统概述

### 1.1 激活码从哪里来（双通道）

```
通道 A：管理员批量预生成（v2 新增）
  管理员后台批量生成 N 个码 ──► 待领取池（user_id=NULL, source=admin_batch）

通道 B：用户签到实时生成（v1 兼容）
  用户每日签到 ──► 实时生成一个码，直接归属该用户

用户每日签到时的分配策略：
  ① 池中有码 → 按 FIFO 自动分配一个给用户（原子操作，并发安全）
  ② 池为空   → 回退为实时生成（与 v1 一致）
  一天一码：UNIQUE(user_id, checkin_date) 约束保证
```

**App 端无感知**：无论码来自哪个通道，格式、核销流程、接口协议完全相同。

### 1.2 App 端两阶段核销流程

```
┌──────────┐   ① verify（验证+锁定，返回 operation_token）
│ 安卓 App │ ────────────────────────────────────────► 社区服务器
│          │        （激活码进入 10 分钟锁定态）
│  执行功能 │
│          │   ②a 成功 → confirm（核销，扣除）          ─► 服务器
│          │   ②b 失败 → release（回滚，不扣除）        ─► 服务器
└──────────┘
   ※ App 若崩溃未调用任何接口 → 锁定 10 分钟后自动恢复可用（不扣除）
```

### 1.3 激活码状态机

```
                    ┌──────────────┐
   verify 成功      │              │  confirm → redeemed（已核销，终态）
   active ─────────►│    locked    │
                    │  （10 分钟）  │  release / 锁定超时 → active
                    └──────────────┘
   active ──── 管理员作废 ────► revoked ──── 管理员恢复 ────► active
   redeemed 为终态，不可作废、不可恢复
```

| 状态 | 含义 | App verify 结果 |
|------|------|-----------------|
| `active` | 未使用（未被领取或已领取未使用） | 可正常验证 |
| `locked` | 正在被某次操作锁定中 | `LOCK_IN_PROGRESS` |
| `redeemed` | 已核销 | `ALREADY_REDEEMED` |
| `revoked` | 已被管理员作废（v2 新增） | `CODE_REVOKED` |

### 1.4 安全机制总览

| 机制 | 说明 |
|------|------|
| 密码学随机激活码 | 15 位大写字母数字（去除易混淆 I/O/0/1），空间约 31^15 ≈ 7.6×10^21，枚举不可行 |
| HMAC-SHA256 请求签名 | App 持有 APP_SECRET，对每次请求签名；SECRET 不经网络传输 |
| 时间戳窗口 | 请求时间与服务器偏差超过 ±5 分钟直接拒绝 |
| nonce 防重放 | 每次请求必须携带全新随机 nonce，服务器一次性消费 |
| 请求体摘要绑定 | 签名覆盖 body 的 SHA-256，防篡改 |
| 恒定时间比较 | 签名比对使用 timingSafeEqual，防时序攻击 |
| 原子状态机 | 核销/回滚均为数据库原子条件更新，并发重复核销不可能 |
| 一次性 operation_token | verify 返回的令牌服务端仅存哈希，confirm/release 必须精确匹配 |
| 多层限流 + 失败锁定 | verify 接口按 IP/APP 双层限流；连续失败 30 次封禁 IP 15 分钟 |
| 哈希索引存储 | 服务端以 HMAC-SHA256(code) 作查询索引，数据库泄露也无法反推可用码 |
| 全量审计 | 每次验证/核销/回滚均记录审计日志（不含激活码明文） |

---

## 2. 接入准备：获取 APP_ID 与 APP_SECRET

凭证由社区管理员发放，两种方式：

**方式一：社区网页**
管理员登录社区 → **签到激活码页面（/checkin-codes）→ App 接入凭证（管理员）**，可查看 / 新建客户端 / 重置密钥。

**方式二：管理员 API**

```bash
curl -H "Authorization: Bearer <ADMIN_TOKEN>" https://<社区域名>/api/admin/app-clients
```

> ⚠️ APP_SECRET 等同于密码：只保存在 App 服务端配置或混淆后的客户端安全区；泄露后立即在管理面板"重置密钥"。

---

## 3. 签名算法（所有 /api/app/activation/* 接口通用）

### 3.1 算法定义

```
body_hash  = SHA256_HEX( 原始请求体字节（UTF-8） )
canonical  = timestamp + "\n" + nonce + "\n" + body_hash
signature  = HMAC_SHA256_HEX( APP_SECRET, canonical )
```

### 3.2 请求头（5 个，全部必填）

| Header | 说明 | 示例 |
|--------|------|------|
| `X-Client-Type` | **固定值 `software`**（v2 必填）。社区网关靠此头识别合法软件端流量，缺失时会被反爬风控拦截（`BOT_DETECTED`）或触发限流 | `software` |
| `X-App-Id` | 管理员发放的 APP_ID | `community-app-3f9a2b1c` |
| `X-Timestamp` | 当前毫秒时间戳 | `1730000000000` |
| `X-Nonce` | 16~64 位随机串，**每次请求必须不同**，仅允许 `A-Za-z0-9_-` | `9f8e7d6c5b4a3210` |
| `X-Signature` | 上述算法计算的小写 hex 签名 | `c04b...（64 hex）` |

> ⚠️ **为什么必须带 `X-Client-Type: software`**：社区网关对无此头的请求执行爬虫检测（拦截 Dalvik 以外的各类 HTTP 库 UA）和访问限流。携带该头后，App 流量完全绕过这两层风控，只受激活码接口自身的业务限流约束。

### 3.3 安卓 Kotlin 参考实现（可直接复制）

```kotlin
import java.security.SecureRandom
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import java.security.MessageDigest

object ActivationApiClient {
    // TODO: 换成管理员发放的凭证，建议通过 NDK/混淆保护
    private const val APP_ID = "community-app-xxxxxxxx"
    private const val APP_SECRET = "你的64位hex密钥"
    private const val BASE_URL = "https://你的社区域名"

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
     * @param path   如 /api/app/activation/verify
     * @param jsonBody 紧凑 JSON 字符串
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
        conn.setRequestProperty("Content-Type", "application/json")
        conn.setRequestProperty("X-Client-Type", "software")
        conn.setRequestProperty("X-App-Id", APP_ID)
        conn.setRequestProperty("X-Timestamp", timestamp)
        conn.setRequestProperty("X-Nonce", nonce)
        conn.setRequestProperty("X-Signature", signature)
        conn.outputStream.use { it.write(jsonBody.toByteArray(Charsets.UTF_8)) }

        return conn.inputStream.bufferedReader().use { it.readText() }
    }

    /** 完整示例：验证 → 执行功能 → confirm/release */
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

---

## 4. 接口详情

所有业务接口 Base Path：`POST {BASE_URL}/api/app/activation/*`，请求/响应均为 JSON。

### 4.1 校验激活码（只读，不锁定）

```
POST /api/app/activation/check
Body: { "code": "ABCDE-FGHJK-LMNPQ" }
```

响应示例：

```json
// 有效可用
{ "success": true, "valid": true, "redeemable": true, "status": "active", "feature": "default", "message": "激活码有效且可使用" }
// 已核销
{ "success": true, "valid": true, "redeemable": false, "status": "redeemed", "message": "激活码已被使用" }
// 已被管理员作废（v2 新增）
{ "success": true, "valid": true, "redeemable": false, "status": "revoked", "message": "激活码已被作废" }
// 不存在
{ "success": true, "valid": false, "redeemable": false, "status": "NOT_FOUND", "message": "激活码不存在" }
```

### 4.2 验证并锁定（两阶段·第一阶段）★核心接口

```
POST /api/app/activation/verify
Body: { "code": "ABCDE-FGHJK-LMNPQ", "operation_id": "biz-order-123（可选，业务幂等键）" }
```

成功响应：

```json
{
  "success": true,
  "code": "OK",
  "operation_token": "3f9a...（128 hex，仅此一次返回）",
  "lock_expires_in_ms": 600000,
  "feature": "default",
  "message": "验证成功，激活码已锁定，请执行功能后确认核销"
}
```

业务失败（HTTP 200，用 `code` 字段区分）：

| code | 含义 | App 建议处理 |
|------|------|--------------|
| `CODE_NOT_FOUND` | 激活码不存在或输错 | 提示用户检查输入 |
| `ALREADY_REDEEMED` | 已被使用过 | 提示激活码已失效 |
| `CODE_REVOKED` | **已被管理员作废（v2 新增）** | 提示"激活码已失效，请联系管理员" |
| `LOCK_IN_PROGRESS` | 正在使用中（他人/上次操作未结束） | 附带 `lock_remaining_ms`，提示稍后重试 |
| `INVALID_FORMAT` | 格式不正确 | 本地预校验格式 |
| `RATE_LIMITED`（HTTP 429） | 触发限流 | 退避重试 |
| `TOO_MANY_FAILURES`（HTTP 429） | IP 失败过多被临时封禁 | 15 分钟后重试 |

### 4.3 确认核销（功能执行成功后调用）

```
POST /api/app/activation/confirm
Body: { "operation_token": "..." }
```

```json
{ "success": true, "code": "OK", "redeemed": true, "message": "激活码已核销" }
// 网络重试重复调用 → 幂等成功（不会二次扣码）
{ "success": true, "code": "OK", "redeemed": true, "idempotent": true }
// 锁定已被回滚
{ "success": false, "code": "ALREADY_RELEASED", "message": "本次操作已回滚，激活码已恢复可用，请重新验证" }
```

### 4.4 回滚释放（功能执行失败时调用 → 不扣除）

```
POST /api/app/activation/release
Body: { "operation_token": "...", "reason": "feature crashed（可选）" }
```

```json
{ "success": true, "code": "OK", "released": true, "message": "激活码已恢复可用（本次未核销）" }
// 没有匹配的锁定（已核销/已回滚/令牌失效）
{ "success": false, "code": "NOT_LOCKED", "message": "没有匹配的锁定操作" }
```

> App 收到 `NOT_LOCKED` 时同样视为"未扣除"，无需特殊处理。

### 4.5 通用错误（签名层，HTTP 401/403）

| code | 含义 |
|------|------|
| `MISSING_SIGNATURE` | 缺少签名头 |
| `INVALID_APP_ID` | APP_ID 无效 |
| `APP_DISABLED` | 客户端已被禁用 |
| `TIMESTAMP_EXPIRED` | 设备时间偏差过大（校准系统时间） |
| `INVALID_NONCE` | nonce 格式非法 |
| `REPLAY_DETECTED` | nonce 重复（重放攻击或客户端 bug） |
| `SIGNATURE_MISMATCH` | 签名不匹配（检查 SECRET/算法/body 字节一致性） |

---

## 5. App 端接入 Checklist

1. **本地预校验**：输入格式正则 `^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$`，减少无效请求
2. **必带 `X-Client-Type: software` 头**：所有请求都要带（见 3.2），否则会被网关反爬/限流拦截
3. **设备时间**：请求前确保系统时间准确（`TIMESTAMP_EXPIRED` 时引导校时）
4. **nonce 唯一**：SecureRandom 生成，禁止自增/时间戳复用
5. **confirm/release 必达**：功能结束后无论成败都应调用（建议持久化 pending 的 operation_token，崩溃恢复后补发 release 兜底——即使丢失，10 分钟后服务端也会自动恢复）
6. **SECRET 保护**：勿硬编码在明文常量；建议服务端下发或 NDK 存储 + 混淆
7. **错误提示映射**：按第 4 节错误码表向用户展示友好文案（v2 注意 `CODE_REVOKED`）

---

## 6. 社区网页端接口

### 6.1 用户端（签到领码，需登录 Authorization Bearer JWT）

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/checkin-codes` | GET | 签到状态（今日是否已签/连续/累计天数）+ 我的激活码列表（明文仅本人可见） |
| `/api/checkin-codes` | POST | 每日签到：优先从管理员码池分配，池空实时生成（一天一码） |

### 6.2 管理后台 API（需管理员 Authorization，ADMIN_EMAILS 白名单）

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/admin/activation-codes` | GET | 列表 + 统计摘要。查询参数：`page` / `pageSize` / `status`（all/pool/active/locked/redeemed/revoked）/ `source`（all/checkin/admin_batch）/ `q`（搜码片段或账号）/ `batchId` |
| `/api/admin/activation-codes` | POST | 批量生成：`{ "quantity": 1~500, "feature": "default", "note": "批次备注" }` |
| `/api/admin/activation-codes` | PATCH | 单码操作：`{ "id": 123, "action": "revoke" 或 "restore" }` |

---

## 7. 管理后台使用指南（/admin/activation-codes）

### 7.1 批量生成

1. 点击右上角「**批量生成**」
2. 填写：生成数量（1~500）、软件功能标识（App 端按此解锁对应功能，留空为 `default`）、批次备注
3. 生成成功弹窗中可「**复制全部**」或「**导出 TXT**」（每行一个码，头部带批次信息注释）

> 批量生成的码进入**待领取池**，用户签到时按 FIFO 自动分配；无需手动分发给用户。

### 7.2 全链路追踪

列表中每个码可查看：

| 字段 | 说明 |
|------|------|
| 来源 | `用户签到生成` / `管理员批量生成` |
| 生成者 | 批量生成 → 管理员账号；签到生成 → 用户本人 |
| 领取账号 | 用户名 + 邮箱；批量生成未分配的显示「待领取」 |
| 状态 | 待领取 / 未使用 / 锁定中 / 已使用 / 已作废 |
| 时间线 | 生成时间 → 领取日期 → 使用时间 |

顶部统计卡片（总生成数 / 待领取 / 未使用 / 锁定中 / 已使用 / 已作废）可点击快速筛选。

### 7.3 作废与恢复

- **作废**：仅"未使用 / 待领取"的码可作废（`revoke`），作废后 App 端无法激活（`CODE_REVOKED`）
- **恢复**：已作废的码可一键恢复为"未使用"
- **已使用的码不可作废**（终态保护）

### 7.4 筛选与搜索

- 状态 / 来源下拉筛选
- 关键词搜索：激活码片段（支持完整码精确匹配）、领取账号、生成管理员、批次备注

---

## 8. 数据模型

| 表 | 说明 |
|----|------|
| `activation_codes` | 激活码主表。关键字段：`code`（明文，唯一）、`code_hash`（HMAC 索引）、`status`（active/locked/redeemed/revoked）、`user_id`（领取者，批量未分配为 NULL）、`source`（checkin/admin_batch）、`generated_by`（批量生成管理员）、`batch_id`（所属批次）、`feature`、`checkin_date`、`redeemed_at`、`redeem_count`、`released_count` |
| `activation_code_batches` | 批量生成批次：`admin_id`（生成管理员）、`feature`、`quantity`、`note`、`created_at` |
| `activation_checkins` | 每日签到记录，`UNIQUE(user_id, checkin_date)` 保证一天一码，`code_id` 关联发放的码 |
| `app_clients` | App 接入凭证（APP_ID / APP_SECRET / status） |
| `app_nonce_records` | 签名防重放 nonce（一次性消费，15 分钟自动清理） |
| `app_activation_logs` | App 端操作审计日志（verify/confirm/release 及失败原因，不含码明文） |

---

## 附：常见问题

**Q：批量生成的码，用户怎么拿到？**
无需人工分发。用户每天在网页端签到时自动从池中领取一个（先进先出），码立即归属该用户，可在其"我的激活码"列表中查看。

**Q：池里的码会被领完吗？**
会。池空后签到回退为实时生成新码（v1 行为）。管理员可在后台看"待领取"数量，及时补充生成。

**Q：用户说码"已失效"但没被使用过？**
后台查该码状态：`revoked` = 被作废（可恢复）；`redeemed` = 已被使用（查领取账号与使用时间）。

**Q：App 显示 `CODE_REVOKED` 是什么情况？**
该码被管理员作废了。若属误操作，管理员可在后台"恢复"该码，App 重新 verify 即可正常使用。
