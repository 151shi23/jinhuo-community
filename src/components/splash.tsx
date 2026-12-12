'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';

interface SplashProps {
  onComplete?: () => void;
  enabled?: boolean;
}

type SplashType = 'default' | 'newyear' | 'none';

export default function Splash({ onComplete, enabled = true }: SplashProps) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);
  const [showButtons, setShowButtons] = useState(false);
  const [splashType, setSplashType] = useState<SplashType>('default');
  const [hasNewYearPermission, setHasNewYearPermission] = useState(false);
  const [permissionChecked, setPermissionChecked] = useState(false);
  const [isMobile, setIsMobile] = useState(false); // 是否是手机设备
  const videoRef = useRef<HTMLVideoElement>(null);

  // 检测是否是手机设备
  useEffect(() => {
    const checkMobile = () => {
      // 手机设备判断：宽度 < 768px
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // 初始化：读取用户设置并立即显示
  useEffect(() => {
    try {
      const userSettingsStr = localStorage.getItem('user_settings');
      let shouldShow = false;
      let type: SplashType = 'default';

      if (userSettingsStr) {
        const userSettings = JSON.parse(userSettingsStr);
        if (userSettings.splashEnabled && userSettings.splashType !== 'none') {
          shouldShow = true;
          type = userSettings.splashType || 'default';
        }
      } else {
        shouldShow = true;
      }

      setSplashType(type);
      setVisible(shouldShow);
    } catch (error) {
      console.error('读取用户设置失败:', error);
      setVisible(true);
    }
  }, []);

  // 检查新春图标权限
  useEffect(() => {
    if (splashType === 'newyear' && visible && !permissionChecked) {
      checkNewYearPermission();
    }
  }, [splashType, visible, permissionChecked]);

  const checkNewYearPermission = async () => {
    try {
      console.log('[Splash] 开始权限检查 API 调用');
      const userStr = localStorage.getItem('user') || localStorage.getItem('user_info');
      if (!userStr) {
        console.log('[Splash] 未登录，无法检查新春图标权限');
        setPermissionChecked(true);
        return;
      }

      const userData = JSON.parse(userStr);
      console.log('[Splash] 用户ID:', userData.id);

      const response = await fetch('/api/newyear-icon/claim', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${userData.id}`,
        },
      });

      const data = await response.json();
      console.log('[Splash] 权限检查结果:', data);

      setHasNewYearPermission(data.hasPermission || false);
      setPermissionChecked(true);

      if (!data.hasPermission) {
        console.log('[Splash] 用户没有新春图标权限，切换到默认动画');
        setSplashType('default');
      } else {
        console.log('[Splash] 用户有新春图标权限，准备播放新春动画');
      }
    } catch (error) {
      console.error('[Splash] 检查新春图标权限失败:', error);
      setPermissionChecked(true);
      setSplashType('default');
    }
  };

  // 自动播放视频
  useEffect(() => {
    if (videoRef.current && visible && !showButtons) {
      if (splashType === 'newyear' && !permissionChecked) {
        return;
      }

      const playVideo = () => {
        if (videoRef.current) {
          videoRef.current.play().then(() => {
            console.log('[Splash] 视频开始播放');
          }).catch((err) => {
            console.error('[Splash] 视频播放失败:', err);
            setTimeout(() => {
              setVisible(false);
              onComplete?.();
            }, 1000);
          });
        }
      };

      if (videoRef.current.readyState >= 4) {
        playVideo();
      } else {
        const handleCanPlayThrough = () => {
          console.log('[Splash] 视频加载完成，开始播放');
          videoRef.current?.removeEventListener('canplaythrough', handleCanPlayThrough);
          playVideo();
        };
        videoRef.current.addEventListener('canplaythrough', handleCanPlayThrough, { once: true });

        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.removeEventListener('canplaythrough', handleCanPlayThrough);
            playVideo();
          }
        }, 3000);
      }
    }
  }, [visible, showButtons, splashType, permissionChecked, onComplete]);

  const handleDefaultVideoEnd = () => {
    console.log('[Splash] 默认视频播放结束');
    setFadeOut(true);
    setTimeout(() => {
      setVisible(false);
      onComplete?.();
      // 触发开场动画完成事件
      window.dispatchEvent(new CustomEvent('splash:complete'));
    }, 500);
  };

  const handleNewYearVideoEnd = () => {
    console.log('[Splash] 新年视频播放结束');
    if (isMobile) {
      // 手机设备：直接进入论坛
      console.log('[Splash] 手机设备，直接跳转到论坛');
      handleButtonClick('/home');
    } else {
      // 电脑/平板：显示按钮
      console.log('[Splash] 电脑/平板，显示按钮');
      setShowButtons(true);
    }
  };

  const handleButtonClick = (path: string) => {
    console.log('[Splash] 点击按钮，跳转到:', path);
    setFadeOut(true);
    setTimeout(() => {
      setVisible(false);
      onComplete?.();
      router.push(path);
    }, 300);
  };

  if (!visible || !enabled) {
    return null;
  }

  // 默认开场动画
  if (splashType === 'default') {
    return (
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 99999,
          backgroundColor: 'black',
          opacity: fadeOut ? 0 : 1,
          transition: 'opacity 0.5s',
          pointerEvents: fadeOut ? 'none' : 'auto'
        }}
      >
        <video
          ref={videoRef}
          src="/splash.mp4"
          preload="auto"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            background: '#000'
          }}
          muted
          playsInline
          autoPlay
          onEnded={handleDefaultVideoEnd}
          onError={(e) => {
            console.error('[Splash] 视频加载错误:', e);
            setTimeout(() => {
              setVisible(false);
              onComplete?.();
            }, 1000);
          }}
        />
      </div>
    );
  }

  // 新年开场动画
  if (splashType === 'newyear') {
    return (
      <>
        <style>{`
          @media (max-width: 480px) {
            .splash-btn-forum { top: 52% !important; left: 58% !important; }
            .splash-btn-store { top: 58% !important; left: 75% !important; }
            .splash-btn-profile { top: 44% !important; left: 88% !important; }
          }
          @media (min-width: 481px) and (max-width: 768px) {
            .splash-btn-forum { top: 51% !important; left: 57.5% !important; }
            .splash-btn-store { top: 56.5% !important; left: 74% !important; }
            .splash-btn-profile { top: 42.5% !important; left: 88.5% !important; }
          }
          @media (min-width: 769px) and (max-width: 1024px) {
            .splash-btn-forum { top: 50% !important; left: 57% !important; }
            .splash-btn-store { top: 55.5% !important; left: 73.5% !important; }
            .splash-btn-profile { top: 42% !important; left: 89% !important; }
          }
          @media (min-width: 1025px) {
            .splash-btn-forum { top: 49% !important; left: 56.9% !important; }
            .splash-btn-store { top: 55% !important; left: 73% !important; }
            .splash-btn-profile { top: 41% !important; left: 89% !important; }
          }
        `}</style>
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 99999,
            backgroundColor: 'black',
            opacity: fadeOut ? 0 : 1,
            transition: 'opacity 0.3s',
            overflow: 'hidden',
            pointerEvents: fadeOut ? 'none' : 'auto'
          }}
        >
          <video
            ref={videoRef}
            src="/redpandacompress_论坛封面.mp4"
            preload="auto"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              background: '#000'
            }}
            muted
            playsInline
            autoPlay
            onEnded={handleNewYearVideoEnd}
            onError={(e) => {
              console.error('[Splash] 视频加载错误:', e);
              setTimeout(() => {
                setShowButtons(true);
              }, 1000);
            }}
          />

          {/* 只有在不是手机设备的情况下才显示按钮 */}
          {showButtons && !fadeOut && !isMobile && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
              }}
            >
              <button
                onClick={() => handleButtonClick('/home')}
                className="splash-btn-forum"
                style={{
                  position: 'absolute',
                  top: '49%',
                  left: '56.9%',
                  transform: 'translate(-50%, -50%)',
                  cursor: 'pointer',
                  transition: 'transform 0.2s',
                  border: 'none',
                  background: 'none',
                  padding: 0
                }}
                onMouseEnter={(e) => e.currentTarget.style.transform = 'translate(-50%, -50%) scale(1.1)'}
                onMouseLeave={(e) => e.currentTarget.style.transform = 'translate(-50%, -50%) scale(1)'}
              >
                <img
                  src="/论坛.png"
                  alt="论坛"
                  style={{
                    width: '55rem',
                    height: '55rem',
                    objectFit: 'contain'
                  }}
                />
              </button>

              <button
                onClick={() => handleButtonClick('/store')}
                className="splash-btn-store"
                style={{
                  position: 'absolute',
                  top: '55%',
                  left: '73%',
                  transform: 'translate(-50%, -50%)',
                  cursor: 'pointer',
                  transition: 'transform 0.2s',
                  border: 'none',
                  background: 'none',
                  padding: 0
                }}
                onMouseEnter={(e) => e.currentTarget.style.transform = 'translate(-50%, -50%) scale(1.1)'}
                onMouseLeave={(e) => e.currentTarget.style.transform = 'translate(-50%, -50%) scale(1)'}
              >
                <img
                  src="/商店.png"
                  alt="商店"
                  style={{
                    width: '55rem',
                    height: '55rem',
                    objectFit: 'contain'
                  }}
                />
              </button>

              <button
                onClick={() => handleButtonClick('/profile')}
                className="splash-btn-profile"
                style={{
                  position: 'absolute',
                  top: '41%',
                  left: '89%',
                  transform: 'translate(-50%, -50%) scale(10)',
                  cursor: 'pointer',
                  transition: 'transform 0.2s',
                  border: 'none',
                  background: 'none',
                  padding: 0
                }}
                onMouseEnter={(e) => e.currentTarget.style.transform = 'translate(-50%, -50%) scale(11)'}
                onMouseLeave={(e) => e.currentTarget.style.transform = 'translate(-50%, -50%) scale(10)'}
              >
                <img
                  src="/我的.png"
                  alt="我的"
                  style={{
                    width: '6rem',
                    height: '6rem',
                    objectFit: 'contain'
                  }}
                />
              </button>
            </div>
          )}
        </div>
      </>
    );
  }

  return null;
}
