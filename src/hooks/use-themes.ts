import { useState, useEffect, useCallback } from 'react';
import { reloadThemes, applyThemeToElement, removeTheme } from '@/components/theme-engine';

interface EquippedTheme {
  id: number;
  themeId: number;
  themeName: string;
  themeType: string;
  target: string;
  metadata: Record<string, unknown>;
  isTrial: boolean;
  trialEndsAt?: string;
}

/**
 * 主题管理Hook
 * 提供主题装备、卸载、切换等功能
 */
export function useThemes(userId: number | undefined) {
  const [equippedThemes, setEquippedThemes] = useState<EquippedTheme[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // 加载已装备的主题
  const loadEquippedThemes = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/theme-store/equipped?userId=${userId}`);
      const data = await response.json();

      if (data.success) {
        setEquippedThemes(data.themes || []);
      }
    } catch (error) {
      console.error('加载主题失败:', error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  // 装备主题
  const equipTheme = useCallback(async (themeId: number, target?: string) => {
    if (!userId) return;

    try {
      const response = await fetch('/api/theme-store/equip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, themeId, target }),
      });

      const data = await response.json();

      if (data.success) {
        await loadEquippedThemes();
        reloadThemes();
        return data;
      } else {
        throw new Error(data.error || '装备失败');
      }
    } catch (error) {
      console.error('装备主题失败:', error);
      throw error;
    }
  }, [userId, loadEquippedThemes]);

  // 卸载主题
  const unequipTheme = useCallback(async (themeId: number) => {
    if (!userId) return;

    try {
      const response = await fetch(`/api/theme-store/equip?userId=${userId}&themeId=${themeId}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (data.success) {
        await loadEquippedThemes();
        reloadThemes();
        return data;
      } else {
        throw new Error(data.error || '卸载失败');
      }
    } catch (error) {
      console.error('卸载主题失败:', error);
      throw error;
    }
  }, [userId, loadEquippedThemes]);

  // 切换主题
  const toggleTheme = useCallback(async (themeId: number, target?: string) => {
    const isEquipped = equippedThemes.some(t => t.themeId === themeId);

    if (isEquipped) {
      await unequipTheme(themeId);
    } else {
      await equipTheme(themeId, target);
    }
  }, [equippedThemes, equipTheme, unequipTheme]);

  // 检查主题是否已装备
  const isEquipped = useCallback((themeId: number) => {
    return equippedThemes.some(t => t.themeId === themeId);
  }, [equippedThemes]);

  // 获取特定目标的主题
  const getThemeByTarget = useCallback((target: string) => {
    return equippedThemes.find(t => t.target === target);
  }, [equippedThemes]);

  // 检查试用状态
  const checkTrialStatus = useCallback((themeId: number) => {
    const theme = equippedThemes.find(t => t.themeId === themeId);
    if (!theme || !theme.isTrial) {
      return { isTrial: false, isExpired: false };
    }

    if (theme.trialEndsAt) {
      const now = new Date();
      const trialEnds = new Date(theme.trialEndsAt);
      const isExpired = now > trialEnds;
      return {
        isTrial: true,
        isExpired,
        remainingTime: trialEnds.getTime() - now.getTime(),
      };
    }

    return { isTrial: true, isExpired: false };
  }, [equippedThemes]);

  // 重新加载所有主题
  const reloadAllThemes = useCallback(() => {
    loadEquippedThemes();
    reloadThemes();
  }, [loadEquippedThemes]);

  useEffect(() => {
    loadEquippedThemes();
  }, [loadEquippedThemes]);

  // 检查试用过期
  useEffect(() => {
    const checkInterval = setInterval(() => {
      const hasExpiredTrial = equippedThemes.some(theme => {
        if (!theme.isTrial || !theme.trialEndsAt) return false;
        return new Date() > new Date(theme.trialEndsAt);
      });

      if (hasExpiredTrial) {
        loadEquippedThemes();
      }
    }, 60000); // 每分钟检查一次

    return () => clearInterval(checkInterval);
  }, [equippedThemes, loadEquippedThemes]);

  return {
    equippedThemes,
    isLoading,
    equipTheme,
    unequipTheme,
    toggleTheme,
    isEquipped,
    getThemeByTarget,
    checkTrialStatus,
    reloadAllThemes,
  };
}

/**
 * 使用单个主题预览
 */
export function useThemePreview(themeId: number) {
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<Record<string, unknown> | null>(null);

  const startPreview = async () => {
    try {
      const response = await fetch(`/api/theme-store/preview?themeId=${themeId}`);
      const data = await response.json();

      if (data.success && data.theme) {
        setCurrentTheme(data.theme);
        applyThemeToElement(`preview-${themeId}`, data.theme.metadata.css || '');
        setIsPreviewing(true);
      }
    } catch (error) {
      console.error('预览失败:', error);
    }
  };

  const stopPreview = () => {
    removeTheme(`preview-${themeId}`);
    setCurrentTheme(null);
    setIsPreviewing(false);
  };

  return {
    isPreviewing,
    currentTheme,
    startPreview,
    stopPreview,
  };
}

/**
 * 使用主题组合
 */
export function useThemeCombinations(userId: number | undefined) {
  const [combinations, setCombinations] = useState<Record<string, unknown>[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadCombinations = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/theme-store/combinations?userId=${userId}`);
      const data = await response.json();

      if (data.success) {
        setCombinations(data.combinations || []);
      }
    } catch (error) {
      console.error('加载组合失败:', error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  const createCombination = useCallback(async (name: string, themeIds: number[]) => {
    if (!userId) return;

    try {
      const response = await fetch('/api/theme-store/combinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, name, themeIds }),
      });

      const data = await response.json();

      if (data.success) {
        await loadCombinations();
        return data;
      }
    } catch (error) {
      console.error('创建组合失败:', error);
      throw error;
    }
  }, [userId, loadCombinations]);

  const applyCombination = useCallback(async (combinationId: number) => {
    if (!userId) return;

    try {
      const response = await fetch(`/api/theme-store/combinations/${combinationId}/apply?userId=${userId}`, {
        method: 'POST',
      });

      const data = await response.json();

      if (data.success) {
        reloadThemes();
        return data;
      }
    } catch (error) {
      console.error('应用组合失败:', error);
      throw error;
    }
  }, [userId]);

  useEffect(() => {
    loadCombinations();
  }, [loadCombinations]);

  return {
    combinations,
    isLoading,
    loadCombinations,
    createCombination,
    applyCombination,
  };
}
