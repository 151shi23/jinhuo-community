import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import bcrypt from 'bcryptjs';
import { ensureAllTables } from '../../lib/ensure-tables';
import { checkRegistrationEnabled } from '../../lib/system-config';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { checkRiskLevel, logUserBehavior } from '../../lib/aegis-engine';
import { JWT } from '@/lib/security';

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    // 检查注册功能是否开启
    const registrationCheck = await checkRegistrationEnabled();
    if (!registrationCheck.enabled) {
      return NextResponse.json(
        { error: registrationCheck.error || '注册功能暂时不可用' },
        { status: 503 }
      );
    }

    const { email, password, code } = await request.json();

    // AEGIS: 检查IP风险等级（防止恶意批量注册）
    const ipAddress = request.headers.get('x-forwarded-for') ||
                      request.headers.get('x-real-ip') ||
                      'unknown';
    const ipStr = String(ipAddress).split(',')[0].trim();

    const riskCheck = await checkRiskLevel(0, 'register', { ipAddress: ipStr });
    if (riskCheck.level === 'critical') {
      return NextResponse.json(
        { error: '注册请求异常，请稍后再试' },
        { status: 429 }
      );
    }

    if (!email || !password || !code) {
      return NextResponse.json({ error: '邮箱、密码和验证码不能为空' }, { status: 400 });
    }

    // 验证密码长度
    if (password.length < 6) {
      return NextResponse.json({ error: '密码长度至少6位' }, { status: 400 });
    }

    // 检查是否为管理员邮箱（管理员邮箱不允许普通用户注册）
    if (ADMIN_EMAILS.includes(email)) {
      return NextResponse.json({ error: '该邮箱为管理员账号，无法注册' }, { status: 403 });
    }

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    // 验证验证码
    const validCode = await db.execute(
      `SELECT * FROM verification_codes
       WHERE email = '${email}' AND code = '${code}' AND used = false AND expires_at > '${nowStr}'
       ORDER BY created_at DESC LIMIT 1`
    );

    if (!validCode || validCode.rows.length === 0) {
      return NextResponse.json({ error: '验证码无效或已过期' }, { status: 400 });
    }

    // 标记验证码已使用
    const codeId = validCode.rows[0].id;
    await db.execute(
      `UPDATE verification_codes SET used = true WHERE id = ${codeId}`
    );

    // 检查邮箱是否已注册
    const existingUser = await db.execute(
      `SELECT * FROM users WHERE email = '${email}' LIMIT 1`
    );

    if (existingUser && existingUser.rows.length > 0) {
      return NextResponse.json({ error: '该邮箱已注册，请直接登录' }, { status: 400 });
    }

    // 哈希密码
    const passwordHash = await bcrypt.hash(password, 10);

    // 修复序列（防止主键冲突）
    await db.execute(`
      SELECT setval('users_id_seq', COALESCE((SELECT MAX(id) FROM users), 0) + 1, false)
    `);

    // 创建用户
    await db.execute(
      `INSERT INTO users (email, password_hash, contribution_points, created_at, updated_at)
       VALUES ('${email}', '${passwordHash}', 0, '${nowStr}', '${nowStr}')`
    );

    const result = await db.execute(
      `SELECT * FROM users WHERE email = '${email}' LIMIT 1`
    );
    const user = result.rows[0];

    // AEGIS: 记录注册行为
    await logUserBehavior(Number(user.id), 'register', {
      actionDetail: { email },
      ipAddress: ipStr
    });

    // 生成 JWT token
    const token = await JWT.sign({ userId: user.id, email: user.email, role: 'user' });

    return NextResponse.json(
      {
        message: '注册成功',
        token,
        user: {
          id: user.id,
          email: user.email,
          username: user.username || null,
          bio: user.bio || null,
          avatar: user.avatar || null,
          experience: user.experience || 0,
          contribution_points: user.contribution_points,
          ban_status: user.ban_status || 'active',
          role: 'user',
          created_at: user.created_at,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('注册失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '注册失败，请稍后重试', details: errorMessage }, { status: 500 });
  }
}
