import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { guardFeature } from '@/lib/aegis/punish';

// 投票
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    
    const body = await request.json();
    const { pollId, optionIds, userId } = body;
    
    if (!pollId || !optionIds || !userId) {
      return NextResponse.json({ error: '缺少必填字段' }, { status: 400 });
    }

    // AEGIS 处罚检查：投票功能限制
    const aegisVoteDenial = await guardFeature(Number(userId), 'poll_vote');
    if (aegisVoteDenial) return aegisVoteDenial;
    
    const db = await getDb();
    
    // 检查投票是否存在
    const pollResult = await db.execute(`
      SELECT id, poll_type, max_choices, status FROM polls WHERE id = ${pollId}
    `);
    
    if (pollResult.rows.length === 0) {
      return NextResponse.json({ error: '投票不存在' }, { status: 404 });
    }
    
    const poll = pollResult.rows[0];
    
    if (poll.status !== 'active') {
      return NextResponse.json({ error: '投票已结束' }, { status: 400 });
    }
    
    // 检查是否已投票
    const existingVote = await db.execute(`
      SELECT id FROM poll_votes WHERE poll_id = ${pollId} AND user_id = ${userId} LIMIT 1
    `);
    
    if (existingVote.rows.length > 0) {
      return NextResponse.json({ error: '您已经投过票了' }, { status: 400 });
    }
    
    // 检查选项数量
    if (poll.poll_type === 'single' && optionIds.length > 1) {
      return NextResponse.json({ error: '此投票只能选择一个选项' }, { status: 400 });
    }
    
    if (poll.poll_type === 'multiple' && optionIds.length > (poll.max_choices as number)) {
      return NextResponse.json({ error: `最多只能选择 ${poll.max_choices} 个选项` }, { status: 400 });
    }
    
    // 记录投票
    for (const optionId of optionIds) {
      await db.execute(`
        INSERT INTO poll_votes (poll_id, option_id, user_id)
        VALUES (${pollId}, ${optionId}, ${userId})
      `);
      
      // 更新选项投票数
      await db.execute(`
        UPDATE poll_options SET vote_count = vote_count + 1 WHERE id = ${optionId}
      `);
    }
    
    // 更新总投票数
    await db.execute(`
      UPDATE polls SET total_votes = total_votes + 1 WHERE id = ${pollId}
    `);
    
    // 获取更新后的选项
    const optionsResult = await db.execute(`
      SELECT id, option_text, vote_count FROM poll_options WHERE poll_id = ${pollId} ORDER BY display_order
    `);
    
    // 获取新的总投票数
    const totalResult = await db.execute(`
      SELECT total_votes FROM polls WHERE id = ${pollId}
    `);
    
    return NextResponse.json({
      success: true,
      options: optionsResult.rows,
      totalVotes: totalResult.rows[0].total_votes,
    });
  } catch (error) {
    console.error('投票失败:', error);
    return NextResponse.json({ error: '投票失败' }, { status: 500 });
  }
}
