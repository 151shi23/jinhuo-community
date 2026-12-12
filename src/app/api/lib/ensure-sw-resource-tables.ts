/**
 * 软件资源下载模块 - 数据表初始化（幂等 + 存在性自愈）
 *
 * 表：
 * - sw_resources        资源主表
 * - sw_resource_versions 版本表
 * - sw_download_logs    下载日志表
 *
 * 设计说明（吸取 activation 迁移教训）：
 * - 全部 DDL 使用 IF NOT EXISTS，天然幂等
 * - ensure 每次调用先做核心表存在性快速校验（进程内 10s 防抖），表缺失自动重建
 * - 无破坏性迁移（无 DROP），并发下 PostgreSQL DDL 自身安全，无需全局行锁
 */

let ensureInFlight: Promise<void> | null = null;
let lastVerifiedAt = 0;
const VERIFY_INTERVAL_MS = 10_000;

const CORE_TABLES = ['sw_resources', 'sw_resource_versions', 'sw_download_logs'];

export async function ensureSwResourceTables(): Promise<void> {
  if (ensureInFlight) return ensureInFlight;
  // 10 秒内已验证过核心表存在，直接跳过
  if (lastVerifiedAt > 0 && Date.now() - lastVerifiedAt < VERIFY_INTERVAL_MS) {
    return;
  }
  ensureInFlight = doEnsure().finally(() => { ensureInFlight = null; });
  return ensureInFlight;
}

interface MiniDb {
  execute(sql: string): Promise<unknown>;
}

async function verifyCoreTables(db: MiniDb): Promise<boolean> {
  try {
    const list = CORE_TABLES.map((t) => `'${t}'`).join(', ');
    const result = await db.execute(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN (${list})`
    );
    const rows = toMiniRows<{ table_name: string }>(result);
    return rows.length >= CORE_TABLES.length;
  } catch {
    return false;
  }
}

function toMiniRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === 'object' && Array.isArray((result as { rows?: unknown }).rows)) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

async function doEnsure(): Promise<void> {
  const { getDb } = await import('@/lib/db');
  const db = await getDb();

  // 快速路径：核心表齐全则直接标记完成
  if (await verifyCoreTables(db as unknown as MiniDb)) {
    lastVerifiedAt = Date.now();
    return;
  }

  const ddl = [
    `CREATE TABLE IF NOT EXISTS sw_resources (
      id SERIAL PRIMARY KEY,
      slug VARCHAR(64) NOT NULL UNIQUE,
      name VARCHAR(128) NOT NULL,
      category VARCHAR(32) NOT NULL DEFAULT 'software-pack',
      description TEXT NOT NULL DEFAULT '',
      icon_file_key VARCHAR(255),
      require_feature VARCHAR(64),
      status VARCHAR(16) NOT NULL DEFAULT 'active',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS sw_resource_versions (
      id SERIAL PRIMARY KEY,
      resource_id INTEGER NOT NULL,
      version_name VARCHAR(32) NOT NULL,
      version_code INTEGER NOT NULL,
      file_key VARCHAR(255) NOT NULL,
      file_name VARCHAR(255) NOT NULL,
      file_size_bytes BIGINT NOT NULL DEFAULT 0,
      file_sha256 CHAR(64) NOT NULL,
      content_type VARCHAR(128) NOT NULL DEFAULT 'application/octet-stream',
      changelog TEXT NOT NULL DEFAULT '',
      min_app_version VARCHAR(32) NOT NULL DEFAULT '',
      force_update BOOLEAN NOT NULL DEFAULT FALSE,
      download_count INTEGER NOT NULL DEFAULT 0,
      status VARCHAR(16) NOT NULL DEFAULT 'published',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT uq_sw_version UNIQUE (resource_id, version_code)
    )`,
    `CREATE TABLE IF NOT EXISTS sw_download_logs (
      id SERIAL PRIMARY KEY,
      resource_id INTEGER NOT NULL,
      version_id INTEGER NOT NULL,
      app_id VARCHAR(64),
      user_id INTEGER,
      version_code INTEGER,
      ip VARCHAR(64),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE INDEX IF NOT EXISTS idx_sw_versions_resource ON sw_resource_versions(resource_id, version_code DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_sw_versions_status ON sw_resource_versions(resource_id, status)`,
    `CREATE INDEX IF NOT EXISTS idx_sw_dl_logs_res ON sw_download_logs(resource_id, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_sw_resources_category ON sw_resources(category, status, sort_order)`,
  ];

  for (const sql of ddl) {
    await db.execute(sql);
  }
  lastVerifiedAt = Date.now();
}
