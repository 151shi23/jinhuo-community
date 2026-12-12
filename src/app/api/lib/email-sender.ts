import nodemailer from 'nodemailer';

/**
 * 邮件发送配置 - 从环境变量读取
 * 必需环境变量: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS
 * 可选环境变量: SMTP_SECURE (默认false), SMTP_FROM (默认使用SMTP_USER)
 */
function getEmailConfig() {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const secure = process.env.SMTP_SECURE === 'true';
  const fromAddr = process.env.SMTP_FROM || user;
  const fromName = process.env.SMTP_FROM_NAME || '烬火社区';

  // 验证必需配置
  const missing: string[] = [];
  if (!host) missing.push('SMTP_HOST');
  if (!port) missing.push('SMTP_PORT');
  if (!user) missing.push('SMTP_USER');
  if (!pass) missing.push('SMTP_PASS');

  if (missing.length > 0) {
    throw new Error(
      `邮件服务未配置，缺少环境变量: ${missing.join(', ')}。请在部署平台配置 SMTP 环境变量后重新部署。`
    );
  }

  return {
    host: host!,
    port: parseInt(port!, 10),
    secure,
    auth: { user: user!, pass: pass! },
    fromAddr: fromAddr!,
    fromName,
  };
}

/**
 * 检查邮件服务是否已配置
 */
export function isEmailConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASS);
}

/**
 * 创建邮件传输器
 */
function createTransporter() {
  const cfg = getEmailConfig();
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: cfg.auth,
    connectionTimeout: 10000, // 10秒连接超时
    greetingTimeout: 5000,
    socketTimeout: 15000,
    tls: {
      rejectUnauthorized: false, // 兼容自签名证书
    },
  });
}

/**
 * 发送邮件给多个收件人
 */
export async function sendEmail({
  to,
  subject,
  html,
  text,
}: {
  to: string[]; // 收件人邮箱列表
  subject: string;
  html?: string;
  text?: string;
}): Promise<{ success: boolean; error?: string; messageId?: string }> {
  // 前置检查：邮件服务是否已配置
  if (!isEmailConfigured()) {
    const msg = '邮件服务未配置，请联系管理员设置 SMTP 环境变量 (SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS)';
    console.error('[Email]', msg);
    return { success: false, error: msg };
  }

  if (!to || to.length === 0) {
    return { success: false, error: '收件人列表为空' };
  }

  try {
    const cfg = getEmailConfig();
    const transporter = createTransporter();

    const mailOptions = {
      from: `"${cfg.fromName}" <${cfg.fromAddr}>`,
      to: to.join(', '),
      subject,
      text,
      html,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('[Email] 发送成功:', info.messageId, '→', to.join(', '));
    return { success: true, messageId: info.messageId };
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    const errCode = (error as { code?: string })?.code || '';
    console.error('[Email] 发送失败:', errMsg, errCode);

    // 常见错误友好提示
    let userMsg = `邮件发送失败: ${errMsg}`;
    if (errCode === 'EAUTH' || /auth|认证|授权码|密码/i.test(errMsg)) {
      userMsg = '邮件认证失败：SMTP_USER 或 SMTP_PASS（授权码）不正确，请检查环境变量配置';
    } else if (errCode === 'ECONNREFUSED' || /connect|连接/i.test(errMsg)) {
      userMsg = `邮件服务器连接失败 (${process.env.SMTP_HOST}:${process.env.SMTP_PORT})：请检查 SMTP_HOST/SMTP_PORT 配置或网络连通性`;
    } else if (errCode === 'ETIMEDOUT' || /timeout|超时/i.test(errMsg)) {
      userMsg = '邮件服务器连接超时，请检查网络或稍后重试';
    }

    return { success: false, error: userMsg };
  }
}

/**
 * 发送订单审批通知
 */
export async function sendOrderApprovalNotification({
  to,
  orderId,
  userEmail,
  productName,
  pointsUsed,
}: {
  to: string[];
  orderId: number;
  userEmail: string;
  productName: string;
  pointsUsed: number;
}): Promise<{ success: boolean; error?: string }> {
  const subject = `[新订单待审批] 订单 #${orderId}`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #333; border-bottom: 2px solid #4CAF50; padding-bottom: 10px;">
        📦 新订单待审批
      </h2>
      
      <p style="color: #666; margin: 20px 0;">
        尊敬的管理员，有新的订单需要您的审批，请及时处理。
      </p>

      <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; font-weight: bold; color: #333;">订单编号：</td>
            <td style="padding: 8px 0; color: #666;">#${orderId}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold; color: #333;">用户邮箱：</td>
            <td style="padding: 8px 0; color: #666;">${userEmail}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold; color: #333;">商品名称：</td>
            <td style="padding: 8px 0; color: #666;">${productName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold; color: #333;">消耗贡献点：</td>
            <td style="padding: 8px 0; color: #e74c3c; font-weight: bold;">${pointsUsed} 点</td>
          </tr>
        </table>
      </div>

      <p style="color: #999; font-size: 12px; margin-top: 30px;">
        请登录管理员后台进行审批操作。
      </p>
    </div>
  `;

  return sendEmail({ to, subject, html });
}

/**
 * 发送任务人工审核通知
 */
export async function sendTaskReviewNotification({
  to,
  taskId,
  userEmail,
  taskTitle,
  imageKeys,
}: {
  to: string[];
  taskId: number;
  userEmail: string;
  taskTitle: string;
  imageKeys: string[];
}): Promise<{ success: boolean; error?: string }> {
  const subject = `[任务待人工审核] 任务 #${taskId}`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #333; border-bottom: 2px solid #FF9800; padding-bottom: 10px;">
        📋 任务提交需人工审核
      </h2>
      
      <p style="color: #666; margin: 20px 0;">
        尊敬的管理员，有一个任务提交需要您进行人工审核。
      </p>

      <div style="background-color: #fff3cd; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #FF9800;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; font-weight: bold; color: #333;">任务编号：</td>
            <td style="padding: 8px 0; color: #666;">#${taskId}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold; color: #333;">用户邮箱：</td>
            <td style="padding: 8px 0; color: #666;">${userEmail}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold; color: #333;">任务标题：</td>
            <td style="padding: 8px 0; color: #666;">${taskTitle}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold; color: #333;">上传图片数：</td>
            <td style="padding: 8px 0; color: #666;">${imageKeys.length} 张</td>
          </tr>
        </table>
      </div>

      <p style="color: #999; font-size: 12px; margin-top: 30px;">
        请登录管理员后台查看任务截图并进行审核。
      </p>
    </div>
  `;

  return sendEmail({ to, subject, html });
}
