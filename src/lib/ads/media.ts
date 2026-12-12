/**
 * 广告媒体 URL 处理
 *
 * 对象存储中的媒体需要预签名才能展示。优先使用 media_key（永久 key），
 * 其次尝试从历史 media_url（旧签名 URL）中解析出 fileKey 重新签名。
 */
import { S3Storage } from 'coze-coding-dev-sdk';

const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

const SEVEN_DAYS = 7 * 24 * 60 * 60;

export async function signAdMediaUrl(ad: {
  media_key?: string | null;
  media_url?: string | null;
}): Promise<string | null> {
  // 1. media_key 优先：这是对象存储的永久 key，直接签名
  if (ad.media_key) {
    try {
      return await storage.generatePresignedUrl({ key: ad.media_key, expireTime: SEVEN_DAYS });
    } catch (e) {
      console.error('[Ads] media_key 签名失败:', ad.media_key, e);
    }
  }

  const url = ad.media_url;
  if (!url) return null;

  // 2. 外链直接返回（picsum 等第三方图片无需签名）
  try {
    const urlObj = new URL(url);
    const bucketEndpoint = process.env.COZE_BUCKET_ENDPOINT_URL || '';
    const bucketName = process.env.COZE_BUCKET_NAME || '';
    const isOurBucket =
      (bucketEndpoint && urlObj.hostname.includes(new URL(bucketEndpoint).hostname)) ||
      urlObj.hostname.includes('coze') ||
      urlObj.pathname.includes('/coze_storage');

    if (!isOurBucket) return url;

    // 3. 本桶旧签名 URL：剥离签名参数与 bucket 前缀，解析 fileKey 重签
    let pathParts = urlObj.pathname.split('/').filter(Boolean);
    if (pathParts[0] === bucketName || pathParts[0]?.startsWith('coze_storage')) {
      pathParts = pathParts.slice(1);
    }
    // 移除文件名（最后一段）之后不需要——签名 URL 的 path 即 key
    const fileKey = pathParts.join('/');
    if (fileKey && !fileKey.includes('?')) {
      try {
        return await storage.generatePresignedUrl({ key: fileKey, expireTime: SEVEN_DAYS });
      } catch (e) {
        console.error('[Ads] 从URL解析fileKey签名失败:', fileKey, e);
        return url;
      }
    }
    return url;
  } catch {
    // 非法 URL / 相对路径，原样返回
    return url;
  }
}

export { storage as adStorage };
