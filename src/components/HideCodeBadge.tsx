"use client";

import { useEffect } from "react";

/**
 * 隐藏外部平台注入的代码徽章元素
 * 该元素会在页面加载后被动态注入到 DOM 中
 */
export default function HideCodeBadge() {
  useEffect(() => {
    // 立即执行的函数
    const hideBadge = () => {
      // 隐藏 ID 为 code-coding-badge 的元素
      const badge = document.getElementById("code-coding-badge");
      if (badge) {
        badge.style.display = "none";
        badge.style.visibility = "hidden";
        badge.style.opacity = "0";
        badge.style.pointerEvents = "none";
      }

      // 隐藏所有指向外部平台的外链
      document
        .querySelectorAll('a[href*="code.cdzx.cn"], a[href*="coze_coding"]')
        .forEach((el) => {
          (el as HTMLElement).style.display = "none";
        });

      // 隐藏右下角固定定位的高 z-index 徽章
      document
        .querySelectorAll(
          '.fixed.bottom-\\[24px\\].right-\\[24px\\], [style*="bottom: 24px"][style*="right: 24px"]'
        )
        .forEach((el) => {
          const style = window.getComputedStyle(el);
          if (
            style.zIndex === "2147483647" ||
            parseInt(style.zIndex) >= 2147483640
          ) {
            (el as HTMLElement).style.display = "none";
          }
        });
    };

    // 立即执行一次
    hideBadge();

    // 设置 MutationObserver 监听 DOM 变化，持续隐藏新注入的元素
    const observer = new MutationObserver(() => {
      hideBadge();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // 延迟执行几次，确保动态注入的元素也被隐藏
    const timeoutIds: NodeJS.Timeout[] = [];
    [100, 500, 1000, 2000].forEach((delay) => {
      timeoutIds.push(setTimeout(hideBadge, delay));
    });

    return () => {
      observer.disconnect();
      timeoutIds.forEach(clearTimeout);
    };
  }, []);

  return null;
}
