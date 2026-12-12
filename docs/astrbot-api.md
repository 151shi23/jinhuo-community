# AstrBot 机器人联动 API 接入文档

> 一句话定位：面向 AstrBot 插件开发者，说明如何通过论坛对外接口把聊天平台账号与论坛账号绑定起来，并据此实现功能解锁判定、论坛数据查询与账号解绑。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v1.0 |
| 适用范围 | AstrBot 插件（QQ / 微信 / Telegram / Discord / 钉钉 / 飞书等平台侧机器人）对接论坛开放接口 |
| 更新日期 | 2026-12-12 |

## 1. 概述

论坛为机器人提供一组受密钥保护的 HTTP 接口。插件在聊天软件中承接用户指令后调用这些接口，完成「平台账号 ↔ 论坛账号」的关联与查询。

| 能力 | 说明 |
|------|------|
| 账号绑定 | 用户发送「绑定 + 邮箱」→ 机器人调用接口生成绑定链接 → 用户在网页确认 → 绑定完成 |
| 功能解锁 | 机器人查询绑定状态决定是否开放高级指令，并可上报使用记录用于审计与累计 |
| 论坛数据 | 查询绑定用户的昵称、注册天数、发帖/评论/获赞数与最近帖子 |
| 解绑 | 解除平台账号与论坛账号的关联 |

> 群内意见反馈收集、代用户发帖/评论/点赞等能力沿用论坛既有的用户侧接口，不在本文档的接口范围内。

### 1.1 绑定关系规则

- 一个平台账号（如某个 QQ 号）同一时间只能绑定一个论坛账号，换绑需先解绑
- 同一论坛账号可绑定多个平台账号（如 QQ、微信各一个）
- 确认绑定时校验「当前登录账号邮箱 == 发起绑定填写的邮箱」，防止绑错账号

### 1.2 绑定时序

```text
① 用户在聊天软件中发送「绑定 xxx@example.com」
   → 插件 POST /api/bot/bind-request
   ← 返回 { bind_url, expires_in: 900 }

② 插件把响应中的 data.message 原样发送给用户（链接 15 分钟内有效）

③ 用户打开 bind_url
   → 页面弹窗展示绑定意图（未登录先引导登录）
   → 页面 POST /api/bot/bind-confirm（携带用户登录态）
   ← 绑定完成，自动向论坛用户发送站内通知

④ 插件 GET /api/bot/binding 判断功能是否解锁，执行后 POST /api/bot/unlock-log 记录使用
```

## 2. 基础信息

| 项 | 内容 |
|----|------|
| 基础地址 | `https://example.com`（示例地址，实际地址以部署方提供为准） |
| 鉴权方式 | Bearer Token（机器人访问密钥，见 2.1） |
| 请求格式 | `Content-Type: application/json` |
| 传输协议 | HTTPS |
| 响应格式 | JSON，结构见 3.2 |

### 2.1 凭证

向论坛管理方申请机器人访问密钥（下文以 `<API_KEY>` 表示）。除公开接口 `GET /api/bot/bind-info` 外，所有请求在请求头携带：

```http
Authorization: Bearer <API_KEY>
```

### 2.2 通用请求头

| 请求头 | 必填 | 说明 |
|--------|------|------|
| `Authorization` | 是（公开接口除外） | `Bearer <API_KEY>` |
| `Content-Type` | 是（仅 POST） | 固定 `application/json` |
| `User-Agent` | 是 | 长度 ≥ 10 字符且不含爬虫特征关键词（`bot`、`curl`、`python`、`java`、`wget` 等），建议 `AstrBot-Plugin/1.0 (Forum-Link)` |
| `X-Client-Type` | 是 | 固定 `software`；缺失或被判定为爬虫时返回 403 `BOT_DETECTED` |

## 3. 通用约定

### 3.1 鉴权

- 机器人接口使用 Bearer Token 鉴权，密钥泄露将导致越权操作，请仅保存在插件配置中，不写入日志、不下发到客户端
- 密钥未配置时，服务端会直接禁用相关接口（返回 HTTP 503）
- `POST /api/bot/bind-confirm` 使用论坛用户的登录态令牌，由网页端调用，插件不直接调用

### 3.2 响应结构

成功：

```json
{ "success": true, "data": { } }
```

失败（HTTP 4xx / 5xx）：

```json
{ "success": false, "code": "错误码", "message": "错误描述" }
```

判断成功应同时满足 HTTP 状态码为 2xx 且 `success === true`，随后从 `data` 取业务字段。

### 3.3 限流

- 每个接口每分钟 60 次（按接口维度独立计数），超出返回 429 `RATE_LIMITED`
- 高并发场景（如群消息批量触发）建议在插件侧做合并与退避

### 3.4 脱敏展示

所有对外展示的邮箱、平台账号均为脱敏值，形如 `1***@example.com`、`100***086`；机器人应直接展示这些字段，不要尝试还原明文。

### 3.5 绑定链接参数与输出规则

绑定链接统一使用 `bt` 作为查询参数名：

```http
GET /bot-bind?bt={token}
```

- `bind-info` 接口同时兼容 `bt` 与 `token` 两个参数名，但生成的链接固定使用 `bt`，请勿自行改写参数名
- `token` 为 20 个字符（`-`、`_`、字母、数字），已针对链接截断优化
- **输出规则（防「链接无效」）**：
  1. 优先把响应中的 `data.message` 原样发送给用户，不要让模型改写、总结或重新排版。自由拼接的 markdown（如 `[点击绑定](url)`、加粗、斜体）会导致客户端在特殊字符处截断 URL，用户点开的是残缺 token
  2. 若必须自行拼接，链接需独立成行、纯文本、前后留空行，不得使用任何 markdown 语法包裹
  3. 用户仍反馈「链接无效」时，引导其复制完整消息文本后粘贴到浏览器地址栏打开，或重新发送绑定指令

## 4. 接口清单

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/bot/bind-request` | 发起账号绑定，返回一次性绑定链接 | Bearer |
| GET | `/api/bot/bind-info` | 查询绑定意图信息（绑定页数据源） | 公开 |
| POST | `/api/bot/bind-confirm` | 确认绑定 | 用户登录态 |
| GET | `/api/bot/binding` | 查询绑定状态（功能解锁依据） | Bearer |
| POST | `/api/bot/unlock-log` | 记录功能使用（审计与累计） | Bearer |
| GET | `/api/bot/user-stats` | 查询绑定用户的论坛数据 | Bearer |
| POST | `/api/bot/unbind` | 解除绑定 | Bearer |

## 5. 接口详情

### 5.1 发起绑定

`POST /api/bot/bind-request`

**功能说明**：用户发送「绑定 + 邮箱」后由插件调用，生成一次性绑定链接与提示文案。同一平台账号已绑定同一论坛账号时返回幂等结果。

请求参数（JSON Body）：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `email` | string | 是 | 用户注册论坛时使用的邮箱 |
| `platform` | string | 是 | 平台标识，枚举：`qq` / `wechat` / `telegram` / `discord` / `dingtalk` / `feishu` |
| `platform_user_id` | string | 是 | 平台用户 ID，3~128 位字母数字 |
| `platform_user_name` | string | 否 | 平台昵称，用于确认弹窗展示 |

请求示例：

```json
{
  "email": "user@example.com",
  "platform": "qq",
  "platform_user_id": "1234567890",
  "platform_user_name": "小明"
}
```

成功响应字段（`data`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `bind_url` | string | 一次性绑定链接 |
| `expires_in` | number | 链接有效期（秒），默认 900 |
| `masked_email` | string | 脱敏邮箱 |
| `masked_platform_id` | string | 脱敏平台账号 |
| `forum_username` | string | 该邮箱对应的论坛昵称，供用户核对 |
| `message` | string | 可直接发送给用户的完整提示文案（含链接） |
| `hint` | string | 使用提示，建议原样转发 `message` |
| `already_bound` | boolean | 幂等场景返回 `true`，此时附 `user_id`、`username` |
| `user_id` | number | 论坛用户 ID（仅 `already_bound` 时返回） |
| `username` | string | 论坛用户名（仅 `already_bound` 时返回） |

成功响应示例：

```json
{
  "success": true,
  "data": {
    "bind_url": "https://example.com/bot-bind?bt=-7udbq5vm3yXNI1H0zsQ",
    "expires_in": 900,
    "masked_email": "1***@example.com",
    "masked_platform_id": "100***086",
    "forum_username": "测试用户",
    "message": "已找到论坛账号：测试用户\n\n请在 15 分钟内打开下面的链接，确认绑定你的机器人账号：\nhttps://example.com/bot-bind?bt=-7udbq5vm3yXNI1H0zsQ\n\n链接 15 分钟后失效，且仅可使用一次。绑定成功后聊天专属功能即解锁。",
    "hint": "请将 message 字段原样发送给用户（不要用 markdown 包裹链接），15 分钟内有效"
  }
}
```

幂等响应示例：

```json
{
  "success": true,
  "data": { "already_bound": true, "user_id": 1, "username": "测试用户" }
}
```

失败响应示例：

```json
{ "success": false, "code": "EMAIL_NOT_FOUND", "message": "该邮箱尚未在论坛注册" }
```

错误码：`INVALID_BODY` / `INVALID_EMAIL` / `INVALID_PLATFORM` / `INVALID_PLATFORM_USER`（400）、`EMAIL_NOT_FOUND`（404）、`ALREADY_BOUND`（409）、`UNAUTHORIZED`（401）、`RATE_LIMITED`（429）

### 5.2 查询绑定意图信息

`GET /api/bot/bind-info`

**功能说明**：绑定确认页弹窗的数据源，公开接口，插件一般不需要调用。

请求参数（Query）：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `bt` | string | 是 | 绑定令牌；兼容 `token` 参数名 |

请求示例：

```http
GET /api/bot/bind-info?bt=-7udbq5vm3yXNI1H0zsQ HTTP/1.1
Host: example.com
```

成功响应字段（`data`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `status` | string | 令牌状态，如 `pending` |
| `platform` | string | 平台标识 |
| `masked_platform_id` | string | 脱敏平台账号 |
| `platform_user_name` | string | 平台昵称 |
| `masked_email` | string | 脱敏邮箱 |
| `expires_in` | number | 剩余有效秒数 |

成功响应示例：

```json
{
  "success": true,
  "data": {
    "status": "pending",
    "platform": "qq",
    "masked_platform_id": "100***086",
    "platform_user_name": "小明",
    "masked_email": "1***@example.com",
    "expires_in": 845
  }
}
```

失败响应示例：

```json
{ "success": false, "code": "TOKEN_EXPIRED", "message": "绑定链接已过期，请重新发起绑定" }
```

错误码：`INVALID_TOKEN`（400）、`TOKEN_NOT_FOUND`（404）、`TOKEN_EXPIRED`（410）

### 5.3 确认绑定

`POST /api/bot/bind-confirm`

**功能说明**：由绑定确认页在用户点击确认后调用，使用论坛用户登录态，插件不直接调用。

请求参数（JSON Body）：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `token` | string | 是 | 绑定令牌 |

请求头另需携带用户登录态：`Authorization: Bearer <用户令牌>`。

请求示例：

```json
{ "token": "-7udbq5vm3yXNI1H0zsQ" }
```

成功响应字段（`data`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `user_id` | number | 论坛用户 ID |
| `platform` | string | 平台标识 |
| `platform_user_id` | string | 脱敏平台账号 |
| `bound_at` | string | 绑定时间（ISO 8601） |

成功响应示例：

```json
{
  "success": true,
  "data": {
    "user_id": 1,
    "platform": "qq",
    "platform_user_id": "100***086",
    "bound_at": "2026-10-28T10:29:05.026Z"
  }
}
```

失败响应示例：

```json
{ "success": false, "code": "EMAIL_MISMATCH", "message": "当前登录账号邮箱与发起绑定的邮箱不一致" }
```

错误码：`UNAUTHORIZED`（401）、`EMAIL_MISMATCH`（403）、`ALREADY_BOUND` / `TOKEN_USED`（409）、`TOKEN_EXPIRED`（410）、`TOKEN_NOT_FOUND`（404）

绑定成功后系统自动向论坛用户发送站内通知。

### 5.4 查询绑定状态

`GET /api/bot/binding`

**功能说明**：机器人每次收到高级指令时调用，用于判断是否解锁对应功能。

请求参数（Query）：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `platform` | string | 是 | 平台标识 |
| `platform_user_id` | string | 是 | 平台用户 ID |
| `with_stats` | string | 否 | 传 `1` 时附带论坛统计信息 |

请求示例：

```http
GET /api/bot/binding?platform=qq&platform_user_id=1234567890&with_stats=1 HTTP/1.1
Host: example.com
Authorization: Bearer <API_KEY>
```

成功响应字段（`data`，未绑定）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `bound` | boolean | `false` 表示未绑定 |
| `platform` | string | 平台标识 |
| `platform_user_id` | string | 平台用户 ID |

未绑定响应示例：

```json
{ "success": true, "data": { "bound": false, "platform": "qq", "platform_user_id": "1234567890" } }
```

成功响应字段（`data`，已绑定且 `with_stats=1`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `bound` | boolean | `true` 表示已绑定 |
| `user.user_id` | number | 论坛用户 ID |
| `user.username` | string | 论坛用户名 |
| `user.email_masked` | string | 脱敏邮箱 |
| `user.member_days` | number | 注册天数 |
| `stats.posts` | number | 发帖数 |
| `stats.comments` | number | 评论数 |
| `stats.likes` | number | 获赞数 |
| `bound_at` | string | 绑定时间 |
| `features.bot_linked` | boolean | 机器人联动功能是否可用 |

已绑定响应示例：

```json
{
  "success": true,
  "data": {
    "bound": true,
    "platform": "qq",
    "platform_user_id": "1234567890",
    "user": {
      "user_id": 1,
      "username": "测试用户",
      "email_masked": "1***@example.com",
      "member_days": 288
    },
    "stats": { "posts": 12, "comments": 34, "likes": 56 },
    "bound_at": "2026-10-28T10:29:05.026Z",
    "features": { "bot_linked": true }
  }
}
```

失败响应示例：

```json
{ "success": false, "code": "UNAUTHORIZED", "message": "机器人密钥无效" }
```

错误码：`INVALID_PLATFORM` / `INVALID_PLATFORM_USER`（400）、`UNAUTHORIZED`（401）、`RATE_LIMITED`（429）

### 5.5 记录功能使用

`POST /api/bot/unlock-log`

**功能说明**：高级指令执行后调用，记录使用审计并累计使用次数。调用前应先通过 5.4 确认绑定状态。

请求参数（JSON Body）：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `platform` | string | 是 | 平台标识 |
| `platform_user_id` | string | 是 | 平台用户 ID |
| `feature` | string | 是 | 功能标识，1~64 位小写字母/数字/下划线，如 `premium_reply`、`ai_chat`、`daily_report` |
| `detail` | string | 否 | 使用详情，如来源群号 |

请求示例：

```json
{
  "platform": "qq",
  "platform_user_id": "1234567890",
  "feature": "premium_reply",
  "detail": "群 123456 调用"
}
```

成功响应字段（`data`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `logged` | boolean | 是否记录成功 |
| `user_id` | number | 论坛用户 ID |
| `feature` | string | 功能标识 |
| `total_uses` | number | 该用户该功能的累计使用次数 |

成功响应示例：

```json
{ "success": true, "data": { "logged": true, "user_id": 1, "feature": "premium_reply", "total_uses": 3 } }
```

失败响应示例：

```json
{ "success": false, "code": "NOT_BOUND", "message": "该平台账号未绑定论坛账号" }
```

错误码：`INVALID_FEATURE` / `INVALID_PLATFORM` / `INVALID_PLATFORM_USER`（400）、`UNAUTHORIZED`（401）、`NOT_BOUND`（404）、`RATE_LIMITED`（429）

### 5.6 查询用户论坛数据

`GET /api/bot/user-stats`

**功能说明**：供机器人展示「我的论坛名片」。需已绑定。

请求参数（Query）：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `platform` | string | 是 | 平台标识 |
| `platform_user_id` | string | 是 | 平台用户 ID |

请求示例：

```http
GET /api/bot/user-stats?platform=qq&platform_user_id=1234567890 HTTP/1.1
Host: example.com
Authorization: Bearer <API_KEY>
```

成功响应字段（`data`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `bound` | boolean | 是否已绑定 |
| `user.user_id` | number | 论坛用户 ID |
| `user.username` | string | 论坛用户名 |
| `user.member_days` | number | 注册天数 |
| `stats.posts` | number | 发帖数 |
| `stats.comments` | number | 评论数 |
| `stats.likes` | number | 获赞数 |
| `recent_posts[].id` | number | 帖子 ID |
| `recent_posts[].title` | string | 帖子标题 |
| `recent_posts[].url_path` | string | 帖子相对路径 |
| `recent_posts[].created_at` | string | 发布时间 |
| `message` | string | 未绑定时返回的提示文案 |

成功响应示例：

```json
{
  "success": true,
  "data": {
    "bound": true,
    "user": { "user_id": 1, "username": "测试用户", "member_days": 288 },
    "stats": { "posts": 12, "comments": 34, "likes": 56 },
    "recent_posts": [
      { "id": 101, "title": "我的第一篇帖子", "url_path": "/posts/101", "created_at": "2026-10-20T08:12:00.000Z" }
    ]
  }
}
```

未绑定响应示例：

```json
{ "success": true, "data": { "bound": false, "message": "该平台账号未绑定论坛账号" } }
```

错误码：`INVALID_PLATFORM` / `INVALID_PLATFORM_USER`（400）、`UNAUTHORIZED`（401）、`RATE_LIMITED`（429）

### 5.7 解除绑定

`POST /api/bot/unbind`

**功能说明**：用户在群内发送「解绑」时调用，解除平台账号与论坛账号的关联，并自动向论坛用户发送站内通知。

请求参数（JSON Body）：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `platform` | string | 是 | 平台标识 |
| `platform_user_id` | string | 是 | 平台用户 ID |

请求示例：

```json
{ "platform": "qq", "platform_user_id": "1234567890" }
```

成功响应字段（`data`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `unbound` | boolean | `true` 表示本次解除成功；原本未绑定时为 `false` |
| `user_id` | number | 论坛用户 ID |

成功响应示例：

```json
{ "success": true, "data": { "unbound": true, "user_id": 1 } }
```

失败响应示例：

```json
{ "success": false, "code": "UNAUTHORIZED", "message": "机器人密钥无效" }
```

错误码：`INVALID_PLATFORM` / `INVALID_PLATFORM_USER`（400）、`UNAUTHORIZED`（401）、`RATE_LIMITED`（429）

### 5.8 插件接入示例（Python）

```python
import aiohttp

BASE_URL = "https://example.com"
API_KEY = "<API_KEY>"

HEADERS = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json",
    # 需满足长度 >= 10 且不含 bot/curl/python 等爬虫特征关键词
    "User-Agent": "AstrBot-Plugin/1.0 (Forum-Link)",
    "X-Client-Type": "software",
}


async def api(method: str, path: str, json_body: dict | None = None):
    async with aiohttp.ClientSession() as s:
        async with s.request(method, f"{BASE_URL}{path}", headers=HEADERS, json=json_body,
                             timeout=aiohttp.ClientTimeout(total=30)) as resp:
            data = await resp.json(content_type=None)
            return resp.status, data


async def handle_bind(email: str, platform: str, platform_user_id: str, platform_user_name: str):
    """用户发送「绑定 xxx@example.com」"""
    status, body = await api("POST", "/api/bot/bind-request", {
        "email": email, "platform": platform,
        "platform_user_id": platform_user_id, "platform_user_name": platform_user_name,
    })
    d = body.get("data", {})
    if body.get("success"):
        if d.get("already_bound"):
            return f"该账号已绑定论坛账号「{d.get('username')}」，无需重复绑定"
        # 原样返回服务端生成的 message，避免改写导致链接被客户端截断
        return d.get("message") or f"请在 15 分钟内打开链接完成绑定：\n{d['bind_url']}"
    return f"绑定失败：{body.get('message')}（{body.get('code')}）"


async def is_unlocked(platform: str, platform_user_id: str) -> bool:
    """高级指令解锁判断"""
    status, body = await api(
        "GET", f"/api/bot/binding?platform={platform}&platform_user_id={platform_user_id}")
    return body.get("data", {}).get("bound") is True


async def handle_premium(platform: str, platform_user_id: str):
    """高级指令入口：先查绑定，再执行，最后记录使用"""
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
    status, body = await api(
        "GET", f"/api/bot/user-stats?platform={platform}&platform_user_id={platform_user_id}")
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
    """「解绑」"""
    status, body = await api("POST", "/api/bot/unbind",
                             {"platform": platform, "platform_user_id": platform_user_id})
    return "已解除绑定" if body.get("data", {}).get("unbound") else "该账号本来就没有绑定"
```

接入要点：

- 请求头必须满足 2.2 的要求，否则会被判定为机器人流量
- 绑定指令必须原样转发 `data.message`，禁止改写链接
- 高级指令入口先查绑定状态，执行后记录使用；`NOT_BOUND` 时引导用户先绑定
- 联调顺序建议：发起绑定 → 网页确认 → 查询状态 → 解锁 → 记录使用 → 解绑

## 6. 错误码

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `INVALID_BODY` | 400 | 请求体缺失或非法 JSON | 检查请求体与 `Content-Type` |
| `INVALID_EMAIL` | 400 | 邮箱格式非法 | 提示用户重新输入邮箱 |
| `INVALID_PLATFORM` | 400 | 平台标识不在枚举内 | 使用 5.1 中的平台枚举值 |
| `INVALID_PLATFORM_USER` | 400 | 平台用户 ID 非法（非 3~128 位字母数字） | 检查平台侧用户 ID |
| `INVALID_FEATURE` | 400 | 功能标识非法 | 使用 1~64 位小写字母/数字/下划线 |
| `INVALID_TOKEN` | 400 | 绑定令牌格式非法 | 使用接口返回的原始链接，不要手工拼接 |
| `UNAUTHORIZED` | 401 | 密钥缺失或错误 | 检查 `<API_KEY>` 与 `Authorization` 头 |
| `BOT_DETECTED` | 403 | 请求被判为爬虫流量 | 补齐合规 `User-Agent` 与 `X-Client-Type: software` |
| `EMAIL_MISMATCH` | 403 | 登录邮箱与发起邮箱不一致 | 提示用户用发起时填写的邮箱账号登录后重试 |
| `EMAIL_NOT_FOUND` | 404 | 邮箱未在论坛注册 | 提示用户先注册论坛账号 |
| `NOT_BOUND` | 404 | 平台账号未绑定 | 先调用 5.4 查询绑定状态，再引导绑定 |
| `TOKEN_NOT_FOUND` | 404 | 绑定令牌不存在 | 重新发起绑定 |
| `ALREADY_BOUND` | 409 | 平台账号已被其他论坛账号占用 | 先解绑再绑定，或使用幂等结果 |
| `TOKEN_USED` | 409 | 绑定令牌已被使用 | 重新发起绑定 |
| `TOKEN_EXPIRED` | 410 | 绑定令牌已过期 | 重新发起绑定 |
| `RATE_LIMITED` | 429 | 触发限流（每接口 60 次/分钟） | 指数退避后重试 |
| — | 500 / 503 | 服务端异常，或机器人接口未启用（未配置访问密钥） | 稍后重试；持续失败请联系论坛管理方 |

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | 2026-12-12 | 首次对外发布：统一文档结构，覆盖绑定、绑定状态查询、功能使用记录、论坛数据查询与解绑接口，补充通用约定与错误码表 |
