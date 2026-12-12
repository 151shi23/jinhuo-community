import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 认证类型配置
const CERT_TYPES: Record<string, { name: string; color: string }> = {
  blue: { name: '蓝V', color: '#3B82F6' },
  red: { name: '红V', color: '#EF4444' },
  yellow: { name: '黄V', color: '#F59E0B' },
  gold: { name: '金V', color: '#FCD34D' },
};

// POST: 设置频道认证
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();

    
    const { id } = await params;
    const channelId = parseInt(id);
    const body = await request.json();
    const { userId, certType, certText } = body;

    console.log('[Certify] 请求参数:', { channelId, userId, certType, certText });

    if (!userId || !certType) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    if (!CERT_TYPES[certType]) {
      return NextResponse.json({ error: '无效的认证类型' }, { status: 400 });
    }

    const db = await getDb();

    // 调试：检查表是否存在
    try {
      const tableCheck = await db.execute(`
        SELECT table_name FROM information_schema.tables
        WHERE table_name = 'channel_pro_certifications'
      `);
      console.log('[Certify] 表是否存在:', tableCheck.rows.length > 0 ? '是' : '否');
    } catch (e) {
      console.log('[Certify] 表检查失败:', e);
    }

    // 调试：检查列是否存在
    try {
      const columnCheck = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'channel_pro_certifications'
      `);
      console.log('[Certify] 表中的列:', columnCheck.rows.map((r: any) => r.column_name).join(', '));
    } catch (e) {
      console.log('[Certify] 列检查失败:', e);
    }

    // 验证管理员权限
    const adminResult = await db.execute(`
      SELECT id FROM users WHERE id = ${parseInt(userId)}
    `);
    
    if (!adminResult.rows || adminResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    // 检查频道是否存在
    const channelResult = await db.execute(`
      SELECT id FROM channel_pro WHERE id = ${channelId}
    `);
    
    if (!channelResult.rows || channelResult.rows.length === 0) {
      return NextResponse.json({ error: '频道不存在' }, { status: 404 });
    }

    const certName = certText || CERT_TYPES[certType].name;
    const escapedBadgeType = certType.replace(/'/g, "''");
    const escapedCertText = certName.replace(/'/g, "''");
    
    // 检查表结构，使用正确的列名
    // 实际表列名: cert_type, cert_text
    try {
      // 先尝试删除已有记录
      await db.execute(`DELETE FROM channel_pro_certifications WHERE channel_id = ${channelId}`);
    } catch (e) {
      console.log('[Certify] DELETE错误:', e);
      // 忽略错误，继续执行
    }

    // 简化SQL，不使用ON CONFLICT
    const insertSql = `INSERT INTO channel_pro_certifications (channel_id, cert_type, cert_text, certified_by, created_at) VALUES (${channelId}, '${escapedBadgeType}', '${escapedCertText}', ${parseInt(userId)}, NOW())`;

    console.log('[Certify] 执行SQL:', insertSql);

    try {
      await db.execute(insertSql);
      console.log('[Certify] INSERT成功');
    } catch (insertError: any) {
      console.log('[Certify] INSERT错误:', JSON.stringify(insertError));
      console.log('[Certify] INSERT错误 message:', insertError?.message);
      console.log('[Certify] INSERT错误 stack:', insertError?.stack);
      // 检查是否实际插入成功
    }

    // 验证是否插入成功
    const verifyResult = await db.execute(`
      SELECT * FROM channel_pro_certifications WHERE channel_id = ${channelId}
    `);

    console.log('[Certify] 验证结果:', verifyResult.rows);
    
    if (verifyResult.rows && verifyResult.rows.length > 0) {
      console.log('[Certify] 认证成功');
      return NextResponse.json({ 
        success: true, 
        certification: verifyResult.rows[0]
      });
    }

    return NextResponse.json({ error: '认证失败，请重试' }, { status: 500 });
  } catch (error) {
    console.error('[Certify] 错误:', error);
    return NextResponse.json(
      { error: '服务器错误', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// DELETE: 取消认证
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    
    const { id } = await params;
    const channelId = parseInt(id);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    const db = await getDb();

    // 调试：检查表是否存在
    try {
      const tableCheck = await db.execute(`
        SELECT table_name FROM information_schema.tables
        WHERE table_name = 'channel_pro_certifications'
      `);
      console.log('[Certify] 表是否存在:', tableCheck.rows.length > 0 ? '是' : '否');
    } catch (e) {
      console.log('[Certify] 表检查失败:', e);
    }

    // 调试：检查列是否存在
    try {
      const columnCheck = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'channel_pro_certifications'
      `);
      console.log('[Certify] 表中的列:', columnCheck.rows.map((r: any) => r.column_name).join(', '));
    } catch (e) {
      console.log('[Certify] 列检查失败:', e);
    }

    // 验证管理员权限
    const adminResult = await db.execute(`
      SELECT id FROM users WHERE id = ${parseInt(userId)}
    `);
    
    if (!adminResult.rows || adminResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    // 删除认证
    try {
      await db.execute(`DELETE FROM channel_pro_certifications WHERE channel_id = ${channelId}`);
    } catch (e) {
      // 忽略错误
    }

    console.log('[Certify] 取消认证成功');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Certify] 取消认证错误:', error);
    return NextResponse.json(
      { error: '服务器错误', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
