'use client';

import { useEffect } from 'react';

/**
 * 安全保护组件
 * - 检测开发者工具
 * - 禁止右键菜单
 * - 禁止常见快捷键
 */
export default function SecurityGuard() {
  useEffect(() => {
    // 检测开发者工具的方法
    const detectDevTools = () => {
      // 方法1：检测窗口尺寸变化
      const widthThreshold = window.outerWidth - window.innerWidth > 160;
      const heightThreshold = window.outerHeight - window.innerHeight > 160;
      
      if (widthThreshold || heightThreshold) {
        // 开发者工具可能已打开
        console.clear();
        // 可以在这里添加更多处理逻辑
      }
    };

    // 方法2：使用 debugger 时间检测
    let devtoolsOpen = false;
    const element = new Image();
    Object.defineProperty(element, 'id', {
      get: function() {
        devtoolsOpen = true;
        return '';
      }
    });

    // 定期检测
    const checkInterval = setInterval(() => {
      devtoolsOpen = false;
      console.log(element);
      console.clear();
      detectDevTools();
    }, 1000);

    // 禁止右键菜单
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      return false;
    };

    // 禁止特定快捷键
    const handleKeyDown = (e: KeyboardEvent) => {
      // F12
      if (e.key === 'F12') {
        e.preventDefault();
        return false;
      }
      
      // Ctrl+Shift+I (开发者工具)
      if (e.ctrlKey && e.shiftKey && e.key === 'I') {
        e.preventDefault();
        return false;
      }
      
      // Ctrl+Shift+J (控制台)
      if (e.ctrlKey && e.shiftKey && e.key === 'J') {
        e.preventDefault();
        return false;
      }
      
      // Ctrl+Shift+C (元素选择器)
      if (e.ctrlKey && e.shiftKey && e.key === 'C') {
        e.preventDefault();
        return false;
      }
      
      // Ctrl+U (查看源代码)
      if (e.ctrlKey && e.key === 'u') {
        e.preventDefault();
        return false;
      }
      
      // Ctrl+S (保存)
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        return false;
      }
      
      return true;
    };

    // 禁止拖拽选择文本
    const handleSelectStart = (e: Event) => {
      // 只在特定元素上禁止选择
      const target = e.target as HTMLElement;
      if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
        // 允许选择，但可以根据需要禁止
      }
    };

    // 添加事件监听
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('selectstart', handleSelectStart);

    // 清理函数
    return () => {
      clearInterval(checkInterval);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('selectstart', handleSelectStart);
    };
  }, []);

  return null;
}
