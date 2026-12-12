import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { LLMClient, Config } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

/**
 * 根据AI审核结果计算增加的处罚时长
 * @param reviewReason AI审核理由
 * @returns 增加的处罚分钟数
 */
function calculateAdditionalPenalty(reviewReason: string): number {
  const reason = reviewReason.toLowerCase();

  // 非常合理的理由：4天
  if (reason.includes('严重') || reason.includes('恶劣') || reason.includes('恶意')) {
    return 4 * 24 * 60; // 4天 = 5760分钟
  }

  // 合理的理由：1天
  if (reason.includes('同意') || reason.includes('合理') || reason.includes('正确')) {
    return 24 * 60; // 1天 = 1440分钟
  }

  // 基本合理的理由：1小时
  if (reason.includes('基本') || reason.includes('部分') || reason.includes('可以接受')) {
    return 60; // 1小时
  }

  // 最小处罚：10分钟
  return 10;
}

/**
 * 添加处罚（增加禁言时长）
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const fromUserId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(fromUserId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 401 });
    }

    const { to_user_id, comment_id, reason } = await request.json();

    if (!to_user_id || !comment_id || !reason) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    if (fromUserId === to_user_id) {
      return NextResponse.json({ error: '不能给自己加处罚' }, { status: 400 });
    }

    const db = await getDb();

    // 检查是否已经处罚过该用户
    const existingPenalty = await db.execute(`
      SELECT id FROM comment_penalties
      WHERE from_user_id = ${fromUserId} AND to_user_id = ${to_user_id}
    `);

    if (existingPenalty && existingPenalty.rows.length > 0) {
      return NextResponse.json(
        { error: '您已经给该用户加过处罚了，每个用户只能给另一个用户加一次处罚' },
        { status: 400 }
      );
    }

    // 检查目标用户是否真的被禁言
    const targetUser = await db.execute(`
      SELECT comment_banned_until FROM users WHERE id = ${to_user_id}
    `);

    if (!targetUser || targetUser.rows.length === 0) {
      return NextResponse.json({ error: '目标用户不存在' }, { status: 404 });
    }

    if (!(targetUser.rows[0] as any).comment_banned_until) {
      return NextResponse.json({ error: '该用户未被禁言' }, { status: 400 });
    }

    // 检查评论是否存在
    const commentCheck = await db.execute(`
      SELECT * FROM comment_violations WHERE id = ${comment_id}
    `);

    if (!commentCheck || commentCheck.rows.length === 0) {
      return NextResponse.json({ error: '违规评论不存在' }, { status: 404 });
    }

    const violation = commentCheck.rows[0] as any;

    // AI审核处罚理由是否合理
    const config = new Config();
    const client = new LLMClient(config);

    const reviewPrompt = `你是一个社区管理员助手。请审核以下处罚理由是否合理。

违规评论内容：${violation.comment_content}
违规原因：${violation.violation_reason}
处罚理由：${reason}

审核标准：
1. 处罚理由是否合理、有依据
2. 处罚理由是否说明为何需要额外处罚
3. 处罚理由是否真实、客观，不是恶意举报

请仅返回以下JSON格式（不要添加其他文字）：
{
  "is_reasonable": true/false,
  "reason": "审核理由说明"
}`;

    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'user', content: reviewPrompt }
    ];

    let aiReviewResult = '';
    let aiReviewReason = '';
    let isReasonable = false;

    try {
      const response = await client.invoke(messages, {
        model: 'doubao-seed-1-6-251015',
        temperature: 0.3
      });

      const reviewText = response.content.trim();

      // 尝试解析JSON
      const jsonMatch = reviewText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const reviewResult = JSON.parse(jsonMatch[0]);
        isReasonable = reviewResult.is_reasonable || false;
        aiReviewReason = reviewResult.reason || '';
        aiReviewResult = isReasonable ? 'approved' : 'rejected';
      } else {
        // 如果无法解析JSON，使用简单的关键词检测
        const validKeywords = ['合理', '同意', '应该', '确实', '正确', '必要'];
        const isValid = validKeywords.some(keyword => reviewText.includes(keyword));
        isReasonable = isValid;
        aiReviewResult = isReasonable ? 'approved' : 'rejected';
        aiReviewReason = isValid ? '理由合理' : '理由不够充分';
      }
    } catch (error) {
      console.error('AI审核失败，默认不通过:', error);
      isReasonable = false;
      aiReviewResult = 'rejected';
      aiReviewReason = 'AI审核失败，理由不够充分';
    }

    const now = new Date().toISOString();
    const escapedReason = reason.replace(/'/g, "''");
    const escapedAiReviewReason = aiReviewReason.replace(/'/g, "''");

    if (isReasonable) {
      // 理由合理，增加处罚时长
      const additionalMinutes = calculateAdditionalPenalty(aiReviewReason);

      // 获取当前的禁言截止时间
      const currentBannedUntil = new Date((targetUser.rows[0] as any).comment_banned_until);
      const newBannedUntil = new Date(currentBannedUntil.getTime() + additionalMinutes * 60 * 1000);
      const newBannedUntilStr = newBannedUntil.toISOString();

      // 更新用户的禁言时间
      await db.execute(`
        UPDATE users
        SET comment_banned_until = '${newBannedUntilStr}', updated_at = '${now}'
        WHERE id = ${to_user_id}
      `);

      // 记录处罚
      await db.execute(`
        INSERT INTO comment_penalties
        (from_user_id, to_user_id, comment_id, reason, ai_review_result, ai_review_reason, additional_minutes, created_at)
        VALUES (${fromUserId}, ${to_user_id}, ${comment_id}, '${escapedReason}', '${aiReviewResult}', '${escapedAiReviewReason}', ${additionalMinutes}, '${now}')
      `);

      return NextResponse.json({
        message: '处罚成功',
        additional_minutes: additionalMinutes,
        new_banned_until: newBannedUntilStr,
        ai_review_reason: aiReviewReason
      }, { status: 200 });
    } else {
      // 理由不合理，记录但不增加处罚时间
      await db.execute(`
        INSERT INTO comment_penalties
        (from_user_id, to_user_id, comment_id, reason, ai_review_result, ai_review_reason, additional_minutes, created_at)
        VALUES (${fromUserId}, ${to_user_id}, ${comment_id}, '${escapedReason}', '${aiReviewResult}', '${escapedAiReviewReason}', 0, '${now}')
      `);

      return NextResponse.json({
        error: '处罚理由不够充分，未通过审核',
        ai_review_reason: aiReviewReason
      }, { status: 400 });
    }
  } catch (error) {
    console.error('添加处罚失败:', error);
    return NextResponse.json(
      { error: '添加处罚失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
