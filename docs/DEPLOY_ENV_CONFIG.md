# 部署环境变量配置指南

## 问题说明

**现象：**
- ✅ 本地开发环境可以正常发送验证码邮件
- ❌ 部署后的生产环境提示"邮件服务未配置"

**原因：**
本地开发环境会自动读取项目根目录的 `.env` 文件，但部署环境需要通过部署平台的环境变量配置来传递环境变量。

## 解决方案

### 方案1：通过部署平台配置环境变量（推荐）

在部署平台添加以下环境变量：

```env
SMTP_HOST=smtp.qq.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=techsupport@example.com
SMTP_PASS=your-smtp-authorization-code
SMTP_FROM=techsupport@example.com
```

### 方案2：自动加载 .env 文件（临时方案）

已在 `.cozeproj/scripts/deploy_run.sh` 中添加了自动加载 .env 文件的逻辑。

## 验证配置

访问部署环境的 `/api/auth/check-smtp` 接口检查配置状态。

## SMTP_PASS 应该填什么？

对于 QQ 邮箱，需要填入**授权码**，而不是登录密码。
