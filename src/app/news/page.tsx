'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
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

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

export default function NewsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [news, setNews] = useState<News[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [themeConfig, setThemeConfig] = useState({ isActive: false, colors: { primary: '#3B82F6', accent: '#8B5CF6', background: '#F9FAFB' } });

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

      await fetchNews();
      setLoading(false);
    };

    initPage();
  }, [router]);

  const fetchNews = async () => {
    try {
      const response = await fetch('/api/news');
      const data = await response.json();
      if (response.ok) {
        setNews(data.news);
      }
    } catch (error) {
      console.error('获取新闻失败:', error);
      setMessage({ type: 'error', text: '获取新闻失败' });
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

  return (
    <ResponsiveLayout user={user} title="新闻" showRightPanel={false}>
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
                  onClick={() => router.push('/store')}
                  className={`flex items-center transition-colors ${themeConfig.isActive ? 'text-red-300 hover:text-red-200' : 'text-[#9ca3af] hover:text-[#f9fafb]'}`}
                >
                <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span className="text-lg font-bold">返回商城</span>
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
                className="px-3 py-2 text-sm font-medium text-[#e5e7eb] bg-[#181b22] border border-[#2d323c] rounded-lg hover:bg-[#0f1117]"
              >
                商城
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
                className={`px-3 py-2 text-sm font-medium rounded-lg transition-all ${
                  themeConfig.isActive
                    ? 'text-red-400 bg-gradient-to-r from-red-100 to-pink-100 border border-red-300'
                    : 'text-blue-400 bg-blue-500/10 border border-blue-500/25'
                }`}
              >
                {themeConfig.isActive ? '📰 新闻动态' : '新闻动态'}
              </button>

              {user && ADMIN_EMAILS.includes(user.email) && (
                <button
                  onClick={() => router.push('/admin')}
                  className={`px-3 py-2 text-sm font-medium rounded-lg transition-all ${
                    themeConfig.isActive
                      ? 'text-yellow-300 bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-300 hover:from-yellow-100 hover:to-amber-100'
                      : 'text-purple-400 bg-purple-500/10 border border-purple-500/25 hover:bg-purple-500/15'
                  }`}
                >
                  {themeConfig.isActive ? '⚙️ 管理员' : '管理员'}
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

        {/* 新闻列表 */}
        <div className={`rounded-xl overflow-hidden shadow-lg ${
          themeConfig.isActive
            ? 'bg-gradient-to-br from-red-50/80 to-yellow-50/80 border border-red-300'
            : 'bg-[#181b22] border border-[#2d323c]'
        }`}>
          <div className={`px-4 sm:px-6 py-3 sm:py-4 border-b ${
            themeConfig.isActive ? 'border-red-300' : 'border-[#2d323c]'
          }`}>
            <h2 className={`text-lg sm:text-xl font-semibold ${
              themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'
            }`}>
              {themeConfig.isActive ? '🎆 新闻动态' : '新闻动态'}
            </h2>
          </div>

          {news.length === 0 ? (
            <div className="text-center py-12 sm:py-16">
              <svg className="w-16 h-16 text-[#6b7280] mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
              </svg>
              <p className="text-sm sm:text-base text-[#9ca3af]">暂无新闻</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {news.filter(n => n.is_active).map((item) => (
                <div
                  key={item.id}
                  onClick={() => router.push(`/news/${item.id}`)}
                  className="p-4 sm:p-6 cursor-pointer hover:bg-[#0f1117] transition-colors"
                >
                  <h3 className="text-base sm:text-lg font-semibold text-[#f9fafb] mb-2">{item.title}</h3>
                  <p className="text-sm sm:text-base text-[#9ca3af] line-clamp-2 mb-3">{item.content}</p>

                  {item.image_keys && item.image_keys.length > 0 && (
                    <div className="flex gap-2 mb-3">
                      {item.image_keys.slice(0, 3).map((key, index) => (
                        <img
                          key={index}
                          src={`/api/image-preview?fileKey=${key}`}
                          alt={`图片 ${index + 1}`}
                          className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded"
                        />
                      ))}
                      {item.image_keys.length > 3 && (
                        <span className="text-xs text-[#9ca3af] self-center">+{item.image_keys.length - 3}</span>
                      )}
                    </div>
                  )}

                  <p className="text-xs text-[#6b7280]">
                    发布时间: {new Date(item.created_at).toLocaleString('zh-CN')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
      </div>
    </ThemeProvider>
    </ResponsiveLayout>
  );
}
