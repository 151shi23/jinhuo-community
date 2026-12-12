# SMTP 邮件服务配置指南

## 快速诊断

访问以下接口检查SMTP配置状态：
```
GET /api/auth/check-smtp
```

## 常见问题

### ❌ 提示"邮件服务未配置，请联系管理员"

**原因：** 环境变量没有正确配置或传递到部署环境

**解决步骤：**

1. 检查部署平台的环境变量配置
2. 确保所有必需的环境变量都已设置
3. 确保环境变量值不为空
4. 重新部署应用

## QQ 邮箱配置（推荐）

### 1. 开启 SMTP 服务

1. 登录 QQ 邮箱：https://mail.qq.com
2. 点击"设置" -> "账户"
3. 找到"POP3/IMAP/SMTP/Exchange/CardDAV/CalDAV服务"
4. 开启"POP3/SMTP"或"IMAP/SMTP"服务
5. 按照提示发送短信验证
6. **获取授权码**（重要：不是登录密码）

### 2. 配置环境变量

在部署平台添加以下环境变量：

```env
SMTP_HOST=smtp.qq.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@qq.com
SMTP_PASS=你的授权码（不是登录密码）
SMTP_FROM=your-email@qq.com
```

### 3. 配置说明

| 变量 | 说明 | 示例 |
|------|------|------|
| SMTP_HOST | SMTP服务器地址 | smtp.qq.com |
| SMTP_PORT | SMTP端口 | 587 (STARTTLS) 或 465 (SSL) |
| SMTP_SECURE | 是否使用SSL | false (587端口) / true (465端口) |
| SMTP_USER | QQ邮箱地址 | your-email@qq.com |
| SMTP_PASS | 授权码（不是密码） | 16位授权码 |
| SMTP_FROM | 发件人地址（可选） | your-email@qq.com |

## Gmail 配置

### 1. 开启两步验证

1. 访问：https://myaccount.google.com/security
2. 开启"两步验证"

### 2. 生成应用专用密码

1. 访问：https://myaccount.google.com/apppasswords
2. 选择"邮件"应用
3. 生成密码（16位）
4. 使用这个密码作为 SMTP_PASS

### 3. 配置环境变量

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=生成的应用专用密码（不是登录密码）
SMTP_FROM=your-email@gmail.com
```

## 163 邮箱配置

### 1. 开启 SMTP 服务

1. 登录 163 邮箱
2. 点击"设置" -> "POP3/SMTP/IMAP"
3. 开启"POP3/SMTP"服务
4. 获取授权码

### 2. 配置环境变量

```env
SMTP_HOST=smtp.163.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-email@163.com
SMTP_PASS=授权码（不是登录密码）
SMTP_FROM=your-email@163.com
```

## 其他常见邮箱服务商

| 邮箱服务商 | SMTP地址 | 端口 | SSL |
|----------|---------|------|-----|
| 网易 | smtp.163.com | 465 | true |
| 网易 | smtp.126.com | 465 | true |
| 新浪 | smtp.sina.com | 587 | false |
| 搜狐 | smtp.sohu.com | 587 | false |
| Outlook | smtp-mail.outlook.com | 587 | false |

## 验证配置

### 方法1：使用诊断接口

访问 `/api/auth/check-smtp` 查看配置状态和连接测试结果。

### 方法2：查看日志

如果发送验证码失败，查看服务器日志：

```bash
# 查看最近的日志
tail -n 50 /app/work/logs/bypass/app.log
```

日志会显示：
- SMTP配置状态
- 连接测试结果
- 错误详细信息

### 方法3：测试发送

在登录页点击"获取验证码"按钮，检查：
1. 邮件是否成功发送
2. 是否在垃圾邮件箱中
3. 邮件内容是否正确

## 常见错误

### 错误1：连接超时

**原因：** 端口被防火墙阻止或网络问题

**解决：**
- 尝试使用 587 或 465 端口
- 检查防火墙设置
- 确认网络连接正常

### 错误2：认证失败

**原因：** 用户名或密码错误

**解决：**
- 检查邮箱地址是否正确
- 确认使用的是授权码，不是登录密码（QQ/Gmail）
- 重新生成授权码

### 错误3：环境变量未设置

**原因：** 环境变量没有正确传递到部署环境

**解决：**
- 检查部署平台的环境变量配置
- 确保环境变量名称拼写正确
- 重新部署应用

## 安全建议

1. **不要使用登录密码**：使用授权码或应用专用密码
2. **不要提交到版本控制**：环境变量应该存储在部署平台
3. **定期更换授权码**：提高安全性
4. **限制发送频率**：防止被标记为垃圾邮件

## 联系支持

如果以上方法都无法解决问题：
1. 访问 `/api/auth/check-smtp` 获取详细诊断信息
2. 查看服务器日志获取错误详情
3. 联系技术支持并提供诊断信息
