export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';
import { createNotification } from '@/lib/notifications';
import { 
  logUserBehavior, 
  createRiskEvent,
  getOrCreateRiskProfile,
  checkBlacklist
} from '../../../lib/aegis-engine';
import { guardFeature } from '@/lib/aegis/punish';

// POST: 打赏帖子作者
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    const { postId, tipperId, amount, message } = body;

    // 验证必填字段
    if (!postId || !tipperId || !amount) {
      return NextResponse.json(
        { error: '帖子ID、打赏者ID和金额为必填项' },
        { status: 400 }
      );
    }

    // 验证金额
    if (amount <= 0) {
      return NextResponse.json(
        { error: '打赏金额必须大于 0' },
        { status: 400 }
      );
    }

    if (amount > 10000) {
      return NextResponse.json(
        { error: '单次打赏金额不能超过 10000 贡献点' },
        { status: 400 }
      );
    }

    // AEGIS 处罚检查：打赏功能限制
    const aegisTipDenial = await guardFeature(Number(tipperId), 'tip');
    if (aegisTipDenial) return aegisTipDenial;

    // AEGIS: 检查用户是否在黑名单
    const isBlacklisted = await checkBlacklist('user', String(tipperId));
    if (isBlacklisted) {
      return NextResponse.json(
        { error: '您的账号已被限制操作' },
        { status: 403 }
      );
    }

    // AEGIS: 确保用户有风险档案
    await getOrCreateRiskProfile(parseInt(tipperId));

    const db = await getDb();

    // AEGIS: 检查打赏频率（防止刷贡献点）
    const recentTipsResult = await db.execute(`
      SELECT COUNT(*) as count, SUM(amount) as total_amount
      FROM post_tips 
      WHERE tipper_id = ${parseInt(tipperId)}
      AND created_at > NOW() - INTERVAL '1 hour'
    `);
    const recentTips = recentTipsResult.rows[0] as any;
    const hourlyTipCount = parseInt(String(recentTips?.count || '0'));
    const hourlyTipAmount = parseFloat(String(recentTips?.total_amount || '0'));

    // 1小时内打赏超过50次或总额超过50000，标记为可疑
    if (hourlyTipCount > 50 || hourlyTipAmount > 50000) {
      await createRiskEvent(
        parseInt(tipperId),
        'suspicious_tip_activity',
        'warning',
        '异常打赏行为',
        {
          description: `1小时内打赏${hourlyTipCount}次，总额${hourlyTipAmount}`,
          scoreImpact: 15
        }
      );
      
      return NextResponse.json(
        { error: '打赏过于频繁，请稍后再试' },
        { status: 429 }
      );
    }

    // 获取帖子信息
    const postResult = await db.execute(`
      SELECT id, user_id, title FROM posts WHERE id = ${parseInt(postId)}
    `);

    if (!postResult || postResult.rows.length === 0) {
      return NextResponse.json(
        { error: '帖子不存在' },
        { status: 404 }
      );
    }

    const post = postResult.rows[0];
    const authorId = post.user_id as number;

    // 不能打赏自己
    if (parseInt(tipperId) === authorId) {
      return NextResponse.json(
        { error: '不能打赏自己' },
        { status: 400 }
      );
    }

    // 检查打赏者贡献点是否足够
    const tipperResult = await db.execute(`
      SELECT id, contribution_points, username, email FROM users WHERE id = ${parseInt(tipperId)}
    `);

    if (!tipperResult || tipperResult.rows.length === 0) {
      return NextResponse.json(
        { error: '打赏者不存在' },
        { status: 404 }
      );
    }

    const tipper = tipperResult.rows[0];

    if (parseFloat(tipper.contribution_points as string) < amount) {
      return NextResponse.json(
        { error: '贡献点不足，请先完成任务获取贡献点' },
        { status: 400 }
      );
    }

    // 获取作者信息
    const authorResult = await db.execute(`
      SELECT id, username, email FROM users WHERE id = ${authorId}
    `);

    if (!authorResult || authorResult.rows.length === 0) {
      return NextResponse.json(
        { error: '作者不存在' },
        { status: 404 }
      );
    }

    const author = authorResult.rows[0];

    // 开始事务
    await db.execute('BEGIN');

    try {
      // 扣除打赏者贡献点
      await db.execute(`
        UPDATE users
        SET contribution_points = contribution_points - ${amount}
        WHERE id = ${parseInt(tipperId)}
      `);

      // 增加作者贡献点
      await db.execute(`
        UPDATE users
        SET contribution_points = contribution_points + ${amount}
        WHERE id = ${authorId}
      `);

      // 记录打赏
      const tipResult = await db.execute(`
        INSERT INTO post_tips (post_id, tipper_id, author_id, amount, message)
        VALUES (${parseInt(postId)}, ${parseInt(tipperId)}, ${authorId}, ${amount}, ${message ? `'${message.replace(/'/g, "''")}'` : 'NULL'})
        RETURNING id
      `);

      const tipId = tipResult.rows[0].id;

      // 记录贡献点变动（打赏者）
      await db.execute(`
        INSERT INTO point_histories (user_id, points, type, reason)
        VALUES (${parseInt(tipperId)}, -${amount}, 'tip', '打赏帖子')
      `);

      // 记录贡献点变动（作者）
      await db.execute(`
        INSERT INTO point_histories (user_id, points, type, reason)
        VALUES (${authorId}, ${amount}, 'tip_received', '收到打赏')
      `);

      // 提交事务
      await db.execute('COMMIT');

      // AEGIS: 记录打赏行为
      const ipAddress = request.headers.get('x-forwarded-for') ||
                        request.headers.get('x-real-ip') ||
                        'unknown';
      await logUserBehavior(parseInt(tipperId), 'tip_send', {
        actionDetail: { postId: parseInt(postId), authorId, amount },
        ipAddress: String(ipAddress).split(',')[0].trim()
      });

      // AEGIS: 记录作者收到打赏
      await logUserBehavior(authorId, 'tip_receive', {
        actionDetail: { postId: parseInt(postId), tipperId: parseInt(tipperId), amount }
      });

      // 发送通知给作者
      await createNotification(
        authorId,
        'tip',
        `${tipper.username} 给你的帖子《${post.title}》打赏了 ${amount} 贡献点${message ? `，留言：${message}` : ''}`,
        parseInt(postId)
      );

      return NextResponse.json({
        success: true,
        tip: {
          id: tipId,
          postId: parseInt(postId),
          tipperId: parseInt(tipperId),
          authorId: authorId,
          amount: amount,
          message: message || null,
        },
      });
    } catch (error) {
      // 回滚事务
      await db.execute('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('打赏失败:', error);
    return NextResponse.json(
      { error: '打赏失败，请重试' },
      { status: 500 }
    );
  }
}

// GET: 获取帖子打赏列表
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const db = await getDb();
    const offset = (page - 1) * limit;

    // 获取打赏列表
    const result = await db.execute(`
      SELECT
        pt.id,
        pt.amount,
        pt.message,
        pt.created_at,
        tipper.username as tipper_username,
        tipper.experience as tipper_experience
      FROM post_tips pt
      JOIN users tipper ON pt.tipper_id = tipper.id
      WHERE pt.post_id = ${parseInt(postId)}
      ORDER BY pt.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM post_tips WHERE post_id = ${parseInt(postId)}
    `);

    const total = parseInt(countResult.rows[0].total as string);

    return NextResponse.json({
      success: true,
      tips: result.rows.map((tip: any) => ({
        id: tip.id,
        amount: tip.amount,
        message: tip.message,
        createdAt: new Date(tip.created_at as any).toLocaleString('zh-CN'),
        tipperUsername: tip.tipper_username,
        tipperExperience: tip.tipper_experience || 0,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('获取打赏列表失败:', error);
    return NextResponse.json(
      { error: '获取打赏列表失败' },
      { status: 500 }
    );
  }
}
