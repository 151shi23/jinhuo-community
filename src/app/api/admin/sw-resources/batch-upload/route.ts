export const dynamic = 'force-dynamic';

/**
 * 管理端 - 批量智能上传（文件包模型）
 *
 * POST /api/admin/sw-resources/batch-upload  (multipart/form-data)
 *   files: File[]（1~50 个）
 *   slug: 可选，指定归入的资源标识（该标识下追加/替换文件；不存在则自动创建该标识）
 *   category: 可选，强制指定分类；缺省按扩展名自动归类
 *
 * 规则：
 *   - 按扩展名自动分类（ttf/otf→font、png/jpg/webp/gif→sticker、mp4/mov/webm→transition…）
 *   - 未指定 slug：文件名推导 slug（font-xxx），新文件自动建资源；slug 已存在则归入该资源
 *   - 归入资源时：同名文件 = 替换（保留序号与下载量）；不同名 = 追加为包内新文件
 *   - App 端按 slug 一次拉取该标识下全部文件的直链
 *
 * 鉴权：requireAdmin（ADMIN_EMAILS 白名单）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { requireAdmin } from '@/lib/security';
import { ensureSwResourceTables } from '@/app/api/lib/ensure-sw-resource-tables';
import {
  asciiSafeName,
  getSwStorage,
  isAllowedFileExt,
  sanitizeFileName,
  sha256OfBuffer,
} from '@/lib/sw-resources';
import {
  baseNameOf,
  contentTypeFromFileName,
  guessCategoryFromFileName,
  slugFromFileName,
} from '@/lib/sw-resources/batch';
import type { SwCategory } from '@/lib/sw-resources';

const FORM_MAX_BYTES = 100 * 1024 * 1024; // 单文件 ≤100MB
const MAX_FILES = 50;

interface BatchResult {
  file: string;
  action: 'created' | 'added' | 'replaced' | 'failed';
  slug: string;
  category: string;
  version_code: number;
  size_bytes: number;
  error: string | null;
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(await getDb(), request.headers.get('authorization'));
  if (auth.error || !auth.user) {
    return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
  }

  try {
    await ensureSwResourceTables();
    const db = await getDb();
    const storage = getSwStorage();

    if (!(request.headers.get('content-type') || '').includes('multipart/form-data')) {
      return NextResponse.json({ error: '请通过 multipart 表单上传（files 字段，可一次多选）' }, { status: 400 });
    }
    const form = await request.formData();
    const files = form.getAll('files').filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return NextResponse.json({ error: '请选择要上传的文件' }, { status: 400 });
    }
    if (files.length > MAX_FILES) {
      return NextResponse.json({ error: `单次最多 ${MAX_FILES} 个文件` }, { status: 400 });
    }
    const overrideCat = form.get('category');
    const forcedCategory = typeof overrideCat === 'string' && overrideCat ? overrideCat : null;
    // 可选：指定归入的资源标识（包内追加/替换）
    const slugRaw = form.get('slug');
    const targetSlug =
      typeof slugRaw === 'string' && /^[a-z0-9][a-z0-9_-]{1,63}$/.test(slugRaw.trim().toLowerCase())
        ? slugRaw.trim().toLowerCase()
        : '';

    // 指定归入时提前定位/创建资源
    let targetResourceId = 0;
    if (targetSlug) {
      const dup = toRows<{ id: number }>(
        await db.execute(`SELECT id FROM sw_resources WHERE slug = '${targetSlug.replace(/'/g, "''")}'`)
      );
      if (dup.length > 0) {
        targetResourceId = dup[0].id;
      } else {
        const cat = (forcedCategory || guessCategoryFromFileName(files[0]?.name || '') || 'other') as SwCategory;
        const inserted = toRows<{ id: number }>(await db.execute(`
          INSERT INTO sw_resources (slug, name, category, description, sort_order)
          VALUES ('${targetSlug.replace(/'/g, "''")}', '${targetSlug.replace(/'/g, "''")}', '${cat}',
                  '批量导入（指定标识）', 100)
          RETURNING id
        `));
        if (!inserted[0]?.id) {
          return NextResponse.json({ error: '创建资源标识失败' }, { status: 500 });
        }
        targetResourceId = inserted[0].id;
      }
    }

    const results: BatchResult[] = [];

    for (const file of files) {
      const fileName = sanitizeFileName(file.name);
      const item: BatchResult = {
        file: fileName,
        action: 'created',
        slug: '',
        category: '',
        version_code: 0,
        size_bytes: 0,
        error: null,
      };
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        if (buffer.length === 0) throw new Error('文件内容为空');
        if (buffer.length > FORM_MAX_BYTES) throw new Error('单文件不能超过 100MB');
        if (!isAllowedFileExt(fileName)) {
          const dot = fileName.lastIndexOf('.');
          throw new Error(`不支持的文件类型: ${dot >= 0 ? fileName.slice(dot) : '(无扩展名)'}`);
        }

        const category: SwCategory = (forcedCategory || guessCategoryFromFileName(fileName)) as SwCategory;
        item.category = category;
        const displayName = baseNameOf(fileName).slice(0, 128) || fileName;

        // 定位资源：指定 slug → 归入；否则按文件名推导（新则建）
        let resourceId: number;
        let resSlug: string;
        if (targetSlug) {
          resourceId = targetResourceId;
          resSlug = targetSlug;
          item.action = 'added';
        } else {
          const slug = slugFromFileName(fileName, category);
          const dup = toRows<{ id: number; slug: string }>(
            await db.execute(`SELECT id, slug FROM sw_resources WHERE slug = '${slug.replace(/'/g, "''")}'`)
          );
          if (dup.length > 0) {
            resourceId = dup[0].id;
            resSlug = dup[0].slug;
            item.action = 'added';
          } else {
            const inserted = toRows<{ id: number }>(await db.execute(`
              INSERT INTO sw_resources (slug, name, category, description, sort_order)
              VALUES ('${slug.replace(/'/g, "''")}', '${displayName.replace(/'/g, "''")}', '${category}',
                      '批量导入（自动归类）', 100)
              RETURNING id
            `));
            resourceId = inserted[0]?.id || 0;
            resSlug = slug;
            if (!resourceId) throw new Error('创建资源失败');
            item.action = 'created';
          }
        }
        item.slug = resSlug;

        // 同名文件 → 替换（保留序号与下载量）；否则追加（序号 = 当前最大+1）
        const nameSafe = fileName.replace(/'/g, "''");
        const dupFile = toRows<{ id: number; version_code: number }>(
          await db.execute(
            `SELECT id, version_code FROM sw_resource_versions WHERE resource_id = ${resourceId} AND file_name = '${nameSafe}' LIMIT 1`
          )
        );
        let versionCode: number;
        let isReplace = false;
        if (dupFile.length > 0) {
          versionCode = dupFile[0].version_code;
          isReplace = true;
        } else {
          const maxRows = toRows<{ m: string }>(
            await db.execute(
              `SELECT COALESCE(MAX(version_code), 0)::text AS m FROM sw_resource_versions WHERE resource_id = ${resourceId}`
            )
          );
          versionCode = parseInt(maxRows[0]?.m || '0', 10) + 1;
        }

        // 上传对象存储（uploadFile 返回值才是真实 file_key）
        const sha256 = sha256OfBuffer(buffer);
        const objectKey = `sw-resources/${resSlug}/f${versionCode}/${asciiSafeName(fileName)}`;
        const contentType = contentTypeFromFileName(fileName, file.type);
        const fileKey = await storage.uploadFile({
          fileContent: buffer,
          fileName: objectKey,
          contentType,
        });
        if (!fileKey) throw new Error('对象存储上传失败');

        const fkSafe = fileKey.replace(/'/g, "''");
        const ctSafe = contentType.replace(/'/g, "''").slice(0, 128);
        const shaSafe = sha256.replace(/'/g, "''");

        if (isReplace) {
          const updated = toRows<{ id: number }>(await db.execute(`
            UPDATE sw_resource_versions
            SET file_key = '${fkSafe}', file_size_bytes = ${buffer.length}, file_sha256 = '${shaSafe}',
                content_type = '${ctSafe}', status = 'published'
            WHERE id = ${dupFile[0].id}
            RETURNING id
          `));
          if (!updated[0]?.id) throw new Error('文件替换失败');
          item.action = 'replaced';
        } else {
          const inserted = toRows<{ id: number }>(await db.execute(`
            INSERT INTO sw_resource_versions
              (resource_id, version_name, version_code, file_key, file_name, file_size_bytes, file_sha256, content_type, changelog)
            VALUES
              (${resourceId}, 'v${versionCode}', ${versionCode}, '${fkSafe}',
               '${nameSafe}', ${buffer.length}, '${shaSafe}', '${ctSafe}', '批量导入')
            RETURNING id
          `));
          if (!inserted[0]?.id) throw new Error('文件记录写入失败');
        }

        item.version_code = versionCode;
        item.size_bytes = buffer.length;
      } catch (e) {
        item.action = 'failed';
        item.error = e instanceof Error ? e.message : '未知错误';
      }
      results.push(item);
    }

    const created = results.filter((r) => r.action === 'created').length;
    const added = results.filter((r) => r.action === 'added').length;
    const replaced = results.filter((r) => r.action === 'replaced').length;
    const failed = results.filter((r) => r.action === 'failed').length;

    return NextResponse.json({
      success: true,
      data: { total: files.length, created, added, replaced, failed, results },
    });
  } catch (error) {
    console.error('批量上传失败:', error);
    return NextResponse.json({ error: '批量上传失败' }, { status: 500 });
  }
}
