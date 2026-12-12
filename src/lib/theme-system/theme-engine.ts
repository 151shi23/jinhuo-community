'use client';

import { useEffect, useCallback, useRef } from 'react';
import {
  THEME_PARAMS,
  THEME_EFFECTS,
  THEME_ANIMATIONS,
  generateCSSVars,
  generateEffectCSS,
  type ThemePreset,
} from './theme-params';

export interface AppliedTheme {
  id: string;
  name: string;
  params: Record<string, unknown>;
  effects: string[];
  animations: string[];
  customImages?: Record<string, string>;  // 自定义图片URL
}

const STYLE_ID = 'theme-engine-variables';
const EFFECTS_STYLE_ID = 'theme-engine-effects';
const ANIMATIONS_STYLE_ID = 'theme-engine-animations';

/**
 * 将主题参数应用到DOM
 */
export function applyThemeToDOM(theme: AppliedTheme): void {
  // 1. 应用CSS变量
  let varStyleEl = document.getElementById(STYLE_ID) as HTMLStyleElement;
  if (!varStyleEl) {
    varStyleEl = document.createElement('style');
    varStyleEl.id = STYLE_ID;
    document.head.appendChild(varStyleEl);
  }

  // 处理自定义图片 - 转换为CSS变量
  const paramsWithImages = { ...theme.params };
  if (theme.customImages) {
    for (const [key, url] of Object.entries(theme.customImages)) {
      paramsWithImages[key] = url ? `url(${url})` : '';
    }
  }

  varStyleEl.textContent = generateCSSVars(paramsWithImages);

  // 2. 应用特效
  let effectStyleEl = document.getElementById(EFFECTS_STYLE_ID) as HTMLStyleElement;
  if (!effectStyleEl) {
    effectStyleEl = document.createElement('style');
    effectStyleEl.id = EFFECTS_STYLE_ID;
    document.head.appendChild(effectStyleEl);
  }

  if (theme.effects.length > 0) {
    const { css, keyframes } = generateEffectCSS(theme.effects);
    effectStyleEl.textContent = keyframes ? `${keyframes}\n\n.theme-effect { ${css} }` : '';
  } else {
    effectStyleEl.textContent = '';
  }

  // 3. 应用动画
  let animStyleEl = document.getElementById(ANIMATIONS_STYLE_ID) as HTMLStyleElement;
  if (!animStyleEl) {
    animStyleEl = document.createElement('style');
    animStyleEl.id = ANIMATIONS_STYLE_ID;
    document.head.appendChild(animStyleEl);
  }

  const animKeyframes = theme.animations
    .map(id => THEME_ANIMATIONS.find(a => a.id === id))
    .filter(Boolean)
    .map(a => a!.keyframes);

  animStyleEl.textContent = animKeyframes.join('\n');

  // 4. 保存到localStorage
  try {
    localStorage.setItem('applied-theme', JSON.stringify(theme));
  } catch (e) {
    console.error('保存主题失败:', e);
  }
}

/**
 * 移除当前主题
 */
export function removeThemeFromDOM(): void {
  [STYLE_ID, EFFECTS_STYLE_ID, ANIMATIONS_STYLE_ID].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.remove();
  });
  localStorage.removeItem('applied-theme');
}

/**
 * 从localStorage恢复主题
 */
export function restoreTheme(): AppliedTheme | null {
  try {
    const saved = localStorage.getItem('applied-theme');
    if (saved) {
      const theme = JSON.parse(saved) as AppliedTheme;
      applyThemeToDOM(theme);
      return theme;
    }
  } catch (e) {
    console.error('恢复主题失败:', e);
  }
  return null;
}

/**
 * 生成主题预览CSS（用于编辑器实时预览）
 */
export function generatePreviewCSS(theme: AppliedTheme): string {
  const paramsWithImages = { ...theme.params };
  if (theme.customImages) {
    for (const [key, url] of Object.entries(theme.customImages)) {
      paramsWithImages[key] = url ? `url(${url})` : '';
    }
  }

  const varsCSS = generateCSSVars(paramsWithImages);
  const { keyframes: effectKF } = generateEffectCSS(theme.effects);
  const animKFs = theme.animations
    .map(id => THEME_ANIMATIONS.find(a => a.id === id))
    .filter(Boolean)
    .map(a => a!.keyframes);

  return [varsCSS, effectKF, ...animKFs].filter(Boolean).join('\n\n');
}

/**
 * React Hook: 使用主题
 */
export function useThemeEngine() {
  const appliedRef = useRef<AppliedTheme | null>(null);

  useEffect(() => {
    const theme = restoreTheme();
    appliedRef.current = theme;
  }, []);

  const apply = useCallback((theme: AppliedTheme) => {
    applyThemeToDOM(theme);
    appliedRef.current = theme;
  }, []);

  const remove = useCallback(() => {
    removeThemeFromDOM();
    appliedRef.current = null;
  }, []);

  const getCurrent = useCallback(() => {
    return appliedRef.current;
  }, []);

  return { apply, remove, getCurrent };
}
