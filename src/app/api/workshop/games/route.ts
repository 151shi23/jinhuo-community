/**
 * 游戏工坊 - 我的作品 / 提交上架（含安检流水线 v2）
 * GET  /api/workshop/games          我的作品列表（登录）
 * POST /api/workshop/games          提交上架（FormData: file=zip + 游戏资料）
 *   - 登录 + AEGIS game_publish 门禁
 *   - zip 安检（解压炸弹防护/文件数/入口/白名单/路径穿越/危险代码/manifest 校验）
 *   - 三档结论：passed/warning → pending_review 进人工审核队列；rejected → 进不了队列，作者可见原因
 *   - 版本管理：同 slug 新版本自动走安检与审核，版本记录写入 game_versions
 *   - 上传包只落对象存储私有路径（games/packages/**），禁止公开目录
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../lib/ensure-tables';
import { authenticateUser, Validator } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import {
  scanGameZip,
  GAME_MAX_ZIP_BYTES,
  type GameScanReport,
} from '@/lib/games/security-scan';
import { isGameCategory, generateGameSlug, isValidGameSlug } from '@/lib/games/constants';

const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }
    await ensureGamesTables();

    const { searchParams } = new URL(request.url);
    const status = (searchParams.get('status') || '').trim();
    const statusCond = status
      ? `AND status = '${status.replace(/'/g, "''")}'`
      : `AND status != 'offline'`;

    const list = toRows(await db.execute(`
      SELECT id, slug, name, description, category, cover_url, version, status,
             review_note, price_coins, play_count, like_count, file_size,
             created_at, updated_at, published_at
      FROM games
      WHERE developer_id = ${auth.user.id} ${statusCond}
      ORDER BY updated_at DESC
      LIMIT 100
    `));

    return NextResponse.json({ success: true, data: { list } });
  } catch (error) {
    console.error('[Workshop] 我的作品查询失败:', error);
    return NextResponse.json({ error: '获取我的作品失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }
    const userId = auth.user.id;

    // AEGIS 游戏上架处罚检查
    const denied = await guardFeature(userId, 'game_publish');
    if (denied) return denied;

    await ensureGamesTables();

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const name = String(formData.get('name') || '').trim();
    const description = String(formData.get('description') || '').trim();
    const category = String(formData.get('category') || 'casual').trim();
    const coverUrl = String(formData.get('coverUrl') || '').trim();
    const version = String(formData.get('version') || '1.0.0').trim().slice(0, 20);
    const customSlug = String(formData.get('slug') || '').trim().toLowerCase();

    // 资料校验
    if (!Validator.isNonEmptyString(name) || !Validator.isValidLength(name, 1, 60)) {
      return NextResponse.json({ error: '游戏名称需为 1-60 字' }, { status: 400 });
    }
    if (description.length > 2000) {
      return NextResponse.json({ error: '游戏简介不能超过 2000 字' }, { status: 400 });
    }
    if (!isGameCategory(category)) {
      return NextResponse.json({ error: '无效的游戏分类' }, { status: 400 });
    }
    if (customSlug && !isValidGameSlug(customSlug)) {
      return NextResponse.json({ error: '游戏地址需为 3-40 位小写字母/数字/连字符' }, { status: 400 });
    }
    if (coverUrl && !/^https?:\/\//.test(coverUrl)) {
      return NextResponse.json({ error: '封面必须为有效的图片链接' }, { status: 400 });
    }

    // zip 文件校验
    if (!file) {
      return NextResponse.json({ error: '请上传游戏 zip 包' }, { status: 400 });
    }
    if (!file.name.toLowerCase().endsWith('.zip')) {
      return NextResponse.json({ error: '仅支持 .zip 格式的游戏包' }, { status: 400 });
    }
    if (file.size > GAME_MAX_ZIP_BYTES) {
      return NextResponse.json({ error: '游戏包大小不能超过 50MB' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // 服务端完整安检扫描（前端校验只作体验优化，不算数）
    const report: GameScanReport = await scanGameZip(buffer);

    // slug 归属判定：customSlug 命中且是本人作品 → 走「新版本提交」；
    // 命中他人作品 → 拒绝；未命中/未填 → 走「新游戏上架」
    let slug = customSlug || generateGameSlug();
    let existingGame: { id: number; slug: string } | null = null;
    for (let i = 0; i < 3; i++) {
      const dup = toRows<{ id: number; developer_id: number }>(await db.execute(`
        SELECT id, developer_id FROM games WHERE slug = '${slug.replace(/'/g, "''")}' LIMIT 1
      `));
      if (dup.length === 0) {
        existingGame = null;
        break;
      }
      if (customSlug) {
        if (dup[0].developer_id !== userId) {
          return NextResponse.json({ error: '该游戏地址已被占用，请换一个' }, { status: 403 });
        }
        existingGame = { id: dup[0].id, slug };
        break;
      }
      slug = generateGameSlug();
    }

    // 版本查重：同游戏同版本号不允许重复提交
    if (existingGame) {
      const dupVer = toRows(await db.execute(`
        SELECT id FROM game_versions
        WHERE game_id = ${existingGame.id} AND version = '${version.replace(/'/g, "''")}'
        LIMIT 1
      `));
      if (dupVer.length > 0) {
        return NextResponse.json(
          { error: `版本 ${version} 已提交过，请递增版本号后重新上传` },
          { status: 400 },
        );
      }
    }

    // 上传对象存储（私有路径，仅可经接口读取；包体不落公开目录）
    const rand = Math.random().toString(36).slice(2, 8);
    const fileName = `games/packages/${userId}/${Date.now()}_${rand}.zip`;
    const fileKey = await storage.uploadFile({
      fileContent: buffer,
      fileName,
      contentType: 'application/zip',
    });

    const safeName = Validator.sqlString(name);
    const safeDesc = Validator.sqlString(Validator.sanitizeString(description));
    const safeCover = Validator.sqlString(coverUrl);
    const safeVersion = Validator.sqlString(version);
    const safeDevName = Validator.sqlString(auth.user.username || '');
    const reportJson = `'${JSON.stringify(report).replace(/'/g, "''")}'::jsonb`;

    // 三档分流：安检拒绝 → 进不了人工审核队列（作者可见原因）；通过/警告 → 待审
    const rejected = !report.passed;
    const verdict = report.verdict;
    let gameId: number;
    let gameStatus: string;
    let notice: string;

    if (existingGame && rejected) {
      // 老游戏新版本被拒：只记录版本，不影响线上版本
      gameId = existingGame.id;
      gameStatus = 'online';
      await db.execute(`
        INSERT INTO game_versions (game_id, version, file_key, file_size, scan_verdict, scan_report, status, uploaded_by)
        VALUES (${gameId}, ${safeVersion}, '${fileKey.replace(/'/g, "''")}', ${file.size},
                'rejected', ${reportJson}, 'rejected', ${userId})
      `);
      notice = '新版本被安全检测拒绝，未进入审核队列';
      await db.execute(`
        INSERT INTO notifications (user_id, type, content, is_read, created_at)
        VALUES (${userId}, 'system', '游戏《${name.replace(/'/g, "''")}》版本 ${version.replace(/'/g, "''")} 未通过安全检测（${verdict}）。请在工坊查看检测报告，修复后重新提交。', false, NOW())
      `);
    } else if (existingGame) {
      // 老游戏新版本通过安检：进审核队列，审核通过后原子替换线上版本
      gameId = existingGame.id;
      gameStatus = 'online';
      await db.execute(`
        INSERT INTO game_versions (game_id, version, file_key, file_size, scan_verdict, scan_report, status, uploaded_by)
        VALUES (${gameId}, ${safeVersion}, '${fileKey.replace(/'/g, "''")}', ${file.size},
                '${verdict}', ${reportJson}, 'pending_review', ${userId})
      `);
      notice = verdict === 'warning'
        ? '新版本已提交，安检存在警告项，等待审核'
        : '新版本已提交，等待审核';
      await db.execute(`
        INSERT INTO notifications (user_id, type, content, is_read, created_at)
        VALUES (${userId}, 'system', '游戏《${name.replace(/'/g, "''")}》新版本 ${version.replace(/'/g, "''")} 已通过安全检测（${verdict}），进入人工审核队列。', false, NOW())
      `);
    } else if (rejected) {
      // 新游戏首次上传即被拒：建 games 行（status=rejected，不进审核队列），作者列表可见原因
      const inserted = toRows<{ id: number }>(await db.execute(`
        INSERT INTO games (slug, name, description, category, cover_url, game_type, file_key, file_size,
                           scan_report, version, status, developer_id, developer_name)
        VALUES (
          '${slug.replace(/'/g, "''")}',
          ${safeName},
          ${safeDesc},
          '${category}',
          ${safeCover},
          'html5',
          '${fileKey.replace(/'/g, "''")}',
          ${file.size},
          ${reportJson},
          ${safeVersion},
          'rejected',
          ${userId},
          ${safeDevName}
        )
        RETURNING id
      `));
      gameId = inserted[0].id;
      gameStatus = 'rejected';
      await db.execute(`
        INSERT INTO game_versions (game_id, version, file_key, file_size, scan_verdict, scan_report, status, uploaded_by)
        VALUES (${gameId}, ${safeVersion}, '${fileKey.replace(/'/g, "''")}', ${file.size},
                'rejected', ${reportJson}, 'rejected', ${userId})
      `);
      notice = '游戏包未通过安全检测，未进入审核队列';
      await db.execute(`
        INSERT INTO notifications (user_id, type, content, is_read, created_at)
        VALUES (${userId}, 'system', '游戏《${name.replace(/'/g, "''")}》未通过安全检测（${verdict}）。请在工坊查看检测报告，修复后重新提交。', false, NOW())
      `);
    } else {
      // 新游戏通过安检：待审核
      const inserted = toRows<{ id: number }>(await db.execute(`
        INSERT INTO games (slug, name, description, category, cover_url, game_type, file_key, file_size,
                           scan_report, version, status, developer_id, developer_name)
        VALUES (
          '${slug.replace(/'/g, "''")}',
          ${safeName},
          ${safeDesc},
          '${category}',
          ${safeCover},
          'html5',
          '${fileKey.replace(/'/g, "''")}',
          ${file.size},
          ${reportJson},
          ${safeVersion},
          'pending',
          ${userId},
          ${safeDevName}
        )
        RETURNING id
      `));
      gameId = inserted[0].id;
      gameStatus = 'pending';
      await db.execute(`
        INSERT INTO game_versions (game_id, version, file_key, file_size, scan_verdict, scan_report, status, uploaded_by)
        VALUES (${gameId}, ${safeVersion}, '${fileKey.replace(/'/g, "''")}', ${file.size},
                '${verdict}', ${reportJson}, 'pending_review', ${userId})
      `);
      notice = verdict === 'warning'
        ? '提交成功，安检存在警告项，等待审核'
        : '提交成功，等待审核';
      await db.execute(`
        INSERT INTO notifications (user_id, type, content, is_read, created_at)
        VALUES (${userId}, 'system', '游戏《${name.replace(/'/g, "''")}》已通过安全检测（${verdict}），进入人工审核队列。', false, NOW())
      `);
    }

    return NextResponse.json({
      success: true,
      data: {
        id: gameId,
        slug,
        version,
        scanVerdict: verdict,
        gameStatus,
        message: notice,
        scanReport: report,
      },
    });
  } catch (error) {
    console.error('[Workshop] 提交游戏上架失败:', error);
    return NextResponse.json({ error: '提交上架失败' }, { status: 500 });
  }
}
