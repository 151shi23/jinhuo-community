import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { JWT, Validator } from '@/lib/security';

export const maxAge = 0;

// 删除自己的登录密钥
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }
    let payload;
    try {
      payload = await JWT.verify(authHeader.slice(7));
    } catch {
      return NextResponse.json({ error: '登录已过期' }, { status: 401 });
    }
    if (!payload) {
      return NextResponse.json({ error: '登录已过期' }, { status: 401 });
    }
    const userId = typeof payload.userId === 'number' ? payload.userId : parseInt(String(payload.userId));
    if (!Validator.isPositiveInteger(userId)) {
      return NextResponse.json({ error: '无效的用户' }, { status: 401 });
    }

    const { id } = await params;
    const keyId = parseInt(id);
    if (!Validator.isPositiveInteger(keyId)) {
      return NextResponse.json({ error: '无效的密钥ID' }, { status: 400 });
    }

    const db = await getDb();
    const result = await db.execute(`DELETE FROM login_keys WHERE id = ${keyId} AND user_id = ${userId}`);
    const rowCount = (result as unknown as { rowCount?: number }).rowCount ?? 0;
    if (rowCount === 0) {
      return NextResponse.json({ error: '密钥不存在或无权删除' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除登录密钥失败:', error);
    return NextResponse.json({ error: '删除登录密钥失败' }, { status: 500 });
  }
}
