'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useMusic } from './MusicContext';
import { 
  SidebarSettingsPanel, 
  SidebarSettingsButton, 
  getSidebarConfig, 
  saveSidebarConfig,
  type SidebarConfig 
} from './SidebarSettings';

// 图标组件
const Icons = {
  Play: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M8 5v14l11-7z"/>
    </svg>
  ),
  Pause: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>
    </svg>
  ),
  SkipNext: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
    </svg>
  ),
  SkipPrevious: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
    </svg>
  ),
  Music: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M9 18V5l12-2v13"/>
      <circle cx="6" cy="18" r="3"/>
      <circle cx="18" cy="16" r="3"/>
    </svg>
  ),
  Volume: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19"/>
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
    </svg>
  ),
  VolumeMute: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19"/>
      <line x1="23" y1="9" x2="17" y2="15"/>
      <line x1="17" y1="9" x2="23" y2="15"/>
    </svg>
  ),
  ChevronRight: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polyline points="9 18 15 12 9 6"/>
    </svg>
  ),
  ChevronLeft: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polyline points="15 18 9 12 15 6"/>
    </svg>
  ),
  X: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  ),
};

// 音频波形动画
function AudioWave() {
  return (
    <div className="flex items-center gap-[2px] h-3">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="w-[2px] bg-gray-600 rounded-full"
          style={{
            animation: `wave 0.8s ease-in-out infinite`,
            animationDelay: `${i * 100}ms`,
            height: '100%',
          }}
        />
      ))}
      <style jsx>{`
        @keyframes wave {
          0%, 100% { transform: scaleY(0.4); }
          50% { transform: scaleY(1); }
        }
      `}</style>
    </div>
  );
}

// 侧边栏位置设置
const SIDEBAR_POSITION_KEY = 'sidebarPosition';

export default function MusicSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { 
    currentTrack, 
    isPlaying, 
    progress, 
    duration, 
    volume,
    togglePlay, 
    nextTrack, 
    prevTrack,
    seek,
    setVolume 
  } = useMusic();
  
  const [isVisible, setIsVisible] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState<SidebarConfig>({
    position: 'left',
    verticalPosition: 'center',
    collapsedWidth: 56,
    expandedWidth: 240,
    opacity: 0.65,
    borderRadius: 16,
    offsetX: 0,
  });
  
  // 拖动状态
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });
  
  // 兼容旧的位置设置
  const position = config.position;
  
  const progressRef = useRef<HTMLDivElement>(null);
  const volumeRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  
  // 检测移动端
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);
  
  // 加载配置
  useEffect(() => {
    const savedConfig = getSidebarConfig();
    setConfig(savedConfig);
  }, []);
  
  // 保存位置设置（兼容旧逻辑）
  const togglePosition = useCallback(() => {
    setIsAnimating(true);
    const newConfig = { 
      ...config, 
      position: (position === 'left' ? 'right' : 'left') as 'left' | 'right' 
    };
    setConfig(newConfig);
    saveSidebarConfig(newConfig);
    setTimeout(() => setIsAnimating(false), 300);
  }, [config, position]);
  
  // 配置变更处理
  const handleConfigChange = useCallback((newConfig: SidebarConfig) => {
    setConfig(newConfig);
  }, []);
  
  // 切换显示/隐藏
  const toggleVisibility = useCallback(() => {
    setIsAnimating(true);
    setIsVisible(prev => !prev);
    setTimeout(() => setIsAnimating(false), 300);
  }, []);
  
  // 拖动处理
  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    dragStartRef.current = {
      x: clientX,
      y: clientY,
      offsetX: dragOffset.x,
      offsetY: dragOffset.y,
    };
    
    setIsDragging(true);
  }, [dragOffset]);
  
  const handleDragMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isDragging) return;
    
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    const deltaX = clientX - dragStartRef.current.x;
    const deltaY = clientY - dragStartRef.current.y;
    
    // 限制水平拖动范围
    const maxX = 100;
    const newOffsetX = Math.max(-maxX, Math.min(maxX, dragStartRef.current.offsetX + deltaX));
    
    // 限制垂直拖动范围
    const maxY = window.innerHeight * 0.3;
    const newOffsetY = Math.max(-maxY, Math.min(maxY, dragStartRef.current.offsetY + deltaY));
    
    setDragOffset({ x: newOffsetX, y: newOffsetY });
  }, [isDragging]);
  
  const handleDragEnd = useCallback(() => {
    if (!isDragging) return;
    
    setIsDragging(false);
    
    // 如果拖动超过一半，切换到另一侧
    const threshold = 50;
    if (Math.abs(dragOffset.x) > threshold) {
      const newPosition = dragOffset.x > 0 ? 'right' : 'left';
      if (newPosition !== config.position) {
        const newConfig = { ...config, position: newPosition as 'left' | 'right' };
        setConfig(newConfig);
        saveSidebarConfig(newConfig);
      }
    }
    
    // 重置偏移
    setDragOffset({ x: 0, y: 0 });
  }, [isDragging, dragOffset.x, config]);
  
  // 拖动事件监听
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleDragMove);
      window.addEventListener('mouseup', handleDragEnd);
      window.addEventListener('touchmove', handleDragMove);
      window.addEventListener('touchend', handleDragEnd);
      
      return () => {
        window.removeEventListener('mousemove', handleDragMove);
        window.removeEventListener('mouseup', handleDragEnd);
        window.removeEventListener('touchmove', handleDragMove);
        window.removeEventListener('touchend', handleDragEnd);
      };
    }
  }, [isDragging, handleDragMove, handleDragEnd]);
  
  // 计算进度百分比
  const progressPercent = duration ? (progress / duration) * 100 : 0;
  
  // 格式化时间
  const formatTime = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };
  
  // 进度条拖动
  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressRef.current || !duration) return;
    const rect = progressRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seek(percent * duration);
  };
  
  // 音量条拖动
  const handleVolumeClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!volumeRef.current) return;
    const rect = volumeRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setVolume(percent);
  };
  
  // 在音乐页面隐藏侧边栏
  if (pathname === '/music') {
    return null;
  }

  const isRight = position === 'right';

  return (
    <>
      {/* 触发按钮 - 侧边栏隐藏时显示 */}
      {!isVisible && (
        <button
          onClick={toggleVisibility}
          className={`
            fixed top-1/2 -translate-y-1/2 z-[100]
            w-10 h-16 glass-heavy
            rounded-xl flex items-center justify-center 
            hover:bg-[#181b22]/90 active:scale-95
            transition-all duration-300 shadow-lg
            ${position === 'right' ? 'right-3' : 'left-3'}
          `}
          style={{
            animation: 'scaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {position === 'right' ? (
            <Icons.ChevronLeft size={18} />
          ) : (
            <Icons.ChevronRight size={18} />
          )}
        </button>
      )}
      
      {/* 移动端遮罩层 */}
      {isMobile && isVisible && isExpanded && (
        <div 
          className="fixed inset-0 bg-black/30 z-[90]"
          onClick={() => setIsExpanded(false)}
          style={{ animation: 'fadeIn 0.2s ease-out' }}
        />
      )}
      
      {/* 侧边栏主体 - 固定在屏幕边缘 */}
      <div 
        ref={sidebarRef}
        className={`
          fixed z-[100] 
          ${isMobile ? 'bottom-0 left-0 right-0 top-auto' : 'top-0 h-full'}
          ${isMobile ? '' : (isRight ? 'right-0' : 'left-0')}
        `}
        style={{
          transform: isVisible 
            ? 'translateX(0) translateY(0)' 
            : (isMobile 
                ? 'translateY(100%)' 
                : (isRight ? 'translateX(100%)' : 'translateX(-100%)')),
          filter: isAnimating ? 'blur(2px)' : 'blur(0)',
          transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* 桌面端侧边栏 */}
        {!isMobile && (
          <div
            className={`
              flex flex-col
              overflow-hidden
              shadow-2xl
              ${position === 'right' ? 'rounded-l-2xl' : 'rounded-r-2xl'}
            `}
            onMouseEnter={() => setIsExpanded(true)}
            onMouseLeave={() => setIsExpanded(false)}
            style={{
              position: 'fixed',
              top: config.verticalPosition === 'top' ? '20px' : 
                    config.verticalPosition === 'bottom' ? 'auto' : '50%',
              bottom: config.verticalPosition === 'bottom' ? '20px' : 'auto',
              transform: config.verticalPosition === 'center' 
                ? `translateY(calc(-50% + ${dragOffset.y}px)) translateX(${dragOffset.x}px)`
                : `translateX(${dragOffset.x}px) translateY(${dragOffset.y}px)`,
              height: config.verticalPosition === 'center' ? 'auto' : '60vh',
              maxHeight: config.verticalPosition === 'center' ? '80vh' : '60vh',
              width: isExpanded ? config.expandedWidth : config.collapsedWidth,
              [position]: '0',
              borderRadius: position === 'right' 
                ? `${config.borderRadius}px 0 0 ${config.borderRadius}px`
                : `0 ${config.borderRadius}px ${config.borderRadius}px 0`,
              background: `rgba(255, 255, 255, ${config.opacity})`,
              backdropFilter: 'blur(24px) saturate(150%)',
              WebkitBackdropFilter: 'blur(24px) saturate(150%)',
              border: '1px solid rgba(255, 255, 255, 0.25)',
              borderRight: position === 'left' ? 'none' : undefined,
              borderLeft: position === 'right' ? 'none' : undefined,
              animation: isVisible && !isDragging ? 'sidebarSlideIn 0.4s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
              transition: isDragging ? 'none' : 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
              cursor: isDragging ? 'grabbing' : 'default',
            }}
          >
            {/* 拖动手柄 */}
            <div
              onMouseDown={handleDragStart}
              onTouchStart={handleDragStart}
              className={`
                flex items-center justify-center py-2 cursor-grab active:cursor-grabbing
                ${isDragging ? 'bg-blue-500/10' : 'hover:bg-[#0f1117]'}
                transition-colors
              `}
              style={{
                touchAction: 'none',
              }}
            >
              <div className="flex flex-col gap-1">
                <div className="w-8 h-1 bg-gray-300 rounded-full" />
              </div>
            </div>
            
            {/* 音乐控制区域 */}
            <div className="p-3 border-b border-[#23272f]/50">
              <div
                onClick={() => router.push('/music')}
                className={`
                  w-full rounded-xl overflow-hidden cursor-pointer
                  transition-all duration-300
                  ${isExpanded ? 'bg-[#23272f]/80 p-3' : 'bg-[#23272f]/80 p-2'}
                  hover:bg-[#2d323c]/80 active:scale-[0.98]
                `}
              >
                {currentTrack ? (
                  <>
                    {/* 展开模式 */}
                    {isExpanded && (
                      <div style={{ animation: 'fadeInUp 0.3s ease-out' }}>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-[#2d323c] rounded-lg flex items-center justify-center flex-shrink-0">
                            {isPlaying ? (
                              <AudioWave />
                            ) : (
                              <Icons.Music size={18} className="text-[#6b7280]" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0 text-left">
                            <p className="text-sm text-[#f9fafb] font-medium truncate">
                              {currentTrack.title}
                            </p>
                            <p className="text-xs text-[#9ca3af] truncate">
                              {currentTrack.artist}
                            </p>
                          </div>
                        </div>
                        
                        {/* 进度条 */}
                        <div 
                          ref={progressRef}
                          onClick={handleProgressClick}
                          className="mt-3 cursor-pointer group"
                        >
                          <div className="h-1.5 bg-[#2d323c] rounded-full overflow-hidden relative">
                            <div 
                              className="h-full bg-gray-900 transition-all duration-100"
                              style={{ width: `${progressPercent}%` }}
                            />
                          </div>
                          <div className="flex justify-between mt-1">
                            <span className="text-[10px] text-[#6b7280]">{formatTime(progress)}</span>
                            <span className="text-[10px] text-[#6b7280]">{formatTime(duration)}</span>
                          </div>
                        </div>
                        
                        {/* 播放控制 */}
                        <div className="flex items-center justify-center gap-1 mt-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); prevTrack(); }}
                            className="w-8 h-8 flex items-center justify-center text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#2d323c] rounded-full transition-all duration-200 active:scale-90"
                          >
                            <Icons.SkipPrevious size={16} />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); togglePlay(); }}
                            className="w-10 h-10 flex items-center justify-center bg-gray-900 text-white rounded-full hover:bg-gray-800 transition-all duration-200 active:scale-90"
                          >
                            {isPlaying ? <Icons.Pause size={16} /> : <Icons.Play size={16} />}
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); nextTrack(); }}
                            className="w-8 h-8 flex items-center justify-center text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#2d323c] rounded-full transition-all duration-200 active:scale-90"
                          >
                            <Icons.SkipNext size={16} />
                          </button>
                        </div>
                        
                        {/* 音量控制 */}
                        <div className="flex items-center gap-2 mt-3 px-1">
                          <button 
                            onClick={(e) => { e.stopPropagation(); setVolume(volume > 0 ? 0 : 0.7); }}
                            className="text-[#6b7280] hover:text-[#9ca3af] transition-colors"
                          >
                            {volume === 0 ? <Icons.VolumeMute size={14} /> : <Icons.Volume size={14} />}
                          </button>
                          <div 
                            ref={volumeRef}
                            onClick={handleVolumeClick}
                            className="flex-1 h-1 bg-[#2d323c] rounded-full overflow-hidden cursor-pointer relative"
                          >
                            <div 
                              className="h-full bg-gray-900 transition-all duration-100"
                              style={{ width: `${volume * 100}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-[#6b7280] w-6 text-right">{Math.round(volume * 100)}</span>
                        </div>
                      </div>
                    )}
                    
                    {/* 收起模式 */}
                    {!isExpanded && (
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-10 h-10 bg-[#2d323c] rounded-lg flex items-center justify-center">
                          {isPlaying ? (
                            <AudioWave />
                          ) : (
                            <Icons.Music size={18} className="text-[#6b7280]" />
                          )}
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); togglePlay(); }}
                          className="w-8 h-8 flex items-center justify-center bg-gray-900 text-white rounded-full hover:bg-gray-800 transition-colors active:scale-90"
                        >
                          {isPlaying ? <Icons.Pause size={12} /> : <Icons.Play size={12} />}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className={`${isExpanded ? 'py-2' : ''} flex flex-col items-center`}>
                    <div className="w-10 h-10 bg-[#2d323c] rounded-lg flex items-center justify-center">
                      <Icons.Music size={18} className="text-[#6b7280]" />
                    </div>
                    {isExpanded && (
                      <p className="text-xs text-[#6b7280] text-center mt-2">点击选择音乐</p>
                    )}
                  </div>
                )}
              </div>
            </div>
            
            {/* 底部操作区 */}
            <div className="p-3 border-t border-[#23272f]/50 mt-auto">
              {/* 设置按钮 */}
              <SidebarSettingsButton 
                onClick={() => setShowSettings(true)}
                isExpanded={isExpanded}
              />
              
              {/* 位置切换按钮 */}
              <button
                onClick={togglePosition}
                className={`
                  w-full flex items-center gap-3 rounded-xl transition-all duration-200 mt-2
                  ${isExpanded ? 'px-3 py-2.5 justify-between bg-[#23272f]/80 hover:bg-[#2d323c]/80' : 'py-2.5 justify-center'}
                  active:scale-95
                `}
              >
                <div className="w-8 h-8 rounded-lg bg-[#2d323c] flex items-center justify-center">
                  {position === 'right' ? <Icons.ChevronRight size={16} /> : <Icons.ChevronLeft size={16} />}
                </div>
                {isExpanded && (
                  <span className="text-sm text-[#9ca3af]">移到{position === 'right' ? '左' : '右'}侧</span>
                )}
              </button>
              
              {/* 隐藏按钮 */}
              <button
                onClick={toggleVisibility}
                className={`
                  w-full flex items-center gap-3 rounded-xl transition-all duration-200 mt-2
                  ${isExpanded ? 'px-3 py-2.5 justify-between bg-[#23272f]/80 hover:bg-[#2d323c]/80' : 'py-2.5 justify-center'}
                  active:scale-95
                `}
              >
                <div className="w-8 h-8 rounded-lg bg-[#2d323c] flex items-center justify-center">
                  <Icons.X size={16} />
                </div>
                {isExpanded && (
                  <span className="text-sm text-[#9ca3af]">隐藏侧边栏</span>
                )}
              </button>
            </div>
          </div>
        )}
        
        {/* 移动端底部音乐栏 */}
        {isMobile && (
          <div
            className="glass-heavy border-t border-[#23272f]/50 w-full"
            style={{
              animation: isVisible ? 'slideInFromBottom 0.4s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
            }}
          >
            {/* 拖动手柄 */}
            <div className="flex justify-center py-2" onClick={() => setIsExpanded(!isExpanded)}>
              <div className="w-10 h-1 bg-gray-300 rounded-full" />
            </div>
            
            <div className="px-4 pb-4">
              {currentTrack ? (
                <div>
                  <div 
                    className="flex items-center gap-3 cursor-pointer"
                    onClick={() => router.push('/music')}
                  >
                    <div className="w-12 h-12 bg-[#2d323c] rounded-xl flex items-center justify-center flex-shrink-0">
                      {isPlaying ? (
                        <AudioWave />
                      ) : (
                        <Icons.Music size={20} className="text-[#6b7280]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#f9fafb] truncate">
                        {currentTrack.title}
                      </p>
                      <p className="text-xs text-[#9ca3af] truncate">
                        {currentTrack.artist}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); prevTrack(); }}
                        className="w-9 h-9 flex items-center justify-center text-[#9ca3af] active:scale-90"
                      >
                        <Icons.SkipPrevious size={18} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); togglePlay(); }}
                        className="w-11 h-11 flex items-center justify-center bg-gray-900 text-white rounded-full active:scale-90"
                      >
                        {isPlaying ? <Icons.Pause size={18} /> : <Icons.Play size={18} />}
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); nextTrack(); }}
                        className="w-9 h-9 flex items-center justify-center text-[#9ca3af] active:scale-90"
                      >
                        <Icons.SkipNext size={18} />
                      </button>
                    </div>
                  </div>
                  
                  {/* 进度条 */}
                  <div 
                    ref={progressRef}
                    onClick={handleProgressClick}
                    className="mt-2 cursor-pointer"
                  >
                    <div className="h-1 bg-[#2d323c] rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gray-900 transition-all duration-100"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                    <div className="flex justify-between mt-1">
                      <span className="text-[10px] text-[#6b7280]">{formatTime(progress)}</span>
                      <span className="text-[10px] text-[#6b7280]">{formatTime(duration)}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div 
                  className="flex items-center gap-3 cursor-pointer py-2"
                  onClick={() => router.push('/music')}
                >
                  <div className="w-12 h-12 bg-[#2d323c] rounded-xl flex items-center justify-center">
                    <Icons.Music size={20} className="text-[#6b7280]" />
                  </div>
                  <p className="text-sm text-[#6b7280]">点击选择音乐</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* 设置面板 */}
      <SidebarSettingsPanel
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        config={config}
        onConfigChange={handleConfigChange}
      />
      
      {/* CSS动画关键帧 */}
      <style jsx global>{`
        @keyframes sidebarSlideIn {
          from {
            opacity: 0;
            transform: translateX(${position === 'right' ? '20px' : '-20px'});
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        @keyframes slideInFromBottom {
          from {
            transform: translateY(100%);
          }
          to {
            transform: translateY(0);
          }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.9);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
}
