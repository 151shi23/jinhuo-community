export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';
import { checkStoreEnabled } from '../lib/system-config';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// 获取所有商品
export async function GET() {
  try {
    await ensureAllTables();

    const db = await getDb();
    const result = await db.execute(
      `SELECT * FROM products ORDER BY created_at DESC`
    );

    // 为有图片的商品动态生成签名 URL
    const productsWithUrls = await Promise.all(
      result.rows.map(async (product: any) => {
        if (product.image_key) {
          try {
            const imageUrl = await storage.generatePresignedUrl({
              key: product.image_key,
              expireTime: 30 * 24 * 60 * 60, // 30 天
            });
            return { ...product, image_url: imageUrl };
          } catch (error) {
            console.error('生成图片 URL 失败:', error);
            return product;
          }
        }
        return product;
      })
    );

    return NextResponse.json({ products: productsWithUrls }, { status: 200 });
  } catch (error) {
    console.error('获取商品列表失败:', error);
    return NextResponse.json(
      { error: '获取商品列表失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 转义 SQL 字符串中的单引号
function escapeSqlString(str: string): string {
  return str.replace(/'/g, "''");
}

// 添加商品
export async function POST(request: NextRequest) {
  try {
    // 确保表存在
    await ensureAllTables();

    const { name, description, points, image_key, stock } = await request.json();

    if (!name || !points) {
      return NextResponse.json({ error: '商品名称和贡献点不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date().toISOString();

    // 转义字符串中的单引号
    const escapedName = escapeSqlString(name);
    const escapedDescription = escapeSqlString(description || '');
    const escapedImageKey = escapeSqlString(image_key || '');

    await db.execute(`
      INSERT INTO products (name, description, points, image_key, stock, created_at, updated_at)
      VALUES ('${escapedName}', '${escapedDescription}', ${points}, '${escapedImageKey}', ${stock || 0}, '${now}', '${now}')
    `);

    return NextResponse.json({ message: '商品添加成功' }, { status: 201 });
  } catch (error) {
    console.error('添加商品失败:', error);
    return NextResponse.json(
      { error: '添加商品失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 更新商品（包括添加库存）
export async function PUT(request: NextRequest) {
  try {
    // 确保表存在
    await ensureAllTables();

    const { id, stock, name, description, points, image_key } = await request.json();

    if (!id) {
      return NextResponse.json({ error: '商品ID不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date().toISOString();

    // 构建更新语句
    const updates = [];
    
    if (name !== undefined) {
      updates.push(`name = '${escapeSqlString(name)}'`);
    }
    if (description !== undefined) {
      updates.push(`description = '${escapeSqlString(description)}'`);
    }
    if (points !== undefined) {
      updates.push(`points = ${points}`);
    }
    if (image_key !== undefined) {
      updates.push(`image_key = '${escapeSqlString(image_key)}'`);
    }
    if (stock !== undefined) {
      // stock 可以是正数（增加）或负数（减少），也可以直接设置库存值
      updates.push(`stock = ${stock}`);
    }
    
    updates.push(`updated_at = '${now}'`);

    const result = await db.execute(`
      UPDATE products
      SET ${updates.join(', ')}
      WHERE id = ${id}
      RETURNING *
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '商品不存在' }, { status: 404 });
    }

    return NextResponse.json({
      message: '商品更新成功',
      product: result.rows[0],
    }, { status: 200 });
  } catch (error) {
    console.error('更新商品失败:', error);
    return NextResponse.json(
      { error: '更新商品失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
