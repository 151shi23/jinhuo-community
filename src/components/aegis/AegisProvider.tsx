'use client';

import { useEffect, useState, createContext, useContext, ReactNode, useRef } from 'react';
import { AlertCircle, Clock, Shield, X } from 'lucide-react';
import { AEGIS_FEATURES } from '@/lib/aegis/feature-registry';

const FEATURE_REGISTRY = AEGIS_FEATURES;

// ==================== 类型定义 ====================

interface RestrictionInfo {
  allowed: boolean;
  reason?: string;
  remainingTimeFormatted?: string;
}

interface AegisContextValue {
  restrictions: Record<string, RestrictionInfo>;
  isLoading: boolean;
  checkRestriction: (featureType: string) => RestrictionInfo | null;
  refresh: () => Promise<void>;
}

// ==================== Context ====================

const AegisContext = createContext<AegisContextValue>({
  restrictions: {},
  isLoading: true,
  checkRestriction: () => null,
  refresh: async () => {},
});

export function useAegis() {
  return useContext(AegisContext);
}

// ==================== Provider ====================

export function AegisProvider({ children }: { children: ReactNode }) {
  const [restrictions, setRestrictions] = useState<Record<string, RestrictionInfo>>({});
  const [isLoading, setIsLoading] = useState(true);
  const aegisAbortRef = useRef<AbortController | null>(null);

  const fetchRestrictions = async () => {
    try {
      const headers: Record<string, string> = {};
      try {
        const u = JSON.parse(localStorage.getItem('user') || 'null');
        if (u && u.token) headers.Authorization = `Bearer ${u.token}`;
      } catch {
        /* ignore */
      }
      if (!headers.Authorization) {
        const fallback = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        if (fallback) headers.Authorization = `Bearer ${fallback}`;
      }
      // signal 语义：仅跟踪本实例在途请求，用于诊断；整页导航时浏览器会
      // 直接中止在途 fetch（AbortError 也拦不住），属环境噪音而非业务失败，
      // 因此失败仅记录 warn 不打扰用户（下次路由变化会自动重取）。
      const ac = new AbortController();
      aegisAbortRef.current = ac;
      const response = await fetch('/api/aegis/check', { headers, signal: ac.signal });
      const data = await response.json();

      if (data.success && data.isLoggedIn) {
        setRestrictions(data.restrictions);
      } else {
        setRestrictions({});
      }
    } catch (error) {
      console.warn('[AEGIS] 获取限制状态失败（将自动重试）:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRestrictions();
    // 每5分钟刷新一次
    const interval = setInterval(fetchRestrictions, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const checkRestriction = (featureType: string): RestrictionInfo | null => {
    return restrictions[featureType] || null;
  };

  return (
    <AegisContext.Provider value={{ restrictions, isLoading, checkRestriction, refresh: fetchRestrictions }}>
      {children}
    </AegisContext.Provider>
  );
}

// ==================== 功能名称映射（全站 20 项，来自功能注册表） ====================

const FEATURE_NAMES: Record<string, string> = Object.fromEntries(
  FEATURE_REGISTRY.map((f) => [f.key, f.name])
);

export function getFeatureName(key: string): string {
  return FEATURE_NAMES[key] || key;
}

// ==================== 限制提示组件 ====================

interface RestrictionAlertProps {
  featureType: string;
  onRetry?: () => void;
  showRetry?: boolean;
}

export function RestrictionAlert({ featureType, onRetry, showRetry = false }: RestrictionAlertProps) {
  const { checkRestriction } = useAegis();
  const [dismissed, setDismissed] = useState(false);

  const restriction = checkRestriction(featureType);

  if (!restriction || restriction.allowed || dismissed) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="relative max-w-md w-full mx-4 bg-[#181b22] border border-[#2d323c] rounded-2xl shadow-lg shadow-black/40 overflow-hidden animate-scaleIn">
        {/* 关闭按钮 */}
        <button
          onClick={() => setDismissed(true)}
          className="absolute top-4 right-4 p-1 rounded-full hover:bg-[#1a1f2b] transition-colors"
        >
          <X className="w-5 h-5 text-[#9ca3af]" />
        </button>

        {/* 头部 */}
        <div className="bg-[#23272f] px-6 py-8 text-center border-b border-[#2d323c]">
          <div className="w-16 h-16 mx-auto bg-red-500/10 rounded-full flex items-center justify-center mb-4">
            <Shield className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-[#f9fafb]">功能已被限制</h2>
          <p className="text-[#9ca3af] mt-1">{FEATURE_NAMES[featureType] || featureType}</p>
        </div>

        {/* 内容 */}
        <div className="p-6 space-y-4">
          <div className="bg-[#1a1f2b] rounded-xl p-4 space-y-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm text-[#9ca3af] mb-1">限制原因</p>
                <p className="text-[#e5e7eb]">{restriction.reason}</p>
              </div>
            </div>
          </div>

          {restriction.remainingTimeFormatted && (
            <div className="flex items-center gap-3 bg-amber-500/10 rounded-xl p-4">
              <Clock className="w-5 h-5 text-amber-400" />
              <div>
                <p className="text-sm text-amber-400/80">剩余时间</p>
                <p className="font-medium text-amber-300">{restriction.remainingTimeFormatted}</p>
              </div>
            </div>
          )}

          <div className="text-center text-sm text-[#9ca3af] pt-2 border-t border-[#2d323c]">
            <p>
              如有疑问，请通过
              <a href="/chat" className="text-amber-400 hover:text-amber-300 mx-1">聊天室</a>
              联系管理员，或查看
              <a href="/my-punishments" className="text-amber-400 hover:text-amber-300 mx-1">处罚状态</a>
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setDismissed(true)}
              className="flex-1 py-3 bg-[#23272f] text-[#e5e7eb] rounded-xl font-medium hover:bg-[#2d323c] transition-colors"
            >
              我知道了
            </button>
            {showRetry && onRetry && (
              <button
                onClick={onRetry}
                className="flex-1 py-3 bg-amber-500 text-[#0f1117] rounded-xl font-medium hover:bg-amber-600 transition-colors"
              >
                重试
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ==================== 功能入口包装器（弹窗拦截模式） ====================

interface RestrictedFeatureProps {
  featureType: string;
  children: ReactNode;
  fallback?: ReactNode;
  onRestricted?: () => void;
}

export function RestrictedFeature({
  featureType,
  children,
  fallback,
  onRestricted
}: RestrictedFeatureProps) {
  const { checkRestriction, isLoading } = useAegis();
  const [showAlert, setShowAlert] = useState(false);

  if (isLoading) {
    return <>{children}</>;
  }

  const restriction = checkRestriction(featureType);

  if (restriction && !restriction.allowed) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <>
        <div
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setShowAlert(true);
            onRestricted?.();
          }}
        >
          {children}
        </div>
        {showAlert && (
          <RestrictionAlert
            featureType={featureType}
            onRetry={() => setShowAlert(false)}
            showRetry
          />
        )}
      </>
    );
  }

  return <>{children}</>;
}

// ==================== 功能入口守卫（置灰 + 倒计时模式） ====================

interface AegisGuardProps {
  featureType: string;
  children: ReactNode;
  /** 被限制时是否隐藏而非置灰 */
  hideWhenRestricted?: boolean;
  className?: string;
}

export function AegisGuard({ featureType, children, hideWhenRestricted = false, className = '' }: AegisGuardProps) {
  const { checkRestriction, isLoading } = useAegis();
  const [showAlert, setShowAlert] = useState(false);

  if (isLoading) {
    return <div className={className}>{children}</div>;
  }

  const restriction = checkRestriction(featureType);

  if (restriction && !restriction.allowed) {
    if (hideWhenRestricted) {
      return null;
    }
    return (
      <div className={`relative ${className}`}>
        <div
          className="opacity-50 saturate-50 cursor-not-allowed select-none"
          aria-disabled="true"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setShowAlert(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setShowAlert(true);
            }
          }}
          role="button"
          tabIndex={0}
        >
          {children}
        </div>
        {/* 限制角标 */}
        <button
          onClick={() => setShowAlert(true)}
          className="absolute -top-2 -right-2 z-10 flex items-center gap-1 px-2 py-0.5 bg-red-500/90 text-white text-xs rounded-full shadow-lg shadow-black/30 hover:bg-red-500 transition-colors"
        >
          <Clock className="w-3 h-3" />
          {restriction.remainingTimeFormatted || '受限'}
        </button>
        {showAlert && (
          <RestrictionAlert
            featureType={featureType}
            onRetry={() => setShowAlert(false)}
            showRetry
          />
        )}
      </div>
    );
  }

  return <div className={className}>{children}</div>;
}

// ==================== Hook: 检查功能限制 ====================

export function useFeatureRestriction(featureType: string) {
  const { checkRestriction, refresh } = useAegis();
  const [showAlert, setShowAlert] = useState(false);

  const restriction = checkRestriction(featureType);
  const isRestricted = restriction && !restriction.allowed;

  const check = () => {
    if (isRestricted) {
      setShowAlert(true);
      return false;
    }
    return true;
  };

  const AlertComponent = showAlert ? (
    <RestrictionAlert
      featureType={featureType}
      onRetry={() => {
        setShowAlert(false);
        refresh();
      }}
      showRetry
    />
  ) : null;

  return {
    isRestricted,
    restriction,
    check,
    showAlert,
    setShowAlert,
    AlertComponent,
    refresh,
  };
}

// ==================== 动画样式 ====================

const style = `
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.animate-fadeIn {
  animation: fadeIn 0.2s ease-out;
}

.animate-scaleIn {
  animation: scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}
`;

// 注入样式
if (typeof document !== 'undefined') {
  const styleElement = document.createElement('style');
  styleElement.textContent = style;
  document.head.appendChild(styleElement);
}
