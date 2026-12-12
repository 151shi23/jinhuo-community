'use client';

/**
 * React Hook for Pretext text measurement
 * 用于高性能文本测量的 React Hook
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { getPretextWrapper, type TextMeasurement, PretextWrapper } from '@/lib/pretext-wrapper';
import { loadSettings } from '@/lib/user-settings';

export function usePretextMeasurement() {
  const [enabled, setEnabled] = useState(false);
  const wrapperRef = useRef<PretextWrapper | null>(null);

  useEffect(() => {
    const settings = loadSettings();
    const betaEnabled = settings.betaFeatures?.pretextEnabled ?? false;
    setEnabled(betaEnabled);

    if (!wrapperRef.current) {
      wrapperRef.current = getPretextWrapper(betaEnabled);
    } else {
      wrapperRef.current.setEnabled(betaEnabled);
    }
  }, []);

  const measureText = useCallback((
    text: string,
    font: string,
    maxWidth: number,
    lineHeight: number
  ): TextMeasurement => {
    if (!wrapperRef.current) {
      return { height: 0, lineCount: 0 };
    }
    return wrapperRef.current.measureText(text, font, maxWidth, lineHeight);
  }, []);

  const clearCache = useCallback(() => {
    wrapperRef.current?.clearCache();
  }, []);

  return {
    enabled,
    measureText,
    clearCache,
  };
}

export default usePretextMeasurement;
