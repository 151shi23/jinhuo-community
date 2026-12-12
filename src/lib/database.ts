import { getDb } from 'coze-coding-dev-sdk';

/**
 * 获取数据库实例
 * 包装 coze-coding-dev-sdk 的 getDb，提供统一的数据库访问接口
 */
export async function getDatabase() {
  return await getDb();
}
