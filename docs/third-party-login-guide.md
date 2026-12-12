# 第三方授权登录功能文档

## 概述

当前系统已添加13种第三方授权登录选项，但目前仅展示UI，实际功能尚未开放。用户点击时会显示"测试中未开放"的提示。

## 支持的第三方登录平台

1. **QQ** - 腾讯QQ账号登录
2. **微信** - 微信账号登录
3. **微博** - 微博账号登录
4. **抖音** - 抖音账号登录
5. **GitHub** - GitHub账号登录
6. **百度** - 百度账号登录
7. **钉钉** - 钉钉账号登录
8. **支付宝** - 支付宝账号登录
9. **淘宝** - 淘宝账号登录
10. **微软** - Microsoft账号登录
11. **腾讯云** - 腾讯云账号登录
12. **小米** - 小米账号登录
13. **华为** - 华为账号登录

## 当前实现

### 前端组件

- **组件位置**: `src/components/third-party-login.tsx`
- **功能**: 展示第三方登录按钮组
- **交互**: 点击按钮触发 `onNotAvailable` 回调

### 登录页面集成

- **位置**: `src/app/page.tsx`
- **显示时机**: 仅在"登录"模式下显示
- **用户行为**: 点击后显示模态框，提示功能未开放

### 用户体验

1. 用户在登录页面看到"或使用以下方式登录"分隔线
2. 显示13个彩色图标按钮，每个代表一个第三方平台
3. 点击任意按钮弹出提示框
4. 提示框显示：
   - 平台名称
   - "该功能正在测试中，暂未开放"
   - 提示信息："通过授权登录的用户需要绑定邮箱和设置密码"

## 未来实现方案

### 1. OAuth 2.0 流程

#### 前端实现
```typescript
// 伪代码示例
const handleOAuthLogin = async (provider: string) => {
  // 重定向到第三方授权页面
  const authUrl = `/api/auth/oauth/${provider}`;
  window.location.href = authUrl;
};
```

#### 后端实现
```typescript
// 伪代码示例
// /api/auth/oauth/[provider]/route.ts
export async function GET(request: Request, { params }: { params: { provider: string } }) {
  const { provider } = params;
  const clientId = process.env[`${provider.toUpperCase()}_CLIENT_ID`];
  const redirectUri = process.env[`${provider.toUpperCase()}_REDIRECT_URI`];

  const authUrl = getOAuthUrl(provider, clientId, redirectUri);
  return NextResponse.redirect(authUrl);
};

// /api/auth/callback/[provider]/route.ts
export async function GET(request: Request, { params }: { params: { provider: string } }) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');

  // 使用code换取access_token
  const accessToken = await exchangeCodeForToken(provider, code);

  // 获取用户信息
  const userInfo = await getUserInfo(provider, accessToken);

  // 检查是否已绑定邮箱
  let user = await findUserByOAuth(provider, userInfo.id);

  if (!user) {
    // 新用户，跳转到绑定页面
    const tempToken = generateTempToken(userInfo);
    return NextResponse.redirect(`/bind-email?token=${tempToken}`);
  }

  // 已绑定，直接登录
  return NextResponse.json({ user });
};
```

### 2. 绑定邮箱流程

#### 绑定页面
- **路由**: `/bind-email`
- **功能**: 
  1. 输入邮箱地址
  2. 发送验证码
  3. 输入验证码
  4. 设置密码
  5. 完成绑定

#### 数据库设计
```sql
-- 扩展users表
ALTER TABLE users ADD COLUMN oauth_provider VARCHAR(50);
ALTER TABLE users ADD COLUMN oauth_id VARCHAR(255);
ALTER TABLE users ADD COLUMN oauth_token TEXT;

-- 创建唯一索引
CREATE UNIQUE INDEX idx_oauth_provider_id ON users(oauth_provider, oauth_id);
```

### 3. 安全考虑

- **Token加密**: 存储的OAuth token应加密保存
- **Token刷新**: 实现refresh_token机制
- **会话管理**: OAuth登录与密码登录使用相同的会话管理
- **防CSRF**: OAuth请求添加state参数防止CSRF攻击

### 4. 配置管理

需要在环境变量中配置各平台的OAuth应用信息：

```env
# QQ
QQ_CLIENT_ID=your_qq_client_id
QQ_CLIENT_SECRET=your_qq_client_secret
QQ_REDIRECT_URI=https://yourdomain.com/api/auth/callback/qq

# 微信
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret
WECHAT_REDIRECT_URI=https://yourdomain.com/api/auth/callback/wechat

# GitHub
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_REDIRECT_URI=https://yourdomain.com/api/auth/callback/github

# ... 其他平台类似
```

### 5. 实现优先级

根据用户需求和技术复杂度，建议实现顺序：

1. **GitHub** - 实现最简单，适合作为测试
2. **微信** - 用户需求高，官方文档完善
3. **QQ** - 用户需求高，官方文档完善
4. **钉钉** - 企业用户可能需要
5. **其他平台** - 根据实际需求逐步添加

### 6. 测试流程

1. 申请各平台的OAuth应用
2. 配置回调地址
3. 测试授权流程
4. 测试绑定邮箱流程
5. 测试登录流程
6. 测试重复登录
7. 测试账号解绑

## 依赖库建议

- `next-auth` - 现成的OAuth处理库
- `axios` - HTTP请求库
- `crypto-js` - 加密工具（用于token加密）
- `jsonwebtoken` - JWT token生成

## 注意事项

1. **各平台差异**: 不同OAuth实现的细节可能有差异
2. **Token有效期**: 不同平台的access_token有效期不同
3. **用户信息**: 获取的用户信息字段可能不同
4. **回调地址**: 必须在OAuth应用中配置正确的回调地址
5. **HTTPS**: 生产环境必须使用HTTPS
6. **隐私政策**: 需要更新隐私政策，说明第三方登录的数据处理方式

## 相关文件

- 前端组件: `src/components/third-party-login.tsx`
- 登录页面: `src/app/page.tsx`
- 待实现:
  - `src/app/api/auth/oauth/[provider]/route.ts`
  - `src/app/api/auth/callback/[provider]/route.ts`
  - `src/app/bind-email/page.tsx`
  - `src/app/api/bind-email/route.ts`
