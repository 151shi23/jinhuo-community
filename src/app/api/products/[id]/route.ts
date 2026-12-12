import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// 删除商品
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { id: productId } = await params;

    if (!productId || isNaN(parseInt(productId))) {
      return NextResponse.json({ error: '商品ID无效' }, { status: 400 });
    }

    const db = await getDb();

    // 检查商品是否存在
    const productResult = await db.execute(
      `SELECT id, image_key FROM products WHERE id = ${parseInt(productId)}`
    );

    if (!productResult || productResult.rows.length === 0) {
      return NextResponse.json(
        { error: '商品不存在' },
        { status: 404 }
      );
    }

    const product = productResult.rows[0];
    
    // 如果商品有关联图片，删除S3对象
    if (product.image_key) {
      try {
        await storage.deleteFile({
          fileKey: product.image_key as string,
        });
        console.log(`删除商品图片成功 [${product.image_key}]`);
      } catch (error) {
        console.error(`删除商品图片失败 [${product.image_key}]:`, error);
      }
    }

    // 删除商品
    await db.execute(`DELETE FROM products WHERE id = ${parseInt(productId)}`);

    return NextResponse.json({ message: '商品删除成功' }, { status: 200 });
  } catch (error) {
    console.error('删除商品失败:', error);
    return NextResponse.json(
      { error: '删除商品失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
