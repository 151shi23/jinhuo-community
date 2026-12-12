import { getDb } from 'coze-coding-dev-sdk';

/**
 * 创建通知
 */
export async function createNotification(
  userId: number,
  type: 'like' | 'comment' | 'moderation' | 'tip',
  content: string,
  postId?: number
) {
  try {
    const db = await getDb();

    // 检查通知表是否存在
    const checkTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'notifications'
      );
    `);

    const tableExists = checkTable?.rows?.[0]?.exists;

    if (!tableExists) {
      console.log('notifications 表不存在，跳过创建通知');
      return;
    }

    // 创建通知
    await db.execute(
      `INSERT INTO notifications (user_id, type, content, post_id, is_read)
       VALUES (${userId}, '${type}', '${content.replace(/'/g, "''")}', ${postId || 'NULL'}, false)`
    );

    console.log('通知创建成功');
  } catch (error) {
    console.error('创建通知失败:', error);
  }
}
