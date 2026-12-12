import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { guardFeature } from '@/lib/aegis/punish';

// 添加自定义投票选项
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    const { pollId, optionText, userId } = body;

    if (!pollId || !optionText || !userId) {
      return NextResponse.json({ error: '缺少必填字段' }, { status: 400 });
    }

    // AEGIS 处罚检查（创建投票限制）
    const aegisDenied = await guardFeature(parseInt(userId) || 0, 'poll_create');
    if (aegisDenied) return aegisDenied;

    const db = await getDb();
    
    // 检查投票是否允许自定义选项
    const pollResult = await db.execute(`
      SELECT id, allow_custom_option, status FROM polls WHERE id = ${pollId}
    `);
    
    if (pollResult.rows.length === 0) {
      return NextResponse.json({ error: '投票不存在' }, { status: 404 });
    }
    
    const poll = pollResult.rows[0];
    
    if (!poll.allow_custom_option) {
      return NextResponse.json({ error: '此投票不允许添加自定义选项' }, { status: 400 });
    }
    
    if (poll.status !== 'active') {
      return NextResponse.json({ error: '投票已结束' }, { status: 400 });
    }
    
    // 获取最大显示顺序
    const maxOrderResult = await db.execute(`
      SELECT COALESCE(MAX(display_order), -1) as max_order FROM poll_options WHERE poll_id = ${pollId}
    `);
    const maxOrder = (maxOrderResult.rows[0] as any)?.max_order ?? -1;
    
    // 添加选项
    const result = await db.execute(`
      INSERT INTO poll_options (poll_id, option_text, display_order, is_custom, created_by)
      VALUES (${pollId}, '${optionText.replace(/'/g, "''")}', ${maxOrder + 1}, TRUE, ${userId})
      RETURNING id, option_text, vote_count, is_custom
    `);
    
    return NextResponse.json({
      success: true,
      option: {
        id: result.rows[0].id,
        optionText: result.rows[0].option_text,
        voteCount: result.rows[0].vote_count,
        isCustom: result.rows[0].is_custom,
      },
    });
  } catch (error) {
    console.error('添加选项失败:', error);
    return NextResponse.json({ error: '添加选项失败' }, { status: 500 });
  }
}
