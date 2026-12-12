'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoadingIcon, CheckIcon, XIcon, BackIcon } from '@/components/ui-icons';
import { ADMIN_EMAILS, MODERATOR_EMAILS } from '@/app/config/admin-emails';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface PendingPost {
  id: number;
  title: string;
  content: string;
  author: string;
  category: string;
  createdAt: string;
  customConfig?: string;
  hasCustomConfig: boolean;
  channelId?: number;  // 所属频道ID
  channelName?: string;  // 所属频道名称
  image?: string;  // 帖子图片URL
}

export default function ModeratePostsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<PendingPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [moderatingId, setModeratingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectingPostId, setRejectingPostId] = useState<number | null>(null);
  const [showCustomPreview, setShowCustomPreview] = useState(false);
  const [previewPostId, setPreviewPostId] = useState<number | null>(null);
  const [previewConfig, setPreviewConfig] = useState<any>(null);

  useEffect(() => {
    const initPage = async () => {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        router.push('/login');
        return;
      }
      const userData = JSON.parse(userStr);
      
      // 检查是否是论坛管理员
      const isAdmin = ADMIN_EMAILS.includes(userData.email);
      
      // 检查是否是审核员（从数据库验证）
      let isModerator = MODERATOR_EMAILS.includes(userData.email);
      
      if (!isAdmin && !isModerator) {
        // 从数据库检查是否是审核员
        try {
          const response = await fetch(`/api/admin/check-moderator/${encodeURIComponent(userData.email)}`);
          const data = await response.json();
          isModerator = data.success && data.isModerator;
        } catch (error) {
          console.error('检查审核员状态失败:', error);
        }
      }
      
      // 只有管理员或审核员才能访问
      if (!isAdmin && !isModerator) {
        alert('您没有权限访问此页面');
        router.push('/store');
        return;
      }
      
      setUser(userData);
      loadPendingPosts();
    };
    
    initPage();
  }, [router]);

  const loadPendingPosts = async () => {
    try {
      const response = await fetch('/api/posts/pending');
      const data = await response.json();
      if (data.success) {
        setPosts(data.posts || []);
      }
    } catch (error) {
      console.error('加载待审核帖子失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePreviewCustom = async (postId: number, customConfig: string) => {
    try {
      const parsedConfig = JSON.parse(customConfig);
      setPreviewConfig(parsedConfig);
      setPreviewPostId(postId);
      setShowCustomPreview(true);
    } catch (error) {
      alert('自定义配置格式错误，无法预览');
    }
  };

  const handleApprove = async (postId: number) => {
    if (!confirm('确定要通过这个帖子吗？')) return;
    
    setModeratingId(postId);
    try {
      const response = await fetch(`/api/posts/${postId}/moderate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          moderatorId: user.id,
          moderatorEmail: user.email,
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert('审核通过');
        loadPendingPosts();
      } else {
        alert(data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('审核失败');
    } finally {
      setModeratingId(null);
    }
  };

  const handleRejectClick = (postId: number) => {
    setRejectingPostId(postId);
    setShowRejectDialog(true);
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      alert('请填写拒绝理由');
      return;
    }
    
    setModeratingId(rejectingPostId);
    try {
      const response = await fetch(`/api/posts/${rejectingPostId}/moderate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reject',
          rejectReason,
          moderatorId: user.id,
          moderatorEmail: user.email,
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert('已拒绝该帖子');
        setShowRejectDialog(false);
        setRejectReason('');
        loadPendingPosts();
      } else {
        alert(data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('审核失败');
    } finally {
      setModeratingId(null);
    }
  };

  return (
    <ResponsiveLayout user={user} title="审核帖子" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部栏 */}
      <div className="lg-topbar px-4 py-4 flex items-center space-x-3 sticky top-0 z-10">
        <button onClick={() => router.push('/profile')} className="p-2 hover:bg-[#23272f] rounded-lg">
          <BackIcon className="w-6 h-6 text-[#e5e7eb]" />
        </button>
        <h1 className="text-lg font-semibold text-[#e5e7eb]">审核帖子</h1>
      </div>

      {/* 拒绝对话框 */}
      {showRejectDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="lg-modal w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">拒绝帖子</h3>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="请输入拒绝理由..."
              className="w-full p-3 border border-[#2d323c] rounded-lg mb-4 h-32 resize-none"
            />
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  setShowRejectDialog(false);
                  setRejectReason('');
                }}
                className="flex-1 px-4 py-2 border border-[#2d323c] rounded-lg text-[#e5e7eb]"
              >
                取消
              </button>
              <button
                onClick={handleReject}
                disabled={moderatingId !== null}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg disabled:opacity-50"
              >
                {moderatingId !== null ? '提交中...' : '确认拒绝'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 自定义界面预览对话框 */}
      {showCustomPreview && previewConfig && (
        <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="lg-modal w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* 顶部栏 */}
            <div className="lg-soft px-4 py-3 flex items-center justify-between border-b border-[rgba(255,255,255,0.06)]">
              <h3 className="text-lg font-semibold text-[#f9fafb]">自定义界面预览</h3>
              <button
                onClick={() => {
                  setShowCustomPreview(false);
                  setPreviewConfig(null);
                  setPreviewPostId(null);
                }}
                className="px-4 py-2 bg-[#2d323c] text-[#e5e7eb] rounded-lg hover:bg-gray-300"
              >
                关闭
              </button>
            </div>
            
            {/* 预览内容区域 */}
            <div className="flex-1 overflow-y-auto bg-[#0f1117]">
              {previewConfig.title && (
                <div className="sticky top-0 z-40 lg-topbar">
                  <div className="max-w-4xl mx-auto px-4">
                    <div className="flex items-center justify-between h-14">
                      <div className="w-16"></div>
                      <h1 className="text-lg font-semibold text-[#f9fafb]">
                        {previewConfig.title}
                      </h1>
                      <div className="w-16"></div>
                    </div>
                  </div>
                </div>
              )}
              
              <div className="max-w-4xl mx-auto px-4 py-6">
                {previewConfig.description && (
                  <div className="mb-6">
                    <p className="text-[#9ca3af] text-sm leading-relaxed">{previewConfig.description}</p>
                  </div>
                )}
                
                {previewConfig.components && previewConfig.components.length > 0 ? (
                  <div>
                    {previewConfig.components.map((component: any, index: number) => (
                      <ComponentPreviewRenderer key={index} component={component} theme={previewConfig.theme || {}} />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 text-[#6b7280]">
                    <div className="text-4xl mb-3">📋</div>
                    <p>暂无组件内容</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 帖子列表 */}
      <div className="px-4 py-4 space-y-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <LoadingIcon className="w-10 h-10 animate-spin text-purple-400" />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-[#6b7280] text-5xl mb-4">✅</div>
            <div className="text-[#9ca3af]">暂无待审核帖子</div>
          </div>
        ) : (
          posts.map((post) => (
            <div key={post.id} className="lg-card rounded-2xl p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-sm text-purple-400">{post.category}</span>
                    {post.channelName && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300">
                        📢 {post.channelName}
                      </span>
                    )}
                  </div>
                  <h3 className="font-medium text-[#e5e7eb] mb-2">{post.title}</h3>
                  <div className="text-sm text-[#9ca3af] mb-2">
                    作者：{post.author} | {post.createdAt}
                  </div>
                  <div className="text-[#9ca3af] text-sm whitespace-pre-wrap">
                    {post.content}
                  </div>
                  {/* 显示帖子图片 */}
                  {post.image && (
                    <div className="mt-3 mb-2">
                      <img 
                        src={post.image} 
                        alt="帖子图片" 
                        className="max-w-full h-auto max-h-60 rounded-lg border border-[#2d323c]"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                  {/* 显示自定义配置摘要 */}
                  {post.hasCustomConfig && post.customConfig && (
                    <div className="mt-3 p-3 bg-purple-500/10 rounded-lg border border-purple-500/25">
                      <div className="text-xs text-purple-400 font-medium mb-2 flex items-center">
                        <span className="mr-1">🎨</span> 自定义配置
                      </div>
                      <pre className="text-xs text-[#9ca3af] overflow-x-auto whitespace-pre-wrap max-h-32">
                        {(() => {
                          try {
                            const config = JSON.parse(post.customConfig);
                            return JSON.stringify(config, null, 2);
                          } catch {
                            return post.customConfig;
                          }
                        })()}
                      </pre>
                    </div>
                  )}
                </div>
              </div>

              {/* 操作按钮 */}
              <div className="flex space-x-3 mt-4 pt-4 border-t">
                {/* 如果有自定义配置，显示预览按钮 */}
                {post.hasCustomConfig && (
                  <button
                    onClick={() => {
                      if (post.customConfig) {
                        handlePreviewCustom(post.id, post.customConfig);
                      }
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm flex items-center space-x-2 hover:bg-blue-700"
                  >
                    <span>👁️</span>
                    <span>预览自定义界面</span>
                  </button>
                )}
                <button
                  onClick={() => handleApprove(post.id)}
                  disabled={moderatingId === post.id}
                  className={`px-4 py-2 bg-green-600 text-white rounded-lg flex items-center justify-center space-x-2 disabled:opacity-50 hover:bg-green-700 ${
                    post.hasCustomConfig ? 'flex-1' : 'flex-1'
                  }`}
                >
                  <CheckIcon className="w-5 h-5" />
                  <span>{moderatingId === post.id ? '审核中...' : '通过'}</span>
                </button>
                <button
                  onClick={() => handleRejectClick(post.id)}
                  disabled={moderatingId === post.id}
                  className={`px-4 py-2 bg-red-600 text-white rounded-lg flex items-center justify-center space-x-2 disabled:opacity-50 hover:bg-red-700 ${
                    post.hasCustomConfig ? 'flex-1' : 'flex-1'
                  }`}
                >
                  <XIcon className="w-5 h-5" />
                  <span>拒绝</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
    </ResponsiveLayout>
  );
}

// 组件预览渲染器
function ComponentPreviewRenderer({ component, theme }: { component: any; theme: any }) {
  const style = component.style || {};
  const primaryColor = theme.primaryColor || '#3b82f6';
  const secondaryColor = theme.secondaryColor || '#6366f1';
  const accentColor = theme.accentColor || '#f59e0b';

  // 处理padding和margin
  const padding = style.padding !== undefined ? (typeof style.padding === 'number' ? `${style.padding}px` : style.padding) : undefined;
  const margin = style.margin !== undefined ? (typeof style.margin === 'number' ? `${style.margin}px` : style.margin) : undefined;
  const borderRadius = style.borderRadius !== undefined ? (typeof style.borderRadius === 'number' ? `${style.borderRadius}px` : style.borderRadius) : undefined;
  const borderWidth = style.borderWidth !== undefined ? (typeof style.borderWidth === 'number' ? `${style.borderWidth}px` : style.borderWidth) : undefined;

  switch (component.type) {
    case 'button':
      return (
        <button
          className="font-medium text-white transition-all shadow-md"
          style={{
            backgroundColor: component.data.backgroundColor || component.data.color || primaryColor,
            color: component.data.textColor || '#ffffff',
            fontSize: component.data.size || '16px',
            padding: padding || '16px 24px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || 0,
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor,
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            textAlign: style.textAlign || 'center',
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing,
            opacity: style.opacity,
          }}
        >
          {component.data.text || '按钮'}
        </button>
      );

    case 'banner':
      return (
        <div
          className="shadow-md"
          style={{
            backgroundColor: component.data.backgroundColor || component.data.color || primaryColor,
            color: component.data.textColor || '#ffffff',
            padding: padding || '16px 24px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || 0,
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor,
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            textAlign: style.textAlign || 'center',
            opacity: style.opacity,
          }}
        >
          <p style={{ 
            fontSize: component.data.size || '16px',
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing
          }}>
            {component.data.text || '横幅'}
          </p>
        </div>
      );

    case 'text':
      return (
        <div
          className="shadow-sm"
          style={{
            backgroundColor: component.data.backgroundColor || style.backgroundColor || '#ffffff',
            color: component.data.textColor || style.textColor || '#1f2937',
            padding: padding || '16px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || '1px',
            borderStyle: style.borderStyle || 'solid',
            borderColor: component.data.borderColor || style.borderColor || '#e5e7eb',
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            textAlign: style.textAlign || 'left',
            opacity: style.opacity,
          }}
        >
          <p style={{ 
            fontSize: component.data.size || '14px',
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing
          }}>
            {component.data.content || '文本内容'}
          </p>
        </div>
      );

    case 'image':
      return (
        <div
          className="shadow-sm overflow-hidden"
          style={{
            backgroundColor: component.data.backgroundColor || style.backgroundColor || 'transparent',
            padding: padding || 0,
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || 0,
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor,
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            opacity: style.opacity,
          }}
        >
          <img
            src={component.data.url}
            alt={component.data.alt || '图片'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: component.data.objectFit || 'contain',
              maxHeight: component.data.maxHeight || '400px',
            }}
          />
        </div>
      );

    case 'container':
      const layoutMode = component.data.layout || 'vertical';
      const gap = component.data.gap || 16;
      const align = component.data.align || 'stretch';
      const justify = component.data.justify || 'flex-start';
      const wrap = component.data.wrap !== false;

      return (
        <div
          style={{
            backgroundColor: component.data.backgroundColor || style.backgroundColor || 'transparent',
            padding: padding || 0,
            margin: margin || 0,
            borderRadius: borderRadius || 0,
            borderWidth: borderWidth || 0,
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor,
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            display: layoutMode === 'grid' ? 'grid' : 'flex',
            flexDirection: layoutMode === 'vertical' ? 'column' : layoutMode === 'horizontal' ? 'row' : 'column',
            gridTemplateColumns: layoutMode === 'grid' ? `repeat(${component.data.columns || 2}, 1fr)` : undefined,
            gap: `${gap}px`,
            alignItems: align,
            justifyContent: justify,
            flexWrap: wrap ? 'wrap' : 'nowrap',
            opacity: style.opacity,
          }}
        >
          {component.data.children && component.data.children.map((child: any, index: number) => (
            <ComponentPreviewRenderer
              key={child.id || index}
              component={child}
              theme={theme}
            />
          ))}
        </div>
      );

    case 'api-data':
      return (
        <div 
          className="shadow-sm"
          style={{
            backgroundColor: style.backgroundColor || '#ffffff',
            padding: padding || '24px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || '1px',
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor || '#e5e7eb',
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            textAlign: 'center'
          }}
        >
          <div className="flex items-center justify-center gap-2">
            <LoadingIcon className="w-5 h-5 text-blue-500 animate-spin" />
            <span className="text-[#9ca3af] text-sm">API数据将在实际页面中加载</span>
          </div>
        </div>
      );

    default:
      return (
        <div className="bg-yellow-500/10 border border-yellow-500/25 rounded-xl p-4" style={style}>
          <p className="text-sm text-yellow-300">
            ⚠️ 组件类型: {component.type}
          </p>
        </div>
      );
  }
}
