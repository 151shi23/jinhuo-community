export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';

// 获取B站直播的HLS流地址
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const roomId = searchParams.get('room_id');

  if (!roomId) {
    return NextResponse.json({ error: '缺少房间号参数' }, { status: 400 });
  }

  try {
    // 调用B站API获取直播信息
    const apiUrl = `https://api.live.bilibili.com/xlive/web-room/v2/index/getRoomPlayInfo?room_id=${roomId}&protocol=0,1&format=0,1,2&codec=0,1,2&qn=0&platform=web&ptype=8&dolby=5`;

    const response = await fetch(apiUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Referer': `https://live.bilibili.com/${roomId}`,
      },
    });

    if (!response.ok) {
      throw new Error(`B站API请求失败: ${response.status}`);
    }

    const data = await response.json();

    // 检查API返回状态
    if (data.code !== 0) {
      throw new Error(`B站API错误: ${data.message}`);
    }

    // 提取HLS流地址
    const playUrl = data.data?.playurl_info?.playurl?.stream?.[0]?.format?.[0]?.codec?.[0];

    if (!playUrl || !playUrl.url_info || playUrl.url_info.length === 0) {
      throw new Error('直播未开始或已结束');
    }

    const baseUrl = playUrl.url_info[0].host;
    const path = playUrl.url_info[0].base_url;
    const params = playUrl.url_info[0].extra_params;

    const streamUrl = `${baseUrl}${path}?${params}`;

    return NextResponse.json({
      roomId,
      streamUrl,
      codec: playUrl.codec_name,
      quality: playUrl.current_qn,
    });

  } catch (error) {
    console.error('获取B站直播流失败:', error);
    return NextResponse.json(
      {
        error: '获取直播流失败',
        message: error instanceof Error ? error.message : '未知错误',
        roomId,
        streamUrl: null,
      },
      { status: 500 }
    );
  }
}
