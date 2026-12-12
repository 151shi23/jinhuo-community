import { getDb } from 'coze-coding-dev-sdk';

/**
 * 检查用户是否被封禁
 * @param userId 用户ID
 * @returns 如果用户被封禁，返回 { banned: true, reason: string }，否则返回 { banned: false }
 */
export async function checkUserBanStatus(userId: number): Promise<{ banned: boolean; reason?: string }> {
  try {
    const db = await getDb();
    const result = await db.execute(
      `SELECT ban_status, ban_reason FROM users WHERE id = ${userId}`
    );
    
    if (result.rows.length === 0) {
      return { banned: false };
    }
    
    const user = result.rows[0] as any;
    
    if (user.ban_status === 'banned') {
      return {
        banned: true,
        reason: user.ban_reason || '账号已被封禁'
      };
    }
    
    return { banned: false };
  } catch (error) {
    console.error('检查用户封禁状态失败:', error);
    return { banned: false };
  }
}

/**
 * 检查用户是否有权限执行操作
 * 用于在API中快速验证
 */
export async function validateUserAction(
  userId: number,
  action: string = '执行操作'
): Promise<{ allowed: boolean; error?: string; status?: number }> {
  const banCheck = await checkUserBanStatus(userId);
  
  if (banCheck.banned) {
    return {
      allowed: false,
      error: `无法${action}：${banCheck.reason}`,
      status: 403
    };
  }
  
  return { allowed: true };
}
