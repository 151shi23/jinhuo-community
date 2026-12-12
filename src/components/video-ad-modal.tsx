'use client';

import { useState, useEffect, useRef } from 'react';
import {
  XIcon,
  PlayIcon,
  PauseIcon,
  CoinIcon,
  ClockIcon,
  LinkIcon,
  CheckIcon
} from '@/components/icons';

interface VideoAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: number | undefined;
  onReward: (amount: number) => void;
  isAdmin?: boolean;
}

interface VideoData {
  id: number;
  name: string;
  video_url: string;
  duration: number;
  reward_coins: number;
  required_watch_time: number;
  link_url?: string;
  link_text?: string;
}

export default function VideoAdModal({ isOpen, onClose, userId, onReward, isAdmin }: VideoAdModalProps) {
  const [loading, setLoading] = useState(true);
  const [canWatch, setCanWatch] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [dailyViews, setDailyViews] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(10);
  const [totalReward, setTotalReward] = useState(0);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [requireClickAction, setRequireClickAction] = useState(false);
  const [video, setVideo] = useState<VideoData | null>(null);
  
  // 视频播放状态
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalPlayedTime, setTotalPlayedTime] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [rewarding, setRewarding] = useState(false);
  const [clickedAction, setClickedAction] = useState(false);
  const [needClickAction, setNeedClickAction] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const loopCountRef = useRef(0);

  useEffect(() => {
    if (isOpen && userId) {
      loadVideoData();
    }
  }, [isOpen, userId]);

  useEffect(() => {
    if (cooldownRemaining > 0) {
      const timer = setInterval(() => {
        setCooldownRemaining(prev => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [cooldownRemaining]);

  // 监听视频时间更新
  useEffect(() => {
    if (!videoRef.current || !video) return;
    
    const handleTimeUpdate = () => {
      setCurrentTime(videoRef.current?.currentTime || 0);
      setTotalPlayedTime(prev => prev + 0.1);
    };

    const handleEnded = () => {
      loopCountRef.current += 1;
      
      // 如果总播放时间还没达到要求，继续播放
      const requiredTime = video.required_watch_time || 0;
      if (requiredTime > 0 && totalPlayedTime < requiredTime) {
        if (videoRef.current) {
          videoRef.current.currentTime = 0;
          videoRef.current.play();
        }
      } else {
        // 播放完成
        setIsPlaying(false);
        setCompleted(true);
      }
    };

    const videoEl = videoRef.current;
    videoEl.addEventListener('timeupdate', handleTimeUpdate);
    videoEl.addEventListener('ended', handleEnded);

    return () => {
      videoEl.removeEventListener('timeupdate', handleTimeUpdate);
      videoEl.removeEventListener('ended', handleEnded);
    };
  }, [video, totalPlayedTime]);

  const loadVideoData = async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`/api/video-ads/watch?userId=${userId}`);
      const data = await response.json();
      
      if (data.success) {
        setCanWatch(data.canWatch);
        setReason(data.reason);
        setDailyViews(data.dailyViews || 0);
        setDailyLimit(data.dailyLimit || 10);
        setTotalReward(data.totalReward || 0);
        setCooldownRemaining(data.cooldownRemaining || 0);
        setRequireClickAction(data.settings?.require_click_action || false);
        setVideo(data.video || null);
        
        if (data.video) {
          // 重置播放状态
          setCurrentTime(0);
          setTotalPlayedTime(0);
          setCompleted(false);
          setClickedAction(false);
          setNeedClickAction(false);
          loopCountRef.current = 0;
        }
      }
    } catch (error) {
      console.error('加载视频数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleClickAction = () => {
    if (video?.link_url) {
      window.open(video.link_url, '_blank');
      setClickedAction(true);
    }
  };

  const handleComplete = async () => {
    if (!video || rewarding) return;
    
    // 检查是否需要点击操作
    if (requireClickAction && video.link_url && !clickedAction) {
      setNeedClickAction(true);
      return;
    }
    
    setRewarding(true);
    try {
      const response = await fetch('/api/video-ads/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          videoAdId: video.id,
          watchDuration: Math.floor(totalPlayedTime),
          clickedAction
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        onReward(data.reward);
        setDailyViews(prev => prev + 1);
        setTotalReward(prev => prev + data.reward);
        setCanWatch(dailyViews + 1 < dailyLimit);
        setCooldownRemaining(30); // 重置冷却时间
        
        // 加载下一个视频
        setTimeout(() => {
          loadVideoData();
        }, 1500);
      } else if (data.error === 'need_click_action') {
        setNeedClickAction(true);
        setRequireClickAction(true);
      } else {
        alert(data.error || '领取奖励失败');
      }
    } catch (error) {
      console.error('领取奖励失败:', error);
      alert('领取奖励失败');
    } finally {
      setRewarding(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = video?.required_watch_time 
    ? Math.min(100, (totalPlayedTime / video.required_watch_time) * 100)
    : (video?.duration ? (currentTime / video.duration) * 100 : 0);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="relative w-full max-w-md mx-4 bg-gray-900 rounded-2xl overflow-hidden">
        {/* 关闭按钮 */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 bg-black/50 rounded-full text-white"
        >
          <XIcon size={20} />
        </button>

        {loading ? (
          <div className="aspect-video flex items-center justify-center">
            <div className="text-white">加载中...</div>
          </div>
        ) : !canWatch ? (
          <div className="aspect-video flex flex-col items-center justify-center p-6 text-white">
            {reason === 'daily_limit' ? (
              <>
                <div className="text-4xl mb-4">🏆</div>
                <div className="text-lg font-medium mb-2">今日观看次数已达上限</div>
                <div className="text-sm text-[#6b7280]">
                  已观看 {dailyViews}/{dailyLimit} 次，获得 {totalReward} 火币
                </div>
              </>
            ) : reason === 'cooldown' ? (
              <>
                <div className="text-4xl mb-4">⏱️</div>
                <div className="text-lg font-medium mb-2">请稍后再试</div>
                <div className="text-sm text-[#6b7280]">
                  还需等待 {cooldownRemaining} 秒
                </div>
              </>
            ) : reason === 'no_videos' ? (
              <>
                <div className="text-5xl mb-4">📹</div>
                <div className="text-lg font-medium mb-2">暂无可观看的视频</div>
                <div className="text-sm text-[#6b7280] mb-4">管理员还未添加视频广告</div>
                {isAdmin && (
                  <button
                    onClick={() => {
                      onClose();
                      window.location.href = '/admin/video-ads';
                    }}
                    className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium"
                  >
                    去添加视频
                  </button>
                )}
              </>
            ) : null}
          </div>
        ) : (
          <>
            {/* 视频播放器 */}
            <div className="aspect-video relative bg-black">
              {video && (
                <video
                  ref={videoRef}
                  src={video.video_url}
                  className="w-full h-full object-contain"
                  playsInline
                  onClick={togglePlay}
                />
              )}
              
              {/* 播放/暂停按钮 */}
              {!completed && (
                <button
                  onClick={togglePlay}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  {!isPlaying && (
                    <div className="p-4 bg-black/50 rounded-full">
                      <PlayIcon size={32} className="text-white" />
                    </div>
                  )}
                </button>
              )}
              
              {/* 进度条 */}
              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-white text-xs">
                    {formatTime(totalPlayedTime)}
                  </span>
                  <div className="flex-1 h-1 bg-[#181b22]/30 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  {(video?.required_watch_time || 0) > 0 && (
                    <span className="text-white text-xs">
                      / {formatTime(video?.required_watch_time || 0)}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between text-white">
                  <div className="flex items-center gap-2 text-sm">
                    <CoinIcon size={16} className="text-yellow-400" />
                    <span>+{video?.reward_coins || 1} 火币</span>
                  </div>
                  <div className="text-xs text-[#6b7280]">
                    今日: {dailyViews}/{dailyLimit}
                  </div>
                </div>
              </div>
            </div>

            {/* 完成区域 */}
            <div className="p-4">
              {completed ? (
                <div className="space-y-3">
                  {/* 需要点击操作 */}
                  {requireClickAction && video?.link_url && !clickedAction ? (
                    <div className="space-y-3">
                      <div className="text-center text-yellow-400 text-sm">
                        请点击下方按钮完成操作后领取奖励
                      </div>
                      <button
                        onClick={handleClickAction}
                        className="w-full py-3 bg-blue-500 text-white rounded-xl font-medium flex items-center justify-center gap-2"
                      >
                        <LinkIcon size={18} />
                        {video.link_text || '了解详情'}
                      </button>
                    </div>
                  ) : null}
                  
                  <button
                    onClick={handleComplete}
                    disabled={rewarding || (requireClickAction && !!video?.link_url && !clickedAction)}
                    className={`w-full py-3 rounded-xl font-medium flex items-center justify-center gap-2 ${
                      requireClickAction && video?.link_url && !clickedAction
                        ? 'bg-gray-600 text-[#6b7280] cursor-not-allowed'
                        : 'bg-green-500 text-white'
                    }`}
                  >
                    {rewarding ? (
                      '领取中...'
                    ) : (
                      <>
                        <CheckIcon size={18} />
                        领取 {video?.reward_coins || 1} 火币
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="text-center text-[#6b7280] text-sm">
                  观看视频完成后即可领取奖励
                </div>
              )}
              
              {/* 点击链接按钮（如果需要） */}
              {needClickAction && video?.link_url && (
                <div className="mt-3 p-3 bg-yellow-500/20 rounded-xl">
                  <div className="text-yellow-400 text-sm text-center mb-2">
                    请先点击了解详情
                  </div>
                  <button
                    onClick={handleClickAction}
                    className="w-full py-2 bg-yellow-500 text-black rounded-lg font-medium flex items-center justify-center gap-2"
                  >
                    <LinkIcon size={16} />
                    {video.link_text || '了解详情'}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
