export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { JWT, Validator } from '@/lib/security';

/**
 * 验证管理员权限
 * 优先使用 JWT token，其次使用 x-admin-email header（向后兼容）
 */
async function verifyAdmin(request: NextRequest): Promise<{ authorized: boolean; userId?: number; email?: string; error?: string }> {
  const authHeader = request.headers.get('authorization');
  
  // 首先尝试 JWT 认证
  const token = JWT.extractFromHeader(authHeader);
  if (token) {
    const payload = await JWT.verify(token);
    if (payload && payload.userId) {
      const db = await getDb();
      const safeUserId = Validator.parsePositiveInt(payload.userId);
      if (safeUserId > 0) {
        const result = await db.execute(
          `SELECT id, email FROM users WHERE id = ${safeUserId}`
        );
        if (result.rows.length > 0) {
          const user = result.rows[0] as any;
          if (ADMIN_EMAILS.includes(user.email)) {
            return { authorized: true, userId: user.id, email: user.email };
          }
        }
      }
    }
  }
  
  // 回退到 header 认证（向后兼容）
  const adminEmail = request.headers.get('x-admin-email');
  if (adminEmail && ADMIN_EMAILS.includes(adminEmail)) {
    return { authorized: true, email: adminEmail };
  }
  
  return { authorized: false, error: '未授权访问' };
}

export async function GET(request: NextRequest) {
  try {
    // 验证权限
    const auth = await verifyAdmin(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { error: auth.error },
        { status: 403 }
      );
    }

    await ensureAllTables();

    const db = await getDb();

    // 检查横幅表是否存在
    const checkTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'banners'
      );
    `);

    const tableExists = checkTableResult?.rows?.[0]?.exists;

    if (!tableExists) {
      return NextResponse.json({
        success: true,
        banners: [],
      });
    }

    // 获取所有横幅
    const result = await db.execute(
      `SELECT * FROM banners ORDER BY display_order ASC, created_at DESC`
    );

    const banners = (result?.rows || []).map((banner: any) => ({
      id: banner.id,
      title: banner.title,
      description: banner.description || '',
      imageUrl: banner.image_url,
      link: banner.link || '',
      isActive: banner.is_active,
      displayOrder: banner.display_order,
      createdAt: banner.created_at,
    }));

    return NextResponse.json({
      success: true,
      banners,
    });
  } catch (error) {
    console.error('获取横幅列表失败:', error);
    return NextResponse.json(
      { error: '获取横幅列表失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    const { title, description, imageUrl, link, isActive, displayOrder, adminId } = body;

    if (!adminId) {
      return NextResponse.json(
        { error: '缺少管理员ID' },
        { status: 400 }
      );
    }

    // 验证并清理 adminId
    if (!Validator.isPositiveInteger(adminId)) {
      return NextResponse.json(
        { error: '无效的管理员ID' },
        { status: 400 }
      );
    }
    const safeAdminId = Validator.parsePositiveInt(adminId);

    const db = await getDb();

    // 验证管理员身份
    const adminResult = await db.execute(
      `SELECT email FROM users WHERE id = ${safeAdminId}`
    );

    if (!adminResult || adminResult.rows.length === 0) {
      return NextResponse.json(
        { error: '管理员不存在' },
        { status: 404 }
      );
    }

    const adminEmail = adminResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(adminEmail)) {
      return NextResponse.json(
        { error: '无权操作' },
        { status: 403 }
      );
    }

    // 检查横幅表是否存在
    const checkTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'banners'
      );
    `);

    const tableExists = checkTableResult?.rows?.[0]?.exists;

    if (!tableExists) {
      // 创建横幅表
      await db.execute(`
        CREATE TABLE IF NOT EXISTS banners (
          id SERIAL PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          description TEXT,
          image_url TEXT NOT NULL,
          link TEXT,
          is_active BOOLEAN NOT NULL DEFAULT true,
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )
      `);
    }

    // 验证并清理输入
    const safeTitle = Validator.sqlString(title || '');
    const safeDesc = Validator.sqlString(description || '');
    const safeImageUrl = Validator.sqlString(imageUrl || '');
    const safeLink = Validator.sqlString(link || '');
    const safeOrder = displayOrder ? Validator.sqlNumber(displayOrder) : '0';
    const safeActive = isActive ? 'true' : 'false';

    // 插入横幅
    const result = await db.execute(`
      INSERT INTO banners (title, description, image_url, link, is_active, display_order, created_at, updated_at)
      VALUES (${safeTitle}, ${safeDesc}, ${safeImageUrl}, ${safeLink}, ${safeActive}, ${safeOrder}, NOW(), NOW())
      RETURNING *
    `);

    const banner = result.rows[0];

    return NextResponse.json({
      success: true,
      banner: {
        id: banner.id,
        title: banner.title,
        description: banner.description,
        imageUrl: banner.image_url,
        link: banner.link,
        isActive: banner.is_active,
        displayOrder: banner.display_order,
        createdAt: banner.created_at,
      },
    });
  } catch (error) {
    console.error('创建横幅失败:', error);
    return NextResponse.json(
      { error: '创建横幅失败' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // 验证权限
    const auth = await verifyAdmin(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { error: auth.error },
        { status: 403 }
      );
    }

    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: '缺少横幅ID' },
        { status: 400 }
      );
    }

    // 验证并清理 id
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json(
        { error: '无效的横幅ID' },
        { status: 400 }
      );
    }
    const safeId = Validator.parsePositiveInt(id);

    // 删除横幅
    await db.execute(`DELETE FROM banners WHERE id = ${safeId}`);

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error('删除横幅失败:', error);
    return NextResponse.json(
      { error: '删除横幅失败' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    // 验证权限
    const auth = await verifyAdmin(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { error: auth.error },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { id, title, description, imageUrl, link, isActive, displayOrder } = body;

    if (!id) {
      return NextResponse.json(
        { error: '缺少横幅ID' },
        { status: 400 }
      );
    }

    // 验证并清理 id
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json(
        { error: '无效的横幅ID' },
        { status: 400 }
      );
    }
    const safeId = Validator.parsePositiveInt(id);

    const db = await getDb();

    // 构建更新语句
    const updates: string[] = [];
    if (title !== undefined) updates.push(`title = ${Validator.sqlString(title)}`);
    if (description !== undefined) updates.push(`description = ${Validator.sqlString(description)}`);
    if (imageUrl !== undefined) updates.push(`image_url = ${Validator.sqlString(imageUrl)}`);
    if (link !== undefined) updates.push(`link = ${Validator.sqlString(link)}`);
    if (isActive !== undefined) updates.push(`is_active = ${isActive ? 'true' : 'false'}`);
    if (displayOrder !== undefined) updates.push(`display_order = ${Validator.sqlNumber(displayOrder)}`);
    
    if (updates.length === 0) {
      return NextResponse.json(
        { error: '没有需要更新的字段' },
        { status: 400 }
      );
    }

    updates.push('updated_at = NOW()');

    // 更新横幅
    const result = await db.execute(
      `UPDATE banners SET ${updates.join(', ')} WHERE id = ${safeId} RETURNING *`
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: '横幅不存在' },
        { status: 404 }
      );
    }

    const banner = result.rows[0];

    return NextResponse.json({
      success: true,
      banner: {
        id: banner.id,
        title: banner.title,
        description: banner.description,
        imageUrl: banner.image_url,
        link: banner.link,
        isActive: banner.is_active,
        displayOrder: banner.display_order,
        createdAt: banner.created_at,
      },
    });
  } catch (error) {
    console.error('更新横幅失败:', error);
    return NextResponse.json(
      { error: '更新横幅失败' },
      { status: 500 }
    );
  }
}
