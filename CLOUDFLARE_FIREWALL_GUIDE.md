# Cloudflare 免费防火墙接入指南（烬火论坛）

## 一、核心原理

Cloudflare 防火墙工作在 **DNS/CDN 层**，请求先到 Cloudflare 边缘节点，恶意流量被拦截，干净流量才转发到你的服务器。

```
用户请求 → Cloudflare 边缘节点 → [防火墙规则检查] → 你的服务器
                              ↓ 恶意请求直接拦截
```

**不需要改任何代码。**

---

## 二、接入步骤

### Step 1: 注册 Cloudflare 账号

1. 访问 https://dash.cloudflare.com/sign-up
2. 用邮箱注册，选 **Free 计划**（完全免费）
3. 点击 "Add a Site"，输入你的域名（如 `your-domain.com`）

### Step 2: 修改域名 DNS 服务器

Cloudflare 会扫描你现有的 DNS 记录，然后给你两个 Nameserver：

```
示例（以实际分配为准）：
- lara.ns.cloudflare.com
- greg.ns.cloudflare.com
```

去你的域名注册商（阿里云/腾讯云/GoDaddy 等），把 DNS 服务器改成这两个。

等待 5-30 分钟生效，Cloudflare 会邮件通知你 "Active"。

### Step 3: 配置 SSL/TLS（重要）

进入 SSL/TLS → Overview：
- 选择 **Full (strict)** 模式
- 这样 Cloudflare 和你的服务器之间也是 HTTPS

### Step 4: 开启核心防火墙功能

#### 4.1 Security Level（安全级别）

路径：Security → Settings → Security Level

建议设置：
- **Medium**（推荐）—— 对已知威胁 IP 发起挑战
- **High** —— 对匿名 IP 也发起挑战（如果经常被攻击选这个）

#### 4.2 Bot Fight Mode（机器人战斗模式）

路径：Security → Bots

开启 **Bot Fight Mode**：
- 自动识别并阻止已知恶意机器人
- 免费计划可用

#### 4.3 创建自定义防火墙规则

路径：Security → WAF → Custom rules

点击 "Create rule"，创建以下规则：

**规则 1：拦截国外高频攻击 IP**
```
Field:    Country
Operator: is not in
Value:    China

AND

Field:    Threat Score
Operator: greater than
Value:    10

Action:   Block
```

**规则 2：速率限制（防暴力破解）**
```
Field:    URI Path
Operator: contains
Value:    /api/auth

AND

Field:    Requests per minute
Operator: greater than
Value:    10

Action:   Block (或 Challenge)
```

**规则 3：拦截 SQL 注入尝试**
```
Field:    URI Query String
Operator: contains
Value:    ' OR '1'='1

Action:   Block
```

**规则 4：拦截常见扫描工具**
```
Field:    User Agent
Operator: contains
Value:    (sqlmap|nikto|nmap|masscan|gobuster)

Action:   Block
```

#### 4.4 DDoS 防护

路径：Security → DDoS

- **HTTP DDoS Attack Protection**：自动开启，无需配置
- 免费计划自动缓解 L7 DDoS

---

## 三、获取真实用户 IP（后端需要）

开启 Cloudflare 后，你的服务器看到的请求 IP 会变成 Cloudflare 的 IP。需要在后端获取真实用户 IP。

### Nginx 配置（如果使用 Nginx 反向代理）

在 `nginx.conf` 的 `server` 块中添加：

```nginx
# Cloudflare 真实 IP
set_real_ip_from 173.245.48.0/20;
set_real_ip_from 103.21.244.0/22;
set_real_ip_from 103.22.200.0/22;
set_real_ip_from 103.31.4.0/22;
set_real_ip_from 141.101.64.0/18;
set_real_ip_from 108.162.192.0/18;
set_real_ip_from 190.93.240.0/20;
set_real_ip_from 188.114.96.0/20;
set_real_ip_from 197.234.240.0/22;
set_real_ip_from 198.41.128.0/17;
set_real_ip_from 162.158.0.0/15;
set_real_ip_from 104.16.0.0/13;
set_real_ip_from 104.24.0.0/14;
set_real_ip_from 172.64.0.0/13;
set_real_ip_from 131.0.72.0/22;
set_real_ip_from 2400:cb00::/32;
set_real_ip_from 2606:4700::/32;
set_real_ip_from 2803:f800::/32;
set_real_ip_from 2405:b500::/32;
set_real_ip_from 2405:8100::/32;
set_real_ip_from 2a06:98c0::/29;
set_real_ip_from 2c0f:f248::/32;

real_ip_header CF-Connecting-IP;
real_ip_recursive on;
```

### Next.js / Node.js 获取真实 IP

在 API 路由中：

```typescript
// src/lib/security/get-real-ip.ts
export function getRealIp(request: Request): string {
  // Cloudflare 传递的真实 IP 在 CF-Connecting-IP 头中
  const cfIp = request.headers.get('CF-Connecting-IP');
  if (cfIp) return cfIp;

  // 回退到 X-Forwarded-For
  const forwarded = request.headers.get('X-Forwarded-For');
  if (forwarded) return forwarded.split(',')[0].trim();

  // 最后回退到 socket IP
  return 'unknown';
}
```

---

## 四、防火墙规则集（推荐配置）

### 规则 1：地理封锁（可选）

如果你的论坛只面向国内用户：

```
表达式：
(not ip.geoip.country in {"CN"})

动作：Managed Challenge（托管挑战）
```

### 规则 2：URL 路径保护

```
表达式：
(http.request.uri.path contains "/api/auth" and http.request.uri.path contains "/send-code")

动作：Rate limit（速率限制）
配置：每个 IP 5 分钟内最多 3 次请求
```

### 规则 3：User-Agent 黑名单

```
表达式：
(http.user_agent contains "bot" and not http.user_agent contains "Googlebot")

动作：Block
```

---

## 五、监控与日志

路径：Security → Events

这里可以看到所有被拦截的请求：
- 被什么规则拦截
- 来自哪个 IP
- 请求的 URL
- 拦截原因

---

## 六、零代码接入检查清单

| 步骤 | 操作 | 位置 |
|------|------|------|
| 1 | 注册 Cloudflare 账号 | dash.cloudflare.com |
| 2 | 添加站点并修改 DNS | Cloudflare Dashboard |
| 3 | 等待 DNS 生效（显示 Active） | Cloudflare Dashboard |
| 4 | SSL/TLS 设为 Full (strict) | SSL/TLS → Overview |
| 5 | Security Level 设为 Medium | Security → Settings |
| 6 | 开启 Bot Fight Mode | Security → Bots |
| 7 | 创建自定义防火墙规则 | Security → WAF |
| 8 | 配置 Nginx 真实 IP（如有） | nginx.conf |
| 9 | 监控拦截日志 | Security → Events |

---

## 七、FAQ

**Q: 免费计划够用吗？**
A: 完全够用。免费计划包含：DDoS 防护、WAF 基本规则、Bot Fight Mode、Rate Limiting（10条规则）。

**Q: 会影响正常用户吗？**
A: 不会。Medium 安全级别只拦截已知恶意 IP，正常用户无感知。

**Q: 需要备案吗？**
A: Cloudflare 本身不要求备案。但如果你的服务器在国内，域名仍需备案。

**Q: 如何测试是否生效？**
A: 访问 `https://your-domain.com/cdn-cgi/trace`，看到 `colo=XXX` 说明走了 Cloudflare。

---

## 八、如果需要代码层联动

Cloudflare 防火墙是纯 DNS/CDN 层的，不需要代码。但如果你想在代码里也做一层保护（双重保险），可以：

1. **IP 黑名单** — 从 Cloudflare API 拉取黑名单同步到本地 Redis
2. **速率限制** — 代码层做 Redis 计数器（防绕过 Cloudflare 的直接 IP 访问）
3. **请求签名** — Cloudflare 会在请求头加 `CF-RAY`，验证请求是否来自 Cloudflare

需要代码层联动的话告诉我，我帮你实现。
