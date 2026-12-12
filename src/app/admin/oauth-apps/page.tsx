'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Suspense } from 'react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';
import { OAUTH_PERMISSIONS } from '@/lib/oauth/utils';

function AdminOAuthContent() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [apps, setApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // 新建应用表单
  const [showCreate, setShowCreate] = useState(false);
  const [newAppName, setNewAppName] = useState('');
  const [newAppUrl, setNewAppUrl] = useState('');
  const [newAppRedirectUri, setNewAppRedirectUri] = useState('');
  const [newAppDesc, setNewAppDesc] = useState('');
  const [newAppIconUrl, setNewAppIconUrl] = useState('');
  const [newAppPerms, setNewAppPerms] = useState<string[]>(['profile']);
  const [creating, setCreating] = useState(false);
  const [createResult, setCreateResult] = useState<any>(null);

  // 编辑应用
  const [editingAppId, setEditingAppId] = useState<number | null>(null);
  const [editIconUrl, setEditIconUrl] = useState('');
  const [editAppName, setEditAppName] = useState('');
  const [editAppUrl, setEditAppUrl] = useState('');
  const [editRedirectUri, setEditRedirectUri] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) { router.push('/login'); return; }
    const userData = JSON.parse(userStr);
    setUser(userData);
    if (userData.role !== 'admin') { alert('仅管理员可访问'); router.push('/home'); }
  }, [router]);

  const loadApps = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/oauth-apps', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setApps(data.apps || []);
    } catch (error) {
      console.error('加载应用列表失败:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadApps();
  }, [user, loadApps]);

  const handleCreate = async () => {
    if (!newAppName.trim()) { alert('请输入应用名称'); return; }
    setCreating(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/oauth-apps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          appName: newAppName.trim(),
          appUrl: newAppUrl.trim(),
          redirectUri: newAppRedirectUri.trim(),
          description: newAppDesc.trim(),
          iconUrl: newAppIconUrl.trim(),
          permissions: newAppPerms,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCreateResult(data.app);
        setNewAppName('');
        setNewAppUrl('');
        setNewAppRedirectUri('');
        setNewAppDesc('');
        setNewAppIconUrl('');
        setNewAppPerms(['profile']);
        loadApps();
      } else {
        alert(data.error || '创建失败');
      }
    } catch {
      alert('创建失败');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (id: number, isActive: boolean) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/oauth-apps/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ isActive: !isActive }),
      });
      const data = await res.json();
      if (data.success) loadApps();
    } catch {
      alert('操作失败');
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`确定删除「${name}」？所有用户的绑定也将被删除！`)) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/oauth-apps/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) loadApps();
      else alert(data.error || '删除失败');
    } catch {
      alert('删除失败');
    }
  };

  const toggleNewPerm = (perm: string) => {
    if (perm === 'profile') return;
    setNewAppPerms(prev => prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]);
  };

  const startEditing = (app: any) => {
    setEditingAppId(app.id);
    setEditAppName(app.app_name || '');
    setEditAppUrl(app.app_url || '');
    setEditRedirectUri(app.redirect_uri || '');
    setEditDesc(app.description || '');
    setEditIconUrl(app.icon_url || '');
  };

  const handleSaveEdit = async () => {
    if (!editingAppId) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/oauth-apps/${editingAppId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          appName: editAppName.trim(),
          appUrl: editAppUrl.trim(),
          redirectUri: editRedirectUri.trim(),
          description: editDesc.trim(),
          iconUrl: editIconUrl.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setEditingAppId(null);
        loadApps();
      } else {
        alert(data.error || '保存失败');
      }
    } catch {
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  const content = (
    <div className="space-y-4 pb-20">
      {/* 标题区 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#f9fafb]">第三方应用管理</h2>
          <p className="text-xs text-[#9ca3af]">注册和管理可接入的第三方应用</p>
        </div>
        <button
          onClick={() => { setShowCreate(!showCreate); setCreateResult(null); }}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700"
        >
          {showCreate ? '取消' : '+ 新建应用'}
        </button>
      </div>

      {/* 创建表单 */}
      {showCreate && (
        <div className="lg-card rounded-xl p-5 space-y-4">
          <h3 className="font-semibold text-[#f9fafb]">注册新应用</h3>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">应用名称 *</label>
            <input
              type="text" value={newAppName} onChange={(e) => setNewAppName(e.target.value)}
              className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-blue-500"
              placeholder="例如：某某游戏"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">应用主页</label>
            <input
              type="text" value={newAppUrl} onChange={(e) => setNewAppUrl(e.target.value)}
              className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-blue-500"
              placeholder="https://example.com"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">授权回调地址 (Redirect URI)</label>
            <input
              type="text" value={newAppRedirectUri} onChange={(e) => setNewAppRedirectUri(e.target.value)}
              className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-blue-500"
              placeholder="https://example.com/oauth/callback"
            />
            <p className="text-xs text-[#6b7280] mt-1">一键授权登录流程的回调地址，用户授权后将跳转至此地址</p>
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">应用描述</label>
            <textarea
              value={newAppDesc} onChange={(e) => setNewAppDesc(e.target.value)}
              className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-blue-500 resize-none"
              rows={2} placeholder="简短描述应用用途"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">应用图标 URL</label>
            <input
              type="text" value={newAppIconUrl} onChange={(e) => setNewAppIconUrl(e.target.value)}
              className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-blue-500"
              placeholder="https://example.com/icon.png"
            />
            <p className="text-xs text-[#6b7280] mt-1">建议 64x64 或 128x128 的 PNG/SVG 图标</p>
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-2">申请权限</label>
            <div className="space-y-1.5">
              {Object.entries(OAUTH_PERMISSIONS).map(([key, config]) => (
                <label key={key} className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${
                  newAppPerms.includes(key) ? 'border-blue-500 bg-blue-500/10' : 'border-[#2d323c]'
                }`}>
                  <input
                    type="checkbox" checked={newAppPerms.includes(key)}
                    onChange={() => toggleNewPerm(key)} disabled={key === 'profile'}
                    className="w-3.5 h-3.5 accent-blue-600"
                  />
                  <div>
                    <span className="text-xs font-medium text-[#f9fafb]">{config.label}</span>
                    <span className="text-[10px] text-[#6b7280] ml-1">{config.description}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>
          <button
            onClick={handleCreate} disabled={creating || !newAppName.trim()}
            className="w-full py-2.5 bg-blue-600 text-white text-sm font-bold rounded-xl disabled:opacity-50"
          >
            {creating ? '创建中...' : '创建应用'}
          </button>
        </div>
      )}

      {/* 创建成功 - 显示密钥 */}
      {createResult && (
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-500/25 p-5">
          <h3 className="font-semibold text-green-300 mb-3">应用创建成功</h3>
          <div className="space-y-2 mb-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9ca3af] w-20">App Name</span>
              <span className="text-sm font-medium text-[#f9fafb]">{createResult.appName}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9ca3af] w-20">App Key</span>
              <code className="text-xs bg-[#181b22] px-2 py-1 rounded border font-mono">{createResult.appKey}</code>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9ca3af] w-20">App Secret</span>
              <code className="text-xs bg-[#181b22] px-2 py-1 rounded border font-mono text-red-400">{createResult.appSecret}</code>
            </div>
            {createResult.redirectUri && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#9ca3af] w-20">回调地址</span>
                <code className="text-xs bg-[#181b22] px-2 py-1 rounded border font-mono">{createResult.redirectUri}</code>
              </div>
            )}
          </div>
          <div className="p-3 bg-amber-500/10 rounded-lg border border-amber-500/25 text-xs text-amber-300">
            ⚠️ App Secret 仅显示一次，请立即复制并安全保存！
          </div>
        </div>
      )}

      {/* 应用列表 */}
      {loading ? (
        <div className="text-center py-12 text-[#6b7280]">加载中...</div>
      ) : apps.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-4xl mb-3">🔌</div>
          <div className="text-[#6b7280] text-sm">暂无注册的第三方应用</div>
        </div>
      ) : (
        <div className="space-y-3">
          {apps.map((app: any) => (
            <div key={app.id} className={`lg-card rounded-xl border border-[rgba(255,255,255,0.07)] p-4 ${app.is_active ? 'border-[#2d323c]' : 'border-[#23272f] opacity-60'}`}>
              {editingAppId === app.id ? (
                /* 编辑模式 */
                <div className="space-y-3">
                  <h4 className="font-semibold text-[#f9fafb] text-sm">编辑应用</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] text-[#9ca3af] mb-1">应用名称</label>
                      <input type="text" value={editAppName} onChange={(e) => setEditAppName(e.target.value)}
                        className="w-full px-2.5 py-2 lg-input rounded-lg text-xs focus:outline-none focus:border-blue-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#9ca3af] mb-1">应用主页</label>
                      <input type="text" value={editAppUrl} onChange={(e) => setEditAppUrl(e.target.value)}
                        className="w-full px-2.5 py-2 lg-input rounded-lg text-xs focus:outline-none focus:border-blue-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#9ca3af] mb-1">回调地址</label>
                    <input type="text" value={editRedirectUri} onChange={(e) => setEditRedirectUri(e.target.value)}
                      className="w-full px-2.5 py-2 lg-input rounded-lg text-xs focus:outline-none focus:border-blue-500" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#9ca3af] mb-1">描述</label>
                    <input type="text" value={editDesc} onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full px-2.5 py-2 lg-input rounded-lg text-xs focus:outline-none focus:border-blue-500" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#9ca3af] mb-1">图标 URL</label>
                    <div className="flex gap-2 items-center">
                      {editIconUrl && <img src={editIconUrl} alt="preview" className="w-8 h-8 rounded-lg object-cover border" />}
                      <input type="text" value={editIconUrl} onChange={(e) => setEditIconUrl(e.target.value)}
                        className="flex-1 px-2.5 py-2 lg-input rounded-lg text-xs focus:outline-none focus:border-blue-500"
                        placeholder="https://example.com/icon.png" />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button onClick={handleSaveEdit} disabled={saving}
                      className="px-4 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg disabled:opacity-50">
                      {saving ? '保存中...' : '保存'}
                    </button>
                    <button onClick={() => setEditingAppId(null)}
                      className="px-4 py-2 bg-[#23272f] text-[#9ca3af] text-xs font-medium rounded-lg">
                      取消
                    </button>
                  </div>
                </div>
              ) : (
                /* 展示模式 */
                <>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {app.icon_url ? (
                        <img src={app.icon_url} alt={app.app_name} className="w-10 h-10 rounded-lg object-cover" />
                      ) : (
                        <div className="w-10 h-10 bg-blue-500/10 rounded-lg flex items-center justify-center">
                          <span className="text-blue-400 font-bold text-sm">{(app.app_name || '?').charAt(0)}</span>
                        </div>
                      )}
                      <div>
                        <div className="text-sm font-semibold text-[#f9fafb]">{app.app_name}</div>
                        <code className="text-[10px] text-[#6b7280] font-mono">{app.app_key}</code>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => startEditing(app)}
                        className="px-2 py-1 text-[10px] font-medium rounded-md bg-blue-500/10 text-blue-400"
                      >
                        编辑
                      </button>
                      <button
                        onClick={() => handleToggleActive(app.id, app.is_active)}
                        className={`px-2 py-1 text-[10px] font-medium rounded-md ${
                          app.is_active ? 'bg-green-500/10 text-green-400' : 'bg-[#23272f] text-[#6b7280]'
                        }`}
                      >
                        {app.is_active ? '启用' : '禁用'}
                      </button>
                      <button
                        onClick={() => handleDelete(app.id, app.app_name)}
                        className="px-2 py-1 text-[10px] font-medium rounded-md bg-red-500/10 text-red-500"
                      >
                        删除
                      </button>
                    </div>
                  </div>
                  {app.description && <div className="text-xs text-[#9ca3af] mb-2">{app.description}</div>}
                  <div className="flex flex-wrap gap-1 mb-2">
                    {(typeof app.permissions === 'string' ? JSON.parse(app.permissions) : app.permissions || []).map((p: string) => (
                      <span key={p} className="px-1.5 py-0.5 bg-blue-500/10 text-blue-400 text-[10px] rounded">
                        {OAUTH_PERMISSIONS[p]?.label || p}
                      </span>
                    ))}
                  </div>
                  <div className="text-[10px] text-[#6b7280]">
                    创建时间: {new Date(app.created_at).toLocaleDateString()}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="OAuth应用管理" showRightPanel={false}>
      {isDesktop ? (
        <div className="max-w-2xl mx-auto p-6">{content}</div>
      ) : (
        <div className="min-h-screen bg-[#0f1117]">
          <header className="sticky top-0 z-40 lg-topbar">
            <div className="px-4 h-12 flex items-center justify-between">
              <button onClick={() => router.back()} className="text-[#6b7280]">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <h1 className="text-base font-bold text-[#f9fafb]">OAuth 应用</h1>
              <div className="w-5" />
            </div>
          </header>
          <div className="p-4">{content}</div>
        </div>
      )}
    </ResponsiveLayout>
  );
}

export default function AdminOAuthPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-blue-500 rounded-full animate-spin" />
      </div>
    }>
      <AdminOAuthContent />
    </Suspense>
  );
}
