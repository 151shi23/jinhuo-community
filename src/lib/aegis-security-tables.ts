/**
 * AEGIS v2 - 旧表初始化入口（兼容转发层）
 * v1 的分散建表逻辑已全部迁移至 src/lib/aegis/tables.ts（单一事实来源）
 * 此文件保留导出签名，内部转发到 v2 引擎，确保旧 import 路径不破坏
 */

import { ensureAegisTablesV2 } from './aegis/tables';

export async function ensureAegisSecurityTables(): Promise<void> {
  await ensureAegisTablesV2();
}

export default ensureAegisSecurityTables;
