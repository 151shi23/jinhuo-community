# 论坛 OAuth 2.0 第三方授权系统 — 开发者文档

## 概述

论坛支持第三方应用通过 OAuth 2.0 Authorization Code 流程接入，实现：
- 用户使用论坛账号一键登录第三方应用
- 第三方获取用户基础资料（用户名、头像、注册时间）
- 第三方推送自定义展示数据，在论坛帖子详情页和个人主页展示

---

## 1. 应用注册

联系论坛管理员注册应用，获取：
- **App Key** (`ak_xxx`)：应用唯一标识
- **App Secret** (`sk_xxx`)：应用密钥（仅显示一次，妥善保管）
- **Redirect URI**：授权回调地址

管理员将在后台设置应用图标（icon_url）、描述等信息。

---

## 2. 授权流程

### Mode A：重定向授权（推荐，适用于有服务端的 Web 应用）

```
用户点击"使用论坛账号登录"
  → 跳转到论坛 /oauth/authorize?appKey=ak_xxx&redirectUri=https://yourapp.com/callback&state=random
  → 用户确认授权
  → 重定向回 https://yourapp.com/callback?code=ac_xxx&state=random
  → 第三方服务端用 code 换取 access_token（POST /api/oauth/token）
  → 用 access_token 获取用户信息（GET /api/oauth/userinfo）
```

### Mode B：手动授权码（适用于桌面/移动客户端、CLI 工具）

```
用户在论坛设置页 → 授权应用 → 生成6位授权码（如 ABC123）
  → 用户将授权码输入第三方应用
  → 第三方服务端用授权码换取 access_token
  → 用 access_token 获取用户信息
```

---

## 3. API 接口

### 3.1 获取应用信息

```
GET /api/oauth/app-info?appKey=ak_xxx
```

**响应**：
```json
{
  "success": true,
  "app": {
    "appName": "即时通讯App",
    "appUrl": "https://im.example.com",
    "redirectUri": "https://im.example.com/oauth/callback",
    "description": "一款即时通讯软件",
    "permissions": [
      { "key": "profile", "label": "基本资料", "description": "用户名、头像、注册时间" }
    ]
  }
}
```

### 3.2 用户授权（浏览器端）

```
GET /oauth/authorize?appKey=ak_xxx&redirectUri=https://yourapp.com/callback&state=random
```

用户在授权页面点击"确认授权"后，页面将重定向到：
```
https://yourapp.com/callback?code=ac_xxx&state=random
```

### 3.3 用授权码换取 Token

```
POST /api/oauth/token
Content-Type: application/json

{
  "grant_type": "authorization_code",
  "code": "ac_xxx",
  "appKey": "ak_xxx",
  "appSecret": "sk_xxx",
  "redirectUri": "https://yourapp.com/callback",
  "display_data": {
    "layout": "compact",
    "components": [...]
  }
}
```

**参数说明**：

| 参数 | 必填 | 说明 |
|------|------|------|
| `grant_type` | 是 | 固定值 `authorization_code` |
| `code` | 是 | 授权码（一次性，5分钟有效） |
| `appKey` | 是 | 应用 Key |
| `appSecret` | 是 | 应用密钥 |
| `redirectUri` | 否 | 回调地址（与注册时一致） |
| `display_data` | 否 | 自定义展示数据（见第4节） |

**响应**：
```json
{
  "access_token": "tk_xxx",
  "token_type": "Bearer",
  "scope": "profile",
  "binding_id": 123,
  "display_url": "/api/oauth/bindings/display"
}
```

### 3.4 获取用户信息

```
GET /api/oauth/userinfo
Authorization: Bearer tk_xxx
```

**响应**：
```json
{
  "success": true,
  "user": {
    "id": 1,
    "username": "nickname",
    "avatar": "https://cdn.example.com/avatar.jpg",
    "joinedAt": "2024-01-01T00:00:00Z"
  },
  "permissions": ["profile"]
}
```

**可获取字段**（`profile` 权限）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | number | 用户唯一 ID |
| `username` | string | 用户名 |
| `avatar` | string \| null | 头像 URL |
| `joinedAt` | string | 注册时间（ISO 8601） |
| `level` | object \| null | 等级信息（name/pointsMin）|

**扩展字段**（需额外权限）：

| 权限 | 返回字段 | 说明 |
|------|---------|------|
| `fire_coins` | `fireCoins` | 火币余额 |
| `contribution` | `contributionPoints` | 贡献积分 |
| `forum_stats` | `postCount`, `followers`, `following` | 论坛统计数据 |

> 管理员可通过编辑应用权限，控制每个应用可获取的数据范围。建议仅授予应用所需的最少权限。

### 3.5 推送/更新展示数据

```
PUT /api/oauth/bindings/display
Authorization: Bearer tk_xxx
Content-Type: application/json

{
  "display_data": {
    "layout": "compact",
    "components": [...]
  },
  "display_layout": "compact"
}
```

**查看当前展示数据**：
```
GET /api/oauth/bindings/display
Authorization: Bearer tk_xxx
```

### 3.6 确认授权（Mode B）

```
POST /api/user/oauth/confirm
Authorization: Bearer tk_xxx
Content-Type: application/json

{
  "code": "ABC123",
  "action": "confirm"  // 或 "reject"
}
```

---

## 4. 自定义展示数据（display_data）

第三方应用可以推送结构化展示数据，在论坛的帖子详情页和个人主页上展示。

### 4.1 数据结构

```json
{
  "layout": "compact",
  "components": [
    { "type": "image", "url": "https://im.example.com/icon.png", "width": 28, "height": 28 },
    { "type": "chat", "label": "私信我", "url": "https://im.example.com/chat?token=xxx", "platform": "im_example" },
    { "type": "badge", "text": "已认证", "bgColor": "#4CAF50", "textColor": "#ffffff" }
  ]
}
```

### 4.2 支持的组件类型

#### `image` — 图标/图片
```json
{ "type": "image", "url": "https://example.com/icon.png", "width": 28, "height": 28, "alt": "描述" }
```
| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `url` | 是 | string | 图片 URL（仅 HTTPS） |
| `width` | 否 | number | 宽度（px），默认 28 |
| `height` | 否 | number | 高度（px），默认 28 |
| `alt` | 否 | string | 替代文本 |

#### `chat` — 私信入口
```json
{ "type": "chat", "label": "私信我", "url": "https://im.example.com/chat?token=xxx", "platform": "telegram" }
```
| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `label` | 否 | string | 按钮文本，默认"私信我" |
| `url` | 是 | string | 私信链接（仅 HTTPS） |
| `platform` | 否 | string | 平台标识 |

#### `link` — 链接按钮
```json
{ "type": "link", "label": "查看主页", "url": "https://game.example.com/user/xxx", "color": "#3B82F6", "target": "_blank" }
```
| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `label` | 是 | string | 按钮文本 |
| `url` | 是 | string | 链接地址（仅 HTTPS） |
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
| `bgColor` | 否 | string | 背景色（HEX），默认 #E5E7EB |
| `textColor` | 否 | string | 文字色（HEX），默认 #374151 |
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
| `style` | 否 | string | 样式：solid/dashed/dotted，默认 solid |

#### `group` — 组件分组
```json
{ "type": "group", "layout": "row", "items": [
  { "type": "badge", "text": "Lv.50", "bgColor": "#FF6B00", "textColor": "#fff" },
  { "type": "badge", "text": "公会: 烈焰", "bgColor": "#6366F1", "textColor": "#fff" }
]}
```
| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `items` | 是 | array | 子组件数组 |
| `layout` | 否 | string | 布局：row/column，默认 row |

### 4.3 布局模式

| layout | 适用场景 | 效果 |
|--------|---------|------|
| `compact` | 帖子详情页 | 图标+标签横排，紧凑 |
| `full` | 个人主页 | 每项独立卡片，带描述 |
| `list` | 设置页 | 列表形式，每项一行 |

### 4.4 完整示例

**即时通讯软件绑定**：
```json
{
  "layout": "compact",
  "components": [
    { "type": "image", "url": "https://im.example.com/icon.png", "width": 28, "height": 28 },
    { "type": "chat", "label": "私信我", "url": "https://im.example.com/chat?token=xxx", "platform": "im_example" },
    { "type": "badge", "text": "已认证", "bgColor": "#4CAF50", "textColor": "#ffffff" }
  ]
}
```

**游戏平台绑定**：
```json
{
  "layout": "full",
  "components": [
    { "type": "image", "url": "https://game.example.com/avatar.png", "width": 48, "height": 48 },
    { "type": "group", "layout": "row", "items": [
      { "type": "badge", "text": "Lv.50", "bgColor": "#FF6B00", "textColor": "#fff" },
      { "type": "badge", "text": "公会: 烈焰之魂", "bgColor": "#6366F1", "textColor": "#fff" }
    ]},
    { "type": "link", "label": "查看游戏主页", "url": "https://game.example.com/user/xxx", "color": "#3B82F6" },
    { "type": "divider", "style": "dashed" },
    { "type": "description", "text": "活跃时间：每天 20:00-23:00", "maxLines": 2 }
  ]
}
```

### 4.5 安全限制

| 规则 | 说明 |
|------|------|
| 组件类型 | 仅支持上述 7 种，未知类型将被拒绝 |
| URL 协议 | 仅允许 HTTPS，禁止 javascript: 和 data: |
| 组件数量 | 最多 8 个组件 |
| 数据大小 | display_data 总体积不超过 8KB |
| 更新频率 | 每个 access_token 每小时最多 50 次 |
| XSS 防护 | 所有文本内容自动转义，不渲染 HTML |

---

## 5. 应用图标

管理员可在后台为每个应用设置图标 URL（icon_url）。

- 建议尺寸：64x64 或 128x128
- 支持格式：PNG、JPG、SVG、WebP
- 图标将展示在：帖子详情页可信认证区、个人主页、设置页

---

## 6. 错误码

| HTTP 状态码 | error 字段 | 说明 |
|------------|-----------|------|
| 400 | invalid_request | 缺少必要参数 |
| 400 | invalid_display_data | display_data 格式不合法 |
| 401 | invalid_client | App Key 或 Secret 无效 |
| 400 | invalid_grant | 授权码无效/过期/已使用 |
| 400 | unsupported_grant_type | 不支持的授权类型 |
| 404 | - | 应用不存在 |
| 500 | server_error | 服务端错误 |
