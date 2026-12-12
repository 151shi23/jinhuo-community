# 社区论坛开放 API 文档

> 一句话定位：面向 Android 客户端开发者（以及任何第三方接入方）的 HTTP 接口参考手册，说明认证方式、接口清单、字段定义与错误处理，帮助你在不接触服务端实现的前提下完成登录、发帖、评论、赛事、商店、兑换码等业务接入。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v1.0 |
| 适用范围 | 社区论坛开放 API（认证、用户、帖子与评论、积分、赛事、内容运营、搜索、频道商店、兑换码） |
| 更新日期 | 2026-12-12 |

---

## 1. 概述

本 API 采用 REST 风格设计，请求与响应均为 JSON（UTF-8），除少数公开接口外均通过 JWT（Bearer Token）进行身份认证。

按业务域可划分为以下能力：

| 业务域 | 能力概述 |
|--------|----------|
| 认证 | 邮箱验证码登录/注册、密码登录、封禁状态查询 |
| 用户 | 用户资料读取与更新、用户帖子、用户搜索 |
| 帖子与评论 | 帖子列表/详情/发布/删除、点赞、发表评论 |
| 积分（火币） | 余额查询、收支明细、来源说明 |
| 赛事 | 赛事列表/详情、报名与取消报名、链接报名、押注与押注记录、游戏列表 |
| 内容运营 | 公告、轮播图、分类 |
| 搜索 | 帖子与用户聚合搜索 |
| 频道商店 | 商品列表、购买、我的订单、库存、商店统计 |
| 兑换码 | 兑换码核销与奖励类型说明 |

阅读顺序建议：先看第 2、3 章的通用约定，再按业务域查看第 5 章的接口详情；Android 工程实践请参考第 7 章。

---

## 2. 基础信息

### 2.1 基础地址

| 项 | 值 |
|----|-----|
| HTTP 基础地址 | `https://example.com/api` |
| WebSocket 地址 | `wss://example.com/ws/notifications` |
| 传输协议 | HTTPS（生产环境不接受明文 HTTP） |
| 数据格式 | `application/json; charset=utf-8` |

文档中的路径均省略基础地址前缀，例如 `POST /api/auth/send-code` 实际请求地址为 `https://example.com/api/auth/send-code`。

### 2.2 路径参数写法

路径中以方括号标注的部分为路径参数，例如 `GET /api/posts/[id]` 中的 `[id]` 表示帖子 ID；以花括号标注的部分同样为路径参数，例如 `GET /api/channel-pro/{channelId}/shop/products` 中的 `{channelId}` 表示频道 ID。

### 2.3 鉴权方式

除标注为「公开」的接口外，均需在请求头中携带登录后获得的 JWT：

```http
Authorization: Bearer <TOKEN>
```

### 2.4 字符与时间约定

- 所有文本字段使用 UTF-8 编码。
- 时间字段统一为 ISO 8601 UTC 字符串，例如 `2024-01-01T00:00:00Z`；仅日期字段形如 `2024-02-01`。
- 金额与积分字段均为整数。

---

## 3. 通用约定

### 3.1 通用请求头

| 请求头 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| `Authorization` | string | 视接口 | 形如 `Bearer <TOKEN>`；标注「需要 Token」的接口必填 |
| `Content-Type` | string | POST/PUT 必填 | 固定为 `application/json` |
| `Accept` | string | 否 | 建议传 `application/json` |

### 3.2 Token 使用

- 登录成功后服务端返回 `token` 字段，客户端需自行持久化保存。
- 每次请求通过 `Authorization: Bearer <TOKEN>` 携带；收到 `401` 时应清除本地 Token 并引导用户重新登录。
- 少数接口（频道商店、兑换码）以请求参数 `userId` 标识用户，不读取 `Authorization` 头；此时 `userId` 应取自登录态返回的用户 `id`，不要使用用户可编辑的值。

### 3.3 响应结构

统一为「成功包裹 + 数据」或「错误信息」两种形态：

```json
// 成功
{ "success": true, "data": { } }
```

```json
// 失败
{ "error": "错误信息" }
```

说明：

- 实际接口多数将业务数据直接平铺在响应体顶层（如 `posts`、`user`、`orders`），不使用 `data` 字段包裹，具体字段以各接口示例为准。
- 分页列表接口在顶层额外返回 `total`、`page`、`limit`。
- 少数接口按简化结构返回，不包含 `success` 字段，例如封禁状态查询返回 `{ "banned": false }`，未读公告数返回 `{ "count": 3 }`。

### 3.4 分页约定

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| `page` | number | 否 | 1 | 页码，从 1 开始 |
| `limit` | number | 否 | 20 | 每页数量 |

分页响应统一返回 `total`（总条数）、`page`（当前页码）、`limit`（每页数量），客户端据此判断是否还有下一页。

### 3.5 错误响应规范

- 错误响应体固定为 `{ "error": "错误信息" }`，`error` 为可直接展示给用户的中文文案。
- HTTP 状态码用于区分错误大类（见第 6 章），业务型错误（如库存不足、兑换码已过期）通过 `error` 文案区分。
- 客户端应同时判断 HTTP 状态码与业务返回，不要仅依赖 `success` 字段。

### 3.6 限流与重试

- 本文档不承诺固定限流阈值；验证码发送、下单、押注等写接口可能触发服务端保护性限制。
- 收到 `429` 或连续失败时，应使用指数退避重试，避免客户端高频轮询。
- 写操作（购买、押注、兑换、发帖）不应自动重试，避免产生重复数据。

---

## 4. 接口清单

### 4.1 认证

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/auth/send-code` | 发送邮箱验证码 | 公开 |
| POST | `/api/auth/verify` | 验证码登录/注册 | 公开 |
| POST | `/api/auth/login-password` | 密码登录 | 公开 |
| POST | `/api/auth/register` | 注册新用户 | 公开 |
| GET | `/api/auth/check-ban` | 检查邮箱封禁状态 | 公开 |

### 4.2 用户

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| GET | `/api/users/[id]` | 获取指定用户资料 | 公开 |
| GET | `/api/users/profile` | 获取当前登录用户资料与积分余额 | 需要 Token |
| PUT | `/api/users/profile` | 更新当前登录用户资料 | 需要 Token |
| GET | `/api/users/[id]/posts` | 获取指定用户发布的帖子 | 公开 |
| GET | `/api/users/search` | 搜索用户 | 公开 |

### 4.3 帖子与评论

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| GET | `/api/posts` | 获取帖子列表 | 公开 |
| GET | `/api/posts/[id]` | 获取帖子详情（含评论） | 公开 |
| POST | `/api/posts` | 发布帖子 | 需要 Token |
| POST | `/api/posts/[id]/like` | 点赞/取消点赞 | 需要 Token |
| POST | `/api/posts/[id]/comments` | 发表评论 | 需要 Token |
| DELETE | `/api/posts/[id]` | 删除帖子 | 需要 Token |

### 4.4 积分（火币）

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| GET | `/api/users/profile` | 查询当前积分余额 | 需要 Token |
| GET | `/api/point-history` | 查询积分收支明细 | 需要 Token |

### 4.5 赛事

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| GET | `/api/tournaments` | 获取赛事列表 | 公开 |
| GET | `/api/tournaments/[id]` | 获取赛事详情 | 公开 |
| POST | `/api/tournaments/[id]` | 报名 / 取消报名 | 需要 Token |
| GET | `/api/tournaments/register` | 通过邀请链接获取赛事信息 | 公开 |
| POST | `/api/tournaments/register` | 通过邀请链接提交报名 | 需要 Token |
| POST | `/api/tournaments/[id]/bet` | 赛事押注 | 需要 Token |
| GET | `/api/tournaments/[id]/bet` | 查看我的押注记录 | 需要 Token |
| GET | `/api/tournaments/games` | 获取游戏列表 | 公开 |

### 4.6 内容运营

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| GET | `/api/announcements` | 获取公告列表 | 公开 |
| GET | `/api/announcements/unread-count` | 获取未读公告数 | 需要 Token |
| POST | `/api/announcements/[id]/read` | 标记公告已读 | 需要 Token |
| GET | `/api/banners` | 获取轮播图 | 公开 |
| GET | `/api/categories` | 获取分类列表 | 公开 |

### 4.7 搜索

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| GET | `/api/search` | 全站搜索（帖子/用户） | 公开 |

### 4.8 频道商店

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| GET | `/api/channel-pro/{channelId}/shop/products` | 获取频道商店商品列表 | 公开 |
| POST | `/api/channel-pro/{channelId}/shop/buy` | 购买商品 | 以 `userId` 标识用户 |
| GET | `/api/channel-pro/{channelId}/shop/my-orders` | 查看我的订单 | 以 `userId` 标识用户 |
| GET | `/api/channel-pro/{channelId}/shop/stock` | 查询商品库存 | 公开 |
| GET | `/api/channel-pro/{channelId}/shop/stats` | 商店统计 | 公开 |

### 4.9 兑换码

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/redeem` | 兑换兑换码 | 以 `userId` 标识用户 |

---

## 5. 接口详情

### 5.1 认证

#### 5.1.1 发送验证码

向指定邮箱发送一次性验证码，用于登录、注册或重置。

**请求参数（Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `email` | string | 是 | 接收验证码的邮箱地址 |
| `type` | string | 是 | 验证码用途：`login` / `register` / `reset` |

**请求示例**

```http
POST /api/auth/send-code HTTP/1.1
Host: example.com
Content-Type: application/json
```

```json
{
  "email": "user@example.com",
  "type": "login"
}
```

**成功响应**

```json
{ "success": true, "message": "验证码已发送" }
```

**失败响应**

```json
{ "error": "邮箱格式不正确" }
```

#### 5.1.2 验证码登录 / 注册

校验邮箱验证码，邮箱不存在时自动注册，返回 Token 与用户信息。

**请求参数（Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `email` | string | 是 | 邮箱地址 |
| `code` | string | 是 | 邮箱收到的验证码 |

**请求示例**

```http
POST /api/auth/verify HTTP/1.1
Host: example.com
Content-Type: application/json
```

```json
{
  "email": "user@example.com",
  "code": "123456"
}
```

**成功响应**

```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "username": "用户名",
    "avatar": "https://example.com/avatar/1.png",
    "role": "user"
  }
}
```

**失败响应**

```json
{ "error": "验证码错误或已过期" }
```

#### 5.1.3 密码登录

使用邮箱与密码登录，适用于已设置密码的账号。

**请求参数（Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `email` | string | 是 | 邮箱地址 |
| `password` | string | 是 | 登录密码 |

**请求示例**

```http
POST /api/auth/login-password HTTP/1.1
Host: example.com
Content-Type: application/json
```

```json
{
  "email": "user@example.com",
  "password": "<PASSWORD>"
}
```

**成功响应**

响应结构与 5.1.2 相同。

```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "username": "用户名",
    "avatar": "https://example.com/avatar/1.png",
    "role": "user"
  }
}
```

**失败响应**

```json
{ "error": "邮箱或密码错误" }
```

#### 5.1.4 注册

使用邮箱、用户名、密码与验证码注册新账号。

**请求参数（Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `email` | string | 是 | 邮箱地址 |
| `username` | string | 是 | 用户名 |
| `password` | string | 是 | 登录密码 |
| `code` | string | 是 | 邮箱验证码（`type` 传 `register` 获取） |

**请求示例**

```http
POST /api/auth/register HTTP/1.1
Host: example.com
Content-Type: application/json
```

```json
{
  "email": "user@example.com",
  "username": "新用户",
  "password": "<PASSWORD>",
  "code": "123456"
}
```

**成功响应**

响应结构与 5.1.2 相同。

```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "username": "新用户",
    "avatar": "https://example.com/avatar/1.png",
    "role": "user"
  }
}
```

**失败响应**

```json
{ "error": "该邮箱已注册" }
```

#### 5.1.5 检查封禁状态

在登录前或启动时检查邮箱是否被限制。

**请求参数（Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `email` | string | 是 | 待检查的邮箱地址 |

**请求示例**

```http
GET /api/auth/check-ban?email=user@example.com HTTP/1.1
Host: example.com
```

**成功响应**

```json
{ "banned": false }
```

**失败响应**

```json
{ "error": "参数错误" }
```

---

### 5.2 用户

#### 5.2.1 获取用户资料

按用户 ID 获取公开资料，包含积分余额与统计信息。

**请求参数（Path）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 用户 ID |

**请求示例**

```http
GET /api/users/1 HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "user": {
    "id": 1,
    "username": "用户名",
    "email": "user@example.com",
    "avatar": "https://example.com/avatar/1.png",
    "bio": "个人简介",
    "role": "user",
    "fire_coins": 100,
    "posts_count": 10,
    "comments_count": 50,
    "likes_received": 200,
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

**失败响应**

```json
{ "error": "用户不存在" }
```

#### 5.2.2 获取当前登录用户资料与积分余额

返回当前 Token 对应用户的完整资料，`fire_coins` 即当前积分余额。

**请求参数（Header）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `Authorization` | string | 是 | `Bearer <TOKEN>` |

**请求示例**

```http
GET /api/users/profile HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

**成功响应**

```json
{
  "success": true,
  "user": {
    "id": 1,
    "username": "用户名",
    "email": "user@example.com",
    "avatar": "https://example.com/avatar/1.png",
    "bio": "个人简介",
    "role": "user",
    "fire_coins": 100
  }
}
```

**失败响应**

```json
{ "error": "未授权，请先登录" }
```

#### 5.2.3 更新用户资料

更新当前登录用户的用户名、简介与头像。

**请求参数（Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `username` | string | 否 | 新用户名 |
| `bio` | string | 否 | 个人简介 |
| `avatar` | string | 否 | 头像图片地址 |

**请求示例**

```http
PUT /api/users/profile HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

```json
{
  "username": "新用户名",
  "bio": "新简介",
  "avatar": "https://example.com/avatar/1.png"
}
```

**成功响应**

```json
{ "success": true }
```

**失败响应**

```json
{ "error": "用户名已被占用" }
```

#### 5.2.4 获取用户发布的帖子

分页获取指定用户发布的帖子。

**请求参数（Path / Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 用户 ID（路径参数） |
| `page` | number | 否 | 页码，默认 1 |
| `limit` | number | 否 | 每页数量，默认 20 |

**请求示例**

```http
GET /api/users/1/posts?page=1&limit=20 HTTP/1.1
Host: example.com
```

**成功响应**

响应结构与 5.3.1 帖子列表相同。

```json
{
  "success": true,
  "posts": [
    {
      "id": 1,
      "title": "帖子标题",
      "content": "帖子内容...",
      "author_id": 1,
      "author_name": "作者名",
      "author_avatar": "https://example.com/avatar/1.png",
      "category_id": 1,
      "category_name": "分类名",
      "likes_count": 10,
      "comments_count": 5,
      "views_count": 100,
      "is_pinned": false,
      "is_featured": false,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 20
}
```

**失败响应**

```json
{ "error": "用户不存在" }
```

#### 5.2.5 搜索用户

按关键词模糊搜索用户，用于 @ 提及或好友查找。

**请求参数（Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `q` | string | 是 | 搜索关键词 |

**请求示例**

```http
GET /api/users/search?q=关键词 HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "users": [
    {
      "id": 1,
      "username": "用户名",
      "avatar": "https://example.com/avatar/1.png"
    }
  ]
}
```

**失败响应**

```json
{ "error": "搜索关键词不能为空" }
```

---

### 5.3 帖子与评论

#### 5.3.1 获取帖子列表

分页获取帖子，支持按分类筛选与关键词搜索。

**请求参数（Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `page` | number | 否 | 页码，默认 1 |
| `limit` | number | 否 | 每页数量，默认 20 |
| `category_id` | number | 否 | 分类 ID |
| `search` | string | 否 | 搜索关键词 |

**请求示例**

```http
GET /api/posts?page=1&limit=20&category_id=1 HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "posts": [
    {
      "id": 1,
      "title": "帖子标题",
      "content": "帖子内容...",
      "author_id": 1,
      "author_name": "作者名",
      "author_avatar": "https://example.com/avatar/1.png",
      "category_id": 1,
      "category_name": "分类名",
      "likes_count": 10,
      "comments_count": 5,
      "views_count": 100,
      "is_pinned": false,
      "is_featured": false,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 20
}
```

**失败响应**

```json
{ "error": "参数错误" }
```

#### 5.3.2 获取帖子详情

返回帖子完整内容、评论列表与当前用户的点赞状态。

**请求参数（Path）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 帖子 ID |

**请求示例**

```http
GET /api/posts/1 HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

**成功响应**

```json
{
  "success": true,
  "post": {
    "id": 1,
    "title": "帖子标题",
    "content": "完整帖子内容...",
    "author_id": 1,
    "author_name": "作者名",
    "author_avatar": "https://example.com/avatar/1.png",
    "category_id": 1,
    "category_name": "分类名",
    "likes_count": 10,
    "comments_count": 5,
    "views_count": 100,
    "is_pinned": false,
    "is_featured": false,
    "is_liked": false,
    "created_at": "2024-01-01T00:00:00Z",
    "updated_at": "2024-01-01T00:00:00Z"
  },
  "comments": [
    {
      "id": 1,
      "content": "评论内容",
      "author_id": 2,
      "author_name": "评论者",
      "author_avatar": "https://example.com/avatar/2.png",
      "likes_count": 3,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

**失败响应**

```json
{ "error": "帖子不存在" }
```

#### 5.3.3 发布帖子

发布新帖子，正文支持 Markdown。

**请求参数（Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `title` | string | 是 | 帖子标题 |
| `content` | string | 是 | 帖子正文，支持 Markdown |
| `category_id` | number | 是 | 所属分类 ID |

**请求示例**

```http
POST /api/posts HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

```json
{
  "title": "帖子标题",
  "content": "帖子内容（支持 Markdown）",
  "category_id": 1
}
```

**成功响应**

```json
{
  "success": true,
  "post": {
    "id": 1
  }
}
```

`post` 对象字段与 5.3.1 列表项一致。

**失败响应**

```json
{ "error": "标题和内容不能为空" }
```

#### 5.3.4 点赞 / 取消点赞

对帖子点赞，重复调用即取消点赞（幂等切换）。

**请求参数（Path）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 帖子 ID |

**请求示例**

```http
POST /api/posts/1/like HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

**成功响应**

```json
{
  "success": true,
  "liked": true,
  "likes_count": 11
}
```

**失败响应**

```json
{ "error": "帖子不存在" }
```

#### 5.3.5 发表评论

在指定帖子下发表评论。

**请求参数（Path / Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 帖子 ID（路径参数） |
| `content` | string | 是 | 评论内容 |

**请求示例**

```http
POST /api/posts/1/comments HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

```json
{
  "content": "评论内容"
}
```

**成功响应**

```json
{
  "success": true,
  "comment": {
    "id": 1
  }
}
```

`comment` 对象字段与 5.3.2 响应中 `comments` 数组元素一致。

**失败响应**

```json
{ "error": "评论内容不能为空" }
```

#### 5.3.6 删除帖子

删除自己发布的帖子。

**请求参数（Path）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 帖子 ID |

**请求示例**

```http
DELETE /api/posts/1 HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

**成功响应**

```json
{ "success": true }
```

**失败响应**

```json
{ "error": "无权删除该帖子" }
```

---

### 5.4 积分（火币）

#### 5.4.1 查询积分余额

积分余额随用户资料一并返回，无需单独接口。

| 方法 | 路径 | 数据位置 |
|------|------|----------|
| GET | `/api/users/profile` | `user.fire_coins` |

**请求示例**

```http
GET /api/users/profile HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

**成功响应**

```json
{
  "user": {
    "fire_coins": 100
  }
}
```

**失败响应**

```json
{ "error": "未授权，请先登录" }
```

#### 5.4.2 查询积分收支明细

分页查询积分变动记录，支持按收入/支出筛选。

**请求参数（Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `page` | number | 否 | 页码，默认 1 |
| `limit` | number | 否 | 每页数量，默认 20 |
| `type` | string | 否 | `earn`=收入 / `spend`=支出 / 不传=全部 |

**请求示例**

```http
GET /api/point-history?page=1&limit=20&type=earn HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

**成功响应**

```json
{
  "success": true,
  "history": [
    {
      "id": 1,
      "type": "earn",
      "amount": 10,
      "description": "发帖奖励",
      "created_at": "2024-01-01T00:00:00Z"
    },
    {
      "id": 2,
      "type": "spend",
      "amount": 50,
      "description": "赛事押注",
      "created_at": "2024-01-02T00:00:00Z"
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 20
}
```

**失败响应**

```json
{ "error": "未授权，请先登录" }
```

#### 5.4.3 积分来源说明

| 来源 | 说明 |
|------|------|
| 发帖奖励 | 发布帖子获得 |
| 评论奖励 | 发表评论获得 |
| 赛事押注 | 押注获胜获得 |
| 兑换码 | 使用兑换码获得 |
| 商城购买 | 购买商品消耗 |
| 赛事押注扣除 | 押注时扣除 |

---

### 5.5 赛事

#### 5.5.1 获取赛事列表

按状态与游戏筛选赛事。

**请求参数（Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `status` | string | 否 | 状态：`registration` / `ongoing` / `completed` |
| `game_id` | number | 否 | 游戏 ID |

**请求示例**

```http
GET /api/tournaments?status=active&game_id=1 HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "tournaments": [
    {
      "id": 1,
      "name": "赛事名称",
      "description": "赛事描述",
      "game_id": 1,
      "game_name": "王者荣耀",
      "game_icon": "👑",
      "format": "single_elimination",
      "status": "registration",
      "max_participants": 16,
      "current_participants": 8,
      "start_date": "2024-02-01",
      "end_date": "2024-02-15",
      "prize_pool": 1000,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

**失败响应**

```json
{ "error": "参数错误" }
```

#### 5.5.2 获取赛事详情

返回赛事基础信息、参赛选手、对阵表与赛事公告。

**请求参数（Path）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 赛事 ID |

**请求示例**

```http
GET /api/tournaments/1 HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "tournament": {
    "id": 1,
    "name": "赛事名称",
    "description": "赛事描述",
    "rules": "赛事规则",
    "game_id": 1,
    "game_name": "王者荣耀",
    "format": "single_elimination",
    "status": "registration",
    "max_participants": 16,
    "start_date": "2024-02-01",
    "end_date": "2024-02-15",
    "prize_pool": 1000,
    "betting_enabled": true,
    "min_bet": 10,
    "max_bet": 1000
  },
  "participants": [
    {
      "id": 1,
      "user_id": 1,
      "username": "选手名",
      "avatar": "https://example.com/avatar/1.png",
      "seed": 1,
      "status": "confirmed",
      "wins": 0,
      "losses": 0,
      "points": 0
    }
  ],
  "matches": [
    {
      "id": 1,
      "round": 1,
      "match_number": 1,
      "participant_a_id": 1,
      "participant_a_name": "选手A",
      "participant_b_id": 2,
      "participant_b_name": "选手B",
      "score_a": 0,
      "score_b": 0,
      "status": "pending",
      "scheduled_at": "2024-02-01T10:00:00Z",
      "winner_id": null
    }
  ],
  "news": [
    {
      "id": 1,
      "title": "赛事预告",
      "content": "赛事即将开始...",
      "type": "announcement",
      "created_at": "2024-01-15T00:00:00Z"
    }
  ]
}
```

**失败响应**

```json
{ "error": "赛事不存在" }
```

#### 5.5.3 报名 / 取消报名

通过 `action` 字段区分报名与取消报名，请求路径相同。

**请求参数（Path / Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 赛事 ID（路径参数） |
| `action` | string | 是 | `register`=报名 / `unregister`=取消报名 |

**请求示例（报名）**

```http
POST /api/tournaments/1 HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

```json
{
  "action": "register"
}
```

**成功响应（报名）**

```json
{ "success": true, "message": "报名成功" }
```

**请求示例（取消报名）**

```http
POST /api/tournaments/1 HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

```json
{
  "action": "unregister"
}
```

**成功响应（取消报名）**

```json
{ "success": true, "message": "已取消报名" }
```

**失败响应**

```json
{ "error": "赛事报名已截止" }
```

#### 5.5.4 通过邀请链接获取赛事信息

打开赛事邀请链接时，先根据链接中的 token 换取赛事基本信息，用于展示报名页。

**请求参数（Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `t` | string | 是 | 邀请链接中的报名 token |

**请求示例**

```http
GET /api/tournaments/register?t=<TOKEN> HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "tournament": {
    "id": 1,
    "name": "赛事名称",
    "tournament_type": "team",
    "team_size": 5,
    "max_participants": 16,
    "current_participants": 8,
    "game_name": "王者荣耀"
  }
}
```

**失败响应**

```json
{ "error": "报名链接无效或已过期" }
```

#### 5.5.5 通过邀请链接提交报名

战队场景下提交队长游戏账号与队员名单。

**请求参数（Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `token` | string | 是 | 邀请链接中的报名 token |
| `team_name` | string | 是 | 战队名称 |
| `game_account_id` | string | 是 | 队长游戏账号 ID |
| `members` | array | 否 | 队员列表，元素为 `{ "name": string, "game_id": string }` |

**请求示例**

```http
POST /api/tournaments/register HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

```json
{
  "token": "<TOKEN>",
  "team_name": "战队名",
  "game_account_id": "游戏账号ID",
  "members": [
    { "name": "队员1", "game_id": "游戏ID1" },
    { "name": "队员2", "game_id": "游戏ID2" }
  ]
}
```

**成功响应**

```json
{ "success": true, "message": "报名成功" }
```

**失败响应**

```json
{ "error": "战队名称已存在" }
```

#### 5.5.6 赛事押注

使用积分对指定对局的选手押注。

**请求参数（Path / Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 赛事 ID（路径参数） |
| `match_id` | number | 是 | 对局 ID |
| `participant_id` | number | 是 | 押注的选手（参赛者）ID |
| `amount` | number | 是 | 押注积分，需在 `min_bet` ~ `max_bet` 之间 |

**请求示例**

```http
POST /api/tournaments/1/bet HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

```json
{
  "match_id": 1,
  "participant_id": 1,
  "amount": 100
}
```

**成功响应**

```json
{
  "success": true,
  "bet": {
    "id": 1,
    "match_id": 1,
    "participant_id": 1,
    "amount": 100,
    "odds": 1.5,
    "potential_win": 150,
    "status": "pending"
  }
}
```

**失败响应**

```json
{ "error": "余额不足" }
```

#### 5.5.7 查看押注记录

返回当前用户在指定赛事下的押注记录与押注配置。

**请求参数（Path）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 赛事 ID |

**请求示例**

```http
GET /api/tournaments/1/bet HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

**成功响应**

```json
{
  "success": true,
  "bets": [
    {
      "id": 1,
      "match_id": 1,
      "participant_id": 1,
      "participant_name": "选手名",
      "amount": 100,
      "odds": 1.5,
      "potential_win": 150,
      "status": "pending",
      "created_at": "2024-02-01T10:00:00Z"
    }
  ],
  "config": {
    "enabled": true,
    "min_bet": 10,
    "max_bet": 1000,
    "odds_mode": "dynamic"
  }
}
```

**失败响应**

```json
{ "error": "赛事不存在" }
```

#### 5.5.8 获取游戏列表

返回支持开设赛事的游戏枚举，用于列表筛选与报名选择。

**请求示例**

```http
GET /api/tournaments/games HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "games": [
    {
      "id": 1,
      "name": "honor_of_kings",
      "display_name": "王者荣耀",
      "icon": "👑",
      "description": "MOBA 竞技手游"
    },
    {
      "id": 2,
      "name": "minecraft",
      "display_name": "我的世界",
      "icon": "⛏️",
      "description": "沙盒建造游戏"
    },
    {
      "id": 3,
      "name": "call_of_duty",
      "display_name": "使命召唤",
      "icon": "🎯",
      "description": "FPS 射击游戏"
    },
    {
      "id": 4,
      "name": "delta_force",
      "display_name": "三角洲行动",
      "icon": "🔫",
      "description": "战术射击游戏"
    }
  ]
}
```

**失败响应**

```json
{ "error": "服务器错误" }
```

---

### 5.6 内容运营

#### 5.6.1 获取公告列表

分页获取平台公告。

**请求参数（Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `page` | number | 否 | 页码，默认 1 |
| `limit` | number | 否 | 每页数量，默认 10 |

**请求示例**

```http
GET /api/announcements?page=1&limit=10 HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "announcements": [
    {
      "id": 1,
      "title": "公告标题",
      "content": "公告内容",
      "type": "info",
      "is_pinned": false,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

**失败响应**

```json
{ "error": "参数错误" }
```

#### 5.6.2 获取未读公告数

返回当前用户未读公告数量，用于入口红点提示。

**请求示例**

```http
GET /api/announcements/unread-count HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

**成功响应**

```json
{ "count": 3 }
```

**失败响应**

```json
{ "error": "未授权，请先登录" }
```

#### 5.6.3 标记公告已读

将指定公告标记为当前用户已读。

**请求参数（Path）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `[id]` | number | 是 | 公告 ID |

**请求示例**

```http
POST /api/announcements/1/read HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

**成功响应**

```json
{ "success": true }
```

**失败响应**

```json
{ "error": "公告不存在" }
```

#### 5.6.4 获取轮播图

按展示位置获取轮播图。

**请求参数（Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `position` | string | 否 | 展示位置：`home` / `post` / `sidebar` |

**请求示例**

```http
GET /api/banners?position=home HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "banners": [
    {
      "id": 1,
      "title": "轮播标题",
      "image_url": "https://example.com/banner/1.png",
      "link_url": "https://example.com/post/1",
      "position": "home",
      "sort_order": 1
    }
  ]
}
```

**失败响应**

```json
{ "error": "参数错误" }
```

#### 5.6.5 获取分类列表

返回全部帖子分类，包含分类下帖子数量。

**请求示例**

```http
GET /api/categories HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "categories": [
    {
      "id": 1,
      "name": "分类名",
      "description": "分类描述",
      "icon": "📁",
      "posts_count": 100
    }
  ]
}
```

**失败响应**

```json
{ "error": "服务器错误" }
```

---

### 5.7 搜索

#### 5.7.1 全站搜索

按关键词搜索帖子或用户。

**请求参数（Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `q` | string | 是 | 搜索关键词 |
| `type` | string | 否 | 搜索类型：`posts` / `users` |
| `page` | number | 否 | 页码，默认 1 |
| `limit` | number | 否 | 每页数量，默认 20 |

**请求示例**

```http
GET /api/search?q=关键词&type=posts&page=1&limit=20 HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "results": [],
  "total": 50
}
```

`results` 数组元素的结构随 `type` 变化：`posts` 时与 5.3.1 列表项一致，`users` 时与 5.2.5 用户项一致。

**失败响应**

```json
{ "error": "搜索关键词不能为空" }
```

---

### 5.8 频道商店

#### 5.8.1 获取商品列表

获取指定频道商店的商品。

**请求参数（Path / Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `{channelId}` | number | 是 | 频道 ID（路径参数） |
| `userId` | number | 否 | 传入时返回全部商品（含未上架）；不传时仅返回在售商品 |

**请求示例**

```http
GET /api/channel-pro/1/shop/products HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "products": [
    {
      "id": 1,
      "name": "商品名称",
      "description": "商品描述",
      "type": "digital",
      "price": 100,
      "stock": 50,
      "cover_image": "https://example.com/product/1.png",
      "is_active": true,
      "sales_count": 10
    }
  ]
}
```

**失败响应**

```json
{ "error": "频道不存在" }
```

#### 5.8.2 购买商品

使用积分购买商品，成功后返回订单与最新余额。

**请求参数（Path / Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `{channelId}` | number | 是 | 频道 ID（路径参数） |
| `userId` | number | 是 | 下单用户 ID |
| `productId` | number | 是 | 商品 ID |
| `quantity` | number | 是 | 购买数量 |

**请求示例**

```http
POST /api/channel-pro/1/shop/buy HTTP/1.1
Host: example.com
Content-Type: application/json
```

```json
{
  "userId": 1,
  "productId": 1,
  "quantity": 1
}
```

**成功响应**

```json
{
  "success": true,
  "order": {
    "id": 1,
    "product_name": "商品名称",
    "total_price": 100,
    "status": "completed"
  },
  "new_balance": 900
}
```

**失败响应**

```json
{ "error": "库存不足" }
```

**业务错误**

| 错误 | 说明 |
|------|------|
| 商品不存在 | 商品 ID 无效 |
| 商品已下架 | 商品不可购买 |
| 库存不足 | 库存不够 |
| 余额不足 | 火币不够 |

#### 5.8.3 查看我的订单

分页返回指定用户在频道商店的订单记录。

**请求参数（Path / Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `{channelId}` | number | 是 | 频道 ID（路径参数） |
| `userId` | number | 是 | 用户 ID |

**请求示例**

```http
GET /api/channel-pro/1/shop/my-orders?userId=1 HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "orders": [
    {
      "id": 1,
      "product_name": "商品名称",
      "quantity": 1,
      "total_price": 100,
      "status": "completed",
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

**失败响应**

```json
{ "error": "用户不存在" }
```

#### 5.8.4 查询商品库存

查询单个商品的实时库存与上架状态。

**请求参数（Path / Query）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `{channelId}` | number | 是 | 频道 ID（路径参数） |
| `productId` | number | 是 | 商品 ID |

**请求示例**

```http
GET /api/channel-pro/1/shop/stock?productId=1 HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "stock": {
    "product_id": 1,
    "stock": 50,
    "is_active": true
  }
}
```

**失败响应**

```json
{ "error": "商品不存在" }
```

#### 5.8.5 商店统计

公开的商店汇总数据，用于频道页展示。

**请求参数（Path）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `{channelId}` | number | 是 | 频道 ID |

**请求示例**

```http
GET /api/channel-pro/1/shop/stats HTTP/1.1
Host: example.com
```

**成功响应**

```json
{
  "success": true,
  "stats": {
    "total_products": 10,
    "total_sales": 100,
    "total_revenue": 5000
  }
}
```

**失败响应**

```json
{ "error": "频道不存在" }
```

---

### 5.9 兑换码

#### 5.9.1 兑换兑换码

核销兑换码并按奖励类型发放奖励。

**请求参数（Body）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `userId` | number | 是 | 兑换用户 ID |
| `code` | string | 是 | 兑换码字符串 |

**请求示例**

```http
POST /api/redeem HTTP/1.1
Host: example.com
Content-Type: application/json
```

```json
{
  "userId": 1,
  "code": "<REDEEM_CODE>"
}
```

**成功响应**

```json
{
  "success": true,
  "reward": {
    "type": "coins",
    "amount": 100,
    "description": "新手欢迎礼包"
  },
  "new_balance": 200
}
```

**失败响应**

```json
{ "error": "兑换码已过期" }
```

**业务错误**

| 错误 | 说明 |
|------|------|
| 兑换码不存在 | 无效的兑换码 |
| 兑换码已过期 | 超过有效期 |
| 兑换码已用完 | 达到最大使用次数 |
| 您已兑换过此码 | 用户已兑换 |

#### 5.9.2 兑换码奖励类型

| 类型 | type 值 | 说明 |
|------|---------|------|
| 火币 | `coins` | 增加用户火币余额 |
| 主题 | `theme` | 解锁特定主题 |
| 贡献点 | `contribution_points` | 增加贡献点 |

---

## 6. 错误码

### 6.1 HTTP 状态码

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| 200 | 200 | 请求成功 | 正常处理响应体 |
| 201 | 201 | 创建成功 | 正常处理响应体 |
| 400 | 400 | 参数错误或业务校验失败 | 检查必填字段、类型与业务前置条件，按 `error` 文案提示用户 |
| 401 | 401 | 未认证或 Token 失效 | 清除本地 Token，跳转登录 |
| 403 | 403 | 无权限 | 提示用户无权操作，勿重试 |
| 404 | 404 | 资源不存在 | 提示资源已删除或参数错误 |
| 500 | 500 | 服务器错误 | 提示稍后重试，可上报日志 |

### 6.2 业务错误

业务错误以 `error` 文案返回，状态码通常为 400 或 404。

| 错误码（`error` 文案） | HTTP 状态 | 说明 | 处理建议 |
|------------------------|-----------|------|----------|
| 商品不存在 | 404 | 商品 ID 无效 | 刷新商品列表 |
| 商品已下架 | 400 | 商品不可购买 | 移除商品入口 |
| 库存不足 | 400 | 库存不够 | 刷新库存后再操作 |
| 余额不足 | 400 | 火币不够 | 引导用户获取积分 |
| 兑换码不存在 | 404 | 无效的兑换码 | 检查输入 |
| 兑换码已过期 | 400 | 超过有效期 | 提示用户失效 |
| 兑换码已用完 | 400 | 达到最大使用次数 | 提示用户已抢完 |
| 您已兑换过此码 | 400 | 用户已兑换 | 提示无需重复兑换 |

---

## 7. 客户端接入指南（Android）

### 7.1 Token 存储

- 登录成功后将 `token` 存储在 `SharedPreferences` 或 `EncryptedSharedPreferences`。
- 每次请求在 Header 中携带 `Authorization: Bearer <TOKEN>`。
- Token 过期时（收到 401）清除本地凭证并引导用户重新登录。

### 7.2 图片加载

- 使用 Glide 或 Coil 加载图片。
- 头像地址可能为 `null`，需设置默认占位头像，并处理好加载失败的兜底。

### 7.3 分页加载

- 使用 RecyclerView + Paging 3 实现分页。
- 监听滚动到底部自动加载下一页，加载期间避免重复触发。

### 7.4 错误处理

```kotlin
// 通用错误处理
sealed class ApiResult<T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Error(val code: Int, val message: String) : ApiResult<Nothing>()
    object NetworkError : ApiResult<Nothing>()
}
```

### 7.5 WebSocket 实时通知

- 连接地址：`wss://example.com/ws/notifications`
- 用于接收实时消息、赛事状态更新等推送。

### 7.6 积分余额同步

- 每次涉及积分操作后（押注、购买、兑换等），建议重新请求 `GET /api/users/profile` 刷新余额显示，不要依赖本地累加。

---

## 8. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | 2026-12-12 | 首次对外发布：整理认证、用户、帖子与评论、积分、赛事、内容运营、搜索、频道商店、兑换码九大业务域接口说明，补充错误码规范与 Android 接入指南 |

---

## 附录 A：赛制类型

| 赛制 | format 值 | 说明 |
|------|-----------|------|
| 单败淘汰 | `single_elimination` | 输一场即淘汰 |
| 双败淘汰 | `double_elimination` | 输两场才淘汰 |
| 单循环 | `round_robin` | 每人与其他所有人各打一场 |
| 瑞士制 | `swiss` | 固定轮数，按积分配对 |
| 小组赛+淘汰 | `group_knockout` | 先小组循环，再淘汰赛 |

## 附录 B：赛事状态

| 状态 | status 值 | 说明 |
|------|-----------|------|
| 报名中 | `registration` | 可报名参赛 |
| 进行中 | `ongoing` | 赛事进行中 |
| 已完成 | `completed` | 赛事已结束 |
| 已取消 | `cancelled` | 赛事已取消 |

## 附录 C：选手状态

| 状态 | status 值 | 说明 |
|------|-----------|------|
| 待确认 | `pending` | 已报名，等待管理员确认 |
| 已确认 | `confirmed` | 已确认参赛 |
| 活跃 | `active` | 比赛中 |
| 已淘汰 | `eliminated` | 已被淘汰 |
| 已退赛 | `withdrawn` | 主动退赛 |
