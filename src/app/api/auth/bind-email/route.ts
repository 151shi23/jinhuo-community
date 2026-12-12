import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import bcrypt from 'bcryptjs';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const body = await request.json();
    const { email, password, code, provider, openid } = body;

    if (!provider || !openid) {
      return NextResponse.json(
        { error: '缺少必要的授权信息' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    // 验证邮箱验证码
    const codeResult = await db.execute(
      `SELECT * FROM verification_codes WHERE email = '${email}' AND code = '${code}' AND expires_at > '${nowStr}' ORDER BY created_at DESC LIMIT 1`
    );

    if (!codeResult || codeResult.rows.length === 0) {
      return NextResponse.json(
        { error: '验证码无效或已过期' },
        { status: 400 }
      );
    }

    // 标记验证码为已使用
    const codeId = codeResult.rows[0].id;
    await db.execute(
      `UPDATE verification_codes SET used = true WHERE id = ${codeId}`
    );

    // 检查邮箱是否已被使用
    const emailCheck = await db.execute(
      `SELECT * FROM users WHERE email = '${email}' LIMIT 1`
    );

    if (emailCheck.rows.length > 0) {
      return NextResponse.json(
        { error: '该邮箱已被注册' },
        { status: 400 }
      );
    }

    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 10);

    try {
      await db.execute('BEGIN');

      // 修复序列（防止主键冲突）
      await db.execute(`
        SELECT setval('users_id_seq', COALESCE((SELECT MAX(id) FROM users), 0) + 1, false)
      `);

      // 根据provider类型插入不同的openid字段
      let userResult;
      if (provider === 'qq') {
        userResult = await db.execute(
          `INSERT INTO users (email, password_hash, created_at, updated_at, qq_openid) VALUES ('${email}', '${hashedPassword}', '${nowStr}', '${nowStr}', '${openid}') RETURNING *`
        );
      } else if (provider === 'wechat') {
        userResult = await db.execute(
          `INSERT INTO users (email, password_hash, created_at, updated_at, wechat_openid) VALUES ('${email}', '${hashedPassword}', '${nowStr}', '${nowStr}', '${openid}') RETURNING *`
        );
      } else {
        throw new Error('不支持的授权平台');
      }

      const userId = userResult.rows[0].id;

      // 初始化用户贡献点
      await db.execute(
        `INSERT INTO user_points (user_id, points, total_earned, total_spent) VALUES (${userId}, 0, 0, 0)`
      );

      // 初始化用户违规记录
      await db.execute(
        `INSERT INTO comment_violations (user_id, violation_count, banned_until, ban_reason) VALUES (${userId}, 0, NULL, NULL)`
      );

      await db.execute('COMMIT');

      // 获取完整的用户信息
      const fullUserResult = await db.execute(
        `SELECT * FROM users WHERE id = ${userId} LIMIT 1`
      );
      const user = fullUserResult.rows[0];

      // 判断是否是管理员
      const isAdmin = ADMIN_EMAILS.includes(email);

      return NextResponse.json({
        message: '绑定成功',
        user: {
          id: user.id,
          email: user.email,
          username: user.username || email.split('@')[0],
          bio: user.bio || null,
          avatar: user.avatar || null,
          experience: user.experience || 0,
          contribution_points: user.contribution_points || 0,
          ban_status: user.ban_status || 'active',
          role: isAdmin ? 'admin' : 'user',
          created_at: user.created_at,
        },
      });
    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('绑定邮箱失败:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '绑定失败，请稍后再试' },
      { status: 500 }
    );
  }
}
