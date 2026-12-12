'use client';

import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export interface Popup {
  id: number;
  title: string;
  content: string;
  content_type: 'text' | 'html' | 'markdown';
  type: 'info' | 'warning' | 'success' | 'error' | 'custom';
  show_once: boolean;
}

interface PopupManagerProps {
  userId: number | null;
  onPopupClose?: (popupId: number) => void;
}

export default function PopupManager({ userId, onPopupClose }: PopupManagerProps) {
  const [popups, setPopups] = useState<Popup[]>([]);
  const [currentPopupIndex, setCurrentPopupIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 加载当前应该显示的弹窗
    loadPopups();
  }, [userId]);

  const loadPopups = async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/popups?userId=${userId}`);
      const data = await response.json();
      setPopups(data.popups || []);
    } catch (error) {
      console.error('加载弹窗失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePopupClose = async (popupId: number) => {
    // 记录用户已查看此弹窗
    const currentPopup = popups[currentPopupIndex];

    if (currentPopup && currentPopup.show_once && userId) {
      try {
        await fetch(`/api/popups/${popupId}/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId }),
        });
      } catch (error) {
        console.error('记录弹窗查看失败:', error);
      }
    }

    // 回调
    if (onPopupClose) {
      onPopupClose(popupId);
    }

    // 移除当前弹窗
    setPopups(popups.filter((_, index) => index !== currentPopupIndex));
  };

  const handleNextPopup = () => {
    handlePopupClose(popups[currentPopupIndex].id);
  };

  const getPopupStyles = (type: string) => {
    const styles = {
      info: {
        bg: 'bg-[#181b22]',
        border: 'border-blue-500',
        header: 'bg-gradient-to-r from-blue-500 to-blue-600',
        title: 'text-white',
        close: 'text-white hover:text-gray-200',
      },
      warning: {
        bg: 'bg-[#181b22]',
        border: 'border-yellow-500',
        header: 'bg-gradient-to-r from-yellow-500 to-orange-500',
        title: 'text-white',
        close: 'text-white hover:text-gray-200',
      },
      success: {
        bg: 'bg-[#181b22]',
        border: 'border-green-500',
        header: 'bg-gradient-to-r from-green-500 to-green-600',
        title: 'text-white',
        close: 'text-white hover:text-gray-200',
      },
      error: {
        bg: 'bg-[#181b22]',
        border: 'border-red-500',
        header: 'bg-gradient-to-r from-red-500 to-red-600',
        title: 'text-white',
        close: 'text-white hover:text-gray-200',
      },
      custom: {
        bg: 'bg-[#181b22]',
        border: 'border-purple-500',
        header: 'bg-gradient-to-r from-purple-500 to-pink-500',
        title: 'text-white',
        close: 'text-white hover:text-gray-200',
      },
    };
    return styles[type as keyof typeof styles] || styles.info;
  };

  if (loading || popups.length === 0) {
    return null;
  }

  const currentPopup = popups[currentPopupIndex];
  const styles = getPopupStyles(currentPopup.type);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl bg-[#181b22] rounded-2xl shadow-2xl overflow-hidden animate-slide-up">
        {/* 头部 */}
        <div className={`px-6 py-4 ${styles.header}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">{currentPopup.title}</h2>
            <button
              onClick={() => handlePopupClose(currentPopup.id)}
              className={`p-2 rounded-full transition-colors ${styles.close}`}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* 内容 */}
        <div className="px-6 py-6 max-h-[60vh] overflow-y-auto">
          {currentPopup.content_type === 'markdown' ? (
            <div className="prose prose-sm sm:prose-base max-w-none prose-headings:text-[#f9fafb] prose-p:text-[#e5e7eb] prose-a:text-blue-400">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{currentPopup.content}</ReactMarkdown>
            </div>
          ) : currentPopup.content_type === 'html' ? (
            <div
              className="prose prose-sm sm:prose-base max-w-none"
              dangerouslySetInnerHTML={{ __html: currentPopup.content }}
            />
          ) : (
            <div className="text-[#e5e7eb] whitespace-pre-wrap">{currentPopup.content}</div>
          )}
        </div>

        {/* 底部 */}
        <div className="px-6 py-4 bg-[#0f1117] border-t border-[#2d323c]">
          <div className="flex items-center justify-between">
            {currentPopupIndex > 0 && (
              <button
                onClick={() => setCurrentPopupIndex(currentPopupIndex - 1)}
                className="px-4 py-2 text-[#9ca3af] hover:text-[#f9fafb] transition-colors"
              >
                上一个
              </button>
            )}
            <div className="flex-1"></div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-[#9ca3af]">
                {currentPopupIndex + 1} / {popups.length}
              </span>
            </div>
            <div className="flex-1"></div>
            <button
              onClick={handleNextPopup}
              className={`px-6 py-2 text-white rounded-lg transition-colors ${
                popups.length === 1
                  ? 'bg-blue-500 hover:bg-blue-600'
                  : 'bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600'
              }`}
            >
              {popups.length === 1 ? '知道了' : '下一个'}
            </button>
          </div>
        </div>
      </div>

      {/* 动画样式 */}
      <style jsx>{`
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slide-up {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-fade-in {
          animation: fade-in 0.2s ease-out;
        }
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}
