'use client';

import { memo, useState, useCallback, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import UserAvatar from './user-avatar';
import LevelBadge from './level-badge';
import { VideoAccountBadges } from './video-account-badges';
import { 
  StarIcon, 
  MessageCircleIcon, 
  HeartIcon, 
  PinIcon,
  ShieldIcon,
  AwardIcon,
} from './icons';

interface Post {
  id: number;
  userId: number;
  title: string;
  content: string;
  author: string;
  authorUsername?: string;
  authorEmail?: string;
  experience: number;
  category: string;
  createdAt: string;
  likes: number;
  comments: number;
  image?: string;
  isMascot?: boolean;
  isAdmin?: boolean;
  isTechSupport?: boolean;
  isFeatured?: boolean;
  isPinned?: boolean;
  isLiked?: boolean;
  channelId?: number;
  channelName?: string;
  // 新增字段
  location?: string;
  latitude?: number;
  longitude?: number;
  topics?: { id: number; name: string }[];
  video?: { videoKey: string; duration: number; videoUrl?: string } | null;
  poll?: { id: number; question: string } | null;
  postType?: string;
}

// SVG图标
function HashIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <line x1="4" y1="9" x2="20" y2="9"/>
      <line x1="4" y1="15" x2="20" y2="15"/>
      <line x1="10" y1="3" x2="8" y2="21"/>
      <line x1="16" y1="3" x2="14" y2="21"/>
    </svg>
  );
}

function MapPinIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
      <circle cx="12" cy="10" r="3"/>
    </svg>
  );
}

function VideoIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polygon points="23 7 16 12 23 17 23 7"/>
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
    </svg>
  );
}

function BarChartIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <line x1="12" y1="20" x2="12" y2="10"/>
      <line x1="18" y1="20" x2="18" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="16"/>
    </svg>
  );
}

interface PostCardProps {
  post: Post;
  mode: 'list' | 'grid';
  onLike: (postId: number, e: React.MouseEvent) => void;
  isLiked: boolean;
  isLiking: boolean;
  formatTime: (dateStr: string) => string;
  getCategoryColor: (category: string) => string;
}

// 高级点赞粒子效果 - 带动态模糊
function LikeParticlesAdvanced({ show }: { show: boolean }) {
  if (!show) return null;
  
  const particles = [
    { angle: -90, distance: 35, delay: 0, color: '#ef4444', size: 3 },
    { angle: -60, distance: 40, delay: 25, color: '#f97316', size: 2.5 },
    { angle: -30, distance: 38, delay: 15, color: '#fbbf24', size: 2 },
    { angle: 0, distance: 42, delay: 35, color: '#ef4444', size: 3 },
    { angle: 30, distance: 36, delay: 10, color: '#f97316', size: 2.5 },
    { angle: 60, distance: 40, delay: 30, color: '#fbbf24', size: 2 },
    { angle: 90, distance: 35, delay: 20, color: '#ef4444', size: 3 },
    { angle: 120, distance: 38, delay: 40, color: '#f97316', size: 2.5 },
    { angle: 150, distance: 40, delay: 5, color: '#fbbf24', size: 2 },
    { angle: 180, distance: 42, delay: 45, color: '#ef4444', size: 3 },
    { angle: -120, distance: 36, delay: 50, color: '#f97316', size: 2.5 },
    { angle: -150, distance: 38, delay: 55, color: '#fbbf24', size: 2 },
  ];
  
  return (
    <div className="absolute inset-0 pointer-events-none">
      {particles.map((p, i) => (
        <div
          key={i}
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: p.size,
            height: p.size,
            background: p.color,
            boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
            animation: 'particleBurstAdvanced 0.7s cubic-bezier(0.23, 1, 0.32, 1) forwards',
            animationDelay: `${p.delay}ms`,
            opacity: 0,
            ['--tx' as string]: `${Math.cos(p.angle * Math.PI / 180) * p.distance}px`,
            ['--ty' as string]: `${Math.sin(p.angle * Math.PI / 180) * p.distance}px`,
          }}
        />
      ))}
      <style jsx>{`
        @keyframes particleBurstAdvanced {
          0% {
            opacity: 1;
            transform: translate(-50%, -50%) scale(0.3);
            filter: blur(0);
          }
          40% {
            opacity: 1;
            filter: blur(1px);
          }
          100% {
            opacity: 0;
            transform: translate(
              calc(-50% + var(--tx)),
              calc(-50% + var(--ty))
            ) scale(1.2);
            filter: blur(3px);
          }
        }
      `}</style>
    </div>
  );
}

// 涟漪效果组件
function RippleEffect({ x, y, show }: { x: number; y: number; show: boolean }) {
  if (!show) return null;
  
  return (
    <span
      className="absolute rounded-full pointer-events-none"
      style={{
        left: x,
        top: y,
        width: 10,
        height: 10,
        transform: 'translate(-50%, -50%)',
        background: 'rgba(0, 0, 0, 0.1)',
        animation: 'rippleExpand 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      }}
    />
  );
}

function PostCard({ post, mode, onLike, isLiked, isLiking, formatTime, getCategoryColor }: PostCardProps) {
  const router = useRouter();
  const [showParticles, setShowParticles] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});
  const [ripple, setRipple] = useState<{ x: number; y: number; show: boolean }>({ x: 0, y: 0, show: false });
  const cardRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  // 进入视图动画
  useEffect(() => {
    // 立即设置为可见，避免空白
    setIsVisible(true);
    
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '50px' }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // 陀螺仪效果（移动端）
  useEffect(() => {
    let isListening = false;
    
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (!cardRef.current) return;
      
      // gamma: 左右倾斜 (-90 到 90)
      // beta: 前后倾斜 (-180 到 180)
      const gamma = e.gamma || 0;
      const beta = e.beta || 0;
      
      // 限制倾斜范围
      const rotateY = Math.max(-8, Math.min(8, gamma / 10));
      const rotateX = Math.max(-8, Math.min(8, (beta - 45) / 10));
      
      setTiltStyle({
        transform: `perspective(1000px) rotateX(${-rotateX}deg) rotateY(${rotateY}deg) scale(1.01)`,
        transition: 'transform 0.05s ease-out',
      });
    };

    // 检测是否是移动设备
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    if (isMobile && 'DeviceOrientationEvent' in window) {
      // iOS 13+ 需要请求权限
      if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
        // 用户需要点击才能请求权限，这里先不自动请求
        // 在卡片点击时请求
      } else {
        window.addEventListener('deviceorientation', handleOrientation);
        isListening = true;
      }
    }

    return () => {
      if (isListening) {
        window.removeEventListener('deviceorientation', handleOrientation);
      }
    };
  }, []);

  // 3D倾斜效果
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    
    const rect = cardRef.current.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const rotateX = ((mouseY - centerY) / centerY) * -5;
    const rotateY = ((mouseX - centerX) / centerX) * 5;
    
    setTiltStyle({
      transform: `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.02)`,
      transition: 'transform 0.1s ease-out',
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setTiltStyle({
      transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1)',
      transition: 'transform 0.4s cubic-bezier(0.23, 1, 0.32, 1)',
    });
  }, []);

  // 涟漪效果
  const createRipple = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    
    const rect = cardRef.current.getBoundingClientRect();
    setRipple({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      show: true,
    });
    
    setTimeout(() => setRipple(prev => ({ ...prev, show: false })), 600);
  }, []);

  const handleLike = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (isLiking) return;
    
    if (!isLiked) {
      setShowParticles(true);
      setTimeout(() => setShowParticles(false), 700);
    }
    
    onLike(post.id, e);
  }, [isLiking, isLiked, onLike, post.id]);

  const handleUserClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    router.push(`/users/${post.userId}`);
  }, [router, post.userId]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    createRipple(e);
    
    // 添加按下的视觉效果
    setIsPressed(true);
    
    // 先执行退出动画，再跳转
    setTimeout(() => {
      router.push(`/posts/${post.id}`);
    }, 100);
  }, [router, post.id, createRipple]);

  // 列表模式
  if (mode === 'list') {
    return (
      <article
        ref={cardRef as React.RefObject<HTMLElement>}
        onClick={handleClick}
        onMouseMove={handleMouseMove as React.MouseEventHandler<HTMLElement>}
        onMouseLeave={handleMouseLeave as React.MouseEventHandler<HTMLElement>}
        onMouseDown={() => setIsPressed(true)}
        onMouseUp={() => setIsPressed(false)}
        onTouchStart={() => setIsPressed(true)}
        onTouchEnd={() => setIsPressed(false)}
        className={`
          lg-card lg-hover group relative rounded-2xl overflow-hidden cursor-pointer
          will-change-transform
          ${isPressed ? 'scale-[0.97] opacity-90' : ''}
        `}
        style={{
          ...tiltStyle,
          opacity: isVisible ? 1 : 0,
          transform: isVisible 
            ? tiltStyle.transform || 'translateY(0) scale(1)'
            : 'translateY(30px) scale(0.97)',
          filter: isPressed ? 'blur(1px)' : (isVisible ? 'blur(0)' : 'blur(8px)'),
          transition: isVisible 
            ? (tiltStyle.transform ? 'none' : 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)')
            : 'none',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2), 0 1px 3px rgba(0, 0, 0, 0.15)',
        }}
      >
        {/* 悬停时的高光 */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, transparent 50%)',
          }}
        />
        
        {/* 涟漪效果 */}
        <RippleEffect {...ripple} />

        {/* 标签行 */}
        <div className="flex items-center gap-1.5 px-4 pt-3 pb-2 flex-wrap">
          {post.isPinned && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-900 text-white shadow-sm">
              <PinIcon size={10} />
              置顶
            </span>
          )}
          {post.isFeatured && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500 text-white shadow-sm">
              <StarIcon size={10} />
              精选
            </span>
          )}
          {post.isAdmin && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-800 text-white shadow-sm">
              <ShieldIcon size={10} />
              官方
            </span>
          )}
          {post.isTechSupport && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500 text-white shadow-sm">
              <AwardIcon size={10} />
              技术支持
            </span>
          )}
          {post.channelName && (
            <span 
              onClick={(e) => {
                e.stopPropagation();
                if (post.channelId) router.push(`/channel-pro/${post.channelId}`);
              }}
              className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 cursor-pointer hover:bg-indigo-200 transition-colors"
            >
              {post.channelName}
            </span>
          )}
          <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${getCategoryColor(post.category)}`}>
            {post.category}
          </span>
        </div>

        {/* 内容区域 */}
        <div className="px-4 pb-3">
          <h3 className="text-base font-semibold text-[#f9fafb] mb-1.5 line-clamp-2 group-hover:text-[#e5e7eb] transition-colors">
            {post.title}
          </h3>
          <p className="text-sm text-[#9ca3af] line-clamp-2 leading-relaxed">
            {post.content}
          </p>
          
          {/* 话题标签 */}
          {post.topics && post.topics.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {post.topics.slice(0, 3).map((topic) => (
                <span 
                  key={topic.id}
                  className="inline-flex items-center gap-0.5 text-[10px] font-medium px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400"
                >
                  <HashIcon size={10} />
                  {topic.name}
                </span>
              ))}
            </div>
          )}
          
          {/* 附加信息行：位置、视频、投票 */}
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {post.location && (
              <span className="inline-flex items-center gap-1 text-[10px] text-[#6b7280]">
                <MapPinIcon size={10} />
                <span className="truncate max-w-[120px]">{post.location}</span>
              </span>
            )}
            {post.video && (
              <span className="inline-flex items-center gap-1 text-[10px] text-blue-500 bg-blue-500/10 px-1.5 py-0.5 rounded">
                <VideoIcon size={10} />
                视频
              </span>
            )}
            {post.poll && (
              <span className="inline-flex items-center gap-1 text-[10px] text-green-400 bg-green-500/10 px-1.5 py-0.5 rounded">
                <BarChartIcon size={10} />
                投票
              </span>
            )}
          </div>
        </div>

        {/* 图片 - 自适应高度 */}
        {post.image && (
          <div className="relative -mx-4 bg-[#23272f] overflow-hidden" style={{ maxHeight: '240px' }}>
            <img
              src={post.image}
              alt=""
              className={`
                w-full h-auto object-contain
                group-hover:scale-105
                ${imageLoaded ? 'opacity-100' : 'opacity-0'}
              `}
              style={{ 
                transition: 'all 500ms cubic-bezier(0.23, 1, 0.32, 1)',
                maxHeight: '240px',
              }}
              loading="lazy"
              onLoad={(e) => {
                setImageLoaded(true);
                const img = e.currentTarget;
                if (img.naturalHeight > 0 && img.naturalWidth > 0) {
                  const ratio = img.naturalHeight / img.naturalWidth;
                  if (ratio > 1.5) {
                    img.style.objectFit = 'cover';
                    img.style.maxHeight = '240px';
                  }
                }
              }}
            />
            {!imageLoaded && (
              <div className="absolute inset-0 animate-shimmer bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 bg-[length:200%_100%]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          </div>
        )}

        {/* 视频预览 - 自适应高度 */}
        {post.video && post.video.videoUrl && !post.image && (
          <div className="relative -mx-4 bg-black overflow-hidden" style={{ maxHeight: '240px' }}>
            <video
              src={post.video.videoUrl}
              className="w-full h-auto object-contain"
              style={{ maxHeight: '240px' }}
              muted
              playsInline
              preload="metadata"
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                  <polygon points="5 3 19 12 5 21 5 3"/>
                </svg>
              </div>
            </div>
            {post.video.duration > 0 && (
              <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/70 rounded text-[10px] text-white">
                {Math.floor(post.video.duration / 60)}:{String(Math.floor(post.video.duration % 60)).padStart(2, '0')}
              </div>
            )}
          </div>
        )}

        {/* 底部信息 */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-[#23272f]">
          <div className="flex items-center gap-2 min-w-0">
            <UserAvatar userId={post.userId} name={post.authorUsername || post.author} size="small" />
            <LevelBadge points={post.experience || 0} size="small" />
            <span
              onClick={handleUserClick}
              className="text-xs font-medium text-[#e5e7eb] hover:text-[#f9fafb] truncate transition-colors"
            >
              {post.authorUsername || post.author}
            </span>
            <VideoAccountBadges userId={post.userId} size="small" />
            <span className="text-xs text-[#6b7280] flex-shrink-0">{formatTime(post.createdAt)}</span>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              onClick={handleLike}
              disabled={isLiking}
              className={`
                relative flex items-center gap-1 text-xs
                transition-all duration-300 ease-out
                px-2 py-1 rounded-lg
                ${isLiked 
                  ? 'text-red-500 bg-red-500/10' 
                  : 'text-[#6b7280] hover:text-red-500 hover:bg-[#1a1f2b]0/10'
                }
              `}
            >
              <LikeParticlesAdvanced show={showParticles} />
              <span className={`
                transition-transform duration-300
                ${isLiked ? 'scale-110' : 'scale-100'}
                ${showParticles ? 'animate-heartbeat' : ''}
              `}>
                <HeartIcon size={14} filled={isLiked} />
              </span>
              <span className={`
                font-medium
                ${showParticles ? 'animate-likeCount' : ''}
              `}>
                {post.likes}
              </span>
            </button>
            <div className="flex items-center gap-1 text-xs text-[#6b7280] group-hover:text-[#9ca3af] transition-colors">
              <MessageCircleIcon size={14} />
              <span>{post.comments}</span>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // 大图/网格模式
  return (
    <article
      ref={cardRef as React.RefObject<HTMLElement>}
      onClick={handleClick}
      onMouseMove={handleMouseMove as React.MouseEventHandler<HTMLElement>}
      onMouseLeave={handleMouseLeave as React.MouseEventHandler<HTMLElement>}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onTouchStart={() => setIsPressed(true)}
      onTouchEnd={() => setIsPressed(false)}
      className={`
        lg-card lg-hover group relative rounded-2xl overflow-hidden cursor-pointer
        will-change-transform
        ${isPressed ? 'scale-[0.98]' : ''}
      `}
      style={{
        ...tiltStyle,
        opacity: isVisible ? 1 : 0,
        transform: isVisible 
          ? tiltStyle.transform || 'translateY(0) scale(1)'
          : 'translateY(30px) scale(0.95)',
        filter: isVisible ? 'blur(0)' : 'blur(8px)',
        transition: isVisible 
          ? (tiltStyle.transform ? 'none' : 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)')
          : 'none',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2), 0 1px 3px rgba(0, 0, 0, 0.15)',
      }}
    >
      {/* 悬停高光 */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"
        style={{
          background: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, transparent 50%)',
        }}
      />
      
      <RippleEffect {...ripple} />

      {/* 图片区域 - 自适应高度 */}
      {post.image && (
        <div className="relative bg-[#0f1117] overflow-hidden" style={{ maxHeight: '280px' }}>
          <img
            src={post.image}
            alt=""
            className={`
              w-full h-auto object-contain
              group-hover:scale-105
              ${imageLoaded ? 'opacity-100' : 'opacity-0'}
            `}
            style={{ 
              transition: 'all 500ms cubic-bezier(0.23, 1, 0.32, 1)',
              maxHeight: '280px',
            }}
            loading="lazy"
            onLoad={(e) => {
              setImageLoaded(true);
              // 获取图片实际比例，用于自适应
              const img = e.currentTarget;
              if (img.naturalHeight > 0 && img.naturalWidth > 0) {
                const ratio = img.naturalHeight / img.naturalWidth;
                // 如果图片太高，限制高度
                if (ratio > 1.5) {
                  img.style.objectFit = 'cover';
                  img.style.maxHeight = '280px';
                }
              }
            }}
          />
          {!imageLoaded && (
            <div className="absolute inset-0 animate-shimmer bg-gradient-to-r from-[#23272f] via-[#181b22] to-[#23272f] bg-[length:200%_100%]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          
          {/* 图片上的标签 */}
          <div className="absolute top-2 left-2 flex items-center gap-1 flex-wrap z-10">
            {post.isPinned && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-black/50 backdrop-blur-sm text-white">
                <PinIcon size={8} />
                置顶
              </span>
            )}
            {post.isFeatured && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-black/50 backdrop-blur-sm text-white">
                <StarIcon size={8} />
                精选
              </span>
            )}
          </div>
        </div>
      )}

      {/* 视频区域 - 自适应高度 */}
      {post.video && post.video.videoUrl && !post.image && (
        <div className="relative bg-black overflow-hidden" style={{ maxHeight: '280px' }}>
          <video
            src={post.video.videoUrl}
            className="w-full h-auto object-contain"
            style={{ maxHeight: '280px' }}
            muted
            playsInline
            preload="metadata"
          />
          {/* 视频播放图标 */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-12 h-12 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
            </div>
          </div>
          {/* 视频时长 */}
          {post.video.duration > 0 && (
            <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/70 rounded text-[10px] text-white">
              {Math.floor(post.video.duration / 60)}:{String(Math.floor(post.video.duration % 60)).padStart(2, '0')}
            </div>
          )}
          {/* 视频上的标签 */}
          <div className="absolute top-2 left-2 flex items-center gap-1 flex-wrap z-10">
            {post.isPinned && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-black/50 backdrop-blur-sm text-white">
                <PinIcon size={8} />
                置顶
              </span>
            )}
            {post.isFeatured && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-black/50 backdrop-blur-sm text-white">
                <StarIcon size={8} />
                精选
              </span>
            )}
          </div>
        </div>
      )}

      {/* 内容区域 */}
      <div className="p-3">
        {/* 分类标签 */}
        <div className="flex items-center gap-1.5 mb-2 flex-wrap">
          {!post.image && post.isPinned && (
            <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-gray-900 text-white">
              <PinIcon size={8} />
              置顶
            </span>
          )}
          {!post.image && post.isFeatured && (
            <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-amber-500 text-white">
              <StarIcon size={8} />
              精选
            </span>
          )}
          {!post.image && post.isAdmin && (
            <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-gray-800 text-white">
              <ShieldIcon size={8} />
              官方
            </span>
          )}
          {!post.image && post.isTechSupport && (
            <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500 text-white">
              <AwardIcon size={8} />
              技术支持
            </span>
          )}
          <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${getCategoryColor(post.category)}`}>
            {post.category}
          </span>
        </div>

        {/* 标题 */}
        <h3 className="text-sm font-semibold text-[#f9fafb] mb-1.5 line-clamp-2 group-hover:text-[#e5e7eb] transition-colors">
          {post.title}
        </h3>

        {/* 内容 */}
        {!post.image && (
          <p className="text-xs text-[#9ca3af] line-clamp-3 mb-2 leading-relaxed">
            {post.content}
          </p>
        )}

        {/* 底部信息 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            <UserAvatar userId={post.userId} name={post.authorUsername || post.author} size="small" />
            <span className="text-[10px] text-[#9ca3af] truncate">{post.authorUsername || post.author}</span>
            <VideoAccountBadges userId={post.userId} size="small" />
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={handleLike}
              disabled={isLiking}
              className={`
                relative flex items-center gap-0.5 text-[10px]
                transition-all duration-300
                px-1.5 py-0.5 rounded-md
                ${isLiked ? 'text-red-500 bg-red-500/10' : 'text-[#6b7280] hover:text-red-500 hover:bg-[#1a1f2b]0/10'}
              `}
            >
              <LikeParticlesAdvanced show={showParticles} />
              <span className={`
                transition-transform duration-300
                ${isLiked ? 'scale-110' : 'scale-100'}
                ${showParticles ? 'animate-heartbeat' : ''}
              `}>
                <HeartIcon size={12} filled={isLiked} />
              </span>
              <span className={showParticles ? 'animate-likeCount' : ''}>{post.likes}</span>
            </button>
            <div className="flex items-center gap-0.5 text-[10px] text-[#6b7280]">
              <MessageCircleIcon size={12} />
              <span>{post.comments}</span>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export default memo(PostCard);
