'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { LeaderboardIcon, MessageIcon, MyOrdersIcon, TasksIcon, LogoutIcon, LoadingIcon, BackIcon } from '@/components/ui-icons';
import ThemeProvider from '@/components/theme-provider';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface User {
  id: number;
  email: string;
  contribution_points?: number;
}

interface News {
  id: number;
  title: string;
  content: string;
  content_type: string;
  image_keys: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface Comment {
  id: number;
  news_id: number;
  user_id: number;
  content: string;
  status: string;
  created_at: string;
  email: string;
}

interface Violation {
  id: number;
  news_id: number;
  user_id: number;
  comment_content: string;
  violation_reason: string;
  created_at: string;
  email: string;
}

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

export default function NewsDetailPage() {
  const router = useRouter();
  const params = useParams();
  const [user, setUser] = useState<User | null>(null);
  const [news, setNews] = useState<News | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [enlargedImage, setEnlargedImage] = useState<string | null>(null);
  const [isBanned, setIsBanned] = useState(false);
  const [banRemainingMinutes, setBanRemainingMinutes] = useState(0);
  const [themeConfig, setThemeConfig] = useState({ isActive: false, colors: { primary: '#3B82F6', accent: '#8B5CF6', background: '#F9FAFB' } });
  const newsId = params?.id;

  // 在客户端初始化主题配置
  useEffect(() => {
    setThemeConfig(getNewYearThemeConfig());
  }, []);

  useEffect(() => {
    const initPage = async () => {
      // 检查用户是否登录
      const userStr = localStorage.getItem('user');
      const guestMode = localStorage.getItem('guest_mode');
      if (!userStr && guestMode !== 'true') {
        router.push('/login');
        return;
      }
      if (userStr) {
        const userData = JSON.parse(userStr);
        setUser(userData);
      }

      if (newsId) {
        await Promise.all([
          fetchNewsDetail(newsId as string),
          fetchCommentsAndViolations(newsId as string)
        ]);
      }

      setLoading(false);
    };

    initPage();
  }, [router, newsId]);

  // 检查禁言状态并设置倒计时
  useEffect(() => {
    const checkBanStatus = async () => {
      try {
        const response = await fetch(`/api/users/${user?.id}/ban-status`, {
          headers: {
            'Authorization': `Bearer ${user?.id}`
          }
        });
        const data = await response.json();

        if (data.isBanned) {
          setIsBanned(true);
          setBanRemainingMinutes(data.remainingMinutes);
        } else {
          setIsBanned(false);
          setBanRemainingMinutes(0);
        }
      } catch (error) {
        console.error('检查禁言状态失败:', error);
      }
    };

    if (user) {
      checkBanStatus();
      // 每30秒检查一次禁言状态
      const interval = setInterval(checkBanStatus, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  // 倒计时效果
  useEffect(() => {
    if (isBanned && banRemainingMinutes > 0) {
      const timer = setInterval(() => {
        setBanRemainingMinutes(prev => {
          if (prev <= 1) {
            setIsBanned(false);
            return 0;
          }
          return prev - 1;
        });
      }, 60000); // 每分钟更新一次

      return () => clearInterval(timer);
    }
  }, [isBanned]);

  const fetchNewsDetail = async (id: string) => {
    try {
      const response = await fetch(`/api/news/${id}`);
      const data = await response.json();
      if (response.ok && data.news) {
        setNews(data.news);
      } else {
        setMessage({ type: 'error', text: '新闻不存在' });
      }
    } catch (error) {
      console.error('获取新闻详情失败:', error);
      setMessage({ type: 'error', text: '获取新闻详情失败' });
    }
  };

  const fetchCommentsAndViolations = async (id: string) => {
    try {
      const response = await fetch(`/api/news/${id}`);
      const data = await response.json();
      if (response.ok) {
        setComments(data.comments || []);
        setViolations(data.violations || []);
      }
    } catch (error) {
      console.error('获取评论和违规记录失败:', error);
    }
  };

  const handleAddComment = async () => {
    if (!commentInput.trim()) {
      setMessage({ type: 'error', text: '请输入评论内容' });
      return;
    }

    if (!newsId || !user) {
      setMessage({ type: 'error', text: '请先登录' });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.id}`
        },
        body: JSON.stringify({
          news_id: parseInt(newsId as string),
          content: commentInput
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage({ type: 'success', text: data.message || '评论发布成功' });
        setCommentInput('');
        await fetchCommentsAndViolations(newsId as string);
      } else {
        // 检查是否因为禁言而失败
        if (data.isBanned) {
          setIsBanned(true);
          setBanRemainingMinutes(data.remainingMinutes || 0);
          setMessage({
            type: 'error',
            text: `发布失败：${data.reason || '您已被禁言'}，${data.remainingMinutes ? `剩余 ${data.remainingMinutes} 分钟` : ''}`
          });
        } else if (data.bannedUntil) {
          // 新提交被禁言
          setIsBanned(true);
          setBanRemainingMinutes(data.bannedDurationMinutes || 0);
          setMessage({
            type: 'error',
            text: `${data.error}，已被禁言 ${data.bannedDurationMinutes} 分钟`
          });
        } else {
          setMessage({ type: 'error', text: data.error || '评论发布失败' });
        }
      }
    } catch (error) {
      console.error('提交评论失败:', error);
      setMessage({ type: 'error', text: '评论发布失败' });
    } finally {
      setSubmitting(false);
    }
  };

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    router.push('/home');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1117]">
        <div className="text-[#9ca3af]">加载中...</div>
      </div>
    );
  }

  if (!news) {
    return (
      <div className="min-h-screen bg-[#0f1117]">
        <nav className="lg-topbar sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
              <div className="flex items-center">
                <button
                  onClick={() => router.push('/news')}
                  className="flex items-center text-[#9ca3af] hover:text-[#f9fafb] transition-colors"
                >
                  <BackIcon className="w-5 h-5 mr-1" />
                  <span className="text-lg font-bold">返回新闻</span>
                </button>
              </div>
            </div>
          </div>
        </nav>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="lg-card rounded-xl p-8 text-center">
            <p className="text-[#9ca3af]">新闻不存在</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="新闻详情" showRightPanel={false}>
    <ThemeProvider showCountdown={true}>
      <div className="min-h-screen bg-[#0f1117]"
           style={{
             backgroundColor: themeConfig.isActive ? themeConfig.colors.background : '#F9FAFB'
           }}
      >
        {/* 顶部导航栏 */}
        <nav className={`border-b sticky top-0 z-50 ${themeConfig.isActive ? 'bg-gradient-to-r from-red-50 via-orange-50 to-yellow-50 border-red-300' : 'bg-[#181b22] border-[#2d323c]'}`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
              <div className="flex items-center">
                <button
                  onClick={() => router.push('/news')}
                  className={`flex items-center transition-colors ${
                    themeConfig.isActive ? 'text-red-300 hover:text-red-200' : 'text-[#9ca3af] hover:text-[#f9fafb]'
                  }`}
                >
                  <BackIcon className="w-5 h-5 mr-1" />
                  <span className="text-lg font-bold">{themeConfig.isActive ? '🏮 返回新闻' : '返回新闻'}</span>
                </button>
              </div>

            {/* 桌面端导航 */}
            <div className="hidden md:flex items-center space-x-2 sm:space-x-4">
              {user && (
                <div className="flex items-center space-x-2 bg-blue-500/10 px-3 py-1 rounded-full">
                  <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="text-sm font-semibold text-blue-400">
                    {(user.contribution_points || 0).toString().replace('NaN', '0')} 贡献点
                  </span>
                </div>
              )}

              <button
                onClick={() => router.push('/store')}
                className={`px-3 py-2 text-sm font-medium rounded-lg transition-all ${
                  themeConfig.isActive
                    ? 'text-red-300 bg-gradient-to-r from-red-50 to-orange-50 border border-red-300 hover:from-red-100 hover:to-orange-100'
                    : 'text-[#e5e7eb] bg-[#181b22] border border-[#2d323c] hover:bg-[#0f1117]'
                }`}
              >
                {themeConfig.isActive ? '🏪 商城' : '商城'}
              </button>
              <button
                onClick={() => router.push('/leaderboard')}
                className={`px-3 py-2 text-sm font-medium rounded-lg transition-all ${
                  themeConfig.isActive
                    ? 'text-red-300 bg-gradient-to-r from-red-50 to-orange-50 border border-red-300 hover:from-red-100 hover:to-orange-100'
                    : 'text-[#e5e7eb] bg-[#181b22] border border-[#2d323c] hover:bg-[#0f1117]'
                }`}
              >
                {themeConfig.isActive ? '🏆 排行榜' : '排行榜'}
              </button>
              <button
                onClick={() => router.push('/tasks')}
                className={`px-3 py-2 text-sm font-medium rounded-lg transition-all ${
                  themeConfig.isActive
                    ? 'text-green-300 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-300 hover:from-green-100 hover:to-emerald-100'
                    : 'text-green-300 bg-green-500/10 border border-green-500/25 hover:bg-green-500/15'
                }`}
              >
                {themeConfig.isActive ? '📋 任务中心' : '任务中心'}
              </button>
              <button
                onClick={() => router.push('/news')}
                className="px-3 py-2 text-sm font-medium text-blue-400 bg-blue-500/10 border border-blue-500/25 rounded-lg"
              >
                新闻动态
              </button>

              {user && ADMIN_EMAILS.includes(user.email) && (
                <button
                  onClick={() => router.push('/admin')}
                  className="px-3 py-2 text-sm font-medium text-purple-400 bg-purple-500/10 border border-purple-500/25 rounded-lg hover:bg-purple-500/15"
                >
                  管理员
                </button>
              )}

              <button
                onClick={handleLogout}
                className="px-3 py-2 text-sm font-medium text-[#e5e7eb] bg-[#181b22] border border-[#2d323c] rounded-lg hover:bg-[#0f1117]"
              >
                退出
              </button>
            </div>

            {/* 移动端菜单按钮 */}
            <div className="flex items-center md:hidden">
              {user && (
                <div className="flex items-center space-x-2 bg-blue-500/10 px-3 py-1 rounded-full mr-3">
                  <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="text-xs font-semibold text-blue-400">
                    {user.contribution_points || 0}
                  </span>
                </div>
              )}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg hover:bg-[#23272f]"
              >
                <svg className="w-6 h-6 text-[#9ca3af]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {mobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* 移动端菜单 */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#2d323c] bg-[#181b22] pb-4 px-4 pt-2">
            <div className="space-y-2">
              <button
                onClick={() => router.push('/store')}
                className="w-full text-left px-4 py-3 text-sm font-medium text-[#e5e7eb] bg-[#181b22] border border-[#2d323c] rounded-lg hover:bg-[#0f1117]"
              >
                商城
              </button>
              <button
                onClick={() => router.push('/leaderboard')}
                className="w-full text-left px-4 py-3 text-sm font-medium text-[#e5e7eb] bg-[#181b22] border border-[#2d323c] rounded-lg hover:bg-[#0f1117]"
              >
                排行榜
              </button>
              <button
                onClick={() => router.push('/tasks')}
                className="w-full text-left px-4 py-3 text-sm font-medium text-green-300 bg-green-500/10 border border-green-500/25 rounded-lg"
              >
                任务中心
              </button>
              <button
                onClick={() => router.push('/news')}
                className="w-full text-left px-4 py-3 text-sm font-medium text-blue-400 bg-blue-500/10 border border-blue-500/25 rounded-lg"
              >
                新闻动态
              </button>
              {user && ADMIN_EMAILS.includes(user.email) && (
                <button
                  onClick={() => router.push('/admin')}
                  className="w-full text-left px-4 py-3 text-sm font-medium text-purple-400 bg-purple-500/10 border border-purple-500/25 rounded-lg"
                >
                  管理员后台
                </button>
              )}
              <div className="text-xs text-[#9ca3af] px-4 py-2">
                {user?.email}
              </div>
              <button
                onClick={handleLogout}
                className="w-full text-left px-4 py-3 text-sm font-medium text-red-400 bg-red-500/10 border border-red-500/25 rounded-lg hover:bg-red-500/15"
              >
                退出登录
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* 主要内容区域 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* 消息提示 */}
        {message.text && (
          <div
            className={`mb-6 rounded-lg p-3 text-sm ${
              message.type === 'success'
                ? 'bg-green-500/10 text-green-300'
                : 'bg-red-500/10 text-red-300'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* 新闻详情 */}
        <div className="lg-card rounded-xl overflow-hidden mb-6">
          <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[#2d323c]">
            <h1 className="text-xl sm:text-2xl font-semibold text-[#f9fafb]">{news.title}</h1>
            <p className="text-xs sm:text-sm text-[#6b7280] mt-1">
              发布时间: {new Date(news.created_at).toLocaleString('zh-CN')}
            </p>
          </div>

          <div className="p-4 sm:p-6">
            {/* 图片展示 */}
            {news.image_keys && news.image_keys.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-6">
                {news.image_keys.map((key, index) => (
                  <img
                    key={index}
                    src={`/api/image-preview?fileKey=${key}`}
                    alt={`图片 ${index + 1}`}
                    onClick={() => setEnlargedImage(`/api/image-preview?fileKey=${key}`)}
                    className="w-full h-48 sm:h-64 object-cover rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                  />
                ))}
              </div>
            )}

            {/* 新闻内容 */}
            <div className="prose prose-sm sm:prose-base max-w-none mb-6 prose-headings:text-[#f9fafb] prose-p:text-[#e5e7eb] prose-a:text-blue-400 prose-strong:text-[#f9fafb] prose-code:text-pink-400 prose-pre:bg-[#23272f]">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {news.content}
              </ReactMarkdown>
            </div>
          </div>
        </div>

        {/* 图片放大模态框 */}
        {enlargedImage && (
          <div
            className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-[100] p-4"
            onClick={() => setEnlargedImage(null)}
          >
            <button
              onClick={() => setEnlargedImage(null)}
              className="absolute top-4 right-4 text-white hover:text-[#6b7280] transition-colors z-10"
              title="关闭"
            >
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <img
              src={enlargedImage}
              alt="放大图片"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full object-contain"
            />
          </div>
        )}

        {/* 评论区域 */}
        <div className="lg-card rounded-xl overflow-hidden">
          <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[#2d323c]">
            <h2 className="text-lg sm:text-xl font-semibold text-[#f9fafb]">评论</h2>
          </div>

          <div className="p-4 sm:p-6">
            {/* 评论输入框 */}
            <div className="mb-6">
              {/* 禁言提示 */}
              {isBanned && (
                <div className="mb-3 bg-yellow-500/10 border border-yellow-500/25 rounded-lg p-4">
                  <div className="flex items-center">
                    <svg className="w-5 h-5 text-yellow-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <div className="text-sm">
                      <span className="font-semibold text-yellow-300">您已被禁言</span>
                      {banRemainingMinutes > 0 && (
                        <span className="text-yellow-300 ml-2">
                          解封倒计时：<span className="font-bold">{banRemainingMinutes}</span> 分钟
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <textarea
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder={isBanned ? '您已被禁言，暂时无法发表评论' : '发表评论...'}
                className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none disabled:bg-[#23272f] disabled:text-[#9ca3af] disabled:cursor-not-allowed"
                rows={3}
                disabled={isBanned || submitting}
              />
              <button
                onClick={handleAddComment}
                disabled={isBanned || submitting}
                className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? '提交中...' : '发表评论'}
              </button>
            </div>

            {/* 违规用户展示 */}
            {violations.length > 0 && (
              <div className="mb-6 bg-red-500/10 border border-red-500/25 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-red-300 mb-2">违规评论用户</h3>
                <div className="space-y-2">
                  {violations.map((violation) => (
                    <div key={violation.id} className="text-sm">
                      <span className="font-medium text-red-300">{violation.email}</span>
                      <span className="text-[#9ca3af] ml-2">
                        - {violation.violation_reason}
                      </span>
                      <span className="text-xs text-[#6b7280] ml-2">
                        ({new Date(violation.created_at).toLocaleString('zh-CN')})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 评论列表 */}
            <div className="space-y-4">
              {comments.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-[#9ca3af]">暂无评论</p>
                </div>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="border border-[#2d323c] rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-[#f9fafb]">{comment.email}</span>
                          <span className="px-2 py-0.5 text-xs font-medium bg-green-500/15 text-green-300 rounded-full">
                            已审核通过
                          </span>
                        </div>
                        <p className="text-sm text-[#9ca3af]">{comment.content}</p>
                        <p className="text-xs text-[#6b7280] mt-2">
                          发布时间: {new Date(comment.created_at).toLocaleString('zh-CN')}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
      </div>
    </ThemeProvider>
    </ResponsiveLayout>
  );
}
