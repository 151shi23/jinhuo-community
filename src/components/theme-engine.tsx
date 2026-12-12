'use client';

/**
 * 主题引擎工具函数
 * 
 * 注意：主题应用逻辑已迁移到 ThemeWrapper 组件。
 * 本文件仅保留导出的工具函数供 hooks 和其他模块使用。
 * ThemeEngine 组件本身不再使用（避免与 ThemeWrapper 冲突）。
 */

/**
 * 触发主题重新加载
 */
export function reloadThemes() {
  window.dispatchEvent(new CustomEvent('theme-reload'));
}

/**
 * 应用主题到特定元素
 */
export function applyThemeToElement(target: string, css: string) {
  let styleElement = document.getElementById(`theme-${target}`);
  
  if (!styleElement) {
    styleElement = document.createElement('style');
    styleElement.id = `theme-${target}`;
    document.head.appendChild(styleElement);
  }
  
  styleElement.textContent = `
    [data-theme-target="${target}"] {
      ${css}
    }
  `;
}

/**
 * 移除主题
 */
export function removeTheme(target: string) {
  const styleElement = document.getElementById(`theme-${target}`);
  if (styleElement) {
    styleElement.remove();
  }
}
