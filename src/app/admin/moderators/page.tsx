'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoadingIcon, TrashIcon, BackIcon, UserIcon, PlusIcon } from '@/components/ui-icons';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

interface Moderator {
  id: number;
  userId: number;
  email: string;
  username: string;
  createdAt: string;
}

export default function AdminModeratorsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [moderators, setModerators] = useState<Moderator[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    
    // 检查是否是管理员
    if (!ADMIN_EMAILS.includes(userData.email)) {
      router.push('/store');
      return;
    }
    
    setUser(userData);
    loadModerators(userData.email);
  }, [router]);

  const loadModerators = async (adminEmail?: string) => {
    try {
      const email = adminEmail || user?.email;
      if (!email) {
        throw new Error('未获取到用户信息');
      }
      
      const response = await fetch('/api/admin/moderators', {
        headers: {
          'x-admin-email': email
        }
      });
      const data = await response.json();
      if (data.success) {
        setModerators(data.moderators || []);
      } else if (response.status === 403) {
        router.push('/store');
        return;
      }
    } catch (error) {
      console.error('加载审核员列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddModerator = async () => {
    if (!newEmail.trim()) {
      alert('请输入邮箱');
      return;
    }

    setAdding(true);
    try {
      const response = await fetch('/api/admin/moderators', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newEmail.trim(),
          adminId: user.id,
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert('添加成功');
        setShowAddDialog(false);
        setNewEmail('');
        loadModerators();
      } else {
        alert(data.error || '添加失败');
      }
    } catch (error) {
      console.error('添加审核员失败:', error);
      alert('添加失败');
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteModerator = async (moderatorId: number, email: string) => {
    if (!confirm(`确定要删除审核员 ${email} 吗？`)) return;

    try {
      const response = await fetch('/api/admin/moderators', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moderatorId,
          adminId: user.id,
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert('删除成功');
        loadModerators();
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除审核员失败:', error);
      alert('删除失败');
    }
  };

  // 安全检查：未登录或非管理员不能访问
  if (!user || !ADMIN_EMAILS.includes(user.email)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="text-center">
          <div className="text-red-400 text-xl font-bold mb-4">访问被拒绝</div>
          <div className="text-[#9ca3af] mb-4">您没有权限访问此页面</div>
          <button
            onClick={() => router.push('/home')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            返回首页
          </button>
        </div>
      </div>
    );
  }

  // 加载中
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <LoadingIcon className="w-10 h-10 animate-spin text-purple-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1117] pb-20">
      {/* 顶部栏 */}
      <div className="lg-topbar px-4 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center space-x-3">
          <button onClick={() => router.push('/profile')} className="p-2 hover:bg-[#23272f] rounded-lg">
            <BackIcon className="w-6 h-6 text-[#e5e7eb]" />
          </button>
          <h1 className="text-lg font-semibold text-[#e5e7eb]">管理审核员</h1>
        </div>
        <button
          onClick={() => setShowAddDialog(true)}
          className="px-4 py-2 bg-purple-600 text-white rounded-lg flex items-center space-x-2 hover:bg-purple-700"
        >
          <PlusIcon className="w-5 h-5" />
          <span>添加</span>
        </button>
      </div>

      {/* 添加审核员对话框 */}
      {showAddDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="lg-modal w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">添加审核员</h3>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="请输入用户邮箱"
              className="w-full p-3 border border-[#2d323c] rounded-lg mb-4"
              disabled={adding}
            />
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  setShowAddDialog(false);
                  setNewEmail('');
                }}
                disabled={adding}
                className="flex-1 px-4 py-2 border border-[#2d323c] rounded-lg text-[#e5e7eb] disabled:opacity-50"
              >
                取消
              </button>
              <button
                onClick={handleAddModerator}
                disabled={adding}
                className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg disabled:opacity-50"
              >
                {adding ? '添加中...' : '确认添加'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 审核员列表 */}
      <div className="px-4 py-4 space-y-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <LoadingIcon className="w-10 h-10 animate-spin text-purple-400" />
          </div>
        ) : moderators.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-[#6b7280] text-5xl mb-4">👥</div>
            <div className="text-[#9ca3af]">暂无审核员</div>
            <button
              onClick={() => setShowAddDialog(true)}
              className="mt-4 px-6 py-2 bg-purple-600 text-white rounded-full text-sm font-medium"
            >
              添加审核员
            </button>
          </div>
        ) : (
          moderators.map((mod) => (
            <div key={mod.id} className="lg-card rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-full bg-purple-500/15 flex items-center justify-center">
                    <UserIcon className="w-6 h-6 text-purple-400" />
                  </div>
                  <div>
                    <div className="font-medium text-[#e5e7eb]">{mod.username}</div>
                    <div className="text-sm text-[#9ca3af]">{mod.email}</div>
                    <div className="text-xs text-[#6b7280] mt-1">
                      添加于 {mod.createdAt}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteModerator(mod.id, mod.email)}
                  className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg"
                >
                  <TrashIcon className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
