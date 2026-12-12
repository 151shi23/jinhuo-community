'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { ChevronLeftIcon, LockIcon, TrashIcon, CheckCircleIcon, PlusIcon } from '@/components/icons';

interface LoginKey {
  id: number;
  userKey: string;
  systemKey: string;
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export default function LoginKeysPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ id: number; token: string } | null>(null);
  const [keys, setKeys] = useState<LoginKey[]>([]);
  const [userKey, setUserKey] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  // 新建成功后系统密钥仅显示一次
  const [newSystemKey, setNewSystemKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadKeys = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/auth/login-keys', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setKeys(data.keys || []);
      }
    } catch {
      // 静默处理
    }
  }, []);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    try {
      const parsed = JSON.parse(userStr);
      const token = parsed.token || localStorage.getItem('token') || '';
      if (!token) {
        router.push('/login');
        return;
      }
      setUser({ id: parsed.id, token });
      loadKeys(token);
    } catch {
      router.push('/login');
    }
  }, [router, loadKeys]);

  const handleCreate = async () => {
    setError('');
    setMessage('');
    if (!/^\d{5}$/.test(userKey)) {
      setError('登录密钥必须是5位数字');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/auth/login-keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`,
        },
        body: JSON.stringify({ userKey }),
      });
      const data = await res.json();
      if (data.success) {
        setNewSystemKey(data.systemKey);
        setUserKey('');
        loadKeys(user!.token);
      } else {
        setError(data.error || '创建失败');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/auth/login-keys/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user?.token}` },
      });
      const data = await res.json();
      if (data.success) {
        setMessage('密钥已删除');
        setConfirmDeleteId(null);
        loadKeys(user!.token);
      } else {
        setError(data.error || '删除失败');
      }
    } catch {
      setError('网络错误，请重试');
    }
  };

  const formatDate = (v: string | null) => {
    if (!v) return '从未使用';
    const d = new Date(v.includes('T') ? v : v.replace(' ', 'T') + 'Z');
    return isNaN(d.getTime()) ? '未知' : d.toLocaleDateString('zh-CN') + ' ' + d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <ResponsiveLayout user={user as { id: number; token: string; [k: string]: unknown } | null} title="登录密钥">
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-10">
        {/* 顶部栏 */}
        <div className="sticky top-0 z-40 lg-topbar">
          <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
            <button
              onClick={() => router.back()}
              className="lg-icon-btn w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
              aria-label="返回"
            >
              <ChevronLeftIcon size={20} />
            </button>
            <h1 className="text-lg font-bold text-[#f9fafb]">登录密钥</h1>
          </div>
        </div>

        <div className="max-w-3xl mx-auto px-4 py-5 space-y-5">
          {/* 说明 */}
          <div className="lg-card rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-[#f59e0b] font-medium text-sm">
              <LockIcon size={16} />
              什么是登录密钥
            </div>
            <p className="text-sm text-[#9ca3af] leading-relaxed">
              设置一组 5 位登录密钥后，系统会随机生成一个 4 位系统密钥与之配对。
              之后在登录界面输入 <span className="text-[#e5e7eb]">邮箱 + 5位登录密钥 + 4位系统密钥</span> 即可免密码登录。
            </p>
            <p className="text-xs text-[#6b7280]">
              每个登录密钥绑定一个独立的系统密钥，最多可设置 5 组。系统密钥可在下方列表中随时查看。
            </p>
          </div>

          {/* 创建 */}
          <div className="lg-card rounded-xl p-4 space-y-3">
            <div className="text-[#f9fafb] font-medium text-sm">创建登录密钥</div>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={userKey}
                onChange={(e) => setUserKey(e.target.value.replace(/\D/g, '').slice(0, 5))}
                placeholder="输入5位数字密钥"
                maxLength={5}
                className="lg-input flex-1 rounded-lg px-3 py-2.5 text-sm text-[#f9fafb] tracking-[0.3em] font-mono"
              />
              <button
                onClick={handleCreate}
                disabled={creating || userKey.length !== 5}
                className="lg-accent flex items-center gap-1.5 px-4 rounded-lg text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <PlusIcon size={16} />
                {creating ? '创建中' : '创建'}
              </button>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            {message && <p className="text-xs text-green-400">{message}</p>}

            {newSystemKey && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-amber-400 text-sm font-medium">
                  <CheckCircleIcon size={16} />
                  创建成功！系统密钥已生成
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-mono font-bold text-[#f9fafb] tracking-[0.4em]">{newSystemKey}</span>
                  <button
                    onClick={() => setNewSystemKey(null)}
                    className="ml-auto text-xs text-[#9ca3af] hover:text-[#e5e7eb] underline"
                  >
                    我已保存，关闭
                  </button>
                </div>
                <p className="text-xs text-amber-300/80">
                  系统密钥已生成并可在下方列表中随时查看。建议立即记录，方便登录时输入。
                </p>
              </div>
            )}
          </div>

          {/* 密钥列表 */}
          <div className="lg-card rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-[#f9fafb] font-medium text-sm">我的密钥（{keys.length}/5）</div>
            </div>
            {keys.length === 0 ? (
              <p className="text-sm text-[#6b7280] py-4 text-center">暂未设置登录密钥</p>
            ) : (
              <div className="space-y-2">
                {keys.map((k) => (
                  <div key={k.id} className="lg-soft rounded-lg p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#f9fafb] tracking-[0.25em] text-sm">{k.userKey}</span>
                        <span className="text-[#6b7280] text-xs">+</span>
                        <span className="font-mono text-amber-300/90 text-sm">{k.systemKey}</span>
                      </div>
                      <div className="text-xs text-[#6b7280] mt-1">
                        创建于 {formatDate(k.createdAt)} · 最近使用 {formatDate(k.lastUsedAt)}
                      </div>
                    </div>
                    {confirmDeleteId === k.id ? (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleDelete(k.id)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25"
                        >
                          确认删除
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(k.id)}
                        className="lg-icon-btn w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-[#9ca3af] hover:text-red-400"
                        aria-label="删除密钥"
                      >
                        <TrashIcon size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </ResponsiveLayout>
  );
}
