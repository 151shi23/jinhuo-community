export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

/**
 * 检查用户是否需要人机验证
 * GET /api/captcha/check?email=user@example.com
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');
    const testMode = searchParams.get('test') === 'true';

    // 测试模式 - 直接返回需要验证
    if (testMode) {
      return NextResponse.json({
        needsVerification: true,
        reason: '测试模式',
        riskLevel: 'high'
      }, { status: 200 });
    }

    if (!email) {
      return NextResponse.json({ error: '缺少邮箱参数' }, { status: 400 });
    }

    const db = await getDb();

    // 检查系统配置
    const configResult = await db.execute(`
      SELECT config_value
      FROM system_config
      WHERE config_key = 'ph_enabled'
    `);

    if (!configResult || configResult.rows.length === 0 || configResult.rows[0].config_value !== 'true') {
      return NextResponse.json({
        needsVerification: false,
        reason: '人机验证未开启'
      }, { status: 200 });
    }

    // 查询用户信息
    const userResult = await db.execute(`
      SELECT
        id,
        email,
        created_at,
        last_login_at,
        role
      FROM users
      WHERE email = '${email.replace(/'/g, "''")}'
    `);

    if (!userResult || userResult.rows.length === 0) {
      // 新用户 - 高风险
      return NextResponse.json({
        needsVerification: true,
        reason: '新用户注册',
        riskLevel: 'high'
      }, { status: 200 });
    }

    const user = userResult.rows[0] as any;
    const now = new Date();
    const createdAt = new Date(user.created_at);
    const lastLoginAt = user.last_login_at ? new Date(user.last_login_at) : null;

    // 计算账号年龄
    const accountAgeDays = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));

    // 计算登录频率
    let loginFrequency = 0;
    if (lastLoginAt) {
      const hoursSinceLastLogin = Math.floor((now.getTime() - lastLoginAt.getTime()) / (1000 * 60 * 60));
      loginFrequency = 24 / Math.max(hoursSinceLastLogin, 1);
    }

    // 风险评估逻辑
    let riskScore = 0;
    let reasons: string[] = [];

    // 规则1: 新账号（注册时间 < 7天）
    if (accountAgeDays < 7) {
      riskScore += 30;
      reasons.push(`新用户（${accountAgeDays}天）`);
    }

    // 规则2: 超高频登录（24小时内登录多次）
    if (loginFrequency > 10) {
      riskScore += 40;
      reasons.push('高频登录行为');
    }

    // 规则3: 管理员账号不需要验证
    if (user.role === 'admin') {
      riskScore = 0;
      reasons = [];
    }

    // 规则4: 随机抽检（10%概率）
    if (Math.random() < 0.1) {
      riskScore += 20;
      reasons.push('随机抽检');
    }

    // 判断是否需要验证
    const needsVerification = riskScore >= 50;
    const riskLevel = riskScore >= 70 ? 'high' : riskScore >= 50 ? 'medium' : 'low';

    return NextResponse.json({
      needsVerification,
      reason: needsVerification ? reasons.join(', ') : '通过安全检查',
      riskLevel,
      riskScore,
      accountAgeDays,
      loginFrequency: loginFrequency.toFixed(2)
    }, { status: 200 });

  } catch (error) {
    console.error('检查人机验证失败:', error);
    return NextResponse.json(
      { error: '检查失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
