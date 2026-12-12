# 第三方登录接口参考

> 一句话定位：面向接入第三方登录的前后端开发者，说明 QQ、微信登录与邮箱绑定相关接口的请求参数、响应结构、错误码与调用顺序。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v1.1 |
| 适用范围 | 本站 `/api/auth/*` 第三方登录、验证码与邮箱绑定接口 |
| 更新日期 | 2026-12-12 |

## 1. 概述

本平台提供第三方授权登录能力：用户使用 QQ 或微信授权后，已绑定用户直接登录；首次登录用户需绑定邮箱并设置密码。平台侧应用申请与回调配置流程见 [第三方登录配置与接入指南](../THIRD_PARTY_LOGIN.md)。

### 1.1 平台支持情况

| 平台 | 接口状态 | 说明 |
|------|----------|------|
| QQ | 已接入 | 支持授权登录与邮箱绑定 |
| 微信 | 已接入 | 支持扫码授权登录与邮箱绑定 |
| 微博、抖音、GitHub、百度、钉钉、支付宝、淘宝、微软、腾讯云、小米、华为 | 仅入口占位 | 点击提示「该功能正在测试中，暂未开放」 |

### 1.2 调用顺序

1. 前端调用授权发起接口（`/api/auth/oauth/{provider}`），拿到 `authUrl` 与 `state`。
2. 浏览器跳转到 `authUrl`，用户在平台完成授权。
3. 平台回跳至 `/auth/callback/{provider}` 页面，页面从 URL 取出 `code`。
4. 页面调用回调接口（`/api/auth/callback/{provider}`）：
   - 返回 `user`：已绑定，登录完成。
   - 返回 `needsBinding: true`：首次登录，携带 `provider` 与 `openid` 跳转 `/auth/bind-email`。
5. 绑定页调用验证码接口（`/api/auth/send-code`）获取邮箱验证码。
6. 绑定页调用绑定接口（`/api/auth/bind-email`）完成注册并登录。

### 1.3 鉴权说明

- 全部接口不校验 `Authorization` 令牌，依赖浏览器同源会话与平台密钥在服务端的保密性。
- 平台密钥（App Secret）仅在服务端使用，任何情况下不得下发到前端。

## 2. 基础信息

| 项 | 内容 |
|----|------|
| 基础地址 | `https://example.com` |
| 协议 | 仅 HTTPS |
| 请求体格式 | `application/json` |
| 响应体格式 | `application/json` |
| 鉴权方式 | 无（浏览器同源会话） |
| 字符编码 | UTF-8 |

## 3. 通用约定

### 3.1 通用请求头

| 请求头 | 必填 | 说明 |
|--------|------|------|
| `Content-Type` | 是 | 固定 `application/json` |
| `Accept` | 否 | 建议 `application/json` |
| `Cookie` | 否 | 浏览器自动携带，用于登录态恢复 |

### 3.2 `state` 的使用

- 授权发起接口返回的 `state` 需与 `authUrl` 一并使用，平台回调时会原样带回。
- 建议前端在进入授权前保存 `state`，回调后比对，防止 CSRF 与授权会话串号。
- `state` 为一次性随机串，不应跨会话复用。

### 3.3 响应结构

- 成功：直接返回业务对象，不使用统一的 `code`/`data` 外层包裹。
- 失败：返回 `{"error": "..."}`，`error` 为可直接展示的错误描述；邮件相关失败额外返回 `code` 字段。

### 3.4 错误响应规范

```json
{
  "error": "验证码无效或已过期"
}
```

```json
{
  "error": "邮件服务暂未配置，请联系管理员",
  "code": "SMTP_NOT_CONFIGURED"
}
```

- `4xx`：参数缺失或业务校验不通过，需修正请求后重试。
- `5xx`：服务端或上游平台异常，可提示用户稍后重试。
- `503`：依赖服务（邮件服务、维护模式）不可用。

### 3.5 频率限制

| 限制项 | 规则 |
|--------|------|
| 验证码发送 | 页面侧 60 秒冷却，冷却结束前不可重复提交 |
| 验证码有效期 | 5 分钟，使用后立即失效 |
| 同一邮箱验证码 | 仅保留最近一条，重新获取会覆盖旧值 |
| 平台授权频率 | 由 QQ互联、微信开放平台各自限制 |

## 4. 接口清单

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/auth/oauth/qq` | 获取 QQ 授权地址 | 无 |
| POST | `/api/auth/oauth/wechat` | 获取微信授权地址 | 无 |
| POST | `/api/auth/callback/qq` | QQ 授权回调处理 | 无 |
| POST | `/api/auth/callback/wechat` | 微信授权回调处理 | 无 |
| POST | `/api/auth/send-code` | 发送邮箱验证码 | 无 |
| POST | `/api/auth/bind-email` | 绑定邮箱并创建账号 | 无 |

## 5. 接口详情

### 5.1 获取 QQ 授权地址

功能说明：生成 QQ 授权地址与随机 `state`，前端拿到后跳转。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `redirectUri` | 是 | string | 授权成功后的回跳地址，建议为 `https://example.com/auth/callback/qq` |

请求示例：

```bash
curl -X POST https://example.com/api/auth/oauth/qq \
  -H "Content-Type: application/json" \
  -d '{"redirectUri":"https://example.com/auth/callback/qq"}'
```

成功响应：

```json
{
  "authUrl": "https://graph.qq.com/oauth2.0/authorize?response_type=code&client_id=<QQ_CLIENT_ID>&redirect_uri=https%3A%2F%2Fexample.com%2Fauth%2Fcallback%2Fqq&state=<STATE>&scope=get_user_info",
  "state": "<STATE>"
}
```

失败响应：

```json
{
  "error": "缺少回调地址"
}
```

### 5.2 获取微信授权地址

功能说明：生成微信扫码登录地址与随机 `state`，前端拿到后跳转。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `redirectUri` | 是 | string | 授权成功后的回跳地址，建议为 `https://example.com/auth/callback/wechat` |

请求示例：

```bash
curl -X POST https://example.com/api/auth/oauth/wechat \
  -H "Content-Type: application/json" \
  -d '{"redirectUri":"https://example.com/auth/callback/wechat"}'
```

成功响应：

```json
{
  "authUrl": "https://open.weixin.qq.com/connect/qrconnect?appid=<WECHAT_APP_ID>&redirect_uri=https%3A%2F%2Fexample.com%2Fauth%2Fcallback%2Fwechat&response_type=code&scope=snsapi_login&state=<STATE>#wechat_redirect",
  "state": "<STATE>"
}
```

失败响应：

```json
{
  "error": "缺少回调地址"
}
```

### 5.3 QQ 授权回调处理

功能说明：使用授权码换取平台用户信息，已绑定则返回用户，未绑定则返回绑定所需信息。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `code` | 是 | string | 平台回跳时携带的授权码 |
| `state` | 否 | string | 平台回跳时携带的 `state`，用于比对 |

请求示例：

```bash
curl -X POST https://example.com/api/auth/callback/qq \
  -H "Content-Type: application/json" \
  -d '{"code":"<AUTH_CODE>","state":"<STATE>"}'
```

成功响应（已绑定，直接登录）：

```json
{
  "user": {
    "id": 1,
    "email": "1***@example.com",
    "username": "示例昵称",
    "bio": null,
    "avatar": "https://example.com/avatar.png",
    "experience": 0,
    "contribution_points": 0,
    "ban_status": "active",
    "role": "user",
    "created_at": "2026-01-01T00:00:00.000Z"
  }
}
```

成功响应（未绑定，需绑定邮箱）：

```json
{
  "needsBinding": true,
  "openid": "<OPENID>",
  "userInfo": {
    "nickname": "示例昵称",
    "avatar": "https://example.com/avatar.png"
  }
}
```

失败响应：

```json
{
  "error": "缺少授权码"
}
```

```json
{
  "error": "未获取到access_token"
}
```

### 5.4 微信授权回调处理

功能说明：使用授权码换取微信用户信息，已绑定则返回用户，未绑定则返回绑定所需信息。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `code` | 是 | string | 平台回跳时携带的授权码 |
| `state` | 否 | string | 平台回跳时携带的 `state`，用于比对 |

请求示例：

```bash
curl -X POST https://example.com/api/auth/callback/wechat \
  -H "Content-Type: application/json" \
  -d '{"code":"<AUTH_CODE>","state":"<STATE>"}'
```

成功响应（已绑定，直接登录）：

```json
{
  "user": {
    "id": 1,
    "email": "1***@example.com",
    "username": "示例昵称",
    "bio": null,
    "avatar": "https://example.com/avatar.png",
    "experience": 0,
    "contribution_points": 0,
    "ban_status": "active",
    "role": "user",
    "created_at": "2026-01-01T00:00:00.000Z"
  }
}
```

成功响应（未绑定，需绑定邮箱）：

```json
{
  "needsBinding": true,
  "openid": "<OPENID>",
  "userInfo": {
    "nickname": "示例昵称",
    "avatar": "https://example.com/avatar.png"
  }
}
```

失败响应：

```json
{
  "error": "缺少授权码"
}
```

```json
{
  "error": "未获取到access_token或openid"
}
```

### 5.5 发送邮箱验证码

功能说明：向指定邮箱发送 6 位数字验证码，用于第三方登录后的邮箱绑定。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `email` | 是 | string | 接收验证码的邮箱，如 `user@example.com` |

请求示例：

```bash
curl -X POST https://example.com/api/auth/send-code \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com"}'
```

成功响应：

```json
{
  "message": "验证码已发送"
}
```

失败响应：

```json
{
  "error": "邮箱地址无效"
}
```

```json
{
  "error": "邮件服务暂未配置，请联系管理员",
  "code": "SMTP_NOT_CONFIGURED"
}
```

### 5.6 绑定邮箱并创建账号

功能说明：校验邮箱验证码后创建平台账号，并写入第三方账号绑定关系。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `email` | 是 | string | 待绑定的邮箱，如 `user@example.com` |
| `password` | 是 | string | 登录密码，建议不少于 6 位 |
| `code` | 是 | string | 邮箱收到的 6 位验证码 |
| `provider` | 是 | string | 平台标识，取值 `qq` 或 `wechat` |
| `openid` | 是 | string | 回调接口返回的 `openid` |

请求示例：

```bash
curl -X POST https://example.com/api/auth/bind-email \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"<PASSWORD>","code":"123456","provider":"qq","openid":"<OPENID>"}'
```

成功响应：

```json
{
  "message": "绑定成功",
  "user": {
    "id": 1,
    "email": "1***@example.com",
    "username": "user",
    "bio": null,
    "avatar": null,
    "experience": 0,
    "contribution_points": 0,
    "ban_status": "active",
    "role": "user",
    "created_at": "2026-01-01T00:00:00.000Z"
  }
}
```

失败响应：

```json
{
  "error": "验证码无效或已过期"
}
```

```json
{
  "error": "该邮箱已被注册"
}
```

```json
{
  "error": "缺少必要的授权信息"
}
```

## 6. 错误码

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `缺少回调地址` | 400 | 授权发起未传 `redirectUri` | 补齐 `redirectUri` 后重试 |
| `缺少授权码` | 400 | 回调请求体中没有 `code` | 检查回跳参数，提示用户重新授权 |
| `缺少必要的授权信息` | 400 | 绑定请求缺少 `provider` 或 `openid` | 从回调结果透传这两个字段 |
| `邮箱地址无效` | 400 | 邮箱为空或不含 `@` | 前端校验邮箱格式后再提交 |
| `验证码无效或已过期` | 400 | 验证码不存在、已使用或超过 5 分钟 | 重新获取验证码 |
| `该邮箱已被注册` | 400 | 邮箱已存在平台账号 | 更换邮箱，或改用邮箱密码登录 |
| `不支持的授权平台` | 500 | `provider` 不是 `qq` 或 `wechat` | 校验平台标识取值 |
| `授权失败，请稍后再试` | 500 | 生成授权地址时出现异常 | 检查服务端配置与日志 |
| `未获取到access_token` | 500 | QQ 令牌接口未返回 `access_token` | 重新授权，核对应用密钥 |
| `获取QQ OpenID失败` | 500 | QQ 用户标识解析失败 | 核对 `access_token` 有效性 |
| `未获取到access_token或openid` | 500 | 微信令牌接口返回异常 | 重新授权，核对应用密钥 |
| `授权登录失败` | 500 | 回调处理的兜底错误 | 结合 `error` 文案定位上游失败原因 |
| `绑定失败，请稍后再试` | 500 | 绑定流程异常 | 检查服务可用性后重试 |
| `SMTP_NOT_CONFIGURED` | 503 | 邮件服务未配置 | 由运维补齐邮件服务配置 |
| `SMTP_CONNECTION_FAILED` | 503 | 邮件服务连接失败 | 检查网络与凭据 |
| `SMTP_SEND_FAILED` | 503 | 邮件发送失败 | 检查收件地址与发信配额 |
| `系统维护中，请稍后再试` | 503 | 平台处于维护模式 | 待维护结束后重试 |

> `error` 字段为可直接展示的中文描述；大写错误码（如 `SMTP_NOT_CONFIGURED`）通过响应中的 `code` 字段返回。

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0.0 | 2025-01-24 | 首版：说明 13 个平台入口的占位状态、OAuth 方案与绑定流程 |
| v1.1 | 2026-12-12 | 重构为接口参考，补充 QQ/微信 已实现接口的请求、响应与错误码，移除内部实现与数据存储设计 |
