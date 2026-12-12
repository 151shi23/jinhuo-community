'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * 中考主题 Hook
 * 每年 6 月 9 日 00:00 自动启用，6 月 28 日 00:00 自动关闭
 */

// 中考主题时间窗口
const ZHONGKAO_START_MONTH = 5; // June (0-indexed)
const ZHONGKAO_START_DAY = 9;
const ZHONGKAO_END_MONTH = 5; // June (0-indexed)
const ZHONGKAO_END_DAY = 28;

// 中考日期（用于倒计时）- 每年 6 月 15 日（典型中考首日）
const ZHONGKAO_EXAM_MONTH = 5; // June (0-indexed)
const ZHONGKAO_EXAM_DAY = 15;

export interface ZhongkaoThemeState {
  isActive: boolean;
  daysUntilExam: number;
  hoursUntilExam: number;
  minutesUntilExam: number;
  isExamInProgress: boolean;
  isPostExam: boolean;
}

function isWithinZhongkaoPeriod(now: Date): boolean {
  const year = now.getFullYear();
  const startDate = new Date(year, ZHONGKAO_START_MONTH, ZHONGKAO_START_DAY, 0, 0, 0);
  const endDate = new Date(year, ZHONGKAO_END_MONTH, ZHONGKAO_END_DAY, 0, 0, 0);
  return now >= startDate && now < endDate;
}

function getExamDate(now: Date): Date {
  const year = now.getFullYear();
  return new Date(year, ZHONGKAO_EXAM_MONTH, ZHONGKAO_EXAM_DAY, 9, 0, 0);
}

function calculateTimeUntilExam(now: Date): { days: number; hours: number; minutes: number; isInProgress: boolean; isPost: boolean } {
  const examDate = getExamDate(now);
  const diff = examDate.getTime() - now.getTime();

  if (diff <= 0) {
    // 考试已开始或结束
    // 中考通常持续 3 天
    const examEndDate = new Date(examDate.getTime() + 3 * 24 * 60 * 60 * 1000);
    if (now < examEndDate) {
      return { days: 0, hours: 0, minutes: 0, isInProgress: true, isPost: false };
    }
    return { days: 0, hours: 0, minutes: 0, isInProgress: false, isPost: true };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  return { days, hours, minutes, isInProgress: false, isPost: false };
}

function computeState(): ZhongkaoThemeState {
  const now = new Date();
  const isActive = isWithinZhongkaoPeriod(now);
  const timeInfo = calculateTimeUntilExam(now);

  return {
    isActive,
    daysUntilExam: timeInfo.days,
    hoursUntilExam: timeInfo.hours,
    minutesUntilExam: timeInfo.minutes,
    isExamInProgress: timeInfo.isInProgress,
    isPostExam: timeInfo.isPost,
  };
}

export function useZhongkaoTheme(): ZhongkaoThemeState {
  const [state, setState] = useState<ZhongkaoThemeState>(computeState);
  const stateRef = useRef(state);

  const tick = useCallback(() => {
    const next = computeState();
    // 只在值变化时更新 state，避免不必要的 re-render
    if (
      next.isActive !== stateRef.current.isActive ||
      next.daysUntilExam !== stateRef.current.daysUntilExam ||
      next.hoursUntilExam !== stateRef.current.hoursUntilExam ||
      next.minutesUntilExam !== stateRef.current.minutesUntilExam ||
      next.isExamInProgress !== stateRef.current.isExamInProgress ||
      next.isPostExam !== stateRef.current.isPostExam
    ) {
      stateRef.current = next;
      setState(next);
    }
  }, []);

  useEffect(() => {
    // 订阅外部系统（时间流逝），在回调中更新 state
    const interval = setInterval(tick, 60 * 1000);
    return () => clearInterval(interval);
  }, [tick]);

  return state;
}
