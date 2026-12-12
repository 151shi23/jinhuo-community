const { getDb, S3Storage } = require('coze-coding-dev-sdk');
const fs = require('fs');
const storage = new S3Storage({ endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL, accessKey: '', secretKey: '', bucketName: process.env.COZE_BUCKET_NAME, region: 'cn-beijing' });
const sqlStr = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const sqlNum = (n) => { const v = Number(n); if (!Number.isFinite(v)) throw new Error('bad number'); return String(Math.floor(v)); };
async function main() {
  const FILE = '/tmp/jiling-run-v120.zip';
  const buf = fs.readFileSync(FILE);
  const r = await storage.uploadFile({ fileContent: buf, fileName: `games/packages/jiling-run-${Date.now()}_v120.zip`, contentType: 'application/zip' });
  const fileKey = typeof r === 'string' ? r : r && (r.fileKey || r.key || r.file_key);
  if (!fileKey) throw new Error('uploadFile 未返回 fileKey: ' + JSON.stringify(r).slice(0, 200));
  console.log('S3 fileKey:', fileKey, '| size:', buf.length);
  const db = await getDb();
  await db.execute(`UPDATE games SET file_key = ${sqlStr(fileKey)}, file_size = ${sqlNum(buf.length)}, version = 'v1.2.0' WHERE slug = 'jiling-run'`);
  await db.execute(`UPDATE game_versions SET status='archived' WHERE game_id = (SELECT id FROM games WHERE slug='jiling-run') AND status='live'`);
  await db.execute(`INSERT INTO game_versions (game_id, version, file_key, file_size, status, scan_verdict, uploaded_by, created_at) SELECT id, 'v1.2.0', ${sqlStr(fileKey)}, ${sqlNum(buf.length)}, 'live', 'passed', 0, NOW() FROM games WHERE slug = 'jiling-run'`);
  const check = await db.execute(`SELECT id, slug, version, file_size FROM games WHERE slug = 'jiling-run'`);
  const live = await db.execute(`SELECT version, file_key, status FROM game_versions WHERE game_id = (SELECT id FROM games WHERE slug='jiling-run') AND status='live'`);
  console.log('DB games:', JSON.stringify(check.rows[0]));
  console.log('DB live:', JSON.stringify(live.rows[0]));
}
main().then(() => process.exit(0)).catch((e) => { console.error('FATAL', e.message); process.exit(1); });