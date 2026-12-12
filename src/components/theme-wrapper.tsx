'use client';

import { useEffect, useCallback } from 'react';
import { THEMES, POST_SKINS } from '@/config/themes';

interface ThemeWrapperProps {
  children: React.ReactNode;
}

/**
 * 全局主题应用器
 * 统一处理 V2 硬编码主题 + V3 数据库主题 + 帖子皮肤
 */
export default function ThemeWrapper({ children }: ThemeWrapperProps) {

  const applyV2Theme = (theme: any) => {
    // 移除旧的V2主题样式
    const existingStyle = document.getElementById('user-theme');
    if (existingStyle) {
      existingStyle.remove();
    }

    const style = document.createElement('style');
    style.id = 'user-theme';
    style.textContent = `
      ${theme.keyframes || ''}
      body {
        ${theme.css} !important;
        background-attachment: fixed !important;
        background-repeat: no-repeat !important;
        min-height: 100vh !important;
        min-height: 100dvh !important;
      }
      html { height: 100% !important; }
      body > div:first-child { background: transparent !important; }
      .min-h-screen { background-color: transparent !important; background: transparent !important; }
      [class*="bg-[#0f1117]"] { background-color: transparent !important; background: transparent !important; }
      body > div { position: relative; z-index: 1; }
    `;
    document.head.appendChild(style);

    // 动画/渐变/纯色主题的 JS 样式注入
    if (theme.type === 'animated') {
      const backgroundMatch = theme.css.match(/background:\s*([^;]+)/);
      if (backgroundMatch) document.body.style.background = backgroundMatch[1].trim();
      const sizeMatch = theme.css.match(/background-size:\s*([^;]+)/);
      document.body.style.backgroundSize = sizeMatch ? sizeMatch[1].trim() : '400% 400%';
      document.body.style.backgroundAttachment = 'fixed';
      document.body.style.backgroundRepeat = 'no-repeat';
      document.body.style.minHeight = '100vh';
    } else if (theme.type === 'solid') {
      const colorMatch = theme.css.match(/background-color:\s*([^;]+)/);
      if (colorMatch) document.body.style.background = colorMatch[1].trim();
    } else if (theme.type === 'gradient') {
      const backgroundMatch = theme.css.match(/background:\s*([^;]+)/);
      if (backgroundMatch) document.body.style.background = backgroundMatch[1].trim();
    }
  };

  const applyPostSkin = (postSkin: any) => {
    const existingStyle = document.getElementById('user-post-skin');
    if (existingStyle) existingStyle.remove();

    const style = document.createElement('style');
    style.id = 'user-post-skin';
    style.textContent = `
      ${postSkin.keyframes || ''}
      .post-detail-card {
        ${postSkin.css} !important;
        border-radius: 12px !important;
        transition: all 0.3s ease !important;
      }
      .post-item, .post-item.bg-[#181b22], .post-item[class*="post-item"] {
        ${postSkin.css} !important;
        border-radius: 12px !important;
        transition: all 0.3s ease !important;
        background: ${postSkin.colors[0]}20 !important;
        border-color: ${postSkin.colors[0]} !important;
      }
      .bg-[#181b22].rounded-2xl.shadow-sm.p-4,
      .bg-[#181b22].rounded-2xl.p-4.shadow-sm,
      .bg-[#181b22].rounded-2xl.shadow-sm.p-4.border.border-[#23272f],
      .bg-[#181b22].rounded-2xl.p-4 {
        ${postSkin.css} !important;
        border-radius: 12px !important;
        transition: all 0.3s ease !important;
      }
      div.post-item, div[class*="post-item"] { ${postSkin.css} !important; }
      div.post-item.bg-[#181b22], div.post-item[class*="bg-[#181b22]"] { background: ${postSkin.colors[0]}20 !important; }
      .post-item *, .post-detail-card *,
      .bg-[#181b22].rounded-2xl.shadow-sm.p-4.border.border-[#23272f] *,
      .bg-[#181b22].rounded-2xl.shadow-sm.p-4 * {
        position: relative !important; z-index: 1 !important;
      }
    `;
    document.head.appendChild(style);
  };

  /**
   * 加载并应用 V3 数据库主题
   */
  const loadAndApplyV3Themes = useCallback(async () => {
    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) return;
      const userData = JSON.parse(userStr);
      if (!userData?.id) return;

      const response = await fetch(`/api/theme-store/equipped?userId=${userData.id}`);
      const data = await response.json();

      if (data.success && data.themes && data.themes.length > 0) {
        applyV3Themes(data.themes);
      } else {
        // 没有已装备的V3主题，清除V3样式
        const existingV3Style = document.getElementById('v3-theme-styles');
        if (existingV3Style) existingV3Style.remove();
      }
    } catch (error) {
      console.error('加载V3主题失败:', error);
    }
  }, []);

  /**
   * 应用 V3 主题列表
   */
  const applyV3Themes = (themes: any[]) => {
    // 移除旧的V3样式
    const existingStyle = document.getElementById('v3-theme-styles');
    if (existingStyle) existingStyle.remove();

    // 按优先级排序（从低到高，后应用的覆盖先应用的）
    const sorted = [...themes].sort((a, b) => (a.priority || 0) - (b.priority || 0));

    let cssString = '';
    const globalThemes: any[] = [];

    sorted.forEach((inst: any) => {
      // 解析 metadata（可能是 JSON 字符串或对象）
      let metadata = inst.metadata;
      if (typeof metadata === 'string') {
        try { metadata = JSON.parse(metadata); } catch { metadata = {}; }
      }
      if (!metadata) metadata = {};

      const css = metadata.css || '';
      const keyframes = metadata.keyframes || '';
      const target = inst.target;

      if (!css && !keyframes) return;

      // 有 target 的主题：应用到特定元素
      if (target && target !== '*' && target !== 'global') {
        cssString += `/* V3 Theme ${inst.theme_id} - ${target} */\n`;
        if (keyframes) cssString += `${keyframes}\n`;
        cssString += `[data-theme-target="${target}"] {\n  ${css}\n}\n\n`;
      } else {
        // 全局主题
        globalThemes.push({ css, keyframes, type: inst.theme_type, inst });
      }
    });

    // 应用全局主题（最后一个覆盖前面的）
    if (globalThemes.length > 0) {
      // 先清除V2的全局主题（V3优先级更高）
      const existingV2Style = document.getElementById('user-theme');
      if (existingV2Style) existingV2Style.remove();

      // 清除 body 上的内联样式
      document.body.style.background = '';
      document.body.style.backgroundSize = '';
      document.body.style.backgroundAttachment = '';
      document.body.style.backgroundRepeat = '';
      document.body.style.minHeight = '';

      // 取最后一个全局主题作为最终应用
      const activeGlobal = globalThemes[globalThemes.length - 1];

      cssString += `/* V3 Global Theme */\n`;
      if (activeGlobal.keyframes) cssString += `${activeGlobal.keyframes}\n`;
      cssString += `
body {
  ${activeGlobal.css} !important;
  background-attachment: fixed !important;
  background-repeat: no-repeat !important;
  min-height: 100vh !important;
  min-height: 100dvh !important;
}
html { height: 100% !important; }
body > div:first-child { background: transparent !important; }
.min-h-screen { background-color: transparent !important; background: transparent !important; }
[class*="bg-[#0f1117]"] { background-color: transparent !important; background: transparent !important; }
body > div { position: relative; z-index: 1; }
`;

      // 对动画/渐变主题设置 JS 内联样式
      const themeType = activeGlobal.type || activeGlobal.inst?.theme_type;
      if (themeType === 'animated') {
        const bgMatch = activeGlobal.css.match(/background:\s*([^;]+)/);
        if (bgMatch) document.body.style.background = bgMatch[1].trim();
        const sizeMatch = activeGlobal.css.match(/background-size:\s*([^;]+)/);
        document.body.style.backgroundSize = sizeMatch ? sizeMatch[1].trim() : '400% 400%';
        document.body.style.backgroundAttachment = 'fixed';
        document.body.style.backgroundRepeat = 'no-repeat';
        document.body.style.minHeight = '100vh';
      } else if (themeType === 'solid' || activeGlobal.css.includes('background-color')) {
        const colorMatch = activeGlobal.css.match(/background-color:\s*([^;]+)/);
        if (colorMatch) document.body.style.background = colorMatch[1].trim();
      } else if (themeType === 'gradient' || activeGlobal.css.includes('linear-gradient') || activeGlobal.css.includes('radial-gradient')) {
        const bgMatch = activeGlobal.css.match(/background:\s*([^;]+)/);
        if (bgMatch) document.body.style.background = bgMatch[1].trim();
      }
    }

    // 注入 V3 样式
    if (cssString.trim()) {
      const style = document.createElement('style');
      style.id = 'v3-theme-styles';
      style.textContent = cssString;
      document.head.appendChild(style);
    }
  };

  /**
   * 初始化所有主题
   */
  const initThemes = useCallback(() => {
    // 1. 应用 V2 硬编码主题（如果有）
    const equippedThemeId = localStorage.getItem('equippedTheme');
    if (equippedThemeId && THEMES[equippedThemeId]) {
      applyV2Theme(THEMES[equippedThemeId]);
    }

    // 2. 应用帖子皮肤
    const equippedPostSkinId = localStorage.getItem('equippedPostSkin');
    if (equippedPostSkinId && POST_SKINS[equippedPostSkinId]) {
      applyPostSkin(POST_SKINS[equippedPostSkinId]);
    }

    // 3. 加载并应用 V3 数据库主题（V3 全局主题会覆盖 V2）
    loadAndApplyV3Themes();
  }, [loadAndApplyV3Themes]);

  useEffect(() => {
    initThemes();
  }, [initThemes]);

  // 监听主题变更事件
  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout>;
    
    const handleThemeReload = () => {
      // 防抖处理，避免短时间内多次重载
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        loadAndApplyV3Themes();
      }, 200);
    };

    window.addEventListener('theme-reload', handleThemeReload);
    window.addEventListener('theme-change', handleThemeReload);

    return () => {
      clearTimeout(debounceTimer);
      window.removeEventListener('theme-reload', handleThemeReload);
      window.removeEventListener('theme-change', handleThemeReload);
    };
  }, [loadAndApplyV3Themes]);

  return <>{children}</>;
}

/**
 * 触发主题重新加载（供外部调用）
 */
export function reloadThemes() {
  window.dispatchEvent(new CustomEvent('theme-reload'));
}
