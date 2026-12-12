# AstrBot 机器人联动 API 接入文档

> 面向 AstrBot 插件开发者的论坛联动接口。支持**绑定用户论坛账号**（邮箱 + 网页一键确认）、**软件功能解锁**、**论坛数据查询**、**反馈意见收集**、**代用户论坛操作**（发帖/评论/点赞）。
> 全部接口已在服务端实测通过（20+ 项场景，含 AEGIS 违禁拦截与自动处罚验证）。

---

## 一、功能总览

| 能力 | 说明 |
|------|------|
| 账号绑定 | 用户在聊天软件发"绑定 + 邮箱" → 机器人返回绑定链接 → 用户打开网页**立刻弹窗**点确认 → 绑定完成 |
| 功能解锁 | 机器人通过查询绑定状态判断是否解锁高级指令（如 premium_reply），并可记录使用审计 |
| 论坛数据 | 查询绑定用户的论坛资料：昵称、注册天数、发帖/评论/获赞数、最近 5 篇帖子 |
| 反馈收集 | 用户在群里提交意见（bug/建议/投诉/其他），**未绑定也可提交**，管理员后台查看处理 |
| 代论坛操作 | 以绑定用户的论坛身份**代发帖 / 代评论 / 代点赞**（与网页端同一套 AEGIS 安全检查） |
| 解绑 | 平台账号与论坛账号解除关联 |

**绑定关系规则**：
- 一个平台账号（如 QQ 号）同一时间只能绑定一个论坛账号；换绑需先解绑
- 同一论坛用户可绑定多个平台账号（QQ + 微信各一个）
- 绑定确认时校验**登录账号邮箱 == 发起时填写的邮箱**，防止绑错账号

---

## 二、接入准备

### 2.1 凭证

向论坛管理方获取 `BOT_API_KEY`（服务端 `.env.local` 的 `BOT_API_KEY`，64 位 hex）。所有插件接口在请求头携带：

```
Authorization: Bearer {BOT_API_KEY}
```

### 2.2 网关放行要求（必读）

平台网关有反爬检测，插件 HTTP 请求必须同时满足：

1. **User-Agent ≥ 10 字符**且不含爬虫关键词（bot/curl/python/java//wget 等）。建议：
   ```
   User-Agent: AstrBot-Plugin/1.0 (Forum-Link)
   ```
2. 请求头携带 `X-Client-Type: software`

不满足时返回 `403 BOT_DETECTED`。

### 2.3 通用约定

| 项 | 值 |
|----|----|
| 基础地址 | `https://your-app.dev.coze.site`（部署变更后以最新为准） |
| 请求格式 | `Content-Type: application/json` |
| 成功响应 | `{ "success": true, "data": {...} }` |
| 失败响应 | `{ "success": false, "code": "错误码", "message": "描述" }`（HTTP 4xx/5xx） |
| 限流 | 每接口每分钟 60 次（按接口维度共享） |
| 公开接口 | 仅 `GET /api/bot/bind-info`（绑定页弹窗用），其余全部需鉴权 |

---

## 三、绑定全流程

```
用户(QQ群)          AstrBot插件               论坛服务端                用户(浏览器)
   │  "绑定 user@example.com" │                      │                       │
   │───────────────────────>│                        │                       │
   │                        │  ① POST /api/bot/bind-request                  │
   │                        │───────────────────────>│                       │
   │                        │   { bind_url, expires_in: 900 }                │
   │                        │<───────────────────────│                       │
   │  "请在15分钟内打开链接"  │                        │                       │
   │<───────────────────────│                        │                       │
   │                        │                        │    ② 打开 bind_url    │
   │                        │                        │<──────────────────────│
   │                        │                        │  ③ 页面立刻弹窗展示    │
   │                        │                        │    （未登录先登录）    │
   │                        │                        │  ④ POST /bind-confirm │
   │                        │                        │<──────────────────────│
   │                        │                        │   绑定完成+站内通知    │
   │  "绑定成功，功能已解锁"  │  ⑤ GET /api/bot/binding│                       │
   │<───────────────────────│───────────────────────>│                       │
```

---

## 四、接口明细

### 4.1 发起绑定 `POST /api/bot/bind-request`

**鉴权**：Bearer Key。**用户在聊天软件里发"绑定 + 邮箱"后由插件调用。**

请求体：

```json
{
  "email": "admin1@example.com",          // 必填，用户注册论坛时用的邮箱
  "platform": "qq",                      // 必填：qq / wechat / telegram / discord / dingtalk / feishu
  "platform_user_id": "1008610086",      // 必填，3~128 位字母数字（QQ 号）
  "platform_user_name": "小明"           // 可选，平台昵称（确认弹窗展示）
}
```

响应：

```jsonc
// 正常（返回绑定链接）
{
  "success": true,
  "data": {
    "bind_url": "https://…/bot-bind?bt=-7udbq5vm3yXNI1H0zsQ",
    "expires_in": 900,                        // 15 分钟有效
    "masked_email": "2***@qq.com",
    "masked_platform_id": "100***086",
    "forum_username": "测试用户",              // 该邮箱对应的论坛昵称（提示用户核对）
    "message": "✅ 已找到论坛账号：测试用户\n\n请在 15 分钟内打开下面的链接，确认绑定你的机器人账号：\nhttps://…/bot-bind?bt=…\n\n⚠️ 链接 15 分钟后失效，且仅可使用一次。绑定成功后聊天专属功能即解锁。",
    "hint": "请将 message 字段原样发送给用户（不要用 markdown 包裹链接），15 分钟内有效"
  }
}

// 特殊：已绑定同一账号（幂等，直接告知）
{ "success": true, "data": { "already_bound": true, "user_id": 1, "username": "测试用户" } }
```

**错误码**：`EMAIL_NOT_FOUND`(404 邮箱未注册) / `ALREADY_BOUND`(409 该平台账号已绑其他论坛账号) / `INVALID_EMAIL` / `INVALID_PLATFORM` / `INVALID_PLATFORM_USER` / `UNAUTHORIZED`(401) / `RATE_LIMITED`(429)

**⚠️ 输出规则（重要，防"链接无效"）**：

1. **直接把 `data.message` 字段原样发送给用户**，不要让 LLM 改写、总结或重新排版——LLM 自由发挥的 markdown（如 `[点击绑定](url)`、加粗、斜体）会导致 QQ 等客户端对 URL 的自动识别在特殊字符处**截断**，用户点开的就是残缺 token，必然报"绑定链接无效"
2. 若必须自行拼接，链接必须**独立成行、纯文本、前后空行**，禁止任何 markdown 语法包裹
3. token 为 20 字符（`-`、`_`、字母、数字），已为抗截断优化；若用户仍反馈"链接无效"，让用户**复制完整消息文本后从浏览器地址栏粘贴打开**，或重新发送绑定指令

> **⚠️ 参数名必须用 `bt`（重要）**：本站公网网关会**过滤 URL 中名为 `token` 的查询参数**（`/bot-bind?token=xxx` 到达服务端时 token 丢失，用户必然看到"绑定链接无效"）。所有绑定链接统一使用 `?bt={token}`；`bind-info` 接口同时兼容 `bt` 与 `token` 两个参数名，但生成的链接**永远用 `bt`**。

### 4.2 绑定意图信息 `GET /api/bot/bind-info?bt={token}`

**公开接口**（绑定确认页弹窗数据源，插件一般不用调）。

响应 `data`：

```jsonc
{
  "status": "pending",
  "platform": "qq",
  "masked_platform_id": "100***086",
  "platform_user_name": "小明",
  "masked_email": "2***@qq.com",
  "expires_in": 845            // 剩余秒数
}
```

错误码：`INVALID_TOKEN`(400) / `TOKEN_NOT_FOUND`(404) / `TOKEN_EXPIRED`(410)

### 4.3 确认绑定 `POST /api/bot/bind-confirm`

**鉴权**：用户论坛登录态（`Authorization: Bearer {用户JWT}`）。由绑定确认页调用，插件不直接调。

请求体：`{ "token": "bShkma8Et2Ih…" }`

成功响应 `data`：

```jsonc
{ "user_id": 1, "platform": "qq", "platform_user_id": "100***086", "bound_at": "2026-10-28T10:29:05.026Z" }
```

错误码（页面已分支处理）：

| code | HTTP | 场景 |
|------|------|------|
| `UNAUTHORIZED` | 401 | 未登录（页面引导先登录） |
| `EMAIL_MISMATCH` | 403 | 登录账号邮箱 ≠ 发起时填写的邮箱 |
| `ALREADY_BOUND` | 409 | 该平台账号刚被其他人绑定 |
| `TOKEN_USED` / `TOKEN_EXPIRED` / `TOKEN_NOT_FOUND` | 409/410/404 | 令牌状态异常 |

绑定成功后系统自动给用户发**站内通知**（"机器人绑定成功…专属功能已解锁"）。

### 4.4 查询绑定状态（功能解锁依据）`GET /api/bot/binding`

**鉴权**：Bearer Key。**机器人每次收到高级指令时调用，决定是否解锁。**

查询参数：`platform`、`platform_user_id`、`with_stats=1`（可选，附带论坛统计）

响应 `data`（未绑定）：

```jsonc
{ "bound": false, "platform": "qq", "platform_user_id": "1008610086" }
```

响应 `data`（已绑定，with_stats=1）：

```jsonc
{
  "bound": true,
  "platform": "qq",
  "platform_user_id": "1008610086",
  "user": {
    "user_id": 1,
    "username": "测试用户",
    "email_masked": "2***@qq.com",
    "member_days": 288
  },
  "stats": { "posts": 12, "comments": 34, "likes": 56 },
  "bound_at": "…",
  "features": { "bot_linked": true }
}
```

### 4.5 记录功能解锁 `POST /api/bot/unlock-log`

**鉴权**：Bearer Key。**解锁指令执行后调用**（审计 + 累计使用次数）。

请求体：

```json
{ "platform": "qq", "platform_user_id": "1008610086", "feature": "premium_reply", "detail": "群 123456 调用" }
```

- `feature`：1~64 位小写字母/数字/下划线，如 `premium_reply` / `ai_chat` / `daily_report`

响应 `data`：`{ "logged": true, "user_id": 1, "feature": "premium_reply", "total_uses": 3 }`

错误码：`NOT_BOUND`(404 未绑定，**解锁前务必先查绑定状态**) / `INVALID_FEATURE`(400)

### 4.6 查询用户论坛数据 `GET /api/bot/user-stats`

**鉴权**：Bearer Key。需已绑定。供机器人展示"我的论坛名片"。

查询参数：`platform`、`platform_user_id`

响应 `data`：

```jsonc
{
  "bound": true,
  "user": { "user_id": 1, "username": "测试用户", "member_days": 288 },
  "stats": { "posts": 12, "comments": 34, "likes": 56 },
  "recent_posts": [
    { "id": 101, "title": "我的第一篇帖子", "url_path": "/posts/101", "created_at": "…" }
  ]
}
```

未绑定时返回 `{ "bound": false, "message": "该平台账号未绑定论坛账号" }`。

### 4.7 解除绑定 `POST /api/bot/unbind`

**鉴权**：Bearer Key。用户在群里发"解绑"时调用。

请求体：`{ "platform": "qq", "platform_user_id": "1008610086" }`

响应 `data`：`{ "unbound": true, "user_id": 1 }`（未绑定时 `unbound: false`）

解绑成功自动给用户发站内通知。

---

## 五、AstrBot 插件参考实现（Python）

```python
import aiohttp

BASE_URL = "https://your-app.dev.coze.site"
BOT_API_KEY = "你的BOT_API_KEY"

HEADERS = {
    "Authorization": f"Bearer {BOT_API_KEY}",
    "Content-Type": "application/json",
    # 网关放行：UA 必须 >=10 字符且不含 bot/curl/python 等关键词
    "User-Agent": "AstrBot-Plugin/1.0 (Forum-Link)",
    "X-Client-Type": "software",
}

async def api(method: str, path: str, json_body: dict | None = None):
    async with aiohttp.ClientSession() as s:
        async with s.request(method, f"{BASE_URL}{path}", headers=HEADERS, json=json_body,
                             timeout=aiohttp.ClientTimeout(total=30)) as resp:
            data = await resp.json(content_type=None)
            return resp.status, data

# ---------- 指令处理示例（伪代码，按 AstrBot 插件 API 改写） ----------

async def handle_bind(email: str, platform: str, platform_user_id: str, platform_user_name: str):
    """用户发「绑定 xxx@qq.com」"""
    status, body = await api("POST", "/api/bot/bind-request", {
        "email": email, "platform": platform,
        "platform_user_id": platform_user_id, "platform_user_name": platform_user_name,
    })
    d = body.get("data", {})
    if body.get("success"):
        if d.get("already_bound"):
            return f"该账号已绑定论坛账号「{d.get('username')}」，无需重复绑定"
        # 关键：原样返回服务端生成的 message，禁止 LLM 改写链接（防 QQ 截断长链接）
        return d.get("message") or f"请在 15 分钟内打开链接完成绑定：\n{d['bind_url']}"
    return f"绑定失败：{body.get('message')}（{body.get('code')}）"

async def is_unlocked(platform: str, platform_user_id: str) -> bool:
    """高级指令解锁判断"""
    status, body = await api("GET", f"/api/bot/binding?platform={platform}&platform_user_id={platform_user_id}")
    return body.get("data", {}).get("bound") is True

async def handle_premium(platform: str, platform_user_id: str):
    """高级指令入口：先查绑定，再解锁执行，最后记审计"""
    if not await is_unlocked(platform, platform_user_id):
        return "该功能需要绑定论坛账号后使用，发送「绑定 你的邮箱」开始绑定"
    # …… 执行高级功能 ……
    await api("POST", "/api/bot/unlock-log", {
        "platform": platform, "platform_user_id": platform_user_id,
        "feature": "premium_reply", "detail": "示例调用",
    })
    return "（高级功能输出）"

async def handle_stats(platform: str, platform_user_id: str):
    """「我的论坛数据」"""
    status, body = await api("GET", f"/api/bot/user-stats?platform={platform}&platform_user_id={platform_user_id}")
    d = body.get("data", {})
    if not d.get("bound"):
        return "尚未绑定论坛账号，发送「绑定 你的邮箱」开始绑定"
    u, s = d["user"], d["stats"]
    lines = [f"论坛名片：{u['username']}（注册 {u['member_days']} 天）",
             f"发帖 {s['posts']} · 评论 {s['comments']} · 获赞 {s['likes']}"]
    if d.get("recent_posts"):
        lines.append("最近发帖：" + "、".join(p["title"] for p in d["recent_posts"][:3]))
    return "\n".join(lines)

async def handle_unbind(platform: str, platform_user_id: str):
    status, body = await api("POST", "/api/bot/unbind", {"platform": platform, "platform_user_id": platform_user_id})
    return "已解除绑定" if body.get("data", {}).get("unbound") else "该账号本来就没有绑定"
```

---

## 六、安全设计

| 机制 | 说明 |
|------|------|
| Bearer Key | 插件接口全部需要 `BOT_API_KEY`（恒定时间比较），未配置时接口 503 直接禁用 |
| 一次性令牌 | 绑定 token 15 分钟过期、单次使用（confirmed 后不可复用） |
| 邮箱一致性 | 确认绑定时强制校验登录账号邮箱 = 发起邮箱，防止绑定到错误账号 |
| 占用保护 | 平台账号已被绑定（他人）时拒绝重复绑定，先解绑再绑 |
| 脱敏 | 所有对外展示的邮箱/平台账号均脱敏（`2***@qq.com`、`100***086`） |
| 审计 | 每次解锁使用写入 `bot_unlock_logs`（用户/平台/功能/详情/时间） |
| 站内通知 | 绑定成功/解绑自动通知论坛用户 |
| 网关 | 合规 UA + `X-Client-Type: software` 才能过反爬 |

---

## 七、接入 Checklist

- [ ] 获取 `BOT_API_KEY` 并安全保存
- [ ] HTTP 客户端设置合规 UA + `X-Client-Type: software`
- [ ] 实现「绑定」指令 → 调 bind-request → **把 `data.message` 字段原样发给用户（禁用 LLM 改写链接）**
- [ ] 高级指令入口先调 `binding` 查询解锁，未绑定引导用户发绑定指令
- [ ] 解锁执行后调 `unlock-log` 记审计
- [ ] 错误处理：`EMAIL_NOT_FOUND` 提示先去论坛注册；`ALREADY_BOUND` 提示先解绑；`RATE_LIMITED` 稍后重试
- [ ] 联调：完整走一遍 发起 → 网页弹窗确认 → 查询 → 解锁 → 解绑

---

## 八、错误码速查

| code | HTTP | 接口 | 说明 |
|------|------|------|------|
| `UNAUTHORIZED` | 401 | 除 bind-info 外全部 | Key 缺失/错误 |
| `RATE_LIMITED` | 429 | 全部 | 每分钟 60 次限流 |
| `INVALID_BODY` / `INVALID_EMAIL` / `INVALID_PLATFORM` / `INVALID_PLATFORM_USER` / `INVALID_FEATURE` / `INVALID_TOKEN` | 400 | 对应接口 | 参数不合法 |
| `EMAIL_NOT_FOUND` | 404 | bind-request | 邮箱未在论坛注册 |
| `NOT_BOUND` | 404 | unlock-log / user-stats | 平台账号未绑定 |
| `ALREADY_BOUND` | 409 | bind-request / bind-confirm | 平台账号已被占用 |
| `TOKEN_USED` | 409 | bind-confirm | 令牌已使用 |
| `TOKEN_EXPIRED` | 410 | bind-info / bind-confirm | 令牌过期 |
| `BOT_DETECTED` | 403 | 全部 | UA 不合规（网关层） |
| 503 | - | 全部 | 服务端未配置 BOT_API_KEY |
