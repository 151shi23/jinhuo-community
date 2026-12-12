import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// 上传视频
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    
    const formData = await request.formData();
    const userId = formData.get('userId');
    const file = formData.get('file') as File;
    
    if (!userId || !file) {
      return NextResponse.json({ error: '缺少必填字段' }, { status: 400 });
    }
    
    // 验证文件类型
    const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: '不支持的视频格式' }, { status: 400 });
    }
    
    // 验证文件大小（最大100MB）
    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json({ error: '视频大小不能超过100MB' }, { status: 400 });
    }
    
    // 生成文件名建议
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 8);
    const ext = file.name.split('.').pop() || 'mp4';
    const suggestedFileName = `videos/${userId}/${timestamp}-${randomStr}.${ext}`;
    
    // 上传到对象存储
    const buffer = await file.arrayBuffer();
    const actualVideoKey = await storage.uploadFile({
      fileContent: Buffer.from(buffer),
      fileName: suggestedFileName,
      contentType: file.type,
    });
    
    return NextResponse.json({
      success: true,
      videoKey: actualVideoKey,
      fileSize: file.size,
    });
  } catch (error) {
    console.error('视频上传失败:', error);
    return NextResponse.json({ error: '上传失败' }, { status: 500 });
  }
}
