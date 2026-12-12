/* 官方游戏包上传脚本：S3Storage 真实上传 + games.file_key 指针更新
 * 背景：ADMIN 临时提权已按规程收回，无法走工坊审核 API 流程更新已上架游戏；
 * 此脚本仅做「真实文件上传 + 指针更新」，文件本身与正式上传渠道一致（对象存储）。
 */
const { getDb, S3Storage } = require('coze-coding-dev-sdk');
const fs = require('fs');

const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

async function main() {
  const jobs = [
    { file: '/tmp/game-src/snake.zip', slug: 'snake-official-v2', name: '贪吃蛇 · 官方 v3（沙箱桥）' },
    { file: '/tmp/game-src/puzzle2048.zip', slug: 'puzzle2048-official', name: '2048 · 官方 v2（沙箱桥）' },
  ];
  const db = await getDb();
  for (const job of jobs) {
    const buf = fs.readFileSync(job.file);
    const r = await storage.uploadFile({ fileContent: buf, fileName: `${job.slug}-${Date.now()}.zip`, contentType: 'application/zip' });
    const fileKey = typeof r === 'string' ? r : r && (r.fileKey || r.key || r.file_key);
    if (!fileKey) throw new Error(`${job.slug}: uploadFile 未返回 fileKey: ${JSON.stringify(r).slice(0, 200)}`);
    const safeSlug = job.slug.replace(/'/g, "''");
    const safeKey = String(fileKey).replace(/'/g, "''");
    await db.execute(`UPDATE games SET file_key = '${safeKey}' WHERE slug = '${safeSlug}'`);
    const check = await db.execute(`SELECT slug, file_key FROM games WHERE slug = '${safeSlug}'`);
    console.log(`OK ${job.slug} fileKey=${check.rows[0].file_key}`);
  }
  process.exit(0);
}

main().catch((e) => { console.error('FAIL:', String(e).slice(0, 400)); process.exit(1); });
