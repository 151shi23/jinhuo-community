import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { checkMaintenanceMode } from '../../lib/system-config';

// 邮件发送超时时间（毫秒）
const MAIL_TIMEOUT = 10000;

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    // 检查维护模式
    const maintenanceCheck = await checkMaintenanceMode();
    if (maintenanceCheck.inMaintenance) {
      return NextResponse.json(
        { error: maintenanceCheck.error || '系统维护中，请稍后再试' },
        { status: 503 }
      );
    }

    const { email } = await request.json();

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: '邮箱地址无效' }, { status: 400 });
    }

    // 验证SMTP配置
    const smtpConfig = {
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
    };

    console.log('=== SMTP 配置检查 ===');
    console.log('SMTP_HOST:', smtpConfig.host ? '已设置' : '未设置', smtpConfig.host || '');
    console.log('SMTP_PORT:', smtpConfig.port ? '已设置' : '未设置', smtpConfig.port || '');
    console.log('SMTP_USER:', smtpConfig.user ? '已设置' : '未设置', smtpConfig.user || '');
    console.log('SMTP_PASS:', smtpConfig.pass ? '已设置' : '未设置');
    console.log('SMTP_FROM:', smtpConfig.from ? '已设置' : '未设置', smtpConfig.from || '');
    console.log('====================');

    if (!smtpConfig.host || !smtpConfig.port || !smtpConfig.user || !smtpConfig.pass) {
      console.error('❌ SMTP配置不完整');
      console.error('缺失的配置:');
      if (!smtpConfig.host) console.error('  - SMTP_HOST');
      if (!smtpConfig.port) console.error('  - SMTP_PORT');
      if (!smtpConfig.user) console.error('  - SMTP_USER');
      if (!smtpConfig.pass) console.error('  - SMTP_PASS');
      return NextResponse.json(
        {
          error: '邮件服务暂未配置，请联系管理员',
          code: 'SMTP_NOT_CONFIGURED',
        },
        { status: 503 }
      );
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    const db = await getDb();
    
    // 先删除该邮箱的旧验证码（已过期或未使用的）
    await db.execute(
      `DELETE FROM verification_codes WHERE email = '${email}'`
    );
    
    // 修复序列（防止主键冲突）
    await db.execute(`
      SELECT setval('verification_codes_id_seq', COALESCE((SELECT MAX(id) FROM verification_codes), 0) + 1, false)
    `);
    
    const expiresAtStr = expiresAt.toISOString();
    await db.execute(
      `INSERT INTO verification_codes (email, code, expires_at) VALUES ('${email}', '${code}', '${expiresAtStr}')`
    );

    // 创建邮件发送器
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      // 添加超时配置
      connectionTimeout: MAIL_TIMEOUT,
      greetingTimeout: MAIL_TIMEOUT,
      socketTimeout: MAIL_TIMEOUT,
    });

    const mailOptions = {
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: '您的验证码',
      text: `您的验证码是：${code}\n\n此验证码5分钟内有效，请勿泄露给他人。`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #333;">您的验证码</h2>
          <p style="color: #666; font-size: 16px;">您好，</p>
          <p style="color: #666; font-size: 16px;">您的验证码是：</p>
          <div style="background-color: #f5f5f5; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: bold; color: #2563eb; letter-spacing: 5px;">${code}</span>
          </div>
          <p style="color: #666; font-size: 14px;">此验证码5分钟内有效，请勿泄露给他人。</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">如果这不是您本人的操作，请忽略此邮件。</p>
        </div>
      `,
    };

    // 验证邮件发送器配置
    try {
      await transporter.verify();
      console.log('SMTP服务器连接验证成功');
    } catch (verifyError) {
      console.error('SMTP服务器连接验证失败:', verifyError);
      return NextResponse.json(
        {
          error: '邮件服务连接失败，请稍后重试或联系管理员',
          code: 'SMTP_CONNECTION_FAILED',
        },
        { status: 503 }
      );
    }

    // 发送邮件，使用Promise.race实现超时
    try {
      const sendPromise = transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('邮件发送超时')), MAIL_TIMEOUT)
      );

      await Promise.race([sendPromise, timeoutPromise]);
      console.log('验证码邮件发送成功:', email);
    } catch (error) {
      console.error('邮件发送失败:', error);
      console.log('=================================================');
      console.log('邮箱:', email);
      console.log('验证码:', code);
      console.log('SMTP_HOST:', process.env.SMTP_HOST);
      console.log('SMTP_PORT:', process.env.SMTP_PORT);
      console.log('=================================================');

      // 邮件发送失败时返回错误
      return NextResponse.json(
        {
          error: '邮件发送失败，请检查邮箱地址或稍后重试',
          code: 'SMTP_SEND_FAILED',
        },
        { status: 503 }
      );
    }

    return NextResponse.json({ message: '验证码已发送' }, { status: 200 });
  } catch (error) {
    console.error('发送验证码失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '发送验证码失败，请稍后重试', details: errorMessage },
      { status: 500 }
    );
  }
}
