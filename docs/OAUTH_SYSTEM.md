# OAuth 2.0 授权服务端接口文档

> 一句话定位：面向希望在自有应用中接入「平台账号登录」的第三方开发者，说明授权码模式的端点、参数、权限范围、Token 有效期与错误处理。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v1.0 |
| 适用范围 | 第三方应用通过 OAuth 2.0 授权码模式接入平台账号体系 |
| 更新日期 | 2026-12-12 |

## 1. 概述

平台支持第三方应用通过 OAuth 2.0 Authorization Code 流程接入，可实现：

- 用户使用平台账号一键登录第三方应用；
- 第三方获取用户基础资料（用户名、头像、注册时间等）；
- 第三方推送自定义展示数据，在平台的帖子详情页与个人主页展示。

### 1.1 两种授权模式

**模式 A：重定向授权（推荐，适用于有服务端的 Web 应用）**

1. 用户点击「使用平台账号登录」。
2. 跳转到 `https://example.com/oauth/authorize?appKey=<APP_KEY>&redirectUri=https://example.com/callback&state=<STATE>`。
3. 用户在授权页确认授权。
4. 平台重定向回 `https://example.com/callback?code=<AUTH_CODE>&state=<STATE>`。
5. 第三方服务端用 `code` 换取 `access_token`（`POST /api/oauth/token`）。
6. 第三方用 `access_token` 获取用户信息（`GET /api/oauth/userinfo`）。

**模式 B：手动授权码（适用于桌面端、移动客户端、CLI 工具）**

1. 用户在平台设置页选择「授权应用」，生成 6 位授权码（字母与数字组合，如 `A1B2C3`）。
2. 用户将授权码输入第三方应用。
3. 第三方服务端用授权码换取 `access_token`。
4. 第三方用 `access_token` 获取用户信息。

### 1.2 权限范围（scope）

| scope | 说明 | 返回字段 |
|-------|------|----------|
| `profile` | 基本资料，默认授予 | `id`、`username`、`avatar`、`joinedAt`、`level` |
| `fire_coins` | 虚拟币余额 | `fireCoins` |
| `contribution` | 贡献积分 | `contributionPoints` |
| `forum_stats` | 论坛统计数据 | `postCount`、`followers`、`following` |

> 建议仅申请应用实际需要的最小权限；权限由平台运营在应用登记时配置。

## 2. 基础信息

| 项 | 内容 |
|----|------|
| 基础地址 | `https://example.com` |
| 协议 | 仅 HTTPS |
| 鉴权方式 | 服务端接口使用 `Authorization: Bearer <ACCESS_TOKEN>`；令牌接口使用 `appKey` + `appSecret` |
| 请求体格式 | `application/json` |
| 响应体格式 | `application/json` |
| 字符编码 | UTF-8 |

### 2.1 应用凭证

向平台运营提交应用登记申请，审核通过后获得：

| 凭证 | 说明 |
|------|------|
| `appKey` | 应用唯一标识，可公开出现在授权链接中 |
| `appSecret` | 应用密钥，仅用于服务端换取令牌，只在签发时展示一次 |
| `redirectUri` | 授权回调地址，必须与应用登记值完全一致 |

应用图标（`icon_url`）、应用名称、描述与权限范围由平台运营在应用登记时统一配置。

### 2.2 应用图标建议

- 建议尺寸：64x64 或 128x128 像素。
- 支持格式：PNG、JPG、SVG、WebP。
- 展示位置：帖子详情页可信认证区、个人主页、设置页。

## 3. 通用约定

### 3.1 通用请求头

| 请求头 | 必填 | 说明 |
|--------|------|------|
| `Content-Type` | 是 | 请求体存在时固定 `application/json` |
| `Authorization` | 条件必填 | 需鉴权的接口使用 `Bearer <ACCESS_TOKEN>` |
| `Accept` | 否 | 建议 `application/json` |

### 3.2 Token 使用与有效期

| 凭证 | 有效期 | 说明 |
|------|--------|------|
| 授权码 `code` | 5 分钟 | 一次性使用，换取令牌后立即失效 |
| 手动授权码 | 短期有效 | 一次性使用，输入后立即失效 |
| `access_token` | 长期有效（`expires_in` 为 `0` 表示不过期） | 与用户授权绑定关系共存亡，绑定被撤销后立即失效 |

- `access_token` 只能通过服务端调用令牌接口获取，禁止下发给浏览器或客户端。
- 令牌泄露时应立即在平台上撤销该应用的授权绑定，撤销后旧令牌不可再用。

### 3.3 响应结构

- 查询类接口统一返回 `success` 字段标识结果，业务数据放在 `app`、`user` 等具名字段中。
- 令牌接口遵循 OAuth 2.0 标准，直接返回扁平结构（`access_token`、`token_type`、`scope` 等）。

### 3.4 错误响应规范

错误响应统一为：

```json
{
  "error": "invalid_grant",
  "error_description": "授权码已过期"
}
```

- `error`：机器可读的错误标识，取值见「错误码」章节。
- `error_description`：面向开发者的错误描述，可直接用于日志排查。

### 3.5 频率限制

| 限制项 | 规则 |
|--------|------|
| 展示数据更新 | 每个 `access_token` 每小时最多 50 次 |
| 组件数量 | 单次 `display_data` 最多 8 个组件 |
| 数据体积 | 单次 `display_data` 不超过 8KB |

## 4. 接口清单

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| GET | `/api/oauth/app-info` | 获取应用公开信息 | 无 |
| GET | `/oauth/authorize` | 用户授权页（浏览器访问） | 用户登录会话 |
| POST | `/api/oauth/token` | 授权码换取 `access_token` | `appKey` + `appSecret` |
| GET | `/api/oauth/userinfo` | 获取用户信息 | Bearer |
| GET | `/api/oauth/bindings/display` | 读取当前展示数据 | Bearer |
| PUT | `/api/oauth/bindings/display` | 推送或更新展示数据 | Bearer |
| POST | `/api/user/oauth/confirm` | 确认或拒绝授权码（模式 B） | Bearer |

## 5. 接口详情

### 5.1 获取应用信息

功能说明：读取应用的名称、地址、回调地址、描述与已授予的权限，用于授权页与登录入口展示。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `appKey` | 是 | string | 应用唯一标识 |

请求示例：

```bash
curl "https://example.com/api/oauth/app-info?appKey=<APP_KEY>"
```

成功响应：

```json
{
  "success": true,
  "app": {
    "appName": "即时通讯应用",
    "appUrl": "https://example.com",
    "redirectUri": "https://example.com/oauth/callback",
    "description": "一款即时通讯软件",
    "permissions": [
      { "key": "profile", "label": "基本资料", "description": "用户名、头像、注册时间" }
    ]
  }
}
```

失败响应：

```json
{
  "success": false,
  "error": "应用不存在"
}
```

### 5.2 用户授权页

功能说明：浏览器访问的授权确认页，用户点击「确认授权」后回跳至注册的 `redirectUri`。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `appKey` | 是 | string | 应用唯一标识 |
| `redirectUri` | 是 | string | 回调地址，需与应用登记值一致 |
| `state` | 否 | string | 原样回传的随机串，建议用于防 CSRF |

请求示例：

```http
GET /oauth/authorize?appKey=<APP_KEY>&redirectUri=https://example.com/callback&state=<STATE> HTTP/1.1
Host: example.com
```

成功响应（用户确认后 302 重定向）：

```http
HTTP/1.1 302 Found
Location: https://example.com/callback?code=<AUTH_CODE>&state=<STATE>
```

失败响应（用户拒绝或参数非法时不返回 `code`）：

```http
HTTP/1.1 302 Found
Location: https://example.com/callback?error=access_denied&state=<STATE>
```

### 5.3 授权码换取令牌

功能说明：第三方服务端使用授权码换取 `access_token`，可选同时提交展示数据。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `grant_type` | 是 | string | 固定 `authorization_code` |
| `code` | 是 | string | 授权码，一次性，5 分钟有效 |
| `appKey` | 是 | string | 应用 Key |
| `appSecret` | 是 | string | 应用密钥 |
| `redirectUri` | 否 | string | 回调地址，须与应用登记值一致 |
| `display_data` | 否 | object | 自定义展示数据，结构见 5.7 |

请求示例：

```bash
curl -X POST https://example.com/api/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "authorization_code",
    "code": "<AUTH_CODE>",
    "appKey": "<APP_KEY>",
    "appSecret": "<APP_SECRET>",
    "redirectUri": "https://example.com/callback"
  }'
```

成功响应：

```json
{
  "access_token": "<ACCESS_TOKEN>",
  "token_type": "Bearer",
  "scope": "profile",
  "expires_in": 0,
  "binding_id": 123,
  "display_url": "/api/oauth/bindings/display"
}
```

字段说明：

| 字段 | 类型 | 说明 |
|------|------|------|
| `access_token` | string | 调用其他接口的访问令牌 |
| `token_type` | string | 固定 `Bearer` |
| `scope` | string | 已授予的权限，多个以空格分隔 |
| `expires_in` | number | `0` 表示不过期，绑定被撤销后失效 |
| `binding_id` | number | 用户与该应用的绑定关系标识 |
| `display_url` | string | 展示数据的读写路径 |

失败响应：

```json
{
  "error": "invalid_grant",
  "error_description": "授权码已过期"
}
```

### 5.4 获取用户信息

功能说明：使用 `access_token` 读取当前授权用户的基础资料与已授予的权限。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `Authorization` | 是 | string | `Bearer <ACCESS_TOKEN>` |

请求示例：

```bash
curl https://example.com/api/oauth/userinfo \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

成功响应：

```json
{
  "success": true,
  "user": {
    "id": 1,
    "username": "nickname",
    "avatar": "https://example.com/avatar.png",
    "joinedAt": "2024-01-01T00:00:00Z"
  },
  "permissions": ["profile"]
}
```

失败响应：

```json
{
  "error": "invalid_token",
  "error_description": "令牌无效或已失效"
}
```

`profile` 权限可获取字段：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | number | 用户唯一 ID |
| `username` | string | 用户名 |
| `avatar` | string \| null | 头像 URL |
| `joinedAt` | string | 注册时间（ISO 8601） |
| `level` | object \| null | 等级信息（`name` / `pointsMin`） |

扩展字段（需额外权限）：

| 权限 | 返回字段 | 说明 |
|------|----------|------|
| `fire_coins` | `fireCoins` | 虚拟币余额 |
| `contribution` | `contributionPoints` | 贡献积分 |
| `forum_stats` | `postCount`、`followers`、`following` | 论坛统计数据 |

### 5.5 推送或更新展示数据

功能说明：第三方推送结构化展示数据，用于在平台页面展示应用侧信息。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `display_data` | 是 | object | 展示数据结构，见 5.7 |
| `display_layout` | 否 | string | 布局模式：`compact` / `full` / `list`，默认取 `display_data.layout` |

请求示例：

```bash
curl -X PUT https://example.com/api/oauth/bindings/display \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "display_data": {
      "layout": "compact",
      "components": [
        { "type": "badge", "text": "已认证", "bgColor": "#4CAF50", "textColor": "#ffffff" }
      ]
    },
    "display_layout": "compact"
  }'
```

成功响应：

```json
{
  "success": true
}
```

失败响应：

```json
{
  "error": "invalid_display_data",
  "error_description": "组件数量超过上限"
}
```

### 5.6 读取展示数据

功能说明：读取当前绑定关系下已推送的展示数据。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `Authorization` | 是 | string | `Bearer <ACCESS_TOKEN>` |

请求示例：

```bash
curl https://example.com/api/oauth/bindings/display \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

成功响应：

```json
{
  "success": true,
  "display_data": {
    "layout": "compact",
    "components": [
      { "type": "badge", "text": "已认证", "bgColor": "#4CAF50", "textColor": "#ffffff" }
    ]
  },
  "display_layout": "compact",
  "updated_at": "2026-01-01T00:00:00.000Z"
}
```

失败响应：

```json
{
  "error": "invalid_token",
  "error_description": "令牌无效或已失效"
}
```

### 5.7 确认授权码（模式 B）

功能说明：用户确认或拒绝第三方应用发起的授权请求。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `code` | 是 | string | 6 位授权码，如 `A1B2C3` |
| `action` | 是 | string | `confirm` 表示确认，`reject` 表示拒绝 |

请求示例：

```bash
curl -X POST https://example.com/api/user/oauth/confirm \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"code":"A1B2C3","action":"confirm"}'
```

成功响应：

```json
{
  "success": true,
  "message": "授权已确认"
}
```

失败响应：

```json
{
  "error": "invalid_grant",
  "error_description": "授权码无效或已被使用"
}
```

### 5.8 展示数据规范（display_data）

第三方可推送结构化展示数据，在平台的帖子详情页与个人主页展示。

数据结构：

```json
{
  "layout": "compact",
  "components": [
    { "type": "image", "url": "https://example.com/icon.png", "width": 28, "height": 28 },
    { "type": "chat", "label": "私信我", "url": "https://example.com/chat", "platform": "im_example" },
    { "type": "badge", "text": "已认证", "bgColor": "#4CAF50", "textColor": "#ffffff" }
  ]
}
```

#### `image` — 图标/图片

```json
{ "type": "image", "url": "https://example.com/icon.png", "width": 28, "height": 28, "alt": "描述" }
```

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `url` | 是 | string | 图片 URL，仅允许 HTTPS |
| `width` | 否 | number | 宽度（px），默认 28 |
| `height` | 否 | number | 高度（px），默认 28 |
| `alt` | 否 | string | 替代文本 |

#### `chat` — 私信入口

```json
{ "type": "chat", "label": "私信我", "url": "https://example.com/chat", "platform": "im_example" }
```

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `label` | 否 | string | 按钮文本，默认「私信我」 |
| `url` | 是 | string | 私信链接，仅允许 HTTPS |
| `platform` | 否 | string | 平台标识 |

#### `link` — 链接按钮

```json
{ "type": "link", "label": "查看主页", "url": "https://example.com/user/1", "color": "#3B82F6", "target": "_blank" }
```

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `label` | 是 | string | 按钮文本 |
| `url` | 是 | string | 链接地址，仅允许 HTTPS |
| `color` | 否 | string | 主题色（HEX） |
| `icon` | 否 | string | 图标 emoji |
| `target` | 否 | string | 打开方式，默认 `_blank` |

#### `badge` — 徽章标签

```json
{ "type": "badge", "text": "Lv.50", "bgColor": "#FF6B00", "textColor": "#ffffff", "borderColor": "#FF6B00" }
```

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `text` | 是 | string | 徽章文本 |
| `bgColor` | 否 | string | 背景色（HEX），默认 `#E5E7EB` |
| `textColor` | 否 | string | 文字色（HEX），默认 `#374151` |
| `borderColor` | 否 | string | 边框色（HEX） |

#### `description` — 描述文本

```json
{ "type": "description", "text": "活跃时间：每天 20:00-23:00", "maxLines": 2 }
```

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `text` | 是 | string | 文本内容 |
| `maxLines` | 否 | number | 最大行数，超出截断 |

#### `divider` — 分隔线

```json
{ "type": "divider", "style": "dashed" }
```

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `style` | 否 | string | 样式：`solid` / `dashed` / `dotted`，默认 `solid` |

#### `group` — 组件分组

```json
{
  "type": "group",
  "layout": "row",
  "items": [
    { "type": "badge", "text": "Lv.50", "bgColor": "#FF6B00", "textColor": "#ffffff" },
    { "type": "badge", "text": "公会：烈焰", "bgColor": "#6366F1", "textColor": "#ffffff" }
  ]
}
```

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `items` | 是 | array | 子组件数组 |
| `layout` | 否 | string | 布局：`row` / `column`，默认 `row` |

布局模式：

| layout | 适用场景 | 效果 |
|--------|----------|------|
| `compact` | 帖子详情页 | 图标与标签横排，紧凑 |
| `full` | 个人主页 | 每项独立卡片，带描述 |
| `list` | 设置页 | 列表形式，每项一行 |

安全限制：

| 规则 | 说明 |
|------|------|
| 组件类型 | 仅支持上述 7 种，未知类型将被拒绝 |
| URL 协议 | 仅允许 HTTPS，禁止 `javascript:` 与 `data:` |
| 组件数量 | 最多 8 个组件 |
| 数据大小 | `display_data` 总体积不超过 8KB |
| 更新频率 | 每个 `access_token` 每小时最多 50 次 |
| XSS 防护 | 所有文本内容自动转义，不渲染 HTML |

## 6. 错误码

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `invalid_request` | 400 | 缺少必要参数，或参数不合法 | 核对请求体字段与类型 |
| `invalid_display_data` | 400 | `display_data` 格式不合法 | 对照 5.8 校验组件类型、数量与体积 |
| `invalid_client` | 401 | `appKey` 或 `appSecret` 无效，或应用被禁用 | 核对应用凭证；被禁用时联系平台运营 |
| `invalid_grant` | 400 | 授权码无效、过期、已使用、未确认，或与应用不匹配 | 重新发起授权获取新授权码 |
| `unsupported_grant_type` | 400 | 不支持的授权类型 | `grant_type` 固定为 `authorization_code` |
| `invalid_token` | 401 | `access_token` 无效或已失效 | 重新授权；检查绑定是否已被撤销 |
| `access_denied` | 302 回跳参数 | 用户拒绝授权 | 提示用户后重新发起授权 |
| `server_error` | 500 | 服务端错误 | 记录 `error_description` 并稍后重试 |
| 应用不存在 | 404 | `appKey` 对应的应用不存在 | 核对 `appKey` 或联系平台运营登记应用 |

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | 2026-12-12 | 首次对外发布：授权码模式（重定向与手动授权码）、用户信息、展示数据规范、Token 有效期与错误码 |
