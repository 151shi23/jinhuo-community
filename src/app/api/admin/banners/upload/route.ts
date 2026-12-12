import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

// 初始化 S3Storage
const s3Storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: "",
  secretKey: "",
  bucketName: process.env.COZE_BUCKET_NAME,
  region: "cn-beijing",
});

export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const adminId = formData.get('adminId') as string;

    if (!file || !adminId) {
      return NextResponse.json(
        { error: '缺少文件或管理员ID' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 验证管理员身份
    const adminResult = await db.execute(
      `SELECT email FROM users WHERE id = ${adminId}`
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
        { error: '无权上传' },
        { status: 403 }
      );
    }

    // 验证文件类型
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: '只支持上传图片文件' },
        { status: 400 }
      );
    }

    // 验证文件大小（限制为 5MB）
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: '文件大小不能超过5MB' },
        { status: 400 }
      );
    }

    // 上传到对象存储
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const timestamp = Date.now();
    const fileName = `banners/${timestamp}-${file.name}`;
    const contentType = file.type;

    // 使用 uploadFile 方法上传
    const fileKey = await s3Storage.uploadFile({
      fileContent: buffer,
      fileName: fileName,
      contentType: contentType,
    });

    // 生成签名 URL
    const url = await s3Storage.generatePresignedUrl({
      key: fileKey,
      expireTime: 86400 * 30, // 30天有效期
    });

    return NextResponse.json({
      success: true,
      url: url,
      fileName: fileKey,
    });
  } catch (error) {
    console.error('上传横幅失败:', error);
    return NextResponse.json(
      { error: '上传横幅失败' },
      { status: 500 }
    );
  }
}
