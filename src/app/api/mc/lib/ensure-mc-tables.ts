import { getDb } from '@/lib/db';

/**
 * MC 联动系统独立表初始化
 * 
 * 核心设计：
 * - bind_token (mb_xxx): 一次性绑定码，绑定成功后自动清除，不会泄露 API Key
 * - mc_token   (mc_xxx): 持久化 API Key，绑定成功后返回给模组保存，用于后续所有 API 调用
 * 
 * 绑定流程：
 * 1. 论坛用户点击「生成绑定码」→ 生成 bind_token + mc_token，返回 bind_token 给用户
 * 2. 用户在游戏内输入 /ember bind mb_xxx
 * 3. 模组调用 POST /api/mc/bind { bind_code, mc_uuid, mc_username }
 * 4. 服务端验证 bind_token，写入 mc_uuid/mc_username，清除 bind_token，返回 mc_token (API Key)
 * 5. 模组保存 API Key，后续请求用 X-MC-Token 请求头携带
 */

let mcTablesEnsured = false;

export async function ensureMcTables() {
  if (mcTablesEnsured) return;

  const db = await getDb();

  try {
    // ========== mc_bindings ==========
    const bindingsCheck = await db.execute(
      `SELECT table_name FROM information_schema.tables WHERE table_name = 'mc_bindings'`
    );

    if (bindingsCheck.rows.length === 0) {
      console.log('[MC] 创建 mc_bindings 表...');
      await db.execute(`
        CREATE TABLE mc_bindings (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          mc_uuid VARCHAR(36),
          mc_username VARCHAR(16),
          bind_token VARCHAR(64),
          mc_token VARCHAR(64) NOT NULL UNIQUE,
          is_active INTEGER DEFAULT 1,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          last_used_at TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_mc_bindings_user ON mc_bindings(user_id)`);
      await db.execute(`CREATE INDEX idx_mc_bindings_token ON mc_bindings(mc_token)`);
      await db.execute(`CREATE INDEX idx_mc_bindings_bind ON mc_bindings(bind_token)`);
      console.log('[MC] mc_bindings 表创建完成');
    } else {
      console.log('[MC] mc_bindings 表已存在，检查 schema...');
      // 修复旧 schema
      await fixBindingsSchema(db);
    }

    // ========== mc_tasks ==========
    const tasksCheck = await db.execute(
      `SELECT table_name FROM information_schema.tables WHERE table_name = 'mc_tasks'`
    );
    if (tasksCheck.rows.length === 0) {
      console.log('[MC] 创建 mc_tasks 表...');
      await db.execute(`
        CREATE TABLE mc_tasks (
          id SERIAL PRIMARY KEY,
          mod_id VARCHAR(100) NOT NULL,
          task_key VARCHAR(100) NOT NULL,
          title VARCHAR(100) NOT NULL,
          description TEXT,
          task_type VARCHAR(20) NOT NULL DEFAULT 'custom',
          target_type VARCHAR(100),
          target_count INTEGER DEFAULT 1,
          reward_fire_coins INTEGER DEFAULT 0,
          reward_points INTEGER DEFAULT 0,
          reward_badge VARCHAR(50),
          icon VARCHAR(20) DEFAULT 'custom',
          is_active INTEGER DEFAULT 1,
          is_repeatable INTEGER DEFAULT 0,
          max_completions INTEGER DEFAULT 1,
          metadata TEXT,
          created_by INTEGER,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(mod_id, task_key)
        )
      `);
      await db.execute(`CREATE INDEX idx_mc_tasks_mod ON mc_tasks(mod_id)`);
      console.log('[MC] mc_tasks 表创建完成');
    }

    // ========== mc_player_progress ==========
    const progressCheck = await db.execute(
      `SELECT table_name FROM information_schema.tables WHERE table_name = 'mc_player_progress'`
    );
    if (progressCheck.rows.length === 0) {
      console.log('[MC] 创建 mc_player_progress 表...');
      await db.execute(`
        CREATE TABLE mc_player_progress (
          id SERIAL PRIMARY KEY,
          binding_id INTEGER NOT NULL,
          task_id INTEGER NOT NULL,
          current_count INTEGER DEFAULT 0,
          is_completed INTEGER DEFAULT 0,
          completed_at TIMESTAMP,
          is_claimed INTEGER DEFAULT 0,
          claimed_at TIMESTAMP,
          completion_data TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(binding_id, task_id)
        )
      `);
      await db.execute(`CREATE INDEX idx_mc_progress_bind ON mc_player_progress(binding_id)`);
      await db.execute(`CREATE INDEX idx_mc_progress_task ON mc_player_progress(task_id)`);
      console.log('[MC] mc_player_progress 表创建完成');
    }

    mcTablesEnsured = true;
    console.log('[MC] 所有表初始化完成');
  } catch (error) {
    console.error('[MC] 表初始化失败:', error);
  }
}

/**
 * 修复旧版 mc_bindings 表 schema
 */
async function fixBindingsSchema(db: any) {
  const fixes: string[] = [];

  // 获取现有列
  const cols = await db.execute(`
    SELECT column_name, is_nullable FROM information_schema.columns 
    WHERE table_name = 'mc_bindings'
  `);
  const colNames = cols.rows.map((r: any) => r.column_name);

  // 1. bind_token 列（新设计需要）
  if (!colNames.includes('bind_token')) {
    fixes.push('ADD COLUMN bind_token VARCHAR(64)');
  }

  // 2. mc_token 列
  if (!colNames.includes('mc_token')) {
    fixes.push('ADD COLUMN mc_token VARCHAR(64)');
  }

  // 3. mc_uuid 改为可空
  const mcUuidCol = cols.rows.find((r: any) => r.column_name === 'mc_uuid');
  if (mcUuidCol && mcUuidCol.is_nullable === 'NO') {
    fixes.push('ALTER COLUMN mc_uuid DROP NOT NULL');
  }

  // 执行修复
  if (fixes.length > 0) {
    for (const fix of fixes) {
      try {
        console.log(`[MC] 修复 mc_bindings: ${fix}`);
        if (fix.startsWith('ADD COLUMN')) {
          await db.execute(`ALTER TABLE mc_bindings ${fix}`);
        } else if (fix.startsWith('ALTER COLUMN')) {
          await db.execute(`ALTER TABLE mc_bindings ${fix}`);
        }
      } catch (e) {
        console.error(`[MC] 修复失败 (${fix}):`, e);
      }
    }
  }

  // 创建索引（如果不存在）
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_mc_bindings_bind ON mc_bindings(bind_token)`);
  } catch (e) { /* ignore */ }

  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_mc_bindings_token ON mc_bindings(mc_token)`);
  } catch (e) { /* ignore */ }

  // 删除可能导致问题的 UNIQUE(mc_uuid) 约束
  try {
    const constraints = await db.execute(`
      SELECT conname FROM pg_constraint 
      WHERE conrelid = 'mc_bindings'::regclass AND contype = 'u'
    `);
    for (const row of constraints.rows) {
      if (row.conname && row.conname.includes('mc_uuid')) {
        console.log('[MC] 删除 mc_uuid UNIQUE 约束:', row.conname);
        await db.execute(`ALTER TABLE mc_bindings DROP CONSTRAINT ${row.conname}`);
      }
    }
  } catch (e) { /* ignore */ }

  // 删除旧版不需要的列（mod_id, mod_version, server_ip）
  for (const col of ['mod_id', 'mod_version', 'server_ip']) {
    if (colNames.includes(col)) {
      try {
        await db.execute(`ALTER TABLE mc_bindings DROP COLUMN IF EXISTS ${col}`);
        console.log(`[MC] 删除旧列: ${col}`);
      } catch (e) { /* ignore */ }
    }
  }

  console.log('[MC] schema 修复完成');
}
