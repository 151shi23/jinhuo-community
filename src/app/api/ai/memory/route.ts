export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { JWT } from '@/lib/security';
import {
  ensureMemoryTables,
  getUserConversations,
  getConversationHistory,
  deleteConversation,
  getUserDocuments,
  uploadDocument,
  deleteDocument,
} from '@/lib/ai/memory';

async function getUser(request: NextRequest): Promise<{ id: number; username: string } | null> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) return null;

  try {
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
    const payload = await JWT.verify(token);
    if (payload?.userId) {
      return { id: payload.userId as number, username: '' };
    }
  } catch {
    return null;
  }
  return null;
}

// GET: 获取对话列表或对话历史
export async function GET(request: NextRequest) {
  try {
    const user = await getUser(request);
    if (!user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    await ensureMemoryTables();

    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const conversationId = searchParams.get('conversationId');

    if (action === 'conversations') {
      const conversations = await getUserConversations(user.id);
      return NextResponse.json({ success: true, conversations });
    }

    if (action === 'history' && conversationId) {
      const history = await getConversationHistory(user.id, conversationId);
      return NextResponse.json({ success: true, history });
    }

    if (action === 'documents') {
      const documents = await getUserDocuments(user.id);
      return NextResponse.json({ success: true, documents });
    }

    return NextResponse.json({ error: '无效的操作' }, { status: 400 });
  } catch (error) {
    console.error('Memory GET error:', error);
    return NextResponse.json({ error: '获取数据失败' }, { status: 500 });
  }
}

// POST: 上传文档或删除对话/文档
export async function POST(request: NextRequest) {
  try {
    const user = await getUser(request);
    if (!user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    await ensureMemoryTables();

    const body = await request.json();
    const action = body.action as string;

    if (action === 'upload-document') {
      const { filename, content, fileType, fileSize } = body;
      if (!filename || !content) {
        return NextResponse.json({ error: '文件名和内容不能为空' }, { status: 400 });
      }
      const result = await uploadDocument(user.id, filename, content, fileType || 'text', fileSize || content.length);
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json({ success: true, docId: result.docId });
    }

    if (action === 'delete-document') {
      const { docId } = body;
      if (!docId) {
        return NextResponse.json({ error: '文档ID不能为空' }, { status: 400 });
      }
      await deleteDocument(user.id, docId);
      return NextResponse.json({ success: true });
    }

    if (action === 'delete-conversation') {
      const { conversationId } = body;
      if (!conversationId) {
        return NextResponse.json({ error: '对话ID不能为空' }, { status: 400 });
      }
      await deleteConversation(user.id, conversationId);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: '无效的操作' }, { status: 400 });
  } catch (error) {
    console.error('Memory POST error:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
