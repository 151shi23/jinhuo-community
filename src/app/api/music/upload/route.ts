/**
 * 音乐上传API
 * 限制文件大小9MB
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureMusicTables } from '@/app/api/lib/music-schema';

const MAX_FILE_SIZE = 9 * 1024 * 1024; // 9MB
const ALLOWED_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.flac', '.aac', '.m4a'];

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
    await ensureMusicTables();
    
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const title = formData.get('title') as string;
    const userId = formData.get('userId') as string;

    if (!file || !title || !userId) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    // 获取文件扩展名
    const originalName = file.name;
    const ext = originalName.substring(originalName.lastIndexOf('.')).toLowerCase();
    
    // 验证文件扩展名
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json({ 
        error: '不支持的音乐格式，仅支持 MP3、WAV、OGG、FLAC、AAC、M4A' 
      }, { status: 400 });
    }

    // 验证文件大小
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: '文件大小不能超过9MB' }, { status: 400 });
    }

    // 上传到对象存储
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    // 使用时间戳作为文件名，避免中文问题
    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const fileName = `music/${timestamp}_${randomSuffix}${ext}`;
    
    // 根据扩展名确定 contentType
    const contentTypes: Record<string, string> = {
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.flac': 'audio/flac',
      '.aac': 'audio/aac',
      '.m4a': 'audio/mp4',
    };
    const contentType = contentTypes[ext] || 'audio/mpeg';

    const fileKey = await s3Storage.uploadFile({
      fileContent: buffer,
      fileName: fileName,
      contentType: contentType,
    });

    // 转义标题中的单引号（支持中文）
    const escapedTitle = title.replace(/'/g, "''");
    
    // 保存到数据库（使用用户提供的标题，支持中文）
    const db = await getDb();
    const result = await db.execute(`
      INSERT INTO music_tracks (title, artist, file_key, file_size, uploader_id, uploader_name)
      VALUES ('${escapedTitle}', '未知艺术家', '${fileKey}', ${file.size}, ${userId}, '匿名')
      RETURNING id
    `);

    const trackId = (result.rows[0] as any)?.id;

    return NextResponse.json({
      success: true,
      trackId,
    });
  } catch (error) {
    console.error('音乐上传失败:', error);
    return NextResponse.json({ 
      error: '上传失败: ' + (error as Error).message 
    }, { status: 500 });
  }
}
