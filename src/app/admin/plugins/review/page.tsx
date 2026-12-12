'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ChevronLeftIcon,
  CheckIcon,
  XIcon,
  ClockIcon,
  Package,
  AlertTriangle,
  Eye,
  Filter,
  RefreshCw,
  Code,
  FileCode,
  Palette,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
} from 'lucide-react';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 安全的插件权限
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

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-amber-500/15 text-amber-300',
  approved: 'bg-green-500/15 text-green-300',
  rejected: 'bg-red-500/15 text-red-300',
  draft: 'bg-[#23272f] text-[#9ca3af]',
  taken_down: 'bg-[#2d323c] text-[#9ca3af]',
};

const STATUS_LABELS: Record<string, string> = {
  pending: '待审核',
  approved: '已上架',
  rejected: '已拒绝',
  draft: '草稿',
  taken_down: '已下架',
};

interface Plugin {
  id: number;
  slug: string;
  name: string;
  description: string;
  author_name: string;
  author_email: string;
  category: string;
  type: string;
  price: number;
  icon_url: string;
  status: string;
  download_count: number;
  created_at: string;
  permissions: Array<{ permission: string; status: string; reason: string }>;
  version_count: number;
  // 代码字段
  codeMain?: string;
  codeHtml?: string;
  codeCss?: string;
  version?: string;
  changelog?: string;
}

export default function AdminPluginReviewPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedPlugin, setSelectedPlugin] = useState<Plugin | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [approvedPermissions, setApprovedPermissions] = useState<string[]>([]);
  
  // 代码查看相关状态
  const [codeTab, setCodeTab] = useState<'js' | 'html' | 'css'>('js');
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    
    // 检查是否是管理员
    if (!ADMIN_EMAILS.includes(userData.email || '')) {
      router.push('/home');
      return;
    }
    
    fetchPlugins();
  }, [router, status, page]);

  const fetchPlugins = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/plugins/review?status=${status}&page=${page}&limit=10`);
      const data = await response.json();
      
      if (data.success) {
        setPlugins(data.data.plugins);
        setTotalPages(data.data.pagination.totalPages);
      }
    } catch (error) {
      console.error('获取插件列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPluginDetail = async (pluginId: number) => {
    try {
      const response = await fetch(`/api/admin/plugins/review?pluginId=${pluginId}`);
      const data = await response.json();
      
      if (data.success) {
        return data.data.plugin as Plugin;
      }
      return null;
    } catch (error) {
      console.error('获取插件详情失败:', error);
      return null;
    }
  };

  const openPluginDetail = async (plugin: Plugin) => {
    // 获取完整代码
    const detail = await fetchPluginDetail(plugin.id);
    
    if (detail) {
      setSelectedPlugin(detail);
      // 初始化权限选择
      const pendingPerms = detail.permissions
        .filter((p: any) => p.status === 'pending' || p.status === 'approved')
        .map((p: any) => p.permission);
      setApprovedPermissions(pendingPerms.filter((p: string) => SAFE_PERMISSIONS[p]));
    } else {
      setSelectedPlugin(plugin);
      const pendingPerms = plugin.permissions
        .filter(p => p.status === 'pending' || p.status === 'approved')
        .map(p => p.permission);
      setApprovedPermissions(pendingPerms.filter(p => SAFE_PERMISSIONS[p]));
    }
    
    setRejectReason('');
    setShowCode(false);
    setShowModal(true);
  };

  const handleApprove = async () => {
    if (!selectedPlugin) return;
    
    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/plugins/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pluginId: selectedPlugin.id,
          action: 'approve',
          permissions: approvedPermissions,
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        setShowModal(false);
        fetchPlugins();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('操作失败');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedPlugin) return;
    
    if (!rejectReason.trim()) {
      alert('请填写拒绝原因');
      return;
    }
    
    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/plugins/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pluginId: selectedPlugin.id,
          action: 'reject',
          reason: rejectReason,
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        setShowModal(false);
        fetchPlugins();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('操作失败');
    } finally {
      setActionLoading(false);
    }
  };

  const togglePermission = (perm: string) => {
    setApprovedPermissions(prev => 
      prev.includes(perm) 
        ? prev.filter(p => p !== perm)
        : [...prev, perm]
    );
  };

  const handleTakedown = async () => {
    if (!selectedPlugin) return;
    
    if (!rejectReason.trim()) {
      alert('请填写下架原因');
      return;
    }
    
    setActionLoading(true);
    try {
      const response = await fetch('/api/admin/plugins/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pluginId: selectedPlugin.id,
          action: 'takedown',
          reason: rejectReason,
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        setShowModal(false);
        fetchPlugins();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('下架失败:', error);
      alert('操作失败');
    } finally {
      setActionLoading(false);
    }
  };

  const copyCode = async () => {
    if (!selectedPlugin) return;
    
    const code = codeTab === 'js' 
      ? selectedPlugin.codeMain 
      : codeTab === 'html' 
        ? selectedPlugin.codeHtml 
        : selectedPlugin.codeCss;
    
    if (code) {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getCodeLines = (code: string | undefined) => {
    if (!code) return 0;
    return code.split('\n').length;
  };

  return (
    <div className="min-h-screen bg-[#0f1117] pb-20">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => router.push('/profile')}
              className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb] active:scale-95 transition-all"
            >
              <ChevronLeftIcon size={20} />
              <span className="text-sm font-medium">返回</span>
            </button>
            <h1 className="font-bold text-[#f9fafb]">插件审核</h1>
            <button
              onClick={fetchPlugins}
              className="p-2 text-[#9ca3af] hover:text-[#e5e7eb]"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* 状态筛选 */}
      <div className="lg-soft border-b border-[rgba(255,255,255,0.05)] px-4 py-3">
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {['pending', 'approved', 'taken_down', 'rejected', 'all'].map((s) => (
              <button
                key={s}
                onClick={() => { setStatus(s); setPage(1); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                  status === s
                    ? 'bg-gray-900 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                {s === 'all' ? '全部' : STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 插件列表 */}
      <main className="max-w-4xl mx-auto px-4 py-4">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-[#2d323c] border-t-gray-600 rounded-full animate-spin" />
          </div>
        ) : plugins.length === 0 ? (
          <div className="text-center py-20">
            <Package size={48} className="mx-auto text-[#6b7280] mb-4" />
            <p className="text-[#9ca3af]">暂无{status !== 'all' ? STATUS_LABELS[status] : ''}插件</p>
          </div>
        ) : (
          <div className="space-y-3">
            {plugins.map((plugin) => (
              <div
                key={plugin.id}
                onClick={() => openPluginDetail(plugin)}
                className="lg-card rounded-xl p-4 hover:border-[#2d323c] cursor-pointer transition-all active:scale-[0.99]"
              >
                <div className="flex items-start gap-3">
                  {/* 图标 */}
                  <div className="w-12 h-12 rounded-xl bg-[#23272f] flex items-center justify-center flex-shrink-0">
                    {plugin.icon_url ? (
                      <img src={plugin.icon_url} alt={plugin.name} className="w-full h-full object-cover rounded-xl" />
                    ) : (
                      <Package size={24} className="text-[#6b7280]" />
                    )}
                  </div>
                  
                  {/* 信息 */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-medium text-[#f9fafb]">{plugin.name}</h3>
                        <p className="text-sm text-[#9ca3af] mt-0.5 line-clamp-2">{plugin.description}</p>
                      </div>
                      <span className={`px-2 py-1 rounded text-xs font-medium flex-shrink-0 ${STATUS_COLORS[plugin.status]}`}>
                        {STATUS_LABELS[plugin.status]}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-4 mt-2 text-xs text-[#6b7280]">
                      <span>作者: {plugin.author_name || '匿名'}</span>
                      <span>版本: {plugin.version_count || 1}</span>
                      <span>{formatDate(plugin.created_at)}</span>
                    </div>
                    
                    {/* 权限预览 */}
                    {plugin.permissions && plugin.permissions.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {plugin.permissions.slice(0, 4).map((p, i) => (
                          <span
                            key={i}
                            className={`px-1.5 py-0.5 rounded text-xs ${
                              SAFE_PERMISSIONS[p.permission] 
                                ? LEVEL_COLORS[SAFE_PERMISSIONS[p.permission].level]
                                : 'bg-red-500/10 text-red-400'
                            }`}
                          >
                            {SAFE_PERMISSIONS[p.permission]?.label || p.permission}
                          </span>
                        ))}
                        {plugin.permissions.length > 4 && (
                          <span className="px-1.5 py-0.5 rounded text-xs bg-[#23272f] text-[#9ca3af]">
                            +{plugin.permissions.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 分页 */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-6">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-4 py-2 rounded-lg bg-[#181b22] border border-[#2d323c] text-[#9ca3af] text-sm hover:bg-[#0f1117] disabled:opacity-50"
            >
              上一页
            </button>
            <span className="px-4 py-2 text-[#9ca3af] text-sm">{page} / {totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-4 py-2 rounded-lg bg-[#181b22] border border-[#2d323c] text-[#9ca3af] text-sm hover:bg-[#0f1117] disabled:opacity-50"
            >
              下一页
            </button>
          </div>
        )}
      </main>

      {/* 审核弹窗 */}
      {showModal && selectedPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowModal(false)}>
          <div 
            className="w-full max-w-2xl bg-[#181b22] rounded-2xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 头部 */}
            <div className="sticky top-0 lg-topbar px-4 py-3 flex items-center justify-between flex-shrink-0">
              <h2 className="font-bold text-lg">审核插件</h2>
              <button onClick={() => setShowModal(false)} className="p-2 text-[#6b7280]">
                <XIcon size={20} />
              </button>
            </div>
            
            {/* 内容 - 可滚动 */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* 插件信息 */}
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl bg-[#23272f] flex items-center justify-center flex-shrink-0">
                  {selectedPlugin.icon_url ? (
                    <img src={selectedPlugin.icon_url} alt={selectedPlugin.name} className="w-full h-full object-cover rounded-xl" />
                  ) : (
                    <Package size={32} className="text-[#6b7280]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-[#f9fafb]">{selectedPlugin.name}</h3>
                  <p className="text-sm text-[#9ca3af] line-clamp-2">{selectedPlugin.description}</p>
                  <p className="text-xs text-[#6b7280] mt-1">作者: {selectedPlugin.author_name} | 版本: {selectedPlugin.version || '1.0.0'}</p>
                </div>
              </div>
              
              {/* 代码查看区域 */}
              <div className="border border-[#2d323c] rounded-xl overflow-hidden">
                <div 
                  className="flex items-center justify-between px-4 py-3 bg-[#0f1117] cursor-pointer"
                  onClick={() => setShowCode(!showCode)}
                >
                  <div className="flex items-center gap-2">
                    <Code size={18} className="text-[#9ca3af]" />
                    <span className="font-medium text-[#e5e7eb]">查看插件代码</span>
                    <span className="text-xs text-[#6b7280]">
                      (JS: {getCodeLines(selectedPlugin.codeMain)} 行, 
                      HTML: {getCodeLines(selectedPlugin.codeHtml)} 行, 
                      CSS: {getCodeLines(selectedPlugin.codeCss)} 行)
                    </span>
                  </div>
                  {showCode ? <ChevronUp size={18} className="text-[#6b7280]" /> : <ChevronDown size={18} className="text-[#6b7280]" />}
                </div>
                
                {showCode && (
                  <div>
                    {/* 代码类型切换 */}
                    <div className="flex border-b border-[#2d323c]">
                      <button
                        onClick={() => setCodeTab('js')}
                        className={`flex-1 px-4 py-2 text-sm font-medium flex items-center justify-center gap-1 ${
                          codeTab === 'js' ? 'bg-[#181b22] text-orange-400 border-b-2 border-orange-500' : 'bg-[#0f1117] text-[#9ca3af]'
                        }`}
                      >
                        <FileCode size={14} />
                        JavaScript
                      </button>
                      <button
                        onClick={() => setCodeTab('html')}
                        className={`flex-1 px-4 py-2 text-sm font-medium flex items-center justify-center gap-1 ${
                          codeTab === 'html' ? 'bg-[#181b22] text-orange-400 border-b-2 border-orange-500' : 'bg-[#0f1117] text-[#9ca3af]'
                        }`}
                      >
                        <FileCode size={14} />
                        HTML
                      </button>
                      <button
                        onClick={() => setCodeTab('css')}
                        className={`flex-1 px-4 py-2 text-sm font-medium flex items-center justify-center gap-1 ${
                          codeTab === 'css' ? 'bg-[#181b22] text-orange-400 border-b-2 border-orange-500' : 'bg-[#0f1117] text-[#9ca3af]'
                        }`}
                      >
                        <Palette size={14} />
                        CSS
                      </button>
                    </div>
                    
                    {/* 代码内容 */}
                    <div className="relative">
                      <button
                        onClick={copyCode}
                        className="absolute top-2 right-2 p-2 bg-[#23272f] hover:bg-[#2d323c] rounded-lg transition-colors z-10"
                        title="复制代码"
                      >
                        {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} className="text-[#9ca3af]" />}
                      </button>
                      <pre className="p-4 bg-gray-900 text-gray-100 text-xs overflow-x-auto max-h-80 overflow-y-auto">
                        <code>
                          {codeTab === 'js' 
                            ? (selectedPlugin.codeMain || '// 无JavaScript代码')
                            : codeTab === 'html' 
                              ? (selectedPlugin.codeHtml || '<!-- 无HTML代码 -->')
                              : (selectedPlugin.codeCss || '/* 无CSS代码 */')}
                        </code>
                      </pre>
                    </div>
                  </div>
                )}
              </div>
              
              {/* 权限审核 */}
              <div>
                <h4 className="font-medium text-[#e5e7eb] mb-2">权限申请</h4>
                <div className="space-y-2">
                  {selectedPlugin.permissions?.map((p, i) => {
                    const permInfo = SAFE_PERMISSIONS[p.permission];
                    const isForbidden = !permInfo;
                    
                    return (
                      <div
                        key={i}
                        className={`flex items-center justify-between p-3 rounded-lg ${
                          isForbidden ? 'bg-red-500/10 border border-red-500/25' : 'bg-[#0f1117]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {isForbidden ? (
                            <AlertTriangle size={16} className="text-red-500" />
                          ) : (
                            <input
                              type="checkbox"
                              checked={approvedPermissions.includes(p.permission)}
                              onChange={() => togglePermission(p.permission)}
                              className="w-4 h-4 rounded border-[#2d323c] text-orange-500 focus:ring-orange-500"
                            />
                          )}
                          <div>
                            <span className={`text-sm ${isForbidden ? 'text-red-400 line-through' : 'text-[#e5e7eb]'}`}>
                              {permInfo?.label || p.permission}
                            </span>
                            {isForbidden && (
                              <span className="text-xs text-red-500 ml-2">(禁止授权)</span>
                            )}
                            {permInfo && (
                              <span className={`ml-2 px-1.5 py-0.5 rounded text-xs ${LEVEL_COLORS[permInfo.level]}`}>
                                {permInfo.level === 'basic' ? '基础' : permInfo.level === 'standard' ? '标准' : '高级'}
                              </span>
                            )}
                          </div>
                        </div>
                        {permInfo && (
                          <span className="text-xs text-[#6b7280] hidden sm:block">{permInfo.description}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              
              {/* 拒绝/下架原因 */}
              {selectedPlugin.status !== 'approved' && selectedPlugin.status !== 'taken_down' && (
                <div>
                  <h4 className="font-medium text-[#e5e7eb] mb-2">拒绝原因（拒绝时必填）</h4>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="w-full px-3 py-2 lg-input rounded-lg text-sm border border-[#2d323c] focus:outline-none focus:border-gray-400 resize-none"
                    rows={3}
                    placeholder="请填写拒绝原因..."
                  />
                </div>
              )}
              {selectedPlugin.status === 'approved' && (
                <div>
                  <h4 className="font-medium text-[#e5e7eb] mb-2">下架原因（必填）</h4>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="w-full px-3 py-2 lg-input rounded-lg text-sm border border-[#2d323c] focus:outline-none focus:border-gray-400 resize-none"
                    rows={3}
                    placeholder="请填写下架原因..."
                  />
                </div>
              )}
              {selectedPlugin.status === 'taken_down' && (
                <div className="p-4 bg-[#0f1117] rounded-lg text-center">
                  <p className="text-[#9ca3af]">点击"重新上架"按钮可将此插件重新上架到插件商店</p>
                </div>
              )}
            </div>
            
            {/* 操作按钮 */}
            <div className="sticky bottom-0 bg-[#181b22] border-t border-[#23272f] px-4 py-3 flex gap-3 flex-shrink-0">
              {selectedPlugin.status === 'approved' ? (
                <>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="flex-1 px-3 py-2 bg-[#0f1117] rounded-lg text-sm border border-[#2d323c] focus:outline-none focus:border-gray-400 resize-none hidden sm:block"
                    rows={1}
                    placeholder="请填写下架原因..."
                  />
                  <button
                    onClick={handleTakedown}
                    disabled={actionLoading || !rejectReason.trim()}
                    className="px-6 py-3 bg-red-500 text-white rounded-xl font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <XIcon size={18} />
                    下架
                  </button>
                </>
              ) : selectedPlugin.status === 'taken_down' ? (
                <button
                  onClick={handleApprove}
                  disabled={actionLoading}
                  className="flex-1 py-3 bg-green-500 text-white rounded-xl font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <CheckIcon size={18} />
                  重新上架
                </button>
              ) : (
                <>
                  <button
                    onClick={handleReject}
                    disabled={actionLoading || !rejectReason.trim()}
                    className="flex-1 py-3 bg-red-500 text-white rounded-xl font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <XIcon size={18} />
                    拒绝
                  </button>
                  <button
                    onClick={handleApprove}
                    disabled={actionLoading}
                    className="flex-1 py-3 bg-green-500 text-white rounded-xl font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <CheckIcon size={18} />
                    批准
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
