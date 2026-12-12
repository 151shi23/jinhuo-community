export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { LLMClient, Config } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';
import { checkCommentAIReviewEnabled } from '../lib/system-config';
import { 
  logUserBehavior, 
  createRiskEvent, 
  getOrCreateRiskProfile
} from '../lib/aegis-engine';
import { checkCommentContent, ensureContentLogTables } from '../lib/aegis-middleware';
import { checkUserBanStatus } from '../lib/ban-check';
import { guardFeature } from '@/lib/aegis/punish';

/**
 * 根据违规理由判断禁言时长
 * @param violationReason 违规理由
 * @returns 禁言时长（分钟）
 */
function getBanDuration(violationReason: string): number {
  const reason = violationReason.toLowerCase();

  // 极其严重违规：3天
  if (reason.includes('诈骗') || reason.includes('违法') || reason.includes('犯罪')) {
    return 3 * 24 * 60; // 3天 = 4320分钟
  }

  // 严重违规：1天
  if (reason.includes('暴力') || reason.includes('色情') || reason.includes('辱骂')) {
    return 24 * 60; // 1天 = 1440分钟
  }

  // 中度违规：1小时
  if (reason.includes('攻击') || reason.includes('人身攻击') || reason.includes('恶意')) {
    return 60; // 1小时
  }

  // 轻微违规：10分钟
  return 10; // 10分钟
}

/**
 * 检查用户是否被禁言
 * @param userId 用户ID
 * @returns { isBanned: boolean, remainingMinutes: number, reason: string }
 */
async function checkUserCommentBan(userId: number): Promise<{
  isBanned: boolean;
  remainingMinutes: number;
  reason: string;
}> {
  const db = await getDb();

  const result = await db.execute(`
    SELECT comment_banned_until FROM users WHERE id = ${userId}
  `);

  if (!result || result.rows.length === 0) {
    return { isBanned: false, remainingMinutes: 0, reason: '' };
  }

  const bannedUntil = (result.rows[0] as any).comment_banned_until;

  if (!bannedUntil) {
    return { isBanned: false, remainingMinutes: 0, reason: '' };
  }

  const bannedUntilDate = new Date(bannedUntil);
  const now = new Date();

  if (now > bannedUntilDate) {
    // 禁言已过期，清除禁言状态
    await db.execute(`
      UPDATE users SET comment_banned_until = NULL WHERE id = ${userId}
    `);
    return { isBanned: false, remainingMinutes: 0, reason: '' };
  }

  // 计算剩余禁言时间（分钟）
  const remainingMs = bannedUntilDate.getTime() - now.getTime();
  const remainingMinutes = Math.ceil(remainingMs / (1000 * 60));

  return {
    isBanned: true,
    remainingMinutes,
    reason: '因发布违规评论被禁言'
  };
}

// 获取所有评论（管理员视图）
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const { searchParams } = new URL(request.url);
    const newsId = searchParams.get('news_id');
    const status = searchParams.get('status');

    const db = await getDb();

    let query = `
      SELECT c.*, u.email
      FROM comments c
      JOIN users u ON c.user_id = u.id
    `;
    let conditions = [];

    if (newsId) {
      conditions.push(`c.news_id = ${parseInt(newsId)}`);
    }
    if (status) {
      conditions.push(`c.status = '${status}'`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY c.created_at DESC';

    const result = await db.execute(query);

    return NextResponse.json({
      comments: result.rows,
    }, { status: 200 });
  } catch (error) {
    console.error('获取评论失败:', error);
    return NextResponse.json(
      { error: '获取评论失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 提交评论（含AEGIS AI审核）
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    await ensureContentLogTables();

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 401 });
    }

    // AEGIS 处罚检查：评论功能限制
    const aegisCommentDenial = await guardFeature(userId, 'comment');
    if (aegisCommentDenial) return aegisCommentDenial;

    const { news_id, content } = await request.json();

    if (!news_id || !content) {
      return NextResponse.json({ error: '新闻ID和内容不能为空' }, { status: 400 });
    }

    const db = await getDb();

    // 验证新闻是否存在
    const newsCheck = await db.execute(`
      SELECT id FROM news WHERE id = ${news_id}
    `);
    if (newsCheck.rows.length === 0) {
      return NextResponse.json({ error: '新闻不存在' }, { status: 404 });
    }

    // 检查用户是否被封禁（全账号封禁）
    const fullBanCheck = await checkUserBanStatus(userId);
    if (fullBanCheck.banned) {
      return NextResponse.json({
        error: `无法发布评论：${fullBanCheck.reason}`,
        isBanned: true
      }, { status: 403 });
    }

    // 检查用户是否被禁言（仅评论禁言）
    const banCheck = await checkUserCommentBan(userId);
    if (banCheck.isBanned) {
      return NextResponse.json({
        error: '发布失败',
        isBanned: true,
        remainingMinutes: banCheck.remainingMinutes,
        reason: banCheck.reason
      }, { status: 403 });
    }

    // AEGIS: 确保用户有风险档案
    await getOrCreateRiskProfile(userId);

    // ========== AEGIS 内容安全检测 ==========
    console.log('[AEGIS] 开始检测评论内容...');
    const aegisResult = await checkCommentContent(content, userId, news_id);
    
    if (!aegisResult.passed) {
      // 内容被AEGIS拦截
      console.log('[AEGIS] 评论被拦截:', aegisResult.message);
      
      // 记录违规
      const now = new Date().toISOString();
      const escapedContent = content.replace(/'/g, "''");
      const escapedReason = aegisResult.message.replace(/'/g, "''");
      
      await db.execute(`
        INSERT INTO comment_violations (news_id, user_id, comment_content, violation_reason, created_at)
        VALUES (${news_id}, ${userId}, '${escapedContent}', '${escapedReason}', '${now}')
      `);

      // AEGIS: 创建违规风险事件
      await createRiskEvent(
        userId,
        'content_violation',
        aegisResult.detection.riskLevel === 'critical' ? 'danger' : 'warning',
        '发布违规评论',
        {
          description: aegisResult.message,
          evidence: { content: content.substring(0, 100), detections: aegisResult.detection.detections },
          relatedType: 'comment',
          scoreImpact: aegisResult.detection.riskScore
        }
      );

      // 动态设置禁言时间
      const banDuration = getBanDuration(aegisResult.message);
      const bannedUntil = new Date(Date.now() + banDuration * 60 * 1000);
      const bannedUntilStr = bannedUntil.toISOString();

      await db.execute(`
        UPDATE users
        SET comment_banned_until = '${bannedUntilStr}', updated_at = '${now}'
        WHERE id = ${userId}
      `);

      return NextResponse.json({
        error: '评论内容未通过安全检测',
        reason: aegisResult.message,
        isBanned: true,
        bannedDurationMinutes: banDuration,
        bannedUntil: bannedUntilStr,
        detections: {
          aiGenerated: aegisResult.detection.detections.aiGenerated.detected,
          spam: aegisResult.detection.detections.spam.detected,
          violation: aegisResult.detection.detections.violation.detected
        }
      }, { status: 403 });
    }
    
    console.log('[AEGIS] 评论检测通过, 风险等级:', aegisResult.detection.riskLevel);
    // ========== AEGIS 检测结束 ==========

    // AEGIS: 获取请求信息并记录评论行为
    const ipAddress = request.headers.get('x-forwarded-for') ||
                      request.headers.get('x-real-ip') ||
                      'unknown';
    const userAgent = request.headers.get('user-agent') || 'unknown';
    
    await logUserBehavior(userId, 'comment_create', {
      actionDetail: { news_id, content_length: content.length },
      ipAddress: String(ipAddress).split(',')[0].trim(),
      userAgent
    });

    // 发布评论
    const now = new Date().toISOString();
    const escapedContent = content.replace(/'/g, "''");
    const escapedReason = aegisResult.message.replace(/'/g, "''");
    
    // 根据检测结果决定评论状态
    const commentStatus = aegisResult.shouldReview ? 'pending' : 'approved';
    const aiReviewResult = aegisResult.detection.riskLevel === 'safe' ? 'approved' : 'reviewed';

    const result = await db.execute(`
      INSERT INTO comments (news_id, user_id, content, status, ai_review_result, ai_review_reason, created_at)
      VALUES (${news_id}, ${userId}, '${escapedContent}', '${commentStatus}', '${aiReviewResult}', '${escapedReason}', '${now}')
      RETURNING *
    `);

    return NextResponse.json({
      message: '评论发布成功',
      comment: result.rows[0],
      aegis: {
        checked: true,
        riskLevel: aegisResult.detection.riskLevel,
        riskScore: aegisResult.detection.riskScore,
        message: aegisResult.message
      }
    }, { status: 200 });
  } catch (error) {
    console.error('提交评论失败:', error);
    return NextResponse.json(
      { error: '提交评论失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 更新评论状态（管理员使用）
export async function PUT(request: NextRequest) {
  try {
    await ensureAllTables();

    const { id, status } = await request.json();

    if (!id || !status) {
      return NextResponse.json({ error: '评论ID和状态不能为空' }, { status: 400 });
    }

    const db = await getDb();

    const result = await db.execute(`
      UPDATE comments
      SET status = '${status}'
      WHERE id = ${id}
      RETURNING *
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '评论不存在' }, { status: 404 });
    }

    return NextResponse.json({
      message: '评论状态更新成功',
      comment: result.rows[0],
    }, { status: 200 });
  } catch (error) {
    console.error('更新评论失败:', error);
    return NextResponse.json(
      { error: '更新评论失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 删除评论（管理员使用）
export async function DELETE(request: NextRequest) {
  try {
    await ensureAllTables();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '评论ID不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const result = await db.execute(`
      DELETE FROM comments WHERE id = ${id}
      RETURNING *
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '评论不存在' }, { status: 404 });
    }

    return NextResponse.json({
      message: '评论删除成功',
      comment: result.rows[0],
    }, { status: 200 });
  } catch (error) {
    console.error('删除评论失败:', error);
    return NextResponse.json(
      { error: '删除评论失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
