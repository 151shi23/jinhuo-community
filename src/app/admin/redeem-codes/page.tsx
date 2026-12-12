'use client';

import { useEffect, useState } from 'react';
import {
  PlusIcon,
  SearchIcon,
  GiftIcon,
  CheckIcon,
  XIcon,
  TrashIcon,
  EditIcon,
  LoaderIcon,
} from '@/components/icons';

interface RedeemCode {
  id: number;
  code: string;
  type: 'coins' | 'theme' | 'contribution_points';
  amount: number;
  max_uses: number;
  used_count: number;
  is_active: boolean;
  expires_at: string | null;
  description: string;
  created_at: string;
  creator_name: string;
  theme_id: number | null;
}

export default function AdminRedeemCodesPage() {
  const [user, setUser] = useState<any>(null);
  const [codes, setCodes] = useState<RedeemCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingCode, setEditingCode] = useState<RedeemCode | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [formData, setFormData] = useState({
    code: '',
    type: 'coins' as 'coins' | 'theme' | 'contribution_points',
    amount: 0,
    maxUses: 1,
    expiresAt: '',
    description: '',
    themeId: '',
  });

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userData = JSON.parse(userStr);
      setUser(userData);
      if (userData.role !== 'admin' && userData.role !== 'moderator') {
        alert('无权限访问此页面');
        window.location.href = '/';
      } else {
        loadCodes();
      }
    }
  }, [page, filterType, filterStatus]);

  const loadCodes = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
      });
      if (filterType !== 'all') params.append('type', filterType);
      if (filterStatus !== 'all') params.append('status', filterStatus);

      const token = localStorage.getItem('token');
      const response = await fetch(`/api/admin/redeem-codes?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.success) {
        setCodes(data.data.codes);
        setTotalPages(data.data.pagination.totalPages);
      }
    } catch (error) {
      console.error('加载兑换码失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.code.trim() || !formData.amount) {
      alert('请填写完整信息');
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/admin/redeem-codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...formData,
          code: formData.code.toUpperCase(),
          themeId: formData.type === 'theme' ? parseInt(formData.themeId) : null,
          expiresAt: formData.expiresAt || null,
        }),
      });

      const data = await response.json();
      if (data.success) {
        alert('兑换码创建成功');
        setShowCreateModal(false);
        setFormData({
          code: '',
          type: 'coins',
          amount: 0,
          maxUses: 1,
          expiresAt: '',
          description: '',
          themeId: '',
        });
        loadCodes();
      } else {
        alert(data.error || '创建失败');
      }
    } catch (error) {
      alert('创建失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (codeId: number, isActive: boolean) => {
    try {
      const response = await fetch(`/api/admin/redeem-codes/${codeId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !isActive }),
      });

      const data = await response.json();
      if (data.success) {
        loadCodes();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      alert('操作失败，请重试');
    }
  };

  const handleDelete = async (codeId: number) => {
    if (!confirm('确定要删除此兑换码吗？')) return;

    try {
      const response = await fetch(`/api/admin/redeem-codes/${codeId}`, {
        method: 'DELETE',
      });

      const data = await response.json();
      if (data.success) {
        alert('删除成功');
        loadCodes();
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      alert('删除失败，请重试');
    }
  };

  const openEditModal = (code: RedeemCode) => {
    setEditingCode(code);
    setFormData({
      code: code.code,
      type: code.type,
      amount: code.amount,
      maxUses: code.max_uses,
      expiresAt: code.expires_at ? code.expires_at.split('T')[0] : '',
      description: code.description,
      themeId: code.theme_id?.toString() || '',
    });
    setShowEditModal(true);
  };

  const handleEdit = async () => {
    if (!editingCode) return;

    setSubmitting(true);
    try {
      const response = await fetch(`/api/admin/redeem-codes/${editingCode.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: formData.amount,
          maxUses: formData.maxUses,
          expiresAt: formData.expiresAt || null,
          description: formData.description,
          themeId: formData.type === 'theme' ? parseInt(formData.themeId) : null,
        }),
      });

      const data = await response.json();
      if (data.success) {
        alert('更新成功');
        setShowEditModal(false);
        setEditingCode(null);
        loadCodes();
      } else {
        alert(data.error || '更新失败');
      }
    } catch (error) {
      alert('更新失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCodes = codes.filter(code =>
    code.code.toLowerCase().includes(searchKeyword.toLowerCase()) ||
    code.description.toLowerCase().includes(searchKeyword.toLowerCase())
  );

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#0f1117]">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-[#f9fafb]">兑换码管理</h1>
              <p className="text-sm text-[#9ca3af] mt-1">创建和管理用户兑换码</p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
            >
              <PlusIcon size={16} />
              创建兑换码
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* 筛选栏 */}
        <div className="lg-card rounded-xl p-4 mb-4">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
                <input
                  type="text"
                  placeholder="搜索兑换码或描述..."
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-[#2d323c] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-200"
                />
              </div>
            </div>
            <select
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value);
                setPage(1);
              }}
              className="px-4 py-2 border border-[#2d323c] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-200 bg-[#181b22]"
            >
              <option value="all">全部类型</option>
              <option value="coins">🔥 火币</option>
              <option value="theme">🎨 主题</option>
              <option value="contribution_points">⭐ 贡献点</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              className="px-4 py-2 border border-[#2d323c] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-200 bg-[#181b22]"
            >
              <option value="all">全部状态</option>
              <option value="active">✅ 已激活</option>
              <option value="inactive">❌ 已停用</option>
              <option value="expired">⏰ 已过期</option>
            </select>
          </div>
        </div>

        {/* 兑换码列表 */}
        <div className="lg-card rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-8 flex justify-center">
              <LoaderIcon className="animate-spin text-[#6b7280]" />
            </div>
          ) : filteredCodes.length === 0 ? (
            <div className="p-8 text-center text-[#9ca3af]">
              <GiftIcon size={48} className="mx-auto mb-4 text-[#6b7280]" />
              <p>暂无兑换码</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#0f1117] border-b border-[#23272f]">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb]">兑换码</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb]">类型</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb]">数量</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb]">使用情况</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb]">状态</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb]">过期时间</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb]">创建者</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb]">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredCodes.map((code) => (
                    <tr key={code.id} className="hover:bg-[#0f1117]">
                      <td className="px-4 py-3">
                        <div className="font-mono text-sm font-medium text-[#f9fafb]">{code.code}</div>
                        <div className="text-xs text-[#9ca3af] truncate max-w-[200px]">{code.description}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#23272f] rounded text-xs font-medium">
                          {code.type === 'coins' && '🔥 火币'}
                          {code.type === 'theme' && '🎨 主题'}
                          {code.type === 'contribution_points' && '⭐ 贡献点'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-[#e5e7eb]">{code.amount}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-[#2d323c] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-orange-500"
                              style={{ width: `${(code.used_count / code.max_uses) * 100}%` }}
                            />
                          </div>
                          <span className="text-xs text-[#9ca3af]">
                            {code.used_count}/{code.max_uses}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleToggleActive(code.id, code.is_active)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
                            code.is_active
                              ? 'bg-green-500/10 text-green-300'
                              : 'bg-red-500/10 text-red-300'
                          }`}
                        >
                          {code.is_active ? <CheckIcon size={12} /> : <XIcon size={12} />}
                          {code.is_active ? '已激活' : '已停用'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#9ca3af]">
                        {code.expires_at
                          ? new Date(code.expires_at).toLocaleDateString()
                          : '永久有效'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#9ca3af]">{code.creator_name}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEditModal(code)}
                            className="p-1.5 hover:bg-[#23272f] rounded transition-colors"
                            title="编辑"
                          >
                            <EditIcon size={14} className="text-[#9ca3af]" />
                          </button>
                          <button
                            onClick={() => handleDelete(code.id)}
                            className="p-1.5 hover:bg-red-500/10 rounded transition-colors"
                            title="删除"
                          >
                            <TrashIcon size={14} className="text-red-400" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 分页 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-4">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-4 py-2 border border-[#2d323c] rounded-lg text-sm disabled:opacity-50"
            >
              上一页
            </button>
            <span className="text-sm text-[#9ca3af]">
              第 {page} / {totalPages} 页
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-4 py-2 border border-[#2d323c] rounded-lg text-sm disabled:opacity-50"
            >
              下一页
            </button>
          </div>
        )}
      </div>

      {/* 创建兑换码弹窗 */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="lg-modal w-full max-w-md">
            <div className="p-4 border-b border-[#23272f]">
              <h2 className="text-lg font-semibold">创建兑换码</h2>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">兑换码</label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  placeholder="例如：WELCOME100"
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">兑换类型</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm"
                >
                  <option value="coins">🔥 火币</option>
                  <option value="theme">🎨 主题</option>
                  <option value="contribution_points">⭐ 贡献点</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                  {formData.type === 'theme' ? '主题ID' : '数量'}
                </label>
                <input
                  type="number"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: parseInt(e.target.value) || 0 })}
                  placeholder={formData.type === 'theme' ? '输入主题ID' : '输入数量'}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">最大使用次数</label>
                <input
                  type="number"
                  value={formData.maxUses}
                  onChange={(e) => setFormData({ ...formData, maxUses: parseInt(e.target.value) || 1 })}
                  placeholder="1"
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">过期时间（可选）</label>
                <input
                  type="date"
                  value={formData.expiresAt}
                  onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">描述</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="兑换码说明"
                  rows={3}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm resize-none"
                />
              </div>
            </div>
            <div className="p-4 border-t border-[#23272f] flex gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="flex-1 py-2 border border-[#2d323c] rounded-lg text-sm font-medium hover:bg-[#0f1117]"
              >
                取消
              </button>
              <button
                onClick={handleCreate}
                disabled={submitting}
                className="flex-1 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 disabled:opacity-50"
              >
                {submitting ? '创建中...' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 编辑兑换码弹窗 */}
      {showEditModal && editingCode && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="lg-modal w-full max-w-md">
            <div className="p-4 border-b border-[#23272f]">
              <h2 className="text-lg font-semibold">编辑兑换码</h2>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">兑换码</label>
                <input
                  type="text"
                  value={formData.code}
                  disabled
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm font-mono uppercase bg-[#0f1117]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                  {formData.type === 'theme' ? '主题ID' : '数量'}
                </label>
                <input
                  type="number"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">最大使用次数</label>
                <input
                  type="number"
                  value={formData.maxUses}
                  onChange={(e) => setFormData({ ...formData, maxUses: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">过期时间（可选）</label>
                <input
                  type="date"
                  value={formData.expiresAt}
                  onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">描述</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm resize-none"
                />
              </div>
            </div>
            <div className="p-4 border-t border-[#23272f] flex gap-3">
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingCode(null);
                }}
                className="flex-1 py-2 border border-[#2d323c] rounded-lg text-sm font-medium hover:bg-[#0f1117]"
              >
                取消
              </button>
              <button
                onClick={handleEdit}
                disabled={submitting}
                className="flex-1 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 disabled:opacity-50"
              >
                {submitting ? '更新中...' : '更新'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
