export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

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
 * GET /api/admin/redeem-codes/[id]
 * 获取兑换码详情
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const db = await getDb();
    const { id } = await params;
    
    // 首次调用时确保表存在
    if (!tablesInitialized) {
      await ensureTablesExist(db);
      tablesInitialized = true;
    }
    
    const codeId = parseInt(id);

    // 查询兑换码详情
    const codeResult = await db.execute(`
      SELECT
        rc.*,
        creator.username as creator_name
      FROM redeem_codes rc
      LEFT JOIN users creator ON rc.created_by = creator.id
      WHERE rc.id = ${codeId}
    `);

    if (codeResult.rows.length === 0) {
      return NextResponse.json(
        { error: '兑换码不存在' },
        { status: 404 }
      );
    }

    const code = codeResult.rows[0];

    // 查询使用记录
    const recordsResult = await db.execute(`
      SELECT
        rr.*,
        u.username as username
      FROM redeem_records rr
      LEFT JOIN users u ON rr.user_id = u.id
      WHERE rr.code_id = ${codeId}
      ORDER BY rr.redeemed_at DESC
      LIMIT 50
    `);

    return NextResponse.json({
      success: true,
      data: {
        ...code,
        records: recordsResult.rows,
      },
    });
  } catch (error) {
    console.error('获取兑换码详情失败:', error);
    return NextResponse.json(
      { error: '获取兑换码详情失败' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/redeem-codes/[id]
 * 更新兑换码
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const db = await getDb();
    const { id } = await params;
    const codeId = parseInt(id);
    const body = await request.json();

    const {
      amount,
      maxUses,
      is_active,
      expiresAt,
      description,
      themeId,
    } = body;

    // 检查兑换码是否存在
    const existingCheck = await db.execute(`
      SELECT id FROM redeem_codes WHERE id = ${codeId}
    `);

    if (existingCheck.rows.length === 0) {
      return NextResponse.json(
        { error: '兑换码不存在' },
        { status: 404 }
      );
    }

    // 构造更新语句
    const updates: string[] = [];
    if (amount !== undefined) updates.push(`amount = ${amount}`);
    if (maxUses !== undefined) updates.push(`max_uses = ${maxUses}`);
    if (is_active !== undefined) updates.push(`is_active = ${is_active}`);
    if (expiresAt !== undefined) {
      updates.push(`expires_at = ${expiresAt ? `'${expiresAt}'` : 'NULL'}`);
    }
    if (description !== undefined) updates.push(`description = '${description.replace(/'/g, "''")}'`);
    if (themeId !== undefined) updates.push(`theme_id = ${themeId || 'NULL'}`);

    if (updates.length === 0) {
      return NextResponse.json(
        { error: '没有提供要更新的字段' },
        { status: 400 }
      );
    }

    const updateResult = await db.execute(`
      UPDATE redeem_codes
      SET ${updates.join(', ')}
      WHERE id = ${codeId}
      RETURNING *
    `);

    return NextResponse.json({
      success: true,
      data: updateResult.rows[0],
      message: '兑换码更新成功',
    });
  } catch (error) {
    console.error('更新兑换码失败:', error);
    return NextResponse.json(
      { error: '更新兑换码失败' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/redeem-codes/[id]
 * 删除兑换码
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const db = await getDb();
    const { id } = await params;
    const codeId = parseInt(id);

    // 检查兑换码是否存在
    const existingCheck = await db.execute(`
      SELECT id FROM redeem_codes WHERE id = ${codeId}
    `);

    if (existingCheck.rows.length === 0) {
      return NextResponse.json(
        { error: '兑换码不存在' },
        { status: 404 }
      );
    }

    // 删除兑换码（级联删除使用记录）
    await db.execute(`DELETE FROM redeem_codes WHERE id = ${codeId}`);

    return NextResponse.json({
      success: true,
      message: '兑换码删除成功',
    });
  } catch (error) {
    console.error('删除兑换码失败:', error);
    return NextResponse.json(
      { error: '删除兑换码失败' },
      { status: 500 }
    );
  }
}
