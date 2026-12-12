import { NextRequest, NextResponse } from 'next/server';
import { JWT } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import { checkImageRateLimit, enqueueImage } from '@/lib/ai/queue';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { prompt, size } = body;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return NextResponse.json({ error: '图片描述不能为空' }, { status: 400 });
    }

    // AEGIS 处罚检查：AI 生图限制（已登录用户）
    try {
      const authHeader = request.headers.get('authorization');
      if (authHeader) {
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
        const payload = await JWT.verify(token);
        if (payload?.userId) {
          const aegisImgDenial = await guardFeature(Number(payload.userId), 'ai_image');
          if (aegisImgDenial) return aegisImgDenial;
        }
      }
    } catch { /* 未登录跳过处罚检查 */ }

    // 速率限制
    const rateCheck = checkImageRateLimit();
    if (!rateCheck.allowed) {
      return NextResponse.json({
        error: rateCheck.message || '生图请求过于频繁，请稍后再试',
        retryAfter: rateCheck.waitSeconds,
      }, { status: 429 });
    }

    // 通过队列执行（带超时保护）
    const result = await enqueueImage(async () => {
      const apiKey = process.env.AI_API_KEY || '';
      const baseUrl = process.env.AI_API_BASE_URL || 'https://apihub.agnes-ai.com/v1';

      const response = await fetch(`${baseUrl}/images/generations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'agnes-image-2.0-flash',
          prompt: prompt.trim(),
          n: 1,
          size: size || '1024x1024',
        }),
        signal: AbortSignal.timeout(90000),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        console.error('Image generation API error:', response.status, errorText.slice(0, 200));
        throw new Error('图片生成失败，请稍后重试');
      }

      const data = await response.json();
      const imageUrl = data.data?.[0]?.url;

      if (!imageUrl) {
        throw new Error('图片生成返回空结果');
      }

      return { imageUrl, prompt: prompt.trim() };
    });

    return NextResponse.json({
      success: true,
      imageUrl: result.imageUrl,
      prompt: result.prompt,
    });

  } catch (error) {
    const errMsg = error instanceof Error ? error.message : '服务器内部错误';
    console.error('Image generation error:', errMsg);
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
