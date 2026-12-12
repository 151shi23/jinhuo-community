import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { checkLoginEnabled } from '../../lib/system-config';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { checkRiskLevel, logUserBehavior } from '../../lib/aegis-engine';
import { JWT } from '@/lib/security';

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    // 检查登录功能是否开启
    const loginCheck = await checkLoginEnabled();
    if (!loginCheck.enabled) {
      return NextResponse.json(
        { error: loginCheck.error || '登录功能暂时不可用' },
        { status: 503 }
      );
    }

    const { email, code } = await request.json();

    // AEGIS: 获取IP地址
    const ipAddress = request.headers.get('x-forwarded-for') ||
                      request.headers.get('x-real-ip') ||
                      'unknown';
    const ipStr = String(ipAddress).split(',')[0].trim();

    // AEGIS: 检查IP风险等级
    const riskCheck = await checkRiskLevel(0, 'login', { ipAddress: ipStr });
    if (riskCheck.level === 'critical') {
      return NextResponse.json(
        { error: '登录尝试过于频繁，请稍后再试' },
        { status: 429 }
      );
    }

    if (!email || !code) {
      return NextResponse.json({ error: '邮箱和验证码不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    const validCode = await db.execute(
      `SELECT * FROM verification_codes
       WHERE email = '${email}' AND code = '${code}' AND used = false AND expires_at > '${nowStr}'
       ORDER BY created_at DESC LIMIT 1`
    );

    if (!validCode || validCode.rows.length === 0) {
      return NextResponse.json({ error: '验证码无效或已过期' }, { status: 400 });
    }

    const codeId = validCode.rows[0].id;
    await db.execute(
      `UPDATE verification_codes SET used = true WHERE id = ${codeId}`
    );

    const existingUser = await db.execute(
      `SELECT * FROM users WHERE email = '${email}' LIMIT 1`
    );

    let user;
    let message;

    if (existingUser && existingUser.rows.length > 0) {
      user = existingUser.rows[0];

      // AEGIS v2: 统一封禁检查（含活动处罚惰性过期与解封恢复）
      const { checkLoginBan } = await import('@/lib/aegis/punish');
      const activeBan = await checkLoginBan(Number(user.id));
      if (activeBan) {
        return NextResponse.json(
          {
            error: '账号已被封禁',
            banReason: activeBan.reason || '违反社区规定',
            banUntil: activeBan.expiresAt || null,
          },
          { status: 403 }
        );
      }

      message = '登录成功';
      await db.execute(
        `UPDATE users SET updated_at = '${nowStr}' WHERE id = ${user.id}`
      );

      // AEGIS: 记录登录成功行为
      await logUserBehavior(Number(user.id), 'login_success', {
        actionDetail: { method: 'verification_code' },
        ipAddress: ipStr
      });
    } else {
      // 新用户必须先通过设置密码的方式注册，不允许直接验证码注册
      // 除非是管理员邮箱，则自动创建用户记录
      if (ADMIN_EMAILS.includes(email)) {
        // 修复序列（防止主键冲突）
        await db.execute(`
          SELECT setval('users_id_seq', COALESCE((SELECT MAX(id) FROM users), 0) + 1, false)
        `);

        // 创建用户记录（不设置密码，仅用于验证码登录）
        await db.execute(
          `INSERT INTO users (email, password_hash, contribution_points, created_at, updated_at)
           VALUES ('${email}', NULL, 0, '${nowStr}', '${nowStr}')`
        );

        const result = await db.execute(
          `SELECT * FROM users WHERE email = '${email}' LIMIT 1`
        );
        user = result.rows[0];
        message = '登录成功';
      } else {
        return NextResponse.json(
          { error: '该邮箱尚未注册，请使用"邮箱+密码"方式注册账号' },
          { status: 400 }
        );
      }
    }

    // 判断是否是管理员
    const isAdmin = ADMIN_EMAILS.includes(email);

    // 生成 JWT token
    const token = await JWT.sign({ userId: user.id, email: user.email, role: isAdmin ? 'admin' : 'user' });

    return NextResponse.json(
      {
        message,
        token,
        user: {
          token,
          id: user.id,
          email: user.email,
          username: user.username || null,
          bio: user.bio || null,
          avatar: user.avatar || null,
          experience: user.experience || 0,
          contribution_points: user.contribution_points || 0,
          ban_status: user.ban_status || 'active',
          role: isAdmin ? 'admin' : 'user',
          created_at: user.created_at,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('验证登录失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '验证失败，请稍后重试', details: errorMessage }, { status: 500 });
  }
}
