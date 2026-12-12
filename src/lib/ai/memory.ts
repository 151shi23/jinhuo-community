/**
 * AI 记忆系统
 * - 上下文记忆：保存用户对话历史
 * - 长期记忆：用户上传的文档知识库
 */

import { getDb } from 'coze-coding-dev-sdk';

// ============ 数据库表初始化 ============
export async function ensureMemoryTables(): Promise<void> {
  const db = await getDb();

  // 对话历史表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS ai_conversations (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      conversation_id VARCHAR(64) NOT NULL UNIQUE,
      title VARCHAR(200),
      model VARCHAR(32) DEFAULT 'gpt5.5',
      enabled_skills TEXT[] DEFAULT '{}',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 对话消息表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS ai_messages (
      id SERIAL PRIMARY KEY,
      conversation_id VARCHAR(64) NOT NULL,
      user_id INTEGER NOT NULL,
      role VARCHAR(20) NOT NULL,
      content TEXT NOT NULL,
      tool_calls JSONB,
      model VARCHAR(32),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 用户布局偏好表（AI修改的页面设置）
  await db.execute(`
    CREATE TABLE IF NOT EXISTS ai_layout_preferences (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      element_id VARCHAR(64) NOT NULL,
      action VARCHAR(32) NOT NULL,
      scope VARCHAR(16) NOT NULL DEFAULT 'permanent',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, element_id)
    )
  `);

  // 用户文档知识库表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS ai_documents (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      filename VARCHAR(255) NOT NULL,
      content TEXT NOT NULL,
      file_type VARCHAR(50),
      file_size INTEGER,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建索引
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON ai_messages(conversation_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_ai_messages_user ON ai_messages(user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON ai_conversations(user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_ai_documents_user ON ai_documents(user_id)`);
}

// ============ 对话历史 ============
export interface ConversationMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  tool_calls?: unknown;
}

export async function getConversationHistory(
  userId: number,
  conversationId: string,
  limit: number = 20
): Promise<ConversationMessage[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT role, content, tool_calls FROM ai_messages 
     WHERE conversation_id = '${conversationId}' AND user_id = ${userId}
     ORDER BY created_at DESC LIMIT ${limit}`
  );

  if (!result.rows?.length) return [];

  // 反序返回（按时间正序）
  return result.rows.reverse().map((r: Record<string, unknown>) => ({
    role: r.role as ConversationMessage['role'],
    content: r.content as string,
    tool_calls: r.tool_calls || undefined,
  }));
}

export async function saveMessage(
  userId: number,
  conversationId: string,
  role: string,
  content: string,
  toolCalls?: unknown
): Promise<void> {
  const db = await getDb();
  const safeContent = content.replace(/'/g, "''");
  const toolCallsJson = toolCalls ? `'${JSON.stringify(toolCalls).replace(/'/g, "''")}'` : 'NULL';

  await db.execute(
    `INSERT INTO ai_messages (conversation_id, user_id, role, content, tool_calls) 
     VALUES ('${conversationId}', ${userId}, '${role}', '${safeContent}', ${toolCallsJson})`
  );

  // 更新对话的更新时间
  await db.execute(
    `UPDATE ai_conversations SET updated_at = CURRENT_TIMESTAMP WHERE conversation_id = '${conversationId}'`
  );
}

export async function createConversation(
  userId: number,
  conversationId: string,
  title?: string
): Promise<void> {
  const db = await getDb();
  const safeTitle = title ? `'${title.replace(/'/g, "''")}'` : 'NULL';

  await db.execute(
    `INSERT INTO ai_conversations (user_id, conversation_id, title) 
     VALUES (${userId}, '${conversationId}', ${safeTitle})
     ON CONFLICT (conversation_id) DO NOTHING`
  );
}

export async function getUserConversations(
  userId: number,
  limit: number = 20
): Promise<Array<{ id: string; title: string; updatedAt: string }>> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT conversation_id, title, updated_at FROM ai_conversations 
     WHERE user_id = ${userId}
     ORDER BY updated_at DESC LIMIT ${limit}`
  );

  return (result.rows || []).map((r: Record<string, unknown>) => ({
    id: r.conversation_id as string,
    title: (r.title as string) || '新对话',
    updatedAt: r.updated_at as string,
  }));
}

export async function deleteConversation(
  userId: number,
  conversationId: string
): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM ai_messages WHERE conversation_id = '${conversationId}' AND user_id = ${userId}`);
  await db.execute(`DELETE FROM ai_conversations WHERE conversation_id = '${conversationId}' AND user_id = ${userId}`);
}

// ============ 文档知识库 ============
export interface UserDocument {
  id: number;
  filename: string;
  content: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
}

export async function getUserDocuments(userId: number): Promise<UserDocument[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT id, filename, content, file_type, file_size, created_at FROM ai_documents 
     WHERE user_id = ${userId}
     ORDER BY created_at DESC LIMIT 8`
  );

  return (result.rows || []).map((r: Record<string, unknown>) => ({
    id: r.id as number,
    filename: r.filename as string,
    content: r.content as string,
    fileType: (r.file_type as string) || 'text',
    fileSize: (r.file_size as number) || 0,
    createdAt: r.created_at as string,
  }));
}

export async function uploadDocument(
  userId: number,
  filename: string,
  content: string,
  fileType: string = 'text',
  fileSize: number = 0
): Promise<{ success: boolean; error?: string; docId?: number }> {
  const db = await getDb();

  // 检查文档数量限制
  const countResult = await db.execute(
    `SELECT COUNT(*) as count FROM ai_documents WHERE user_id = ${userId}`
  );
  const count = Number(countResult.rows?.[0]?.count) || 0;
  if (count >= 8) {
    return { success: false, error: '最多只能上传8个文档，请先删除一些旧文档' };
  }

  // 检查内容大小限制（最大50KB）
  if (content.length > 50000) {
    return { success: false, error: '文档内容过大，请上传小于50KB的文档' };
  }

  const safeFilename = filename.replace(/'/g, "''");
  const safeContent = content.replace(/'/g, "''");

  const result = await db.execute(
    `INSERT INTO ai_documents (user_id, filename, content, file_type, file_size) 
     VALUES (${userId}, '${safeFilename}', '${safeContent}', '${fileType}', ${fileSize})
     RETURNING id`
  );

  return { success: true, docId: result.rows?.[0]?.id as number };
}

export async function deleteDocument(userId: number, docId: number): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM ai_documents WHERE id = ${docId} AND user_id = ${userId}`);
}

export async function getKnowledgeBaseContext(userId: number, maxChars: number = 3000): Promise<string> {
  const docs = await getUserDocuments(userId);
  if (!docs.length) return '';

  let context = '\n\n## 用户知识库文档\n以下是用户上传的参考文档，请在回答时参考这些内容：\n';
  let totalChars = 0;

  for (const doc of docs) {
    const docSection = `\n### ${doc.filename}\n${doc.content.slice(0, 1000)}${doc.content.length > 1000 ? '...(已截断)' : ''}\n`;
    if (totalChars + docSection.length > maxChars) break;
    context += docSection;
    totalChars += docSection.length;
  }

  return context;
}
