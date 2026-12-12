import { getDb as getCozeDb } from 'coze-coding-dev-sdk';

/**
 * 获取数据库实例
 * 统一的数据库访问接口
 */
export async function getDb() {
  return await getCozeDb();
}
