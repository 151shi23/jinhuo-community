import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { authenticateUser } from '@/lib/security';
import { ensureOAuthTables } from '@/lib/oauth/utils';

/**
 * DELETE /api/user/oauth/bindings/[id]
 * 解除第三方应用绑定
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const db = await getDb();
  const authCheck = await authenticateUser(db, request.headers.get('authorization'));
  if (authCheck.error || !authCheck.user) {
    return NextResponse.json({ error: authCheck.error || '未授权' }, { status: 401 });
  }

  await ensureOAuthTables(db);

  try {
    const { id } = await params;
    const safeId = parseInt(id);
    if (isNaN(safeId)) {
      return NextResponse.json({ error: '无效的绑定ID' }, { status: 400 });
    }

    // 验证绑定属于当前用户
    const bindingResult = await db.execute(
      `SELECT id FROM oauth_bindings WHERE id = ${safeId} AND user_id = ${authCheck.user.id}`
    );
    if (!bindingResult.rows?.length) {
      return NextResponse.json({ error: '绑定记录不存在' }, { status: 404 });
    }

    // 软删除（设为不活跃）
    await db.execute(`UPDATE oauth_bindings SET is_active = false WHERE id = ${safeId}`);

    return NextResponse.json({ success: true, message: '已解除绑定' });
  } catch (error) {
    console.error('解除绑定失败:', error);
    return NextResponse.json({ error: '解除绑定失败' }, { status: 500 });
  }
}
