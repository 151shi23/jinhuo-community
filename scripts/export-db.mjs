#!/usr/bin/env node
/**
 * 数据库全量导出脚本
 * 用法: node scripts/export-db.mjs [输出目录]
 *
 * 连接信息从运行中 server.js 进程的 /proc/<pid>/environ 提取 PGDATABASE_URL
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const outDir = process.argv[2] || path.join(process.cwd(), 'db-export');

// 1. 定位运行中 server 进程并提取 PGDATABASE_URL
function getDbUrl() {
  if (process.env.PGDATABASE_URL) return process.env.PGDATABASE_URL;
  // 找监听 5000 端口的进程
  let pid = '';
  try {
    const ss = execSync("ss -lptn 'sport = :5000' 2>/dev/null | grep -oP 'pid=\\K[0-9]+' | head -1", {
      encoding: 'utf8',
    }).trim();
    pid = ss;
  } catch {
    // ignore
  }
  if (!pid) {
    // 退而求其次，找 node server.js 进程
    try {
      pid = execSync("pgrep -f 'node server.js' | head -1", { encoding: 'utf8' }).trim();
    } catch {
      // ignore
    }
  }
  if (!pid) throw new Error('未找到运行中的 server 进程，无法提取 PGDATABASE_URL');
  const environ = readFileSync(`/proc/${pid}/environ`, 'utf8');
  const match = environ.split('\0').find((kv) => kv.startsWith('PGDATABASE_URL='));
  if (!match) throw new Error(`进程 ${pid} 的 environ 中没有 PGDATABASE_URL`);
  return match.slice('PGDATABASE_URL='.length);
}

const dbUrl = getDbUrl();
console.log(`[export] 使用数据库连接，输出目录: ${outDir}`);

const { default: pg } = await import('pg');
const client = new pg.Client({ connectionString: dbUrl });
await client.connect();

// 2. 列出所有 public 表
const { rows: tables } = await client.query(`
  SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
`);

mkdirSync(outDir, { recursive: true });

const summary = [];
let totalRows = 0;

for (const { tablename } of tables) {
  try {
    // 列信息
    const { rows: cols } = await client.query(
      `SELECT column_name, data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position`,
      [tablename]
    );
    const { rows } = await client.query(`SELECT * FROM "${tablename}"`);
    const filePath = path.join(outDir, `${tablename}.json`);
    writeFileSync(
      filePath,
      JSON.stringify({ table: tablename, columns: cols, rowCount: rows.length, rows }, null, 2),
      'utf8'
    );
    totalRows += rows.length;
    summary.push({ table: tablename, rows: rows.length });
    if (rows.length > 0) console.log(`  ✓ ${tablename}: ${rows.length} 行`);
  } catch (e) {
    console.error(`  ✗ ${tablename}: ${e.message}`);
  }
}

// 3. schema DDL 导出
try {
  const { rows: ddlRows } = await client.query(`
    SELECT
      'CREATE TABLE IF NOT EXISTS ' || quote_ident(c.relname) || ' (' ||
      string_agg(
        quote_ident(a.attname) || ' ' || format_type(a.atttypid, a.atttypmod) ||
        CASE WHEN a.attnotnull THEN ' NOT NULL' ELSE '' END ||
        CASE WHEN ad.adbin IS NOT NULL THEN ' DEFAULT ' || pg_get_expr(ad.adbin, ad.adrelid) ELSE '' END,
        ', ' ORDER BY a.attnum
      ) || ');' AS ddl
    FROM pg_class c
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef ad ON ad.adrelid = c.oid AND ad.adnum = a.attnum
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r' AND n.nspname = 'public'
    GROUP BY c.relname
    ORDER BY c.relname
  `);
  writeFileSync(
    path.join(outDir, '_schema.sql'),
    ddlRows.map((r) => r.ddl).join('\n\n') + '\n',
    'utf8'
  );
  console.log(`  ✓ _schema.sql 已生成`);
} catch (e) {
  console.error(`  ✗ schema DDL 导出失败: ${e.message}`);
}

// 4. 汇总
writeFileSync(
  path.join(outDir, '_summary.json'),
  JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      tableCount: summary.length,
      totalRows,
      tables: summary,
    },
    null,
    2
  ),
  'utf8'
);

console.log(`\n[export] 完成: ${summary.length} 张表，共 ${totalRows} 行 → ${outDir}`);
await client.end();
