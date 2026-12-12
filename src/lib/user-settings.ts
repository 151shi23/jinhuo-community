'use client';

import { useState, useEffect } from 'react';

export interface UserSettings {
  splashEnabled: boolean;
  splashShown: boolean;
  splashType?: 'default' | 'newyear' | 'none';
  // Beta 功能
  betaFeatures: {
    pretextEnabled: boolean; // Pretext 文本排版引擎
  };
}

const DEFAULT_SETTINGS: UserSettings = {
  splashEnabled: true,
  splashShown: false,
  splashType: 'default',
  betaFeatures: {
    pretextEnabled: false, // 默认关闭 Beta 功能
  },
};

export function useUserSettings() {
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    // 从 localStorage 加载设置
    const loaded = loadSettings();
    setSettings(loaded);
  }, []);

  const updateSettings = (newSettings: Partial<UserSettings>) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    saveSettings(updated);
  };

  return {
    settings,
    updateSettings,
  };
}

export function loadSettings(): UserSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_SETTINGS;
  }

  try {
    const saved = localStorage.getItem('user_settings');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (error) {
    console.error('加载设置失败:', error);
  }

  return DEFAULT_SETTINGS;
}

export function saveSettings(settings: UserSettings): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.setItem('user_settings', JSON.stringify(settings));
  } catch (error) {
    console.error('保存设置失败:', error);
  }
}

// Beta 功能辅助函数
export function isBetaFeatureEnabled(feature: keyof UserSettings['betaFeatures']): boolean {
  const settings = loadSettings();
  return settings.betaFeatures?.[feature] ?? false;
}

export function setBetaFeatureEnabled(feature: keyof UserSettings['betaFeatures'], enabled: boolean): void {
  const settings = loadSettings();
  settings.betaFeatures = {
    ...settings.betaFeatures,
    [feature]: enabled,
  };
  saveSettings(settings);
}
