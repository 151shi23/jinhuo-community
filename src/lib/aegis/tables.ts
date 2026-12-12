/**
 * AEGIS v2 - 表库重建（单一事实来源）
 * 全新重建策略：检测到迁移标记缺失时 DROP 全部 v1 旧表，创建 v2 新表 + 种子数据。
 * 迁移完成后写入 aegis_config.migration_v2_done 标记，后续启动幂等跳过。
 */

import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { AEGIS_FEATURES } from './feature-registry';

/** v1 旧表清单（全部 DROP；注意：aegis_config/aegis_user_profiles/aegis_blacklist/aegis_rate_limits 与 v2 同名，
 *  DROP 会连带删掉迁移标记所在表导致无限重建 + 并发踩踏，故一律移出 DROP 清单） */
const LEGACY_V1_TABLES = [
  'user_feature_restrictions',
  'aegis_learning_data',
  'aegis_behavior_patterns',
  'aegis_model_history',
  'aegis_security_events',
  'aegis_ip_bans',
  'aegis_user_risk_cache',
  'aegis_ddos_logs',
  'aegis_whitelist',
  'aegis_false_positives',
  'aegis_gang_detections',
];

export const MIGRATION_FLAG_KEY = 'migration_v2_done';
export const AEGIS_SCHEMA_VERSION = '2.0.0';

/** 检查迁移标记（aegis_config 需先单独确保存在） */
async function checkMigrationDone(): Promise<boolean> {
  const db = await getDb();
  try {
    // 用 information_schema 探测 v2 schema（value 列），v1 残留表无该列
    const cols = toRows(
      await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'aegis_config' AND column_name = 'value'
      `)
    );
    if (cols.length === 0) return false;
    const rows = toRows(
      await db.execute(`SELECT value FROM aegis_config WHERE key = '${MIGRATION_FLAG_KEY}'`)
    );
    return rows.length > 0;
  } catch {
    return false;
  }
}

/** DROP 全部 v1 旧表 */
async function dropLegacyTables(): Promise<string[]> {
  const db = await getDb();
  const dropped: string[] = [];
  for (const table of LEGACY_V1_TABLES) {
    try {
      await db.execute(`DROP TABLE IF EXISTS ${table} CASCADE;`);
      dropped.push(table);
    } catch (e) {
      console.warn(`[AEGIS v2] DROP ${table} 失败（忽略）:`, String(e).slice(0, 120));
    }
  }
  return dropped;
}

/** 创建 v2 全部新表与索引 */
async function createV2Tables(): Promise<void> {
  const db = await getDb();

  // 1. 处罚记录表（核心）
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_punishments (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      punishment_type VARCHAR(20) NOT NULL DEFAULT 'restrict',
      feature_key VARCHAR(40) NOT NULL DEFAULT '*',
      reason TEXT NOT NULL,
      source VARCHAR(20) NOT NULL DEFAULT 'manual',
      rule_code VARCHAR(60),
      confidence DECIMAL(5,4),
      risk_level VARCHAR(20) NOT NULL DEFAULT 'low',
      started_at TIMESTAMP NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMP,
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      revoked_at TIMESTAMP,
      revoked_by INTEGER,
      created_by INTEGER,
      notified BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS aegis_punishments_user_feat_idx ON aegis_punishments(user_id, feature_key, status);`);
  await db.execute(`CREATE INDEX IF NOT EXISTS aegis_punishments_status_expiry_idx ON aegis_punishments(status, expires_at);`);
  await db.execute(`CREATE INDEX IF NOT EXISTS aegis_punishments_created_idx ON aegis_punishments(created_at);`);

  // 2. 功能注册表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_feature_registry (
      id SERIAL PRIMARY KEY,
      feature_key VARCHAR(40) NOT NULL UNIQUE,
      name VARCHAR(60) NOT NULL,
      description TEXT,
      category VARCHAR(30) NOT NULL DEFAULT 'content',
      api_patterns JSONB,
      enabled BOOLEAN DEFAULT TRUE,
      sort_order INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // 3. 风险事件表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_events (
      id SERIAL PRIMARY KEY,
      event_type VARCHAR(50) NOT NULL,
      rule_code VARCHAR(60),
      user_id INTEGER,
      ip VARCHAR(64),
      risk_level VARCHAR(20) NOT NULL DEFAULT 'low',
      confidence DECIMAL(5,4),
      title VARCHAR(200) NOT NULL,
      payload JSONB,
      disposition VARCHAR(30) NOT NULL DEFAULT 'logged',
      punishment_id INTEGER,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS aegis_events_created_idx ON aegis_events(created_at);`);
  await db.execute(`CREATE INDEX IF NOT EXISTS aegis_events_user_idx ON aegis_events(user_id);`);
  await db.execute(`CREATE INDEX IF NOT EXISTS aegis_events_level_idx ON aegis_events(risk_level);`);

  // 4. 用户风险画像表（v1 残留 schema 时强制重建）
  const profCols = toRows(
    await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'aegis_user_profiles' AND column_name = 'last_decay_at'
    `)
  );
  if (profCols.length === 0) {
    await db.execute(`DROP TABLE IF EXISTS aegis_user_profiles`);
    await db.execute(`
      CREATE TABLE aegis_user_profiles (
        user_id INTEGER PRIMARY KEY,
        risk_score INTEGER NOT NULL DEFAULT 0,
        reputation_score INTEGER NOT NULL DEFAULT 50,
        stats JSONB,
        last_decay_at DATE,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
  }
  await db.execute(`
    CREATE INDEX IF NOT EXISTS aegis_profiles_risk_idx ON aegis_user_profiles(risk_score);
  `);

  // 5. 黑白名单（合并表，v1 残留 schema 时强制重建：三列联合探测，缺一即重建）
  const blCols = toRows(
    await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'aegis_blacklist'
        AND column_name IN ('target_type', 'target_value', 'list_type')
    `)
  );
  if (blCols.length < 3) {
    await db.execute(`DROP TABLE IF EXISTS aegis_blacklist`);
    await db.execute(`
      CREATE TABLE aegis_blacklist (
        id SERIAL PRIMARY KEY,
        list_type VARCHAR(20) NOT NULL DEFAULT 'blacklist',
        target_type VARCHAR(20) NOT NULL DEFAULT 'user',
        target_value VARCHAR(200) NOT NULL,
        scope VARCHAR(40) NOT NULL DEFAULT 'all',
  is_permanent BOOLEAN DEFAULT FALSE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_by INTEGER,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
  }
  await db.execute(`
    CREATE INDEX IF NOT EXISTS aegis_blacklist_target_idx ON aegis_blacklist(list_type, target_type, target_value);
  `);

  // 6. 速率限制表（v1 残留 schema 时强制重建）
  const rlCols = toRows(
    await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'aegis_rate_limits' AND column_name = 'bucket_key'
    `)
  );
  if (rlCols.length === 0) {
    await db.execute(`DROP TABLE IF EXISTS aegis_rate_limits`);
    await db.execute(`
      CREATE TABLE aegis_rate_limits (
        bucket_key VARCHAR(200) PRIMARY KEY,
        window_start TIMESTAMP NOT NULL,
        count INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);
  }

  // 7. 配置表（v1 残留 schema 时强制重建）
  const cfgCols = toRows(
    await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'aegis_config' AND column_name = 'value'
    `)
  );
  if (cfgCols.length === 0) {
    await db.execute(`DROP TABLE IF EXISTS aegis_config`);
    await db.execute(`
      CREATE TABLE aegis_config (
        key VARCHAR(100) PRIMARY KEY,
        value JSONB NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
  }

  // 8. 管理员审计日志表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_audit_logs (
      id SERIAL PRIMARY KEY,
      admin_id INTEGER,
      action VARCHAR(60) NOT NULL,
      target_type VARCHAR(40),
      target_value VARCHAR(200),
      detail JSONB,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await db.execute(`
    CREATE INDEX IF NOT EXISTS aegis_audit_created_idx ON aegis_audit_logs(created_at);
  `);
}

/** 写入功能注册表种子数据（20 项） */
async function seedFeatureRegistry(): Promise<void> {
  const db = await getDb();
  for (const f of AEGIS_FEATURES) {
    const patterns = JSON.stringify(f.apiPatterns).replace(/'/g, "''");
    const desc = f.description.replace(/'/g, "''");
    await db.execute(`
      INSERT INTO aegis_feature_registry (feature_key, name, description, category, api_patterns, sort_order)
      VALUES ('${f.key}', '${f.name}', '${desc}', '${f.category}', '${patterns}'::jsonb, ${f.sortOrder})
      ON CONFLICT (feature_key) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        category = EXCLUDED.category,
        api_patterns = EXCLUDED.api_patterns,
        sort_order = EXCLUDED.sort_order;
    `);
  }
}

/** 默认系统配置 */
export const DEFAULT_AEGIS_CONFIG: Record<string, unknown> = {
  auto_punish_enabled: true,
  auto_punish_durations_hours: { low: 1, medium: 6, high: 24, critical: 168 },
  confidence_threshold: 0.8,
  risk_score_daily_decay: 2,
  contribution_bonus_enabled: true,
  contribution_bonus_score: 1,
  new_user_grace_days: 3,
  notify_on_punish: true,
  review_queue_enabled: true,
};

async function seedConfig(): Promise<void> {
  const db = await getDb();
  for (const [key, value] of Object.entries(DEFAULT_AEGIS_CONFIG)) {
    const json = JSON.stringify(value).replace(/'/g, "''");
    await db.execute(`
      INSERT INTO aegis_config (key, value)
      VALUES ('${key}', '${json}'::jsonb)
      ON CONFLICT (key) DO NOTHING;
    `);
  }
}

async function writeMigrationFlag(): Promise<void> {
  const db = await getDb();
  await db.execute(`
    INSERT INTO aegis_config (key, value)
    VALUES ('${MIGRATION_FLAG_KEY}', '${JSON.stringify({
      version: AEGIS_SCHEMA_VERSION,
      migrated_at: new Date().toISOString(),
    })}'::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
  `);
}

export interface AegisTableInitResult {
  migrated: boolean;
  dropped?: string[];
  error?: string;
}

/** 进程级互斥：并发请求共享同一次重建（防止多请求同时 DROP/CREATE 互相踩踏） */
let ensureInFlight: Promise<AegisTableInitResult> | null = null;

/**
 * 幂等补列：覆盖"标记已写但表结构落后于最新代码"的历史版本差异（每次进程生命周期执行一次）
 */
let patchDone = false;
async function ensurePatchColumns(): Promise<void> {
  if (patchDone) return;
  const db = await getDb();
  try {
    await db.execute(`ALTER TABLE aegis_blacklist ADD COLUMN IF NOT EXISTS is_permanent BOOLEAN DEFAULT FALSE`);
    await db.execute(`ALTER TABLE aegis_user_profiles ADD COLUMN IF NOT EXISTS last_decay_at DATE`);
    await db.execute(`ALTER TABLE aegis_events ADD COLUMN IF NOT EXISTS rule_code VARCHAR(60)`);
    await db.execute(`ALTER TABLE aegis_config ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()`);
    await db.execute(`ALTER TABLE aegis_audit_logs ADD COLUMN IF NOT EXISTS detail JSONB`);
    await db.execute(`ALTER TABLE aegis_audit_logs ADD COLUMN IF NOT EXISTS target_value VARCHAR(200)`);
    await db.execute(`ALTER TABLE aegis_config ADD COLUMN IF NOT EXISTS value JSONB`);
    patchDone = true;
  } catch (err) {
    console.error('[AEGIS v2] 补列失败:', err);
  }
}

/**
 * 确保表库处于 v2 状态（幂等；仅在首次发现 v1 时执行破坏性重建）
 */
export function ensureAegisTablesV2(): Promise<AegisTableInitResult> {
  if (ensureInFlight) return ensureInFlight;
  ensureInFlight = doEnsureAegisTablesV2()
    .then(async (result) => {
      // 无论是否触发重建，都执行轻量补列（自愈历史版本缺列）
      await ensurePatchColumns();
      return result;
    })
    .finally(() => {
      ensureInFlight = null;
    });
  return ensureInFlight;
}

async function doEnsureAegisTablesV2(): Promise<AegisTableInitResult> {
  try {
    const done = await checkMigrationDone();
    if (done) return { migrated: false };

    const db = await getDb();
    // 跨进程跨连接互斥：Next dev 存在多 worker，同时迁移会互相 DROP/CREATE 踩踏。
    // advisory lock 绑定池内连接（unlock 会打到另一连接导致锁泄漏），因此改用全局行锁表：
    // INSERT 抢锁（ON CONFLICT DO NOTHING），超过 2 分钟的锁视为进程崩溃残留自动清理。
    await db.execute(`CREATE TABLE IF NOT EXISTS aegis_mig_lock (id INT PRIMARY KEY, locked_at TIMESTAMP NOT NULL DEFAULT NOW())`);
    await db.execute(`DELETE FROM aegis_mig_lock WHERE locked_at < NOW() - INTERVAL '2 minutes'`);
    const lockRows = toRows(await db.execute(`INSERT INTO aegis_mig_lock (id) VALUES (1) ON CONFLICT (id) DO NOTHING RETURNING id`));
    if (lockRows.length === 0) {
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        if (await checkMigrationDone()) return { migrated: false };
      }
      return { migrated: false, error: 'aegis migration in progress by another worker' };
    }

    try {
      // 双重检查：锁等待期间其他 worker 可能已完成
      if (await checkMigrationDone()) return { migrated: false };

      console.log('[AEGIS v2] 检测到 v1 表库，开始全新重建...');
      const dropped = await dropLegacyTables();
      await createV2Tables();
      await seedFeatureRegistry();
      await seedConfig();
      await writeMigrationFlag();
      console.log(`[AEGIS v2] 重建完成，DROP ${dropped.length} 张旧表，v2 表 + 种子数据就绪`);
      return { migrated: true, dropped };
    } finally {
      // 无论成败都释放行锁（失败时 ensureInFlight 已置空，下次请求可重试）
      await db.execute(`DELETE FROM aegis_mig_lock WHERE id = 1`).catch(() => {});
    }
  } catch (error) {
    console.error('[AEGIS v2] 表库重建失败:', error);
    return { migrated: false, error: String(error) };
  }
}

/** 供启动初始化链调用的兼容入口 */
export async function initAegisTables() {
  const r = await ensureAegisTablesV2();
  return { success: !r.error, ...r };
}
