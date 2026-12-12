import { NextRequest, NextResponse } from 'next/server';
import { getDb, LLMClient, Config } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

const SUMMARY_COST = 8; // AI总结消耗的🔥币数量

export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    const { postId, userId } = body;

    if (!postId || !userId) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 1. 获取帖子内容（包含已有的AI总结）
    const postResult = await db.execute(
      `SELECT title, content, ai_summary FROM posts WHERE id = ${parseInt(postId)}`
    );

    if (!postResult.rows || postResult.rows.length === 0) {
      return NextResponse.json(
        { error: '帖子不存在' },
        { status: 404 }
      );
    }

    const post = postResult.rows[0] as { title: string; content: string; ai_summary: string | null };
    const { title, content, ai_summary } = post;

    // 2. 如果帖子已有AI总结，直接返回（不扣费）
    if (ai_summary) {
      // 获取用户当前余额
      const userResult = await db.execute(
        `SELECT fire_coins FROM users WHERE id = ${parseInt(userId)}`
      );
      const currentBalance = (userResult.rows[0]?.fire_coins || 0) as number;

      return NextResponse.json({
        success: true,
        summary: ai_summary,
        cost: 0, // 不扣费
        newBalance: currentBalance,
        cached: true, // 标记为缓存结果
      });
    }

    // 3. 没有现成的总结，需要生成新的

    // 检查用户🔥币余额
    const userResult = await db.execute(
      `SELECT fire_coins FROM users WHERE id = ${parseInt(userId)}`
    );

    if (!userResult.rows || userResult.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    const currentCoins = (userResult.rows[0].fire_coins || 0) as number;
    
    if (currentCoins < SUMMARY_COST) {
      return NextResponse.json({
        success: false,
        error: '🔥币余额不足',
        required: SUMMARY_COST,
        current: currentCoins,
      });
    }

    // 4. 调用DeepSeek进行AI总结
    const config = new Config();
    const client = new LLMClient(config);

    const systemPrompt = `你是一个专业的帖子内容总结助手。请用简洁、清晰的语言总结帖子的核心内容。
要求：
1. 总结字数控制在100-300字
2. 突出帖子的核心观点和关键信息
3. 使用要点形式列出主要内容（如果有多个要点）
4. 保持客观中立，不添加个人观点
5. 如果帖子包含问题，简要说明问题和可能的解决方案
6. 使用中文回答`;

    const userPrompt = `请总结以下帖子的内容：

标题：${title}

内容：
${content}

请给出一个简洁的总结：`;

    const messages = [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: userPrompt },
    ];

    let summary = '';
    try {
      const response = await client.invoke(messages, {
        model: 'deepseek-v3-2-251201',
        temperature: 0.3,
      });
      summary = response.content;
    } catch (llmError) {
      console.error('LLM调用失败:', llmError);
      return NextResponse.json(
        { error: 'AI总结生成失败，请稍后重试' },
        { status: 500 }
      );
    }

    // 5. 保存AI总结到数据库
    await db.execute(
      `UPDATE posts SET ai_summary = '${summary.replace(/'/g, "''")}' WHERE id = ${parseInt(postId)}`
    );

    // 6. 扣除用户🔥币
    await db.execute(
      `UPDATE users SET fire_coins = fire_coins - ${SUMMARY_COST} WHERE id = ${parseInt(userId)}`
    );

    // 7. 获取更新后的余额
    const updatedUserResult = await db.execute(
      `SELECT fire_coins FROM users WHERE id = ${parseInt(userId)}`
    );
    const newBalance = (updatedUserResult.rows[0]?.fire_coins || 0) as number;

    return NextResponse.json({
      success: true,
      summary,
      cost: SUMMARY_COST,
      newBalance,
      cached: false,
    });
  } catch (error) {
    console.error('AI总结失败:', error);
    return NextResponse.json(
      { error: 'AI总结失败，请稍后重试' },
      { status: 500 }
    );
  }
}
