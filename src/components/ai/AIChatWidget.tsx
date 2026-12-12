'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useFeatureRestriction } from '@/components/aegis/AegisProvider';

/**
 * 简化版AI入口悬浮按钮 - 点击跳转到完整AI页面
 * 同时在后台监听布局修改事件
 */
export default function AIChatWidget() {
  const pathname = usePathname();
  const { restriction: aiChatRestriction } = useFeatureRestriction('ai_chat');
  const aiRestricted = !!aiChatRestriction;
  const [pendingLayoutConfirm, setPendingLayoutConfirm] = useState<{
    elementId: string;
    label: string;
    action: string;
  } | null>(null);

  useEffect(() => {
    // 监听布局修改确认请求
    const handleConfirm = (e: Event) => {
      const d = (e as CustomEvent).detail;
      setPendingLayoutConfirm({
        elementId: d.elementId,
        label: d.label,
        action: d.action || 'hide',
      });
    };
    window.addEventListener('ai-layout-confirm', handleConfirm as EventListener);
    return () => window.removeEventListener('ai-layout-confirm', handleConfirm as EventListener);
  }, []);

  const applyLayout = (scope: 'permanent' | 'temporary') => {
    if (!pendingLayoutConfirm) return;
    window.dispatchEvent(new CustomEvent('ai-layout-apply-confirmed', {
      detail: {
        elementId: pendingLayoutConfirm.elementId,
        action: pendingLayoutConfirm.action,
        scope,
      }
    }));
    setPendingLayoutConfirm(null);
  };

  // 在 /ai 页面不显示悬浮按钮（该页面已有完整UI）
  if (pathname === '/ai') return null;

  return (
    <>
      {/* AI悬浮按钮 */}
      <Link
        href={aiRestricted ? '/my-punishments' : '/ai'}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all active:scale-95 ${aiRestricted ? 'bg-zinc-600 shadow-black/30 opacity-70 cursor-not-allowed' : 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/30 hover:scale-110'}`}
        title={aiRestricted ? `AI 助手已被限制${aiChatRestriction?.reason ? `：${aiChatRestriction.reason}` : ''}` : 'AI 助手'}
      >
        <svg className="w-7 h-7 text-[#0f1117]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
      </Link>

      {/* 布局修改确认弹窗 */}
      {pendingLayoutConfirm && (
        <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
          <div className="lg-modal max-w-sm w-full">
            <h3 className="text-lg font-bold text-white mb-2">AI 布局修改请求</h3>
            <p className="text-[#e5e7eb] text-sm mb-4">
              AI 想要修改页面布局：<br />
              <span className="text-amber-400">{pendingLayoutConfirm.label}</span>
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => applyLayout('permanent')}
                className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-[#0f1117] rounded-lg font-medium text-sm transition-colors"
              >
                永久生效（可在设置中关闭）
              </button>
              <button
                onClick={() => applyLayout('temporary')}
                className="w-full py-2.5 bg-[#23272f] hover:bg-[#2d323c] text-white rounded-lg font-medium text-sm transition-colors"
              >
                仅本次有效（刷新恢复）
              </button>
              <button
                onClick={() => setPendingLayoutConfirm(null)}
                className="w-full py-2 text-[#9ca3af] hover:text-white text-sm transition-colors"
              >
                拒绝
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
