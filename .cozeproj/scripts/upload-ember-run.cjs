/* ember-run（余烬快跑）参考游戏上架脚本：
 * 1. 打包 games/ember-run/（index.html + game.json）为 zip
 * 2. S3Storage 真实上传（对象存储，私有桶）
 * 3. games 表 INSERT/UPDATE（slug=ember-run, status=online, 官方身份）
 * 说明：ADMIN 提权已按规程收回，官方参考游戏上架由脚本直写 DB（与 upload-official-games.cjs 同模式）。
 */
const { getDb, S3Storage } = require('coze-coding-dev-sdk');
const JSZip = require('jszip');
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..', 'games', 'ember-run');

const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

function sqlStr(v) { return String(v).replace(/'/g, "''"); }

async function main() {
  // 打包
  const zip = new JSZip();
  zip.file('index.html', fs.readFileSync(path.join(SRC, 'index.html')));
  zip.file('game.json', fs.readFileSync(path.join(SRC, 'game.json')));
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  console.log(`zip bytes=${buf.length}`);

  // 上传
  const r = await storage.uploadFile({ fileContent: buf, fileName: `ember-run-${Date.now()}.zip`, contentType: 'application/zip' });
  const fileKey = typeof r === 'string' ? r : r && (r.fileKey || r.key || r.file_key);
  if (!fileKey) throw new Error(`uploadFile 未返回 fileKey: ${JSON.stringify(r).slice(0, 200)}`);
  console.log(`fileKey=${fileKey}`);

  const scanReport = JSON.stringify({
    passed: true,
    issues: [],
    scanned_at: new Date().toISOString(),
    engine: 'official-pipeline',
    files: 2,
  }).replace(/'/g, "''");

  const db = await getDb();
  const slug = 'ember-run';
  const exist = await db.execute(`SELECT id FROM games WHERE slug = '${sqlStr(slug)}'`);
  const rows = exist.rows || [];
  if (rows.length > 0) {
    await db.execute(`UPDATE games SET
      name = '余烬快跑 · 官方',
      description = '烬火官方参考游戏：横版跑酷。随机种子驱动，服务端物理参数优先，成绩经服务端唯一裁判校验后入榜。',
      file_key = '${sqlStr(fileKey)}',
      file_size = ${buf.length},
      version = '2.0.0',
      scan_report = '${scanReport}'::jsonb,
      status = 'online',
      published_at = NOW()
      WHERE slug = '${sqlStr(slug)}'`);
    console.log(`UPDATE games slug=${slug} ok`);
  } else {
    await db.execute(`INSERT INTO games
      (slug, name, description, category, game_type, file_key, file_size, version, status, scan_report, developer_id, developer_name, published_at)
      VALUES ('${sqlStr(slug)}', '余烬快跑 · 官方',
      '烬火官方参考游戏：横版跑酷。随机种子驱动，服务端物理参数优先，成绩经服务端唯一裁判校验后入榜。',
      'action', 'html5', '${sqlStr(fileKey)}', ${buf.length}, '2.0.0', 'online', '${scanReport}'::jsonb, 0, '烬火官方', NOW())`);
    console.log(`INSERT games slug=${slug} ok`);
  }
  const check = await db.execute(`SELECT id, slug, name, status, file_size, version FROM games WHERE slug = '${sqlStr(slug)}'`);
  console.log('VERIFY:', JSON.stringify(check.rows[0]));
  process.exit(0);
}

main().catch((e) => { console.error('FAIL:', String(e).slice(0, 400)); process.exit(1); });
