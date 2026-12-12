import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/security';

// 确保兑换码表存在
async function ensureTable(db: any) {
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS redeem_codes (
        id SERIAL PRIMARY KEY,
        code VARCHAR(64) UNIQUE NOT NULL,
        type VARCHAR(32) NOT NULL CHECK (type IN ('coins', 'theme', 'contribution_points')),
        amount INTEGER NOT NULL,
        max_uses INTEGER NOT NULL DEFAULT 1,
        used_count INTEGER NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT true,
        expires_at TIMESTAMP,
        created_by INTEGER NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        description TEXT,
        theme_id INTEGER,
        metadata JSONB DEFAULT '{}'
      )
    `);
  } catch {
    // 表已存在，忽略
  }
}

/** 生成随机兑换码 */
function generateCode(prefix: string = 'TH'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = prefix + '-';
  for (let i = 0; i < 4; i++) {
    let seg = '';
    for (let j = 0; j < 4; j++) {
      seg += chars[Math.floor(Math.random() * chars.length)];
    }
    code += seg + (i < 3 ? '-' : '');
  }
  return code;
}

/**
 * POST /api/admin/themes/redeem-codes
 * 批量生成主题兑换码
 */
export async function POST(request: NextRequest) {
  const db = await getDb();
  const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
  if (adminCheck.error || !adminCheck.user) {
    return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 401 });
  }

  try {
    await ensureTable(db);

    const body = await request.json();
    const { themeId, count = 5, expiryDays = 30 } = body;

    if (!themeId || isNaN(parseInt(String(themeId)))) {
      return NextResponse.json({ error: '无效的主题ID' }, { status: 400 });
    }

    const safeThemeId = parseInt(String(themeId));
    const safeCount = Math.min(Math.max(parseInt(String(count)) || 5, 1), 100);
    const safeExpiryDays = Math.min(Math.max(parseInt(String(expiryDays)) || 30, 1), 365);

    // 验证主题存在
    const themeCheck = await db.execute(`SELECT id, name, price FROM themes WHERE id = ${safeThemeId}`);
    if (!themeCheck.rows?.length) {
      return NextResponse.json({ error: '主题不存在' }, { status: 404 });
    }

    const theme = themeCheck.rows[0] as any;
    const themeName = String(theme.name || '');
    const themePrice = parseInt(String(theme.price)) || 0;
    const expiresAt = new Date(Date.now() + safeExpiryDays * 86400000).toISOString();

    const codes: string[] = [];
    const errors: string[] = [];

    for (let i = 0; i < safeCount; i++) {
      const code = generateCode('TH');
      try {
        await db.execute(`
          INSERT INTO redeem_codes (code, type, amount, max_uses, expires_at, description, created_by, theme_id)
          VALUES ('${code}', 'theme', ${themePrice}, 1, '${expiresAt}', '主题「${themeName.replace(/'/g, "''")}」兑换码', ${adminCheck.user.id}, ${safeThemeId})
        `);
        codes.push(code);
      } catch {
        errors.push(code);
      }
    }

    return NextResponse.json({
      success: true,
      codes,
      total: codes.length,
      failed: errors.length,
      theme: { id: theme.id, name: theme.name },
      expiresAt,
    });
  } catch (error) {
    console.error('生成主题兑换码失败:', error);
    return NextResponse.json({ error: '生成主题兑换码失败' }, { status: 500 });
  }
}
