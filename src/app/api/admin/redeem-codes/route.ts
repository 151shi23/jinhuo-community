export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/security';

// 初始化兑换码表
async function ensureTablesExist(db: any) {
  try {
    // 创建兑换码表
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
    
    // 创建兑换记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS redeem_records (
        id SERIAL PRIMARY KEY,
        code_id INTEGER NOT NULL REFERENCES redeem_codes(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL,
        redeemed_at TIMESTAMP NOT NULL DEFAULT NOW(),
        reward_type VARCHAR(32) NOT NULL,
        reward_amount INTEGER NOT NULL,
        reward_details JSONB DEFAULT '{}'
      )
    `);
    
    // 创建索引
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_redeem_codes_code ON redeem_codes(code)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_redeem_records_code_id ON redeem_records(code_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_redeem_records_user_id ON redeem_records(user_id)`);
    
    // 插入示例兑换码
    await db.execute(`
      INSERT INTO redeem_codes (code, type, amount, max_uses, is_active, description, created_by)
      VALUES 
        ('WELCOME100', 'coins', 100, 100, true, '新手欢迎礼包', 1),
        ('PREMIUM50', 'coins', 50, 50, true, '高级会员专属', 1)
      ON CONFLICT (code) DO NOTHING
    `);
  } catch (error) {
    console.error('初始化兑换码表失败:', error);
  }
}

// 确保表存在（只执行一次）
let tablesInitialized = false;

/**
 * GET /api/admin/redeem-codes
 * 获取兑换码列表
 */
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();

    // 管理员权限验证
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) {
      return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 403 });
    }
    
    // 首次调用时确保表存在
    if (!tablesInitialized) {
      await ensureTablesExist(db);
      tablesInitialized = true;
    }
    
    const { searchParams } = new URL(request.url);

    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const type = searchParams.get('type');
    const status = searchParams.get('status');
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    const params: string[] = [];

    if (type) {
      whereClause += ` AND type = '${type}'`;
    }

    if (status === 'active') {
      whereClause += ' AND is_active = true';
    } else if (status === 'inactive') {
      whereClause += ' AND is_active = false';
    } else if (status === 'expired') {
      whereClause += ' AND expires_at < NOW()';
    }

    // 查询兑换码列表
    const codesResult = await db.execute(`
      SELECT
        rc.*,
        creator.username as creator_name
      FROM redeem_codes rc
      LEFT JOIN users creator ON rc.created_by = creator.id
      ${whereClause}
      ORDER BY rc.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 查询总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM redeem_codes rc ${whereClause}
    `);

    const total = parseInt(String(countResult.rows[0]?.total ?? 0));

    return NextResponse.json({
      success: true,
      data: {
        codes: codesResult.rows,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error('获取兑换码列表失败:', error);
    return NextResponse.json(
      { error: '获取兑换码列表失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/redeem-codes
 * 创建兑换码
 */
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();

    // 管理员权限验证
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) {
      return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 403 });
    }
    
    // 首次调用时确保表存在
    if (!tablesInitialized) {
      await ensureTablesExist(db);
      tablesInitialized = true;
    }
    
    const body = await request.json();

    const {
      code,
      type,
      amount,
      maxUses = 1,
      expiresAt,
      description = '',
      themeId,
    } = body;

    const createdBy = adminCheck.user.id;

    // 参数验证
    if (!code || !type || !amount) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 检查兑换码是否已存在
    const existingCheck = await db.execute(`
      SELECT id FROM redeem_codes WHERE code = '${code.replace(/'/g, "''")}'
    `);

    if (existingCheck.rows.length > 0) {
      return NextResponse.json(
        { error: '兑换码已存在' },
        { status: 400 }
      );
    }

    // 插入兑换码
    const insertResult = await db.execute(`
      INSERT INTO redeem_codes (
        code, type, amount, max_uses, expires_at,
        description, created_by, theme_id
      ) VALUES (
        '${code.replace(/'/g, "''")}',
        '${type}',
        ${amount},
        ${maxUses},
        ${expiresAt ? `'${expiresAt}'` : 'NULL'},
        '${description.replace(/'/g, "''")}',
        ${createdBy},
        ${themeId || 'NULL'}
      )
      RETURNING *
    `);

    return NextResponse.json({
      success: true,
      data: insertResult.rows[0],
      message: '兑换码创建成功',
    });
  } catch (error) {
    console.error('创建兑换码失败:', error);
    return NextResponse.json(
      { error: '创建兑换码失败' },
      { status: 500 }
    );
  }
}
