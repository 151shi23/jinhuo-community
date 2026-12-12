'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { triggerPluginChange } from '@/components/PluginLoader';
import {
  ChevronLeftIcon,
  DownloadIcon,
  StarIcon,
  UsersIcon,
  FlameIcon,
  XIcon,
  CheckIcon,
} from '@/components/icons';
import {
  Clock,
  Share2,
  AlertCircle,
  ExternalLink,
  Code,
  FileText,
  MessageCircle,
  ChevronRight,
  Puzzle,
  Palette,
  Zap,
  Link2,
  Shield,
  Video,
  Settings,
  BarChart3,
  Package,
  Power,
  PowerOff,
  Trash2,
} from 'lucide-react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface PluginDetail {
  id: number;
  slug: string;
  name: string;
  description: string;
  long_description: string;
  author_id: number;
  author_name: string;
  author_avatar: string;
  category: string;
  type: string;
  price: number;
  icon_url: string;
  cover_url: string;
  screenshots: string[];
  version: string;
  download_count: number;
  purchase_count: number;
  rating_avg: number;
  rating_count: number;
  permissions: string[];
  hooks: string[];
  tags: string[];
  homepage_url: string;
  repository_url: string;
  support_url: string;
  created_at: string;
  published_at: string;
}

// 安全的插件权限 - 独立于管理员权限体系
const SAFE_PERMISSIONS: Record<string, { label: string; level: string; description: string }> = {
  read: { label: '读取公开数据', level: 'basic', description: '读取公开的帖子、评论、用户信息' },
  write: { label: '创建/修改内容', level: 'standard', description: '创建和修改自己的帖子、评论' },
  notification: { label: '发送通知', level: 'standard', description: '向用户发送通知消息' },
  storage: { label: '本地存储', level: 'standard', description: '使用浏览器本地存储功能' },
  network: { label: '网络请求', level: 'standard', description: '发起网络请求' },
  user_data: { label: '访问用户数据', level: 'advanced', description: '读取当前登录用户的详细资料' },
  theme: { label: '修改界面主题', level: 'advanced', description: '修改用户的界面主题设置' },
  custom_page: { label: '自定义页面', level: 'advanced', description: '添加自定义页面到导航' },
};

const LEVEL_COLORS: Record<string, string> = {
  basic: 'bg-[#23272f] text-[#9ca3af]',
  standard: 'bg-blue-500/10 text-blue-400',
  advanced: 'bg-amber-500/10 text-amber-400',
};

const LEVEL_LABELS: Record<string, string> = {
  basic: '基础',
  standard: '标准',
  advanced: '高级',
};

const CATEGORY_LABELS: Record<string, string> = {
  ui: '界面增强',
  feature: '功能扩展',
  integration: '第三方集成',
  theme: '主题皮肤',
  security: '安全增强',
  social: '社交互动',
  media: '多媒体',
  admin: '管理工具',
  analytics: '数据分析',
  other: '其他',
};

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  ui: <Palette size={20} className="text-[#6b7280]" />,
  feature: <Zap size={20} className="text-[#6b7280]" />,
  integration: <Link2 size={20} className="text-[#6b7280]" />,
  theme: <Palette size={20} className="text-[#6b7280]" />,
  security: <Shield size={20} className="text-[#6b7280]" />,
  social: <MessageCircle size={20} className="text-[#6b7280]" />,
  media: <Video size={20} className="text-[#6b7280]" />,
  admin: <Settings size={20} className="text-[#6b7280]" />,
  analytics: <BarChart3 size={20} className="text-[#6b7280]" />,
  other: <Package size={20} className="text-[#6b7280]" />,
};

export default function PluginDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [plugin, setPlugin] = useState<PluginDetail | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [installing, setInstalling] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isEnabled, setIsEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState('description');
  const [pageLoaded, setPageLoaded] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewContent, setReviewContent] = useState('');
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
    
    fetchPluginDetail();
    setTimeout(() => setPageLoaded(true), 50);
  }, [slug]);

  const fetchPluginDetail = async () => {
    try {
      const response = await fetch(`/api/plugins/${slug}`);
      const data = await response.json();
      
      if (data.success) {
        setPlugin(data.data.plugin);
        setReviews(data.data.reviews);
        
        // 检查是否已安装
        await checkInstallStatus(data.data.plugin.id);
      } else {
        router.push('/plugins');
      }
    } catch (error) {
      console.error('获取插件详情失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkInstallStatus = async (pluginId: number) => {
    try {
      const response = await fetch('/api/user/plugins');
      const data = await response.json();
      
      if (data.success) {
        const installed = data.data.plugins.find((p: any) => p.plugin_id === pluginId);
        if (installed) {
          setIsInstalled(true);
          setIsEnabled(installed.is_enabled);
        }
      }
    } catch (error) {
      console.error('检查安装状态失败:', error);
    }
  };

  const handleInstall = async () => {
    if (!plugin) return;
    
    setInstalling(true);
    try {
      const response = await fetch(`/api/plugins/${plugin.slug}/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      const data = await response.json();
      
      if (data.success) {
        setIsInstalled(true);
        setIsEnabled(true);
        alert(data.message);
      } else {
        alert(data.error || '安装失败');
      }
    } catch (error) {
      console.error('安装插件失败:', error);
      alert('安装失败，请稍后重试');
    } finally {
      setInstalling(false);
    }
  };

  const handleToggleEnabled = async () => {
    if (!plugin) return;
    
    setInstalling(true);
    try {
      const response = await fetch('/api/user/plugins', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pluginId: plugin.id,
          isEnabled: !isEnabled,
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        setIsEnabled(!isEnabled);
        // 触发插件变化事件，让PluginLoader更新
        triggerPluginChange(!isEnabled ? 'enable' : 'disable', plugin.id, plugin.slug);
        alert(data.message);
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('更新插件状态失败:', error);
      alert('操作失败');
    } finally {
      setInstalling(false);
    }
  };

  const handleUninstall = async () => {
    if (!plugin) return;
    if (!confirm('确定要卸载这个插件吗？')) return;
    
    setInstalling(true);
    try {
      const response = await fetch(`/api/user/plugins?pluginId=${plugin.id}`, {
        method: 'DELETE',
      });
      
      const data = await response.json();
      
      if (data.success) {
        setIsInstalled(false);
        setIsEnabled(false);
        // 触发插件卸载事件
        triggerPluginChange('disable', plugin.id, plugin.slug);
        alert('插件已卸载');
      } else {
        alert(data.error || '卸载失败');
      }
    } catch (error) {
      console.error('卸载插件失败:', error);
      alert('卸载失败');
    } finally {
      setInstalling(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!plugin) return;
    
    try {
      const response = await fetch(`/api/plugins/${plugin.slug}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rating: reviewRating,
          content: reviewContent,
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        setShowReviewModal(false);
        fetchPluginDetail();
      } else {
        alert(data.error || '评价失败');
      }
    } catch (error) {
      console.error('提交评价失败:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center pb-20 lg:pb-0">
        <div className="w-8 h-8 border-4 border-orange-500/25 border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!plugin) {
    return null;
  }

  const isPaid = plugin.type === 'paid' && plugin.price > 0;

  return (
    <ResponsiveLayout user={user} title="插件详情" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-24">
      {/* 顶部导航栏 */}
      <header 
        className="sticky top-0 z-40 lg-topbar"
        style={{
          opacity: pageLoaded ? 1 : 0,
          transform: pageLoaded ? 'translateY(0)' : 'translateY(-20px)',
          transition: 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => router.push('/plugins')}
              className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb] active:scale-95 transition-all"
            >
              <ChevronLeftIcon size={20} />
              <span className="text-sm font-medium">插件商店</span>
            </button>
            
            <div className="flex items-center gap-2">
              <button className="p-2 text-[#9ca3af] hover:text-[#e5e7eb] active:scale-90 transition-all">
                <Share2 size={18} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 封面图 */}
      {plugin.cover_url && (
        <div 
          className="relative aspect-[16/9] bg-[#2d323c] overflow-hidden"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transform: pageLoaded ? 'scale(1)' : 'scale(1.05)',
            transition: 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.1s',
          }}
        >
          <img
            src={plugin.cover_url}
            alt={plugin.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        </div>
      )}

      {/* 主内容 */}
      <main className="max-w-2xl mx-auto px-4">
        {/* 插件信息卡片 */}
        <div 
          className="lg-card rounded-2xl p-4 -mt-6 relative z-10 shadow-sm"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transform: pageLoaded ? 'translateY(0)' : 'translateY(20px)',
            transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.2s',
          }}
        >
          <div className="flex gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center flex-shrink-0 overflow-hidden shadow-sm">
              {plugin.icon_url ? (
                <img src={plugin.icon_url} alt={plugin.name} className="w-full h-full object-cover" />
              ) : (
                CATEGORY_ICONS[plugin.category] || <Puzzle size={28} className="text-[#6b7280]" />
              )}
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h1 className="font-bold text-[#f9fafb] text-lg">{plugin.name}</h1>
                {isPaid ? (
                  <span className="flex-shrink-0 px-2.5 py-1 bg-amber-500 text-white text-sm font-medium rounded-lg">
                    {plugin.price} 火币
                  </span>
                ) : (
                  <span className="flex-shrink-0 px-2.5 py-1 bg-green-500 text-white text-sm font-medium rounded-lg">
                    免费
                  </span>
                )}
              </div>
              <p className="text-[#9ca3af] text-sm mt-1 line-clamp-2">{plugin.description}</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-[#23272f] text-xs text-[#9ca3af]">
            <span className="flex items-center gap-1">
              <UsersIcon size={14} />
              {plugin.author_name || '匿名'}
            </span>
            <span className="flex items-center gap-1">
              <DownloadIcon size={14} />
              {plugin.download_count}
            </span>
            <span className="flex items-center gap-1">
              <StarIcon size={14} className="text-amber-400" />
              {Number(plugin.rating_avg || 0).toFixed(1)}
            </span>
            <span className="flex items-center gap-1">
              <Clock size={14} />
              v{plugin.version}
            </span>
          </div>
          
          <div className="flex flex-wrap gap-2 mt-3">
            <span className="px-2 py-1 bg-[#23272f] text-[#9ca3af] text-xs rounded-lg">
              {CATEGORY_LABELS[plugin.category] || plugin.category}
            </span>
            {plugin.tags?.slice(0, 3).map((tag, index) => (
              <span key={index} className="px-2 py-1 bg-[#0f1117] text-[#9ca3af] text-xs rounded-lg">
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* 操作按钮 */}
        <div 
          className="mt-4"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transform: pageLoaded ? 'translateY(0)' : 'translateY(20px)',
            transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.3s',
          }}
        >
          {isInstalled ? (
            <div className="space-y-2">
              {/* 装备/卸下按钮 */}
              <button
                onClick={handleToggleEnabled}
                disabled={installing}
                className={`w-full py-3.5 rounded-xl font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50 ${
                  isEnabled 
                    ? 'bg-green-500 text-white' 
                    : 'bg-[#2d323c] text-[#e5e7eb]'
                }`}
              >
                {installing ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : isEnabled ? (
                  <>
                    <Power size={20} />
                    已装备 - 点击卸下
                  </>
                ) : (
                  <>
                    <PowerOff size={20} />
                    已卸下 - 点击装备
                  </>
                )}
              </button>
              
              {/* 卸载按钮 */}
              <button
                onClick={handleUninstall}
                disabled={installing}
                className="w-full py-3 bg-red-500/10 text-red-400 rounded-xl font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50"
              >
                <Trash2 size={18} />
                卸载插件
              </button>
            </div>
          ) : (
            <button
              onClick={handleInstall}
              disabled={installing}
              className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {installing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  处理中...
                </>
              ) : (
                <>
                  <DownloadIcon size={20} />
                  {isPaid ? `购买并安装 (${plugin.price} 火币)` : '安装插件'}
                </>
              )}
            </button>
          )}
        </div>

        {/* 标签页 */}
        <div 
          className="mt-4 lg-card rounded-2xl overflow-hidden"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transform: pageLoaded ? 'translateY(0)' : 'translateY(20px)',
            transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.35s',
          }}
        >
          <div className="flex border-b border-[#23272f]">
            {[
              { id: 'description', label: '介绍', icon: FileText },
              { id: 'code', label: '代码', icon: Code },
              { id: 'reviews', label: '评价', icon: MessageCircle },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'text-orange-400 border-b-2 border-orange-500 bg-orange-500/10/50'
                    : 'text-[#9ca3af] hover:bg-[#0f1117]'
                }`}
              >
                <tab.icon className="w-4 h-4 inline mr-1.5" />
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4">
            {/* 介绍 */}
            {activeTab === 'description' && (
              <div>
                {plugin.long_description ? (
                  <div className="text-[#e5e7eb] text-sm leading-relaxed whitespace-pre-wrap">
                    {plugin.long_description}
                  </div>
                ) : (
                  <p className="text-[#9ca3af] text-sm">暂无详细介绍</p>
                )}
                
                {/* 截图 */}
                {plugin.screenshots && plugin.screenshots.length > 0 && (
                  <div className="mt-6">
                    <h3 className="font-medium text-[#e5e7eb] mb-3 text-sm">插件截图</h3>
                    <div className="grid grid-cols-2 gap-3">
                      {plugin.screenshots.map((url, index) => (
                        <img
                          key={index}
                          src={url}
                          alt={`截图 ${index + 1}`}
                          className="w-full rounded-xl border border-[#23272f]"
                        />
                      ))}
                    </div>
                  </div>
                )}
                
                {/* 权限 */}
                {plugin.permissions && plugin.permissions.length > 0 && (
                  <div className="mt-6">
                    <h3 className="font-medium text-[#e5e7eb] mb-3 text-sm">所需权限</h3>
                    <div className="space-y-2">
                      {plugin.permissions.map((perm) => {
                        const permInfo = SAFE_PERMISSIONS[perm];
                        return (
                          <div key={perm} className="flex items-center justify-between bg-[#0f1117] px-3 py-2.5 rounded-lg">
                            <div className="flex items-center gap-2">
                              <AlertCircle size={14} className="text-[#6b7280]" />
                              <span className="text-sm text-[#e5e7eb]">
                                {permInfo?.label || perm}
                              </span>
                            </div>
                            {permInfo && (
                              <span className={`px-2 py-0.5 rounded text-xs font-medium ${LEVEL_COLORS[permInfo.level]}`}>
                                {LEVEL_LABELS[permInfo.level]}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-xs text-[#6b7280] mt-2">
                      插件权限独立于管理员权限，仅作用于插件功能范围
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 代码 */}
            {activeTab === 'code' && (
              <div>
                <div className="bg-gray-900 rounded-xl p-4 overflow-x-auto">
                  <pre className="text-xs text-gray-100">
                    <code>
{`// 插件配置
{
  "id": "${plugin.slug}",
  "name": "${plugin.name}",
  "version": "${plugin.version}",
  "permissions": ${JSON.stringify(plugin.permissions)},
  "hooks": ${JSON.stringify(plugin.hooks)}
}`}
                    </code>
                  </pre>
                </div>
                <p className="text-[#9ca3af] text-xs mt-3">
                  完整代码在购买/安装后可见
                </p>
              </div>
            )}

            {/* 评价 */}
            {activeTab === 'reviews' && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <StarIcon size={16} className="text-amber-400" />
                    <span className="font-medium">{Number(plugin.rating_avg || 0).toFixed(1)}</span>
                    <span className="text-[#6b7280] text-sm">({plugin.rating_count} 条评价)</span>
                  </div>
                  <button
                    onClick={() => setShowReviewModal(true)}
                    className="text-sm text-orange-400 font-medium"
                  >
                    写评价
                  </button>
                </div>
                
                {reviews.length === 0 ? (
                  <div className="text-center py-8 text-[#9ca3af]">
                    <p>暂无评价</p>
                    <p className="text-sm mt-2">成为第一个评价的用户</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {reviews.map((review) => (
                      <div key={review.id} className="border-b border-[#23272f] pb-4 last:border-0">
                        <div className="flex items-center gap-3 mb-2">
                          {review.avatar ? (
                            <img src={review.avatar} alt={review.username} className="w-8 h-8 rounded-full" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#2d323c] flex items-center justify-center">
                              <UsersIcon size={14} className="text-[#6b7280]" />
                            </div>
                          )}
                          <div>
                            <div className="font-medium text-[#e5e7eb] text-sm">{review.username}</div>
                            <div className="flex items-center gap-0.5">
                              {[1,2,3,4,5].map((i) => (
                                <StarIcon
                                  key={i}
                                  size={12}
                                  className={i <= review.rating ? 'text-amber-400' : 'text-[#6b7280]'}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                        {review.content && (
                          <p className="text-[#9ca3af] text-sm">{review.content}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 相关链接 */}
        {(plugin.homepage_url || plugin.repository_url || plugin.support_url) && (
          <div 
            className="mt-4 lg-card rounded-2xl overflow-hidden"
            style={{
              opacity: pageLoaded ? 1 : 0,
              transform: pageLoaded ? 'translateY(0)' : 'translateY(20px)',
              transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.4s',
            }}
          >
            <div className="px-4 py-3 border-b border-[#23272f]">
              <h3 className="font-medium text-[#e5e7eb] text-sm">相关链接</h3>
            </div>
            <div className="divide-y divide-gray-100">
              {plugin.homepage_url && (
                <a
                  href={plugin.homepage_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-4 py-3 text-[#9ca3af] hover:bg-[#0f1117] active:bg-[#23272f] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <ExternalLink size={16} />
                    <span className="text-sm">主页</span>
                  </div>
                  <ChevronRight size={16} className="text-[#6b7280]" />
                </a>
              )}
              {plugin.repository_url && (
                <a
                  href={plugin.repository_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-4 py-3 text-[#9ca3af] hover:bg-[#0f1117] active:bg-[#23272f] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Code size={16} />
                    <span className="text-sm">源码仓库</span>
                  </div>
                  <ChevronRight size={16} className="text-[#6b7280]" />
                </a>
              )}
              {plugin.support_url && (
                <a
                  href={plugin.support_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-4 py-3 text-[#9ca3af] hover:bg-[#0f1117] active:bg-[#23272f] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <MessageCircle size={16} />
                    <span className="text-sm">获取支持</span>
                  </div>
                  <ChevronRight size={16} className="text-[#6b7280]" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* 文档入口 */}
        <div 
          className="mt-4"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transform: pageLoaded ? 'translateY(0)' : 'translateY(20px)',
            transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.45s',
          }}
        >
          <Link
            href="/docs"
            className="flex items-center justify-between bg-gray-900 text-white px-4 py-3 rounded-xl active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center gap-2">
              <FileText size={18} />
              <span className="text-sm font-medium">查看开发文档</span>
            </div>
            <ChevronRight size={18} />
          </Link>
        </div>
      </main>

      <BottomNavigation activeTab="home" />

      {/* 评价弹窗 */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={() => setShowReviewModal(false)}>
          <div 
            className="w-full max-w-lg bg-[#181b22] rounded-t-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-lg">写评价</h3>
              <button onClick={() => setShowReviewModal(false)} className="p-2 text-[#6b7280]">
                <XIcon size={20} />
              </button>
            </div>
            
            <div className="mb-6">
              <p className="text-sm text-[#9ca3af] mb-2">评分</p>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button
                    key={i}
                    onClick={() => setReviewRating(i)}
                    className="p-2"
                  >
                    <StarIcon
                      size={28}
                      className={i <= reviewRating ? 'text-amber-400' : 'text-[#6b7280]'}
                    />
                  </button>
                ))}
              </div>
            </div>
            
            <div className="mb-6">
              <p className="text-sm text-[#9ca3af] mb-2">评价内容</p>
              <textarea
                value={reviewContent}
                onChange={(e) => setReviewContent(e.target.value)}
                className="w-full px-4 py-3 lg-input rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-orange-200"
                rows={4}
                placeholder="分享你的使用体验..."
              />
            </div>
            
            <button
              onClick={handleSubmitReview}
              className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-medium active:scale-[0.98] transition-transform"
            >
              提交评价
            </button>
          </div>
        </div>
      )}
    </div>
    </ResponsiveLayout>
  );
}
