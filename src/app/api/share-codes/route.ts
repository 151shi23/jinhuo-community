import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export const dynamic = 'force-dynamic';

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 7; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// GET - 获取用户创建的口令列表
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const db = await getDb();
    const result = await db.execute(`
      SELECT sc.*, 
        (SELECT COUNT(*) FROM share_code_redemptions WHERE share_code_id = sc.id) as redemption_count
      FROM share_codes sc
      WHERE sc.creator_id = ${parseInt(userId)}
      ORDER BY sc.created_at DESC
      LIMIT 50
    `);

    return NextResponse.json({ success: true, codes: result.rows });
  } catch (error: any) {
    console.error('获取分享口令失败:', error);
    return NextResponse.json({ error: '获取分享口令失败' }, { status: 500 });
  }
}

// POST - 创建分享口令
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const body = await request.json();
    const { type, targetType, targetId, fireCoinsAmount, contributionPointsAmount, maxUses, description, expiresInHours, contentHtml, contentMarkdown, contentText, redPacketTotal, redPacketCount, forUserId } = body;

    const validTypes = ['payment', 'post_share', 'announcement_share', 'special_content', 'red_packet'];
    if (!type || !validTypes.includes(type)) {
      return NextResponse.json({ error: '无效的口令类型' }, { status: 400 });
    }

    const db = await getDb();

    // 检查管理员权限（红包口令只能管理员创建）
    if (type === 'red_packet') {
      const userCheck = await db.execute(`SELECT role FROM users WHERE id = ${parseInt(userId)}`);
      if (userCheck.rows.length === 0 || (userCheck.rows[0] as any).role !== 'admin') {
        return NextResponse.json({ error: '红包口令只能管理员创建' }, { status: 403 });
      }
    }

    // 特殊内容口令：管理员可以给自己或他人创建
    if (type === 'special_content') {
      const userCheck = await db.execute(`SELECT role FROM users WHERE id = ${parseInt(userId)}`);
      const userRole = userCheck.rows.length > 0 ? (userCheck.rows[0] as any).role : '';
      // 非管理员只能给自己创建
      if (userRole !== 'admin' && forUserId && forUserId !== parseInt(userId)) {
        return NextResponse.json({ error: '只有管理员可以为他人创建特殊口令' }, { status: 403 });
      }
    }

    // 付款口令验证
    if (type === 'payment') {
      if (!fireCoinsAmount && !contributionPointsAmount) {
        return NextResponse.json({ error: '请设置收款金额' }, { status: 400 });
      }
      if (fireCoinsAmount && (typeof fireCoinsAmount !== 'number' || fireCoinsAmount < 0)) {
        return NextResponse.json({ error: '火币金额无效' }, { status: 400 });
      }
      if (contributionPointsAmount && (typeof contributionPointsAmount !== 'number' || contributionPointsAmount < 0)) {
        return NextResponse.json({ error: '贡献点金额无效' }, { status: 400 });
      }
    }

    // 分享帖子/公告验证
    if (type === 'post_share' && (!targetId || typeof targetId !== 'number')) {
      return NextResponse.json({ error: '请指定要分享的帖子' }, { status: 400 });
    }
    if (type === 'announcement_share' && (!targetId || typeof targetId !== 'number')) {
      return NextResponse.json({ error: '请指定要分享的公告' }, { status: 400 });
    }

    // 红包口令验证
    if (type === 'red_packet') {
      if (!redPacketTotal || !redPacketCount || redPacketTotal <= 0 || redPacketCount <= 0) {
        return NextResponse.json({ error: '请设置红包金额和数量' }, { status: 400 });
      }
      if (redPacketCount > redPacketTotal) {
        return NextResponse.json({ error: '红包数量不能大于总金额' }, { status: 400 });
      }
      // 检查管理员余额
      const balanceCheck = await db.execute(`SELECT fire_coins, contribution_points FROM users WHERE id = ${parseInt(userId)}`);
      if (balanceCheck.rows.length === 0) {
        return NextResponse.json({ error: '用户不存在' }, { status: 404 });
      }
      const balance = balanceCheck.rows[0] as { fire_coins: number; contribution_points: number };
      // fireCoinsAmount=1 表示使用火币，contributionPointsAmount=1 表示使用贡献点
      if (fireCoinsAmount === 1 && balance.fire_coins < redPacketTotal) {
        return NextResponse.json({ error: `火币余额不足，需要 ${redPacketTotal} 火币` }, { status: 400 });
      }
      if (contributionPointsAmount === 1 && balance.contribution_points < redPacketTotal) {
        return NextResponse.json({ error: `贡献点余额不足，需要 ${redPacketTotal} 贡献点` }, { status: 400 });
      }
    }

    // 生成唯一口令（重试机制）
    let code = '';
    let attempts = 0;
    while (attempts < 10) {
      code = generateCode();
      const existing = await db.execute(`SELECT id FROM share_codes WHERE code = '${code}'`);
      if (existing.rows.length === 0) break;
      attempts++;
    }

    if (attempts >= 10) {
      return NextResponse.json({ error: '生成口令失败，请重试' }, { status: 500 });
    }

    const safeMaxUses = type === 'red_packet' 
      ? Math.min(redPacketCount || 1, 9999)
      : (maxUses && typeof maxUses === 'number' && maxUses > 0 ? Math.min(maxUses, 9999) : 1);
    const safeDesc = description ? String(description).replace(/'/g, "''").slice(0, 200) : '';
    const expiresAt = expiresInHours ? `CURRENT_TIMESTAMP + INTERVAL '${Math.min(expiresInHours, 720)} hours'` : 'NULL';
    
    // 处理内容字段
    const safeHtml = contentHtml ? String(contentHtml).replace(/'/g, "''") : '';
    const safeMarkdown = contentMarkdown ? String(contentMarkdown).replace(/'/g, "''") : '';
    const safeText = contentText ? String(contentText).replace(/'/g, "''") : '';
    
    // 红包字段
    const rpTotal = type === 'red_packet' ? (redPacketTotal || 0) : 0;
    const rpCount = type === 'red_packet' ? (redPacketCount || 0) : 0;
    const rpRemaining = rpTotal;

    // 确定实际创建者（管理员可以为他人创建特殊口令）
    const actualCreator = (type === 'special_content' && forUserId) ? forUserId : parseInt(userId);

    await db.execute(`
      INSERT INTO share_codes (code, creator_id, type, target_type, target_id, fire_coins_amount, contribution_points_amount, max_uses, description, expires_at, content_html, content_markdown, content_text, red_packet_total, red_packet_count, red_packet_remaining)
      VALUES ('${code}', ${actualCreator}, '${type}', '${targetType || ''}', ${targetId || 0}, ${fireCoinsAmount || 0}, ${contributionPointsAmount || 0}, ${safeMaxUses}, '${safeDesc}', ${expiresAt}, '${safeHtml}', '${safeMarkdown}', '${safeText}', ${rpTotal}, ${rpCount}, ${rpRemaining})
    `);

    // 红包口令：扣除管理员余额
    if (type === 'red_packet' && rpTotal > 0) {
      if (fireCoinsAmount === 1) {
        await db.execute(`UPDATE users SET fire_coins = fire_coins - ${rpTotal} WHERE id = ${parseInt(userId)}`);
        await db.execute(`INSERT INTO point_histories (user_id, points, type, reason) VALUES (${parseInt(userId)}, ${-rpTotal}, 'spend', '红包口令: 塞入 ${rpTotal} 火币')`);
      }
      if (contributionPointsAmount === 1) {
        await db.execute(`UPDATE users SET contribution_points = contribution_points - ${rpTotal} WHERE id = ${parseInt(userId)}`);
        await db.execute(`INSERT INTO point_histories (user_id, points, type, reason) VALUES (${parseInt(userId)}, ${-rpTotal}, 'spend', '红包口令: 塞入 ${rpTotal} 贡献点')`);
      }
    }

    return NextResponse.json({
      success: true,
      code,
      message: `口令 ${code} 创建成功`,
    });
  } catch (error: any) {
    console.error('创建分享口令失败:', error);
    return NextResponse.json({ error: '创建分享口令失败' }, { status: 500 });
  }
}

// DELETE - 删除口令
export async function DELETE(request: NextRequest) {
  try {
    await ensureAllTables();
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const codeId = searchParams.get('id');
    if (!codeId) {
      return NextResponse.json({ error: '缺少口令ID' }, { status: 400 });
    }

    const db = await getDb();
    await db.execute(`
      UPDATE share_codes SET status = 'cancelled' 
      WHERE id = ${parseInt(codeId)} AND creator_id = ${parseInt(userId)}
    `);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('删除分享口令失败:', error);
    return NextResponse.json({ error: '删除分享口令失败' }, { status: 500 });
  }
}
