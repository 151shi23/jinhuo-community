'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  XIcon,
  PlayIcon,
  PauseIcon,
  CoinIcon,
  CheckIcon,
  LinkIcon,
  ChevronLeftIcon
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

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

function WatchAdContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [canWatch, setCanWatch] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [dailyViews, setDailyViews] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(10);
  const [totalReward, setTotalReward] = useState(0);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [cooldownTotal, setCooldownTotal] = useState(30); // 冷却总时长
  const [requireClickAction, setRequireClickAction] = useState(false);
  const [video, setVideo] = useState<VideoData | null>(null);
  
  // 视频播放状态
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [watchedTime, setWatchedTime] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [rewarded, setRewarded] = useState(false);
  const [rewarding, setRewarding] = useState(false);
  const [clickedAction, setClickedAction] = useState(false);
  const [needClickAction, setNeedClickAction] = useState(false);
  
  // 陀螺仪效果
  const [tiltX, setTiltX] = useState(0);
  const [tiltY, setTiltY] = useState(0);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const watchedTimeRef = useRef(0);
  const lastTimeRef = useRef(0);
  const rewardedRef = useRef(false);

  // 陀螺仪效果
  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      const x = Math.max(-15, Math.min(15, (e.gamma || 0) / 6));
      const y = Math.max(-15, Math.min(15, (e.beta || 0) / 6 - 7.5));
      setTiltX(x);
      setTiltY(y);
    };

    // 检查是否支持陀螺仪
    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      // iOS 13+ 需要请求权限
      if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
        (DeviceOrientationEvent as any).requestPermission()
          .then((response: string) => {
            if (response === 'granted') {
              window.addEventListener('deviceorientation', handleOrientation);
            }
          })
          .catch(console.error);
      } else {
        window.addEventListener('deviceorientation', handleOrientation);
      }
    }

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, []);

  // 初始化
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
  }, [router]);

  // 加载视频数据
  useEffect(() => {
    if (user?.id) {
      loadVideoData();
    }
  }, [user?.id]);

  // 冷却倒计时
  useEffect(() => {
    if (cooldownRemaining > 0) {
      const timer = setInterval(() => {
        setCooldownRemaining(prev => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [cooldownRemaining]);

  // 视频播放监听
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !video) return;

    const handleTimeUpdate = () => {
      const current = videoEl.currentTime;
      const delta = current - lastTimeRef.current;
      
      // 只累计正向播放时间
      if (delta > 0 && delta < 1) {
        watchedTimeRef.current += delta;
        setWatchedTime(watchedTimeRef.current);
      }
      lastTimeRef.current = current;
      setCurrentTime(current);
      
      // 检查是否达到观看时间要求
      const requiredTime = video.required_watch_time || 0;
      if (requiredTime > 0 && watchedTimeRef.current >= requiredTime && !completed && !rewardedRef.current) {
        handleAutoComplete();
      }
    };

    const handleEnded = () => {
      // 视频结束但未达到时间要求，循环播放
      const requiredTime = video.required_watch_time || 0;
      if (requiredTime > 0 && watchedTimeRef.current < requiredTime) {
        videoEl.currentTime = 0;
        videoEl.play();
      } else {
        setIsPlaying(false);
        if (!completed && !rewardedRef.current) {
          handleAutoComplete();
        }
      }
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    videoEl.addEventListener('timeupdate', handleTimeUpdate);
    videoEl.addEventListener('ended', handleEnded);
    videoEl.addEventListener('play', handlePlay);
    videoEl.addEventListener('pause', handlePause);

    return () => {
      videoEl.removeEventListener('timeupdate', handleTimeUpdate);
      videoEl.removeEventListener('ended', handleEnded);
      videoEl.removeEventListener('play', handlePlay);
      videoEl.removeEventListener('pause', handlePause);
    };
  }, [video, completed]);

  const loadVideoData = async () => {
    if (!user?.id) return;
    
    setLoading(true);
    try {
      const response = await fetch(`/api/video-ads/watch?userId=${user.id}`);
      const data = await response.json();
      
      if (data.success) {
        setCanWatch(data.canWatch);
        setReason(data.reason);
        setDailyViews(data.dailyViews || 0);
        setDailyLimit(data.dailyLimit || 10);
        setTotalReward(data.totalReward || 0);
        setCooldownRemaining(data.cooldownRemaining || 0);
        setCooldownTotal(data.cooldownSeconds || 30); // 保存冷却总时长
        setRequireClickAction(data.settings?.require_click_action || false);
        setVideo(data.video || null);
        
        if (data.video) {
          watchedTimeRef.current = 0;
          lastTimeRef.current = 0;
          setWatchedTime(0);
          setCurrentTime(0);
          setCompleted(false);
          setRewarded(false);
          rewardedRef.current = false;
          setClickedAction(false);
          setNeedClickAction(false);
        }
      }
    } catch (error) {
      console.error('加载视频数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 自动完成奖励
  const handleAutoComplete = useCallback(async () => {
    if (rewardedRef.current || !video) return;
    
    setCompleted(true);
    
    // 如果需要点击操作但还没点击
    if (requireClickAction && video.link_url && !clickedAction) {
      setNeedClickAction(true);
      return;
    }
    
    // 自动领取奖励
    await claimReward();
  }, [video, requireClickAction, clickedAction]);

  const claimReward = async () => {
    if (!video || rewarding || rewardedRef.current) return;
    
    rewardedRef.current = true;
    setRewarding(true);
    
    try {
      const response = await fetch('/api/video-ads/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          videoAdId: video.id,
          watchDuration: Math.floor(watchedTimeRef.current),
          clickedAction
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setRewarded(true);
        setDailyViews(prev => prev + 1);
        setTotalReward(prev => prev + data.reward);
        
        // 2秒后自动加载下一个视频或返回
        setTimeout(() => {
          setCanWatch(dailyViews + 1 < dailyLimit);
          if (dailyViews + 1 < dailyLimit) {
            loadVideoData();
          }
        }, 2000);
      } else {
        rewardedRef.current = false;
        alert(data.error || '领取奖励失败');
      }
    } catch (error) {
      console.error('领取奖励失败:', error);
      rewardedRef.current = false;
      alert('领取奖励失败');
    } finally {
      setRewarding(false);
    }
  };

  const handleClickAction = () => {
    if (video?.link_url) {
      window.open(video.link_url, '_blank');
      setClickedAction(true);
      setNeedClickAction(false);
      
      // 点击后自动领取
      setTimeout(() => {
        claimReward();
      }, 500);
    }
  };

  const handleManualClaim = () => {
    if (requireClickAction && video?.link_url && !clickedAction) {
      setNeedClickAction(true);
      return;
    }
    claimReward();
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = video?.required_watch_time 
    ? Math.min(100, (watchedTime / video.required_watch_time) * 100)
    : (video?.duration ? (currentTime / video.duration) * 100 : 0);

  const handleBack = () => {
    if (isPlaying && !completed && !rewarded) {
      if (confirm('退出后将无法获得奖励，确定退出吗？')) {
        router.back();
      }
    } else {
      router.back();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white text-lg">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black pb-20 lg:pb-0">
      {/* 顶部栏 */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-b from-black/80 to-transparent">
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 text-white"
          >
            <ChevronLeftIcon size={24} />
            <span className="text-sm">返回</span>
          </button>
          
          <div className="flex items-center gap-2 text-white">
            <CoinIcon size={18} className="text-yellow-400" />
            <span className="text-sm font-medium">今日: {dailyViews}/{dailyLimit}</span>
          </div>
        </div>
      </header>

      {/* 主内容区 */}
      <div className="min-h-screen flex flex-col items-center justify-center px-4">
        {!canWatch ? (
          <div className="text-center text-white py-20">
            {reason === 'daily_limit' ? (
              <>
                <div className="text-6xl mb-6">🏆</div>
                <h2 className="text-xl font-semibold mb-3">今日观看次数已达上限</h2>
                <p className="text-[#6b7280]">
                  已观看 {dailyViews}/{dailyLimit} 次<br/>
                  共获得 {totalReward} 火币
                </p>
                <button
                  onClick={() => router.push('/profile')}
                  className="mt-6 px-6 py-2 bg-[#181b22]/20 rounded-full text-sm"
                >
                  返回个人中心
                </button>
              </>
            ) : reason === 'cooldown' ? (
              <>
                <div className="text-6xl mb-6">⏱️</div>
                <h2 className="text-xl font-semibold mb-3">请稍后再试</h2>
                <p className="text-[#6b7280]">
                  还需等待 {cooldownRemaining} 秒
                </p>
                <div className="mt-6 w-48 h-1 bg-[#181b22]/20 rounded-full overflow-hidden mx-auto">
                  <div 
                    className="h-full bg-yellow-400 transition-all duration-1000"
                    style={{ width: `${((cooldownTotal - cooldownRemaining) / cooldownTotal) * 100}%` }}
                  />
                </div>
              </>
            ) : reason === 'no_videos' ? (
              <>
                <div className="text-6xl mb-6">📹</div>
                <h2 className="text-xl font-semibold mb-3">暂无可观看的视频</h2>
                <p className="text-[#6b7280]">管理员还未添加视频广告</p>
                <button
                  onClick={() => router.push('/profile')}
                  className="mt-6 px-6 py-2 bg-[#181b22]/20 rounded-full text-sm"
                >
                  返回个人中心
                </button>
              </>
            ) : null}
          </div>
        ) : video ? (
          <div 
            className="w-full max-w-lg"
            style={{
              transform: `perspective(1000px) rotateX(${-tiltY}deg) rotateY(${tiltX}deg)`,
              transition: 'transform 0.1s ease-out',
            }}
          >
            {/* 视频播放器 */}
            <div className="relative aspect-video bg-gray-900 rounded-2xl overflow-hidden shadow-2xl">
              <video
                ref={videoRef}
                src={video.video_url}
                className="w-full h-full object-contain"
                playsInline
                autoPlay
                onClick={togglePlay}
              />
              
              {/* 播放/暂停按钮 */}
              {!completed && !isPlaying && (
                <button
                  onClick={togglePlay}
                  className="absolute inset-0 flex items-center justify-center bg-black/30"
                >
                  <div className="p-6 bg-[#181b22]/20 backdrop-blur-sm rounded-full">
                    <PlayIcon size={40} className="text-white" />
                  </div>
                </button>
              )}
              
              {/* 奖励提示 */}
              <div className="absolute top-4 right-4 px-3 py-1.5 bg-black/50 backdrop-blur-sm rounded-full flex items-center gap-2">
                <CoinIcon size={16} className="text-yellow-400" />
                <span className="text-white text-sm font-medium">+{video.reward_coins}</span>
              </div>
              
              {/* 进度条 */}
              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-white text-xs font-medium">
                    {formatTime(watchedTime)}
                  </span>
                  <div className="flex-1 h-2 bg-[#181b22]/20 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ 
                        width: `${progress}%`,
                        background: completed 
                          ? 'linear-gradient(90deg, #22c55e, #4ade80)' 
                          : 'linear-gradient(90deg, #3b82f6, #60a5fa)'
                      }}
                    />
                  </div>
                  {video.required_watch_time > 0 && (
                    <span className="text-white/60 text-xs">
                      / {formatTime(video.required_watch_time)}
                    </span>
                  )}
                </div>
              </div>
            </div>
            
            {/* 状态信息 */}
            <div className="mt-6 text-center">
              {rewarded ? (
                <div className="animate-bounce">
                  <div className="text-5xl mb-3">🎉</div>
                  <p className="text-white text-lg font-medium">+{video.reward_coins} 火币已入账!</p>
                  {dailyViews < dailyLimit && (
                    <p className="text-[#6b7280] text-sm mt-2">正在加载下一个视频...</p>
                  )}
                </div>
              ) : completed ? (
                <div className="space-y-4">
                  {needClickAction && video.link_url ? (
                    <div className="space-y-3">
                      <p className="text-yellow-400 text-sm">点击下方按钮完成操作后领取奖励</p>
                      <button
                        onClick={handleClickAction}
                        className="w-full py-3 bg-blue-500 text-white rounded-xl font-medium flex items-center justify-center gap-2"
                      >
                        <LinkIcon size={18} />
                        {video.link_text || '了解详情'}
                      </button>
                    </div>
                  ) : rewarding ? (
                    <div className="flex items-center justify-center gap-2 text-white">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>领取中...</span>
                    </div>
                  ) : (
                    <button
                      onClick={handleManualClaim}
                      className="px-8 py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl font-medium flex items-center justify-center gap-2 mx-auto"
                    >
                      <CheckIcon size={20} />
                      领取 {video.reward_coins} 火币
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-[#6b7280] text-sm">
                  观看 {video.required_watch_time ? formatTime(video.required_watch_time) : '完整视频'} 后自动领取奖励
                </p>
              )}
            </div>
          </div>
        ) : null}
      </div>
      
      <BottomNavigation />
    </div>
  );
}

export default function WatchAdPage() {
  return (
    <ResponsiveLayout title="看广告" showRightPanel={false}>
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white text-lg">加载中...</div>
      </div>
    }>
      <WatchAdContent />
    </Suspense>
    </ResponsiveLayout>
  );
}
