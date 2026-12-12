'use client';

import { useEffect } from 'react';
import { applyAllModifications, addModification, canModifyElement, clearTemporaryMods } from '@/lib/ai/layout-modifier';

export default function LayoutModifierInit() {
  useEffect(() => {
    // 清除临时修改（刷新页面后恢复）
    clearTemporaryMods();
    // 应用永久修改
    applyAllModifications();

    // 监听AI布局修改事件（由后端工具触发，通过SSE发送到前端）
    const handleModifyRequest = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail || detail.type !== 'modify_layout') return;

      const { element_id: elementId, operation, label } = detail;
      const check = canModifyElement(elementId);
      if (!check.allowed) {
        // 通知AI拒绝原因（通过自定义事件让聊天组件显示）
        window.dispatchEvent(new CustomEvent('ai-layout-response', {
          detail: { accepted: false, reason: check.reason, elementId }
        }));
        return;
      }

      // 显示确认UI - 通过事件让聊天组件处理
      window.dispatchEvent(new CustomEvent('ai-layout-confirm', {
        detail: { elementId, operation, label: label || `${operation} ${elementId}` }
      }));
    };

    // 监听用户确认后的应用事件
    const handleApply = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const { elementId, action, scope } = detail;
      if (elementId && action) {
        addModification({ elementId, action, scope: scope || 'temporary' });
        window.dispatchEvent(new CustomEvent('ai-layout-response', {
          detail: { accepted: true, elementId, scope }
        }));
      }
    };

    // 从SSE流中接收modify_layout类型事件（在AIChatWidget中解析后派发）
    window.addEventListener('ai-layout-request', handleModifyRequest);
    window.addEventListener('ai-layout-apply-confirmed', handleApply);

    // 监听动态加载的内容（路由切换）
    const observer = new MutationObserver(() => {
      applyAllModifications();
    });
    observer.observe(document.body, { subtree: true, childList: true });

    return () => {
      window.removeEventListener('ai-layout-request', handleModifyRequest);
      window.removeEventListener('ai-layout-apply-confirmed', handleApply);
      observer.disconnect();
    };
  }, []);

  return null;
}
