/**
 * Pretext 文本排版引擎封装
 * 用于高性能文本测量和布局，支持小说阅读、帖子显示等场景
 */

import { prepare, layout, prepareWithSegments, layoutWithLines, type PreparedText, type PreparedTextWithSegments } from '@chenglou/pretext';

export interface TextMeasurement {
  height: number;
  lineCount: number;
}

export interface TextLine {
  text: string;
  width: number;
}

export class PretextWrapper {
  private cache = new Map<string, PreparedText | PreparedTextWithSegments>();
  private enabled: boolean = false;

  constructor(enabled: boolean = false) {
    this.enabled = enabled;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  /**
   * 测量文本高度（不触发 DOM reflow）
   * @param text 文本内容
   * @param font CSS 字体字符串（如 "16px Inter"）
   * @param maxWidth 最大宽度
   * @param lineHeight 行高
   * @returns 文本高度和行数
   */
  measureText(text: string, font: string, maxWidth: number, lineHeight: number): TextMeasurement {
    if (!this.enabled) {
      // 降级到 DOM 测量
      return this.measureTextWithDOM(text, font, maxWidth, lineHeight);
    }

    try {
      const cacheKey = `${text}-${font}-${maxWidth}-${lineHeight}`;
      let prepared = this.cache.get(cacheKey);

      if (!prepared) {
        prepared = prepare(text, font);
        this.cache.set(cacheKey, prepared);
      }

      const result = layout(prepared as PreparedText, maxWidth, lineHeight);
      return {
        height: result.height,
        lineCount: result.lineCount,
      };
    } catch (error) {
      console.error('Pretext 测量失败，降级到 DOM:', error);
      return this.measureTextWithDOM(text, font, maxWidth, lineHeight);
    }
  }

  /**
   * 获取文本的每一行
   * @param text 文本内容
   * @param font CSS 字体字符串
   * @param maxWidth 最大宽度
   * @param lineHeight 行高
   * @returns 每一行的文本和宽度
   */
  getTextLines(text: string, font: string, maxWidth: number, lineHeight: number): TextLine[] {
    if (!this.enabled) {
      return [];
    }

    try {
      const cacheKey = `${text}-${font}-lines-${maxWidth}-${lineHeight}`;
      let prepared = this.cache.get(cacheKey) as PreparedTextWithSegments | undefined;

      if (!prepared) {
        prepared = prepareWithSegments(text, font);
        this.cache.set(cacheKey, prepared);
      }

      const result = layoutWithLines(prepared, maxWidth, lineHeight);
      return result.lines.map(line => ({
        text: line.text,
        width: line.width,
      }));
    } catch (error) {
      console.error('Pretext 获取行失败:', error);
      return [];
    }
  }

  /**
   * 清除缓存
   */
  clearCache() {
    this.cache.clear();
  }

  /**
   * DOM 测量降级方案
   */
  private measureTextWithDOM(text: string, font: string, maxWidth: number, lineHeight: number): TextMeasurement {
    if (typeof window === 'undefined') {
      return { height: 0, lineCount: 0 };
    }

    const element = document.createElement('div');
    element.style.cssText = `
      position: absolute;
      visibility: hidden;
      white-space: pre-wrap;
      word-wrap: break-word;
      font: ${font};
      line-height: ${lineHeight}px;
      width: ${maxWidth}px;
    `;
    element.textContent = text;
    document.body.appendChild(element);

    const height = element.offsetHeight;
    const lineCount = Math.ceil(height / lineHeight);

    document.body.removeChild(element);

    return { height, lineCount };
  }
}

// 单例实例
let pretextInstance: PretextWrapper | null = null;

export function getPretextWrapper(enabled: boolean = false): PretextWrapper {
  if (!pretextInstance) {
    pretextInstance = new PretextWrapper(enabled);
  } else {
    pretextInstance.setEnabled(enabled);
  }
  return pretextInstance;
}
