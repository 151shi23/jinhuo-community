'use client';

import { useState, useEffect } from 'react';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import HlsPlayer from '@/components/hls-player';

// 春晚直播源配置
interface LiveSource {
  id: string;
  name: string;
  icon: string;
  embedUrl: string;
}

// 全局事件名称
const OPEN_LIVE_EVENT = 'open-spring-festival-live';

// 导出打开弹窗的函数
export function openSpringFestivalLive() {
  window.dispatchEvent(new CustomEvent(OPEN_LIVE_EVENT));
}

// 从B站直播URL中提取房间号
const extractRoomId = (url: string): string => {
  const match = url.match(/live\.bilibili\.com\/(\d+)/);
  return match ? match[1] : '';
};

const LIVE_SOURCES: LiveSource[] = [
  {
    id: 'bilibili-main',
    name: 'B站春晚',
    icon: '📺',
    // B站春晚直播（需要配置实际房间号）
    embedUrl: 'https://live.bilibili.com/21484828',
  },
  {
    id: 'bilibili-alt',
    name: 'B站备选',
    icon: '🎬',
    // B站备选直播间
    embedUrl: 'https://live.bilibili.com/6',
  },
];

export default function SpringFestivalLiveModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentSource, setCurrentSource] = useState<LiveSource>(LIVE_SOURCES[0]);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [themeConfig, setThemeConfig] = useState({ isActive: false, colors: { primary: '#3B82F6', accent: '#8B5CF6', background: '#F9FAFB' } });

  // 在客户端初始化主题配置
  useEffect(() => {
    setThemeConfig(getNewYearThemeConfig());
  }, []);

  // 检测是否为移动设备
  useEffect(() => {
    const checkMobile = () => {
      const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
                             window.innerWidth < 768;
      setIsMobile(isMobileDevice);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    // 检查新春主题是否激活
    if (!themeConfig.isActive) return;

    // 检查用户是否已关闭过弹窗
    const hasClosed = localStorage.getItem('springFestivalLiveClosed');
    if (hasClosed) {
      // 检查是否是今天关闭的（每天重置）
      const closedDate = new Date(hasClosed);
      const today = new Date();
      const isSameDay =
        closedDate.getFullYear() === today.getFullYear() &&
        closedDate.getMonth() === today.getMonth() &&
        closedDate.getDate() === today.getDate();

      if (!isSameDay) {
        // 不是今天，显示弹窗
        setIsOpen(true);
      }
    } else {
      // 从未关闭过，显示弹窗
      setIsOpen(true);
    }

    // 监听打开弹窗事件
    const handleOpenLive = () => {
      setIsOpen(true);
      setIsMinimized(false);
    };

    window.addEventListener(OPEN_LIVE_EVENT, handleOpenLive);

    return () => {
      window.removeEventListener(OPEN_LIVE_EVENT, handleOpenLive);
    };
  }, [themeConfig.isActive]);

  // 关闭弹窗
  const handleClose = () => {
    setIsOpen(false);
    // 记录关闭时间
    localStorage.setItem('springFestivalLiveClosed', new Date().toISOString());
  };

  // 最小化/恢复弹窗
  const handleMinimize = () => {
    setIsMinimized(!isMinimized);
  };

  // 切换直播源
  const handleSwitchSource = (source: LiveSource) => {
    setCurrentSource(source);
  };

  // 如果新春主题未激活，不显示
  if (!themeConfig.isActive) return null;

  // 如果弹窗已关闭，不显示
  if (!isOpen) return null;

  return (
    <>
      {/* 遮罩层 */}
      <div
        className="fixed inset-0 bg-black/60 z-[200] flex items-center justify-center p-4"
        onClick={handleClose}
      >
        {/* 弹窗内容 */}
        <div
          className={`relative bg-gradient-to-br from-white via-red-50 to-orange-50 rounded-3xl shadow-[0_20px_60px_rgba(211,47,47,0.3)] overflow-hidden transition-all duration-500 ${
            isMinimized ? 'w-80 h-auto' : 'w-full max-w-5xl'
          }`}
          onClick={(e) => e.stopPropagation()}
          style={{
            animation: 'modalSlideIn 0.3s ease-out',
          }}
        >
          {/* 新春装饰背景 */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {/* 左上角装饰 */}
            <div className="absolute -top-10 -left-10 w-40 h-40 bg-gradient-to-br from-red-400/20 to-orange-400/20 rounded-full blur-3xl"></div>
            {/* 右下角装饰 */}
            <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-gradient-to-bl from-red-400/20 to-orange-400/20 rounded-full blur-3xl"></div>
            {/* 中间装饰 */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-60 h-60 bg-gradient-to-br from-red-300/10 to-orange-300/10 rounded-full blur-3xl"></div>
          </div>

          {/* 标题栏 */}
          <div className="relative flex items-center justify-between px-6 py-4 bg-gradient-to-r from-red-600 via-red-500 to-orange-500 shadow-lg">
            {/* 装饰线 */}
            <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-yellow-400 to-transparent opacity-50"></div>

            {/* 左侧内容 */}
            <div className="flex items-center gap-3">
              {/* 灯笼图标 */}
              <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-red-400 to-red-600 rounded-full flex items-center justify-center shadow-lg animate-pulse">
                  <span className="text-2xl">🏮</span>
                </div>
                {/* 光晕效果 */}
                <div className="absolute -inset-2 bg-yellow-400/30 rounded-full blur-xl animate-pulse"></div>
              </div>

              {/* 标题文字 */}
              <div>
                <h2 className="text-xl font-bold text-white tracking-wide">春晚直播</h2>
                <p className="text-xs text-yellow-100 font-medium flex items-center gap-1">
                  <span className="inline-block w-2 h-2 bg-yellow-400 rounded-full animate-ping"></span>
                  辞旧迎新，共度佳节
                </p>
              </div>
            </div>

            {/* 右侧按钮 */}
            <div className="flex items-center gap-2">
              {/* 最小化/恢复按钮 */}
              <button
                onClick={handleMinimize}
                className="p-2 rounded-xl bg-[#181b22]/10 hover:bg-[#181b22]/20 backdrop-blur-sm transition-all duration-300 hover:scale-110 active:scale-95 group"
                title={isMinimized ? '恢复' : '最小化'}
              >
                {isMinimized ? (
                  <svg className="w-5 h-5 text-white group-hover:text-yellow-200 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 text-white group-hover:text-yellow-200 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                  </svg>
                )}
              </button>

              {/* 关闭按钮 */}
              <button
                onClick={handleClose}
                className="p-2 rounded-xl bg-[#181b22]/10 hover:bg-red-500 backdrop-blur-sm transition-all duration-300 hover:scale-110 hover:rotate-90 active:scale-95 group"
                title="关闭"
              >
                <svg className="w-5 h-5 text-white group-hover:text-yellow-200 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* 内容区域 */}
          {!isMinimized && (
            <>
              {/* 直播源选择器 */}
              <div className="relative px-6 py-4 bg-gradient-to-b from-white/50 to-red-50/50 backdrop-blur-sm border-b border-red-500/20">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {/* 图标 */}
                    <div className="w-8 h-8 bg-gradient-to-br from-red-100 to-orange-100 rounded-lg flex items-center justify-center">
                      <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </div>
                    {/* 标签 */}
                    <span className="text-sm font-semibold text-red-300">直播源选择</span>
                  </div>

                  {/* 直播源按钮 */}
                  <div className="flex gap-2 items-center">
                    {LIVE_SOURCES.map((source) => (
                      <button
                        key={source.id}
                        onClick={() => handleSwitchSource(source)}
                        className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all duration-300 transform hover:scale-105 active:scale-95 ${
                          currentSource.id === source.id
                            ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow-lg shadow-red-500/30'
                            : 'bg-[#181b22] text-[#e5e7eb] border-2 border-[#2d323c] hover:border-red-300 hover:text-red-400'
                        }`}
                      >
                        {source.icon} {source.name}
                      </button>
                    ))}

                    {/* 在新窗口打开按钮 */}
                    <a
                      href={currentSource.embedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-orange-500 to-yellow-500 text-white shadow-lg hover:shadow-orange-500/30 transition-all duration-300 transform hover:scale-105 active:scale-95"
                      title="在新窗口打开观看"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      新窗口打开
                    </a>
                  </div>
                </div>
              </div>

              {/* 视频播放器 */}
              <div className={`relative ${isMobile ? 'w-full h-[70vh]' : 'aspect-video'} bg-gradient-to-br from-gray-900 to-black shadow-inner`}>
                {/* HLS播放器 */}
                <HlsPlayer
                  roomId={extractRoomId(currentSource.embedUrl)}
                  className={`w-full h-full ${isMobile ? 'min-h-[70vh]' : ''}`}
                  onError={(error) => {
                    console.error('播放器错误:', error);
                  }}
                />

                {/* 播放器装饰边框 */}
                <div className="absolute inset-0 pointer-events-none">
                  {/* 顶部装饰线 */}
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent opacity-50"></div>
                  {/* 底部装饰线 */}
                  <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent opacity-50"></div>
                  {/* 左侧装饰线 */}
                  <div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-transparent via-red-500 to-transparent opacity-50"></div>
                  {/* 右侧装饰线 */}
                  <div className="absolute right-0 top-0 h-full w-1 bg-gradient-to-b from-transparent via-red-500 to-transparent opacity-50"></div>
                </div>

                {/* 移动端全屏按钮 */}
                {isMobile && (
                  <button
                    onClick={() => {
                      const element = document.querySelector('video');
                      if (element instanceof HTMLElement) {
                        if (element.requestFullscreen) {
                          element.requestFullscreen();
                        } else if ((element as any).webkitRequestFullscreen) {
                          (element as any).webkitRequestFullscreen();
                        } else if ((element as any).mozRequestFullScreen) {
                          (element as any).mozRequestFullScreen();
                        } else if ((element as any).msRequestFullscreen) {
                          (element as any).msRequestFullscreen();
                        }
                      }
                    }}
                    className="absolute top-4 right-4 flex items-center gap-2 px-3 py-1.5 bg-[#181b22]/90 backdrop-blur-sm rounded-full shadow-lg z-20 hover:bg-[#181b22] transition-all duration-300"
                    title="全屏观看"
                  >
                    <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                    </svg>
                    <span className="text-xs font-semibold text-red-400">全屏</span>
                  </button>
                )}
              </div>

              {/* 底部提示 */}
              <div className={`relative ${isMobile ? 'px-4 py-3' : 'px-6 py-4'} bg-gradient-to-b from-red-50/50 to-white/50 backdrop-blur-sm border-t border-red-500/20`}>
                <div className={`${isMobile ? 'flex-col gap-2' : 'flex items-center justify-between'}`}>
                  {/* 左侧信息 */}
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-red-100 to-orange-100 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                      <span className="text-xl">🎆</span>
                    </div>
                    <div>
                      <p className={`${isMobile ? 'text-xs' : 'text-sm'} text-[#9ca3af]`}>正在播放</p>
                      <p className={`${isMobile ? 'text-base' : 'text-lg'} font-bold text-red-400`}>
                        {currentSource.icon} {currentSource.name}
                      </p>
                    </div>
                  </div>

                  {/* 右侧按钮 */}
                  <div className={`flex ${isMobile ? 'w-full' : 'items-center'} gap-3 flex-wrap`}>
                    {/* 提示文字 */}
                    <div className={`${isMobile ? 'flex-1' : ''} flex items-center gap-2 px-4 py-2 bg-orange-500/10 rounded-xl border border-orange-500/25`}>
                      <svg className="w-4 h-4 text-orange-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <span className={`${isMobile ? 'text-[10px]' : 'text-xs'} text-orange-300`}>
                        {isMobile ? '如无法播放，请点击"新窗口打开"' : '如无法播放，请点击上方"新窗口打开"'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* 最小化后的内容 */}
          {isMinimized && (
            <div className="relative px-6 py-6">
              {/* 背景装饰 */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-gradient-to-br from-red-300/20 to-orange-300/20 rounded-full blur-2xl"></div>
              </div>

              {/* 内容 */}
              <div className="relative text-center">
                {/* 图标 */}
                <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-red-100 to-orange-100 rounded-2xl mb-4 shadow-lg">
                  <span className="text-4xl animate-bounce">🎊</span>
                </div>

                {/* 文字 */}
                <p className="text-lg font-bold text-[#e5e7eb] mb-1">春晚直播正在播放</p>
                <p className="text-sm text-[#9ca3af] mb-4">点击下方按钮继续观看</p>

                {/* 直播源按钮 */}
                <div className="flex gap-3 justify-center items-center flex-wrap">
                  {LIVE_SOURCES.map((source) => (
                    <button
                      key={source.id}
                      onClick={() => {
                        handleSwitchSource(source);
                        setIsMinimized(false);
                      }}
                      className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-300 transform hover:scale-105 active:scale-95 ${
                        currentSource.id === source.id
                          ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow-lg shadow-red-500/30'
                          : 'bg-[#181b22] text-[#e5e7eb] border-2 border-[#2d323c] hover:border-red-300 hover:text-red-400 shadow-md'
                      }`}
                    >
                      {source.icon} {source.name}
                    </button>
                  ))}

                  {/* 在新窗口打开按钮 */}
                  <a
                    href={currentSource.embedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-orange-500 to-yellow-500 text-white shadow-lg hover:shadow-orange-500/30 transition-all duration-300 transform hover:scale-105 active:scale-95"
                    title="在新窗口打开观看"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                    新窗口打开
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 悬浮按钮（用于重新打开） */}
      {isOpen && isMinimized && (
        <button
          onClick={() => setIsMinimized(false)}
          className={`fixed ${isMobile ? 'bottom-4 right-4' : 'bottom-6 right-6'} z-[201] flex items-center gap-3 ${isMobile ? 'px-4 py-3' : 'px-6 py-4'} bg-gradient-to-r from-red-600 via-red-500 to-orange-500 text-white ${isMobile ? 'rounded-xl' : 'rounded-2xl'} shadow-[0_8px_24px_rgba(211,47,47,0.4)] hover:shadow-[0_12px_32px_rgba(211,47,47,0.5)] transition-all duration-300 hover:scale-110 active:scale-95 group`}
        >
          {/* 图标 */}
          <div className="relative">
            <span className={`${isMobile ? 'text-xl' : 'text-2xl'} group-hover:animate-bounce transition-transform`}>🎊</span>
            <div className="absolute -inset-1 bg-yellow-400/30 rounded-full blur-xl animate-pulse"></div>
          </div>

          {/* 文字 */}
          <div className="flex flex-col items-start">
            <span className={`${isMobile ? 'text-base' : 'font-bold text-lg'}`}>春晚直播</span>
            <span className={`${isMobile ? 'text-[10px]' : 'text-xs'} text-yellow-100`}>点击继续观看</span>
          </div>

          {/* 直播标识 */}
          <div className="relative flex h-4 w-4 ml-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-300 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-yellow-300"></span>
          </div>

          {/* 装饰光晕 */}
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
        </button>
      )}
    </>
  );
}
