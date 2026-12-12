export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

// 获取环境变量状态
function getEnvVarStatus(key: string): { exists: boolean; value: string; maskedValue: string } {
  const value = process.env[key];
  const exists = value !== undefined && value !== null && value !== '';

  return {
    exists,
    value: exists ? '已设置' : '未设置',
    maskedValue: exists ? '***' : '未设置',
  };
}

export async function GET(request: NextRequest) {
  try {
    // 检查所有必需的环境变量
    const envStatus = {
      SMTP_HOST: getEnvVarStatus('SMTP_HOST'),
      SMTP_PORT: getEnvVarStatus('SMTP_PORT'),
      SMTP_SECURE: getEnvVarStatus('SMTP_SECURE'),
      SMTP_USER: getEnvVarStatus('SMTP_USER'),
      SMTP_PASS: getEnvVarStatus('SMTP_PASS'),
      SMTP_FROM: getEnvVarStatus('SMTP_FROM'),
    };

    const config = {
      host: process.env.SMTP_HOST || '',
      port: process.env.SMTP_PORT || '',
      secure: process.env.SMTP_SECURE || '',
      user: process.env.SMTP_USER || '',
      from: process.env.SMTP_FROM || process.env.SMTP_USER || '',
    };

    // 检查缺失或为空的环境变量
    const missingConfigs = [];
    if (!envStatus.SMTP_HOST.exists) missingConfigs.push('SMTP_HOST');
    if (!envStatus.SMTP_PORT.exists) missingConfigs.push('SMTP_PORT');
    if (!envStatus.SMTP_USER.exists) missingConfigs.push('SMTP_USER');
    if (!envStatus.SMTP_PASS.exists) missingConfigs.push('SMTP_PASS');

    let connectionStatus = '未测试';
    let connectionError = null;

    if (missingConfigs.length === 0) {
      try {
        const transporter = nodemailer.createTransport({
          host: config.host,
          port: parseInt(config.port || '587'),
          secure: config.secure === 'true',
          auth: {
            user: config.user,
            pass: process.env.SMTP_PASS || '',
          },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 10000,
        });

        await transporter.verify();
        connectionStatus = '连接成功';
      } catch (error) {
        connectionStatus = '连接失败';
        connectionError = error instanceof Error ? error.message : String(error);
      }
    }

    return NextResponse.json({
      envStatus,
      config: {
        host: config.host,
        port: config.port,
        secure: config.secure,
        user: config.user,
        pass: envStatus.SMTP_PASS.maskedValue,
        from: config.from,
      },
      missingConfigs,
      connectionStatus,
      connectionError,
      recommendations: generateRecommendations(config, missingConfigs, connectionStatus, envStatus),
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({
      error: '检查SMTP配置失败',
      details: errorMessage,
    }, { status: 500 });
  }
}

function generateRecommendations(
  config: any,
  missingConfigs: string[],
  connectionStatus: string,
  envStatus: any
): string[] {
  const recommendations: string[] = [];

  if (missingConfigs.length > 0) {
    recommendations.push(`❌ 缺少以下环境变量: ${missingConfigs.join(', ')}`);
    recommendations.push('');
    recommendations.push('📝 请在部署平台的环境变量配置中添加以下变量：');
    recommendations.push('');
    if (!envStatus.SMTP_HOST.exists) recommendations.push('SMTP_HOST=smtp.qq.com');
    if (!envStatus.SMTP_PORT.exists) recommendations.push('SMTP_PORT=587');
    if (!envStatus.SMTP_SECURE.exists) recommendations.push('SMTP_SECURE=false');
    if (!envStatus.SMTP_USER.exists) recommendations.push('SMTP_USER=your-email@qq.com');
    if (!envStatus.SMTP_PASS.exists) recommendations.push('SMTP_PASS=your-authorization-code');
    if (!envStatus.SMTP_FROM.exists) recommendations.push('SMTP_FROM=your-email@qq.com');
    return recommendations;
  }

  if (config.host && config.host.includes('gmail.com')) {
    recommendations.push('注意：Gmail 需要使用应用专用密码，不能使用账户密码');
    recommendations.push('请访问 https://myaccount.google.com/apppasswords 生成应用专用密码');
  }

  if (config.host && config.host.includes('qq.com')) {
    recommendations.push('✅ 检测到 QQ 邮箱配置');
    recommendations.push('');
    recommendations.push('📧 QQ 邮箱配置步骤：');
    recommendations.push('1. 登录 QQ 邮箱');
    recommendations.push('2. 点击设置 -> 账户');
    recommendations.push('3. 开启 "POP3/SMTP" 或 "IMAP/SMTP" 服务');
    recommendations.push('4. 生成授权码（不是登录密码）');
    recommendations.push('5. 将授权码填入 SMTP_PASS 环境变量');
  }

  if (config.port === '25') {
    recommendations.push('⚠️ 注意：25端口通常被ISP和云服务商屏蔽');
    recommendations.push('建议使用587（STARTTLS）或465（SSL）端口');
  }

  if (connectionStatus === '连接失败') {
    recommendations.push('');
    recommendations.push('❌ SMTP 连接失败，请检查：');
    recommendations.push('1. SMTP服务器地址和端口是否正确');
    recommendations.push('2. 用户名和密码是否正确（QQ邮箱使用授权码，不是登录密码）');
    recommendations.push('3. 网络连接是否正常');
    recommendations.push('4. 环境变量是否正确传递到部署环境');
  }

  if (recommendations.length === 0) {
    recommendations.push('✅ SMTP配置正常，可以发送邮件');
  }

  return recommendations;
}
