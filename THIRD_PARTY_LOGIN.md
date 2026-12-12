# 第三方授权登录功能说明

## 概述

本系统已集成QQ和微信的OAuth授权登录功能，用户可以通过第三方账号快速登录。

## 功能特性

### 1. QQ授权登录
- 点击第三方登录页面的QQ按钮
- 点击弹窗中的"🚀 QQ授权登录"按钮
- 跳转到QQ授权页面
- 授权成功后自动登录或引导绑定邮箱

### 2. 微信授权登录
- 点击第三方登录页面的微信按钮
- 点击弹窗中的"🚀 微信授权登录"按钮
- 跳转到微信授权页面
- 授权成功后自动登录或引导绑定邮箱

### 3. 邮箱绑定
- 首次使用第三方登录的用户需要绑定邮箱
- 绑定后可使用邮箱或第三方账号登录

## 配置步骤

### 1. 申请QQ互联应用

1. 访问 [QQ互联开放平台](https://connect.qq.com/)
2. 注册并创建应用
3. 获取 App ID 和 App Key
4. 设置回调地址：`http://your-domain.com/auth/callback/qq`

### 2. 申请微信开放平台应用

1. 访问 [微信开放平台](https://open.weixin.qq.com/)
2. 注册并创建应用
3. 获取 App ID 和 App Secret
4. 设置回调地址：`http://your-domain.com/auth/callback/wechat`

### 3. 配置环境变量

在项目根目录创建或修改 `.env` 文件：

```bash
# QQ互联配置
QQ_APP_ID=your_qq_app_id
QQ_APP_KEY=your_qq_app_key
QQ_CALLBACK_URL=http://localhost:5000/auth/callback/qq

# 微信开放平台配置
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret
WECHAT_CALLBACK_URL=http://localhost:5000/auth/callback/wechat

# 公网地址（用于授权回调）
NEXT_PUBLIC_BASE_URL=http://your-public-domain.com
```

## 数据库表结构

系统会自动创建以下字段：

### users表
- `qq_openid` - QQ用户的唯一标识
- `wechat_openid` - 微信用户的唯一标识
- `username` - 用户昵称
- `email` - 邮箱（绑定后）
- `password_hash` - 密码哈希（绑定后）

## API路由

### 授权发起
- `POST /api/auth/oauth/qq` - 获取QQ授权URL
- `POST /api/auth/oauth/wechat` - 获取微信授权URL

### 回调处理
- `POST /api/auth/callback/qq` - 处理QQ授权回调
- `POST /api/auth/callback/wechat` - 处理微信授权回调

### 邮箱绑定
- `POST /api/auth/bind-email` - 绑定邮箱

### 页面路由
- `/third-party` - 第三方登录选择页面
- `/auth/callback/qq` - QQ回调页面
- `/auth/callback/wechat` - 微信回调页面
- `/auth/bind-email` - 邮箱绑定页面

## 使用流程

### 首次登录流程
1. 用户点击第三方登录按钮
2. 跳转到授权页面
3. 用户授权后，系统检测到首次登录
4. 引导用户绑定邮箱和设置密码
5. 绑定成功后自动登录

### 已绑定流程
1. 用户点击第三方登录按钮
2. 跳转到授权页面
3. 用户授权后，系统检测到已绑定
4. 直接登录，跳转到商城或管理后台

## 注意事项

1. **开发环境**：QQ和微信需要公网可访问的回调地址，本地开发可以使用内网穿透工具（如ngrok、frp等）

2. **测试账号**：
   - QQ互联需要在应用中添加测试账号
   - 微信开放平台需要审核通过后才能测试

3. **安全性**：
   - 确保回调地址与配置一致
   - 不要在前端暴露 App Secret
   - 使用HTTPS（生产环境必须）

4. **用户信息**：
   - QQ获取：昵称、头像
   - 微信获取：昵称、头像

## 测试方法

### 本地测试（使用内网穿透）

1. 安装ngrok：
```bash
# macOS
brew install ngrok

# Linux
curl -s https://ngrok-agent.s3.amazonaws.com/ngrok.asc | sudo tee /etc/apt/trusted.gpg.d/ngrok.asc >/dev/null && \
echo "deb https://ngrok-agent.s3.amazonaws.com buster main" | sudo tee /etc/apt/sources.list.d/ngrok.list && \
sudo apt update && sudo apt install ngrok
```

2. 启动ngrok：
```bash
ngrok http 5000
```

3. 获取公网地址（如：`https://abc123.ngrok.io`）

4. 修改环境变量：
```bash
NEXT_PUBLIC_BASE_URL=https://abc123.ngrok.io
QQ_CALLBACK_URL=https://abc123.ngrok.io/auth/callback/qq
WECHAT_CALLBACK_URL=https://abc123.ngrok.io/auth/callback/wechat
```

5. 重启应用

## 故障排除

### 授权失败
- 检查环境变量是否配置正确
- 确认回调地址与QQ/微信后台配置一致
- 检查应用是否已审核通过

### 无法获取用户信息
- 确认授权范围是否正确
- 检查access_token是否有效

### 数据库错误
- 确保users表已更新（包含openid字段）
- 检查数据库连接是否正常

## 更新日志

### v1.0.0 (2025-01-24)
- 添加QQ授权登录功能
- 添加微信授权登录功能
- 添加邮箱绑定页面
- 更新数据库表结构
- 优化Safari浏览器兼容性
