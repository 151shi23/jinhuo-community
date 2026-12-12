'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function GrantNewYearIconPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const grantPermission = async () => {
    setLoading(true);
    setError('');

    try {
      // 从 localStorage 获取用户信息
      const userInfoStr = localStorage.getItem('user_info');
      if (!userInfoStr) {
        setError('未找到用户信息，请先登录');
        setLoading(false);
        return;
      }

      const userInfo = JSON.parse(userInfoStr);
      const userId = userInfo.id;

      if (!userId) {
        setError('用户ID无效');
        setLoading(false);
        return;
      }

      // 调用发放权限接口
      const response = await fetch('/api/admin/grant-newyear-icon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId }),
      });

      const data = await response.json();

      if (response.ok) {
        setResult(data);
        // 3秒后跳转到主题商店
        setTimeout(() => {
          router.push('/theme-store');
        }, 3000);
      } else {
        setError(data.error || '发放失败');
      }
    } catch (err) {
      console.error('发放权限失败:', err);
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // 检查是否已经拥有权限
    const checkPermission = async () => {
      try {
        const userInfoStr = localStorage.getItem('user_info');
        if (!userInfoStr) return;

        const userInfo = JSON.parse(userInfoStr);
        const userId = userInfo.id;

        const response = await fetch('/api/newyear-icon/claim', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${userId}`,
          },
        });
        const data = await response.json();

        if (data.hasPermission) {
          setResult({
            success: true,
            message: '您已经拥有新春图标权限',
            alreadyHas: true
          });
        }
      } catch (err) {
        console.error('检查权限失败:', err);
      }
    };

    checkPermission();
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-orange-50 p-4">
      <div className="lg-modal p-8 max-w-md w-full">
        <div className="text-center mb-6">
          <div className="text-6xl mb-4">🧧</div>
          <h1 className="text-2xl font-bold text-[#e5e7eb] mb-2">发放新春图标权限</h1>
          <p className="text-[#9ca3af] text-sm">
            此页面用于测试，发放后可前往主题商店装备新春图标
          </p>
        </div>

        {result ? (
          <div className="bg-green-500/10 border border-green-500/25 rounded-lg p-4 mb-6">
            <p className="text-green-300 font-medium text-center">
              {result.message}
            </p>
            {!result.alreadyHas && (
              <p className="text-green-400 text-sm text-center mt-2">
                3秒后自动跳转到主题商店...
              </p>
            )}
          </div>
        ) : (
          <>
            {error && (
              <div className="bg-red-500/10 border border-red-500/25 rounded-lg p-4 mb-6">
                <p className="text-red-300 text-sm text-center">{error}</p>
              </div>
            )}

            <button
              onClick={grantPermission}
              disabled={loading}
              className="w-full bg-gradient-to-r from-red-500 to-orange-500 text-white font-medium py-3 px-6 rounded-lg hover:from-red-600 hover:to-orange-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? '发放中...' : '立即发放权限'}
            </button>
          </>
        )}

        <div className="mt-6 text-center">
          <a
            href="/theme-store"
            className="text-[#9ca3af] hover:text-[#e5e7eb] text-sm"
          >
            前往主题商店 →
          </a>
        </div>
      </div>
    </div>
  );
}
