# 第三方登录配置与接入指南

> 一句话定位：面向部署者与运维人员，说明如何申请 QQ、微信第三方登录应用、配置密钥与回调地址，并完成登录、绑定、解绑与常见问题排查。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v1.1 |
| 适用范围 | QQ互联、微信开放平台的第三方登录接入；GitHub 登录为预留能力 |
| 更新日期 | 2026-12-12 |

## 1. 概述

本平台支持用户使用第三方账号登录。首次登录需要绑定邮箱并设置密码，绑定完成后邮箱登录与第三方登录可并行使用。

### 1.1 支持的平台

| 平台 | 状态 | 获取的用户信息 |
|------|------|----------------|
| QQ | 已支持 | 昵称、头像、openid |
| 微信 | 已支持 | 昵称、头像、openid |
| GitHub | 预留（未启用） | — |

### 1.2 与接口文档的分工

- 本文档：平台侧应用申请、密钥与回调配置、登录/绑定/解绑流程、常见问题排查。
- 请求参数、响应字段与错误码：见 [第三方登录接口参考](docs/third-party-login-guide.md)。

### 1.3 已绑定用户的登录流程

1. 用户在 `/third-party` 页面选择第三方平台。
2. 前端调用本站授权发起接口，取得平台授权地址。
3. 浏览器跳转到平台授权页。
4. 用户确认授权，平台重定向到回调页 `/auth/callback/{provider}`。
5. 回调页将授权码提交给本站回调接口。
6. 接口识别到已有绑定关系，返回用户信息并完成登录。

### 1.4 首次登录与邮箱绑定流程

1. 前 5 步同上。
2. 回调接口返回 `needsBinding: true`，并附带 `openid` 与平台昵称、头像。
3. 用户进入 `/auth/bind-email` 页面，填写邮箱、获取并输入验证码、设置密码。
4. 绑定成功后创建平台账号并直接登录。

### 1.5 绑定关系变更（解绑与换绑）

- 绑定关系以平台返回的 `openid` 为唯一标识，一个 `openid` 仅对应一个平台账号。
- 第三方绑定不是唯一的登录方式，请先确保账号可用「邮箱 + 密码」登录，再进行解绑或换绑。
- 换绑需先解除原有绑定，再重新发起授权；解绑后原第三方账号将无法登录该平台账号。
- 解绑、换绑属于账号安全操作，应由平台运营在核实用户身份后处理。

## 2. 基础信息

| 项 | 内容 |
|----|------|
| 基础地址 | `https://example.com` |
| 授权发起 | `POST /api/auth/oauth/qq`、`POST /api/auth/oauth/wechat` |
| 回调处理 | `POST /api/auth/callback/qq`、`POST /api/auth/callback/wechat` |
| 邮箱绑定 | `POST /api/auth/bind-email` |
| 鉴权方式 | 本站接口不校验访问令牌，依赖浏览器同源会话；平台密钥仅在服务端环境变量中使用 |
| 传输要求 | 仅支持 HTTPS，请求体为 `application/json` |

### 2.1 页面路由

| 路由 | 用途 |
|------|------|
| `/third-party` | 第三方登录选择页 |
| `/auth/callback/qq` | QQ 授权回调落地页 |
| `/auth/callback/wechat` | 微信授权回调落地页 |
| `/auth/bind-email` | 首次登录的邮箱绑定页 |

### 2.2 申请 QQ互联应用

1. 访问 QQ互联开放平台，注册开发者并创建「网站应用」。
2. 填写网站名称、域名、备案信息等资料并提交审核。
3. 审核通过后获取应用 App ID 与 App Key。
4. 在「回调地址」中填写 `https://example.com/auth/callback/qq`。

### 2.3 申请微信开放平台应用

1. 注册微信开放平台开发者账号，创建「网站应用」。
2. 提交主体资质与应用信息，等待审核（审核通过后才可联调）。
3. 审核通过后获取 App ID 与 App Secret。
4. 在「授权回调域」中填写 `example.com`（仅域名，不含协议与路径）。
5. 本站回调地址为 `https://example.com/auth/callback/wechat`。

### 2.4 应用图标与展示信息

- 应用图标建议 64x64 或 128x128 像素，支持 PNG、JPG、SVG、WebP。
- 图标与描述由平台运营在应用登记时统一配置，用于登录入口与授权页展示。

### 2.5 环境变量配置

```bash
# QQ互联
QQ_APP_ID=<QQ_CLIENT_ID>
QQ_APP_KEY=<QQ_CLIENT_SECRET>
QQ_CALLBACK_URL=https://example.com/auth/callback/qq

# 微信开放平台
WECHAT_APP_ID=<WECHAT_APP_ID>
WECHAT_APP_SECRET=<WECHAT_APP_SECRET>
WECHAT_CALLBACK_URL=https://example.com/auth/callback/wechat

# 站点对外地址（用于拼接回调地址）
NEXT_PUBLIC_BASE_URL=https://example.com

# 预留：GitHub 登录
GITHUB_CLIENT_ID=<GITHUB_CLIENT_ID>
GITHUB_CLIENT_SECRET=<GITHUB_CLIENT_SECRET>
```

说明：

- `QQ_APP_KEY` 表示 QQ 应用密钥，与 `QQ_APP_ID` 成对使用。
- 全部密钥仅允许存在于服务端环境变量中，禁止写入前端代码或提交到代码仓库。
- 修改环境变量后需重启应用才会生效。

## 3. 通用约定

### 3.1 通用请求头

| 请求头 | 必填 | 说明 |
|--------|------|------|
| `Content-Type` | 是 | 固定 `application/json` |
| `Accept` | 否 | 建议 `application/json` |

### 3.2 回调地址约定

- 回调地址必须与平台后台填写的地址逐字符一致，包括协议、域名、路径与结尾斜杠。
- 生产环境必须使用 HTTPS；平台侧不会向 HTTP 地址回跳。
- 回调地址变更时，需同步修改平台后台配置与 `QQ_CALLBACK_URL` / `WECHAT_CALLBACK_URL` 环境变量。

### 3.3 `state` 参数

- 授权发起时由本站生成随机字符串，随授权请求提交给平台。
- 平台回调时原样带回，用于关联本次授权会话并防御 CSRF。
- `state` 为一次性值，请勿在前端持久化保存或跨会话复用。

### 3.4 响应结构

- 成功：直接返回业务对象，不额外包裹 `data` 字段。
- 失败：返回 `{"error": "..."}`，其中 `error` 为可直接展示的错误描述；邮件相关失败会额外返回 `code` 字段供程序判断。

### 3.5 错误响应规范

| HTTP 状态 | 含义 |
|-----------|------|
| 400 | 请求参数缺失或不合法 |
| 500 | 服务端处理失败，或上游平台接口返回异常 |
| 503 | 依赖服务不可用，例如邮件服务未配置、连接失败或系统维护中 |

### 3.6 频率限制

- 验证码发送在页面侧有 60 秒冷却，冷却结束前不可重复点击。
- 同一邮箱仅保留最近一条有效验证码，有效期为 5 分钟，使用后即失效。
- 平台授权接口的频率限制由 QQ互联、微信开放平台各自规定，请遵循其配额与审核要求。

## 4. 接口清单

### 4.1 本站接口

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/auth/oauth/qq` | 获取 QQ 授权地址 | 无 |
| POST | `/api/auth/oauth/wechat` | 获取微信授权地址 | 无 |
| POST | `/api/auth/callback/qq` | QQ 授权回调处理 | 无 |
| POST | `/api/auth/callback/wechat` | 微信授权回调处理 | 无 |
| POST | `/api/auth/send-code` | 发送邮箱验证码 | 无 |
| POST | `/api/auth/bind-email` | 绑定邮箱并创建账号 | 无 |

> 上述接口的参数与响应字段见 [第三方登录接口参考](docs/third-party-login-guide.md)，本文档不重复展开。

### 4.2 第三方平台端点

| 平台 | 方法 | 端点 | 说明 |
|------|------|------|------|
| QQ | GET | `https://graph.qq.com/oauth2.0/authorize` | 用户授权页 |
| QQ | GET | `https://graph.qq.com/oauth2.0/token` | 授权码换取 access_token |
| QQ | GET | `https://graph.qq.com/oauth2.0/me` | 获取 openid |
| QQ | GET | `https://graph.qq.com/user/get_user_info` | 获取用户资料 |
| 微信 | GET | `https://open.weixin.qq.com/connect/qrconnect` | 扫码授权页 |
| 微信 | GET | `https://api.weixin.qq.com/sns/oauth2/access_token` | 授权码换取 access_token |
| 微信 | GET | `https://api.weixin.qq.com/sns/userinfo` | 获取用户资料 |

## 5. 接口详情

本节描述第三方平台侧端点的调用方式；本站 `/api/auth/*` 接口的完整参数与响应见接口参考文档。

### 5.1 QQ 授权端点

功能说明：引导用户进入 QQ 授权页，授权通过后回跳至回调地址并携带 `code` 与 `state`。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `response_type` | 是 | string | 固定 `code` |
| `client_id` | 是 | string | QQ 应用 App ID，即 `<QQ_CLIENT_ID>` |
| `redirect_uri` | 是 | string | 回调地址，需 URL 编码 |
| `state` | 是 | string | 防 CSRF 的随机串 |
| `scope` | 是 | string | 固定 `get_user_info` |

请求示例：

```http
GET https://graph.qq.com/oauth2.0/authorize?response_type=code&client_id=<QQ_CLIENT_ID>&redirect_uri=https%3A%2F%2Fexample.com%2Fauth%2Fcallback%2Fqq&state=<STATE>&scope=get_user_info
```

成功响应（302 重定向回回调地址）：

```http
HTTP/1.1 302 Found
Location: https://example.com/auth/callback/qq?code=<AUTH_CODE>&state=<STATE>
```

失败响应：用户取消授权时平台不会返回 `code`，回调页应提示「授权已取消」并允许重新发起授权。

### 5.2 QQ 授权码换取令牌与用户资料

功能说明：服务端使用授权码换取 `access_token`、获取 `openid`，再拉取用户资料。

请求参数（换取 access_token）：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `grant_type` | 是 | string | 固定 `authorization_code` |
| `client_id` | 是 | string | QQ 应用 App ID |
| `client_secret` | 是 | string | QQ 应用密钥，即 `<QQ_CLIENT_SECRET>` |
| `code` | 是 | string | 平台返回的授权码 |
| `redirect_uri` | 是 | string | 与授权时一致的 URL 编码回调地址 |

请求示例：

```http
GET https://graph.qq.com/oauth2.0/token?grant_type=authorization_code&client_id=<QQ_CLIENT_ID>&client_secret=<QQ_CLIENT_SECRET>&code=<AUTH_CODE>&redirect_uri=https%3A%2F%2Fexample.com%2Fauth%2Fcallback%2Fqq
```

成功响应（该端点返回 query-string 而非 JSON，需按文本解析）：

```bash
access_token=<ACCESS_TOKEN>&expires_in=7776000&refresh_token=<REFRESH_TOKEN>
```

获取 openid：

```http
GET https://graph.qq.com/oauth2.0/me?access_token=<ACCESS_TOKEN>
```

成功响应（JSONP 包裹）：

```json
callback( {"client_id":"<QQ_CLIENT_ID>","openid":"<OPENID>"} );
```

获取用户资料：

```http
GET https://graph.qq.com/user/get_user_info?access_token=<ACCESS_TOKEN>&oauth_consumer_key=<QQ_CLIENT_ID>&openid=<OPENID>
```

成功响应：

```json
{
  "ret": 0,
  "msg": "",
  "nickname": "示例昵称",
  "figureurl_qq_2": "https://example.com/avatar.png"
}
```

失败响应（`ret` 非 0 表示失败）：

```json
{
  "ret": 100030,
  "msg": "access token is invalid"
}
```

### 5.3 微信扫码授权端点

功能说明：展示微信扫码登录页，用户扫码确认后回跳至回调地址并携带 `code` 与 `state`。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `appid` | 是 | string | 微信应用 App ID，即 `<WECHAT_APP_ID>` |
| `redirect_uri` | 是 | string | 回调地址，需 URL 编码 |
| `response_type` | 是 | string | 固定 `code` |
| `scope` | 是 | string | 固定 `snsapi_login` |
| `state` | 是 | string | 防 CSRF 的随机串 |

请求示例（末尾 `#wechat_redirect` 为固定后缀）：

```http
GET https://open.weixin.qq.com/connect/qrconnect?appid=<WECHAT_APP_ID>&redirect_uri=https%3A%2F%2Fexample.com%2Fauth%2Fcallback%2Fwechat&response_type=code&scope=snsapi_login&state=<STATE>#wechat_redirect
```

成功响应（302 重定向回回调地址）：

```http
HTTP/1.1 302 Found
Location: https://example.com/auth/callback/wechat?code=<AUTH_CODE>&state=<STATE>
```

失败响应：用户取消扫码时不会返回 `code`，回调页应提示「授权已取消」并允许重新发起授权。

### 5.4 微信授权码换取令牌与用户资料

功能说明：服务端使用授权码换取 `access_token` 与 `openid`，再拉取用户资料。

请求参数：

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `appid` | 是 | string | 微信应用 App ID |
| `secret` | 是 | string | 微信应用密钥，即 `<WECHAT_APP_SECRET>` |
| `code` | 是 | string | 平台返回的授权码 |
| `grant_type` | 是 | string | 固定 `authorization_code` |

请求示例：

```http
GET https://api.weixin.qq.com/sns/oauth2/access_token?appid=<WECHAT_APP_ID>&secret=<WECHAT_APP_SECRET>&code=<AUTH_CODE>&grant_type=authorization_code
```

成功响应：

```json
{
  "access_token": "<ACCESS_TOKEN>",
  "expires_in": 7200,
  "refresh_token": "<REFRESH_TOKEN>",
  "openid": "<OPENID>",
  "scope": "snsapi_login",
  "unionid": "<UNIONID>"
}
```

失败响应：

```json
{
  "errcode": 40029,
  "errmsg": "invalid code"
}
```

获取用户资料：

```http
GET https://api.weixin.qq.com/sns/userinfo?access_token=<ACCESS_TOKEN>&openid=<OPENID>&lang=zh_CN
```

成功响应：

```json
{
  "openid": "<OPENID>",
  "nickname": "示例昵称",
  "headimgurl": "https://example.com/avatar.png",
  "unionid": "<UNIONID>"
}
```

失败响应：

```json
{
  "errcode": 40003,
  "errmsg": "invalid openid"
}
```

## 6. 错误码

### 6.1 本站错误响应

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `缺少回调地址` | 400 | 授权发起时未传 `redirectUri` | 前端补齐回调地址后重试 |
| `缺少授权码` | 400 | 回调请求未携带 `code` | 检查平台回调参数，或提示用户重新授权 |
| `缺少必要的授权信息` | 400 | 绑定请求缺少 `provider` 或 `openid` | 从回调结果中透传 `provider` 与 `openid` |
| `邮箱地址无效` | 400 | 验证码接口收到的邮箱格式不合法 | 校验邮箱格式后再提交 |
| `验证码无效或已过期` | 400 | 验证码不存在、已使用或超过 5 分钟 | 重新获取验证码 |
| `该邮箱已被注册` | 400 | 目标邮箱已存在平台账号 | 改用其他邮箱，或使用该邮箱密码登录 |
| `不支持的授权平台` | 500 | `provider` 不是 `qq` 或 `wechat` | 检查前端传入的平台标识 |
| `授权失败，请稍后再试` | 500 | 生成授权地址时发生异常 | 检查服务端日志与环境变量配置 |
| `授权登录失败` | 500 | 回调处理阶段的上游调用失败 | 核对平台接口返回与密钥有效性 |
| `绑定失败，请稍后再试` | 500 | 绑定流程写入失败 | 检查数据库可用性后重试 |
| `SMTP_NOT_CONFIGURED` | 503 | 邮件服务未配置 | 由运维补齐邮件服务配置 |
| `SMTP_CONNECTION_FAILED` | 503 | 邮件服务连接失败 | 检查邮件服务网络与凭据 |
| `SMTP_SEND_FAILED` | 503 | 邮件发送失败 | 检查收件地址与发信配额 |
| `系统维护中，请稍后再试` | 503 | 平台处于维护模式 | 待维护结束后重试 |

> `error` 字段为可直接展示的中文描述；`SMTP_NOT_CONFIGURED` 等大写错误码通过响应中的 `code` 字段返回。

### 6.2 第三方平台错误

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `ret ≠ 0`（QQ） | 上游返回 | QQ 用户资料接口失败，`msg` 为具体原因 | 检查 `access_token` 是否有效、应用是否审核通过 |
| `errcode ≠ 0`（微信） | 上游返回 | 微信接口失败，如 `40029` 授权码无效、`40003` openid 无效 | 授权码一次性，重新发起授权后再试 |
| `redirect_uri` 不匹配 | 上游返回 | 回调地址与平台后台配置不一致 | 逐字符核对协议、域名、路径与斜杠 |
| 应用未审核 | 上游返回 | 应用处于审核中或未上线 | 待平台审核通过后再联调 |

### 6.3 常见问题排查

| 现象 | 可能原因 | 处理建议 |
|------|----------|----------|
| 授权后回到首页，未登录 | 回调地址被平台拒绝，或 `code` 未被提交到回调接口 | 核对回调地址配置，检查回调页请求是否发出 |
| 提示「授权失败，请稍后再试」 | 环境变量缺失，`redirectUri` 为空 | 检查 `QQ_APP_ID`、`WECHAT_APP_ID` 等变量是否注入 |
| 提示「未获取到 access_token / openid」 | 授权码已使用或已过期 | 授权码一次性且有效期短，重新发起授权 |
| 提示「验证码无效或已过期」 | 验证码超时、重复使用或邮箱不一致 | 重新获取并以最新验证码提交 |
| 提示「邮件服务暂未配置」 | 邮件服务相关变量未设置 | 由运维补齐邮件服务配置 |
| 登录后权限不符合预期 | 账号角色由平台账号体系决定，与第三方来源无关 | 使用绑定邮箱对应的平台账号核对角色 |

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0.0 | 2025-01-24 | 新增 QQ、微信授权登录与邮箱绑定页面，优化 Safari 浏览器兼容性 |
| v1.1 | 2026-12-12 | 重构为「平台配置与接入流程」文档，补充应用申请、回调配置、错误码与排查指引，移除内部实现细节 |
