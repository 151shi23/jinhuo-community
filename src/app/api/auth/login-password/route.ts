import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import bcrypt from 'bcryptjs';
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

    const { email, password } = await request.json();

    // AEGIS: 获取IP地址用于风险检测
    const ipAddress = request.headers.get('x-forwarded-for') ||
                      request.headers.get('x-real-ip') ||
                      'unknown';
    const ipStr = String(ipAddress).split(',')[0].trim();

    // AEGIS: 检查IP风险等级（防止暴力破解）
    const riskCheck = await checkRiskLevel(0, 'login', { ipAddress: ipStr });
    if (riskCheck.level === 'critical') {
      return NextResponse.json(
        { error: '登录尝试过于频繁，请稍后再试' },
        { status: 429 }
      );
    }

    if (!email || !password) {
      return NextResponse.json({ error: '邮箱和密码不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    // 查找用户
    const userResult = await db.execute(
      `SELECT * FROM users WHERE email = '${email}' LIMIT 1`
    );

    let user;

    if (!userResult || userResult.rows.length === 0) {
      // 用户不存在，如果是管理员邮箱，则自动创建用户记录
      if (ADMIN_EMAILS.includes(email)) {
        // 哈希密码
        const passwordHash = await bcrypt.hash(password, 10);

        // 修复序列（防止主键冲突）
        await db.execute(`
          SELECT setval('users_id_seq', COALESCE((SELECT MAX(id) FROM users), 0) + 1, false)
        `);

        // 创建用户记录
        await db.execute(
          `INSERT INTO users (email, password_hash, contribution_points, created_at, updated_at)
           VALUES ('${email}', '${passwordHash}', 0, '${nowStr}', '${nowStr}')`
        );

        // 获取刚创建的用户
        const result = await db.execute(
          `SELECT * FROM users WHERE email = '${email}' LIMIT 1`
        );
        user = result.rows[0];
      } else {
        // 安全加固：统一错误信息，防止邮箱枚举
        return NextResponse.json({ error: '邮箱或密码错误' }, { status: 401 });
      }
    } else {
      user = userResult.rows[0];

      // 检查用户是否设置了密码
      if (!user.password_hash) {
        return NextResponse.json({ error: '该账号未设置密码，请使用邮箱验证码登录' }, { status: 400 });
      }
    }

    // 验证密码
    if (!user.password_hash || typeof user.password_hash !== 'string') {
      return NextResponse.json({ error: '密码验证失败' }, { status: 401 });
    }
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      // AEGIS: 记录登录失败行为
      await logUserBehavior(Number(user.id), 'login_failed', {
        actionDetail: { reason: 'wrong_password' },
        ipAddress: ipStr
      });
      // 安全加固：统一错误信息，防止邮箱枚举
      return NextResponse.json({ error: '邮箱或密码错误' }, { status: 401 });
    }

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

    // 更新登录时间
    await db.execute(
      `UPDATE users SET updated_at = '${nowStr}' WHERE id = ${user.id}`
    );

    // AEGIS: 记录登录成功行为
    await logUserBehavior(Number(user.id), 'login_success', {
      actionDetail: { method: 'password' },
      ipAddress: ipStr
    });

    // 判断是否是管理员
    const isAdmin = ADMIN_EMAILS.includes(email);

    // 生成 JWT token
    const token = await JWT.sign({ userId: user.id, email: user.email, role: isAdmin ? 'admin' : 'user' });

    return NextResponse.json(
      {
        message: '登录成功',
        token,
        user: {
          token,
          id: user.id,
          email: user.email,
          username: user.username || null,
          bio: user.bio || null,
          avatar: user.avatar || null,
          experience: user.experience || 0,
          contribution_points: user.contribution_points,
          ban_status: user.ban_status || 'active',
          role: isAdmin ? 'admin' : 'user',
          created_at: user.created_at,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('密码登录失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '登录失败，请稍后重试', details: errorMessage }, { status: 500 });
  }
}
