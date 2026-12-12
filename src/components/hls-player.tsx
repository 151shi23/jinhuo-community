'use client';

import { useEffect, useRef, useState } from 'react';

interface HlsPlayerProps {
  roomId: string;
  className?: string;
  onError?: (error: Error) => void;
}

export default function HlsPlayer({ roomId, className = '', onError }: HlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let hls: any = null;
    let video = videoRef.current;

    const loadHlsJs = async () => {
      try {
        // 动态加载HLS.js
        const Hls = (await import('hls.js')).default;

        if (!video) return;

        // 获取B站直播流地址
        const streamUrl = await getBilibiliStreamUrl(roomId);

        if (!streamUrl) {
          throw new Error('无法获取直播流地址');
        }

        // 检查浏览器是否支持HLS.js
        if (Hls.isSupported()) {
          hls = new Hls({
            enableWorker: true,
            lowLatencyMode: true,
            backBufferLength: 90,
          });

          hls.loadSource(streamUrl);
          hls.attachMedia(video);

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            setLoading(false);
            video?.play().catch(err => {
              console.warn('自动播放失败，需要用户交互:', err);
            });
          });

          hls.on(Hls.Events.ERROR, (event: any, data: any) => {
            console.error('HLS错误:', data);
            if (data.fatal) {
              switch (data.type) {
                case Hls.ErrorTypes.NETWORK_ERROR:
                  console.error('网络错误，尝试恢复...');
                  hls.startLoad();
                  break;
                case Hls.ErrorTypes.MEDIA_ERROR:
                  console.error('媒体错误，尝试恢复...');
                  hls.recoverMediaError();
                  break;
                default:
                  console.error('无法恢复的错误，停止播放');
                  hls.destroy();
                  setError('播放失败，请刷新重试');
                  break;
              }
            }
          });
        }
        // Safari原生支持HLS
        else if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = streamUrl;
          video.addEventListener('loadedmetadata', () => {
            setLoading(false);
            video?.play().catch(err => {
              console.warn('自动播放失败，需要用户交互:', err);
            });
          });

          video.addEventListener('error', () => {
            setError('播放失败，请刷新重试');
          });
        }
        // 不支持HLS
        else {
          throw new Error('您的浏览器不支持HLS播放');
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error('未知错误');
        setError(error.message);
        setLoading(false);
        onError?.(error);
      }
    };

    loadHlsJs();

    // 清理
    return () => {
      if (hls) {
        hls.destroy();
      }
    };
  }, [roomId, onError]);

  // 获取B站直播流地址
  const getBilibiliStreamUrl = async (roomId: string): Promise<string | null> => {
    try {
      // 方案1: 通过代理API获取直播流地址
      const response = await fetch(`/api/bilibili-live?room_id=${roomId}`);
      if (!response.ok) {
        throw new Error('获取直播流失败');
      }
      const data = await response.json();
      return data.streamUrl || null;
    } catch (err) {
      console.error('获取B站直播流失败:', err);

      // 方案2: 尝试直接使用B站直播页面（fallback）
      try {
        // 调用B站API获取直播信息
        const liveInfo = await fetch(
          `https://api.live.bilibili.com/xlive/web-room/v2/index/getRoomPlayInfo?room_id=${roomId}&protocol=0,1&format=0,1,2&codec=0,1,2&qn=0&platform=web&ptype=8&dolby=5`
        ).then(res => res.json());

        if (liveInfo.code === 0 && liveInfo.data?.playurl_info?.playurl?.stream?.[0]?.format?.[0]?.codec?.[0]) {
          const baseUrl = liveInfo.data.playurl_info.playurl.stream[0].format[0].codec[0].url_info[0].host;
          const path = liveInfo.data.playurl_info.playurl.stream[0].format[0].codec[0].url_info[0].base_url;
          const params = liveInfo.data.playurl_info.playurl.stream[0].format[0].codec[0].url_info[0].extra_params;
          return `${baseUrl}${path}?${params}`;
        }
      } catch (apiErr) {
        console.error('B站API调用失败:', apiErr);
      }

      return null;
    }
  };

  if (error) {
    return (
      <div className={`flex items-center justify-center bg-gray-900 ${className}`}>
        <div className="text-center text-white p-8">
          <div className="text-6xl mb-4">❌</div>
          <h3 className="text-xl font-bold mb-2">播放失败</h3>
          <p className="text-[#6b7280]">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-6 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
          >
            刷新重试
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <video
        ref={videoRef}
        className="w-full h-full"
        controls
        autoPlay
        playsInline
        muted
      />

      {/* 加载中 */}
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80">
          <div className="text-center text-white">
            <div className="w-12 h-12 border-4 border-t-transparent border-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
            <p>正在加载直播流...</p>
          </div>
        </div>
      )}

      {/* 直播标识 */}
      <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 bg-red-600/90 backdrop-blur-sm rounded-full shadow-lg z-10">
        <span className="inline-block w-2 h-2 bg-[#181b22] rounded-full animate-ping"></span>
        <span className="text-xs font-semibold text-white">LIVE</span>
      </div>
    </div>
  );
}
