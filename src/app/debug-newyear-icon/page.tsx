'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DebugNewYearIconPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<number | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [userInfo, setUserInfo] = useState<any>(null);
  const [localStorageData, setLocalStorageData] = useState<any>({});

  useEffect(() => {
    // 获取所有localStorage数据
    const userStr = localStorage.getItem('user');
    const userInfoStr = localStorage.getItem('user_info');
    const newYearIconEquippedStr = localStorage.getItem('newYearIconEquipped');
    const userSettingsStr = localStorage.getItem('user_settings');

    const data = {
      user: userStr ? JSON.parse(userStr) : null,
      user_info: userInfoStr ? JSON.parse(userInfoStr) : null,
      newYearIconEquipped: newYearIconEquippedStr,
      user_settings: userSettingsStr ? JSON.parse(userSettingsStr) : null,
    };

    setLocalStorageData(data);
    setUserInfo(data.user || data.user_info);

    if (data.user?.id || data.user_info?.id) {
      const id = data.user?.id || data.user_info?.id;
      setUserId(id);
      checkPermission(id);
    } else {
      setLoading(false);
    }
  }, []);

  const checkPermission = async (id: number) => {
    try {
      const response = await fetch('/api/newyear-icon/claim', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${id}`,
        },
      });

      const data = await response.json();
      setHasPermission(data.hasPermission || false);
    } catch (error) {
      console.error('检查权限失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const grantPermission = async () => {
    if (!userId) return;

    try {
      const response = await fetch('/api/newyear-icon/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userId}`,
        },
      });

      const data = await response.json();
      if (data.success) {
        alert('领取成功！');
        setHasPermission(true);
      } else {
        alert('领取失败：' + (data.error || '未知错误'));
      }
    } catch (error) {
      console.error('领取失败:', error);
      alert('领取失败，请重试');
    }
  };

  return (
    <div className="min-h-screen bg-[#23272f] p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">🧧 新春图标权限调试</h1>

        <div className="lg-card rounded-lg p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">当前用户信息</h2>
          {userInfo ? (
            <div className="space-y-2">
              <p><strong>用户ID:</strong> {userInfo.id}</p>
              <p><strong>邮箱:</strong> {userInfo.email}</p>
              <p><strong>用户名:</strong> {userInfo.username || '未设置'}</p>
            </div>
          ) : (
            <p className="text-red-400">未登录</p>
          )}
        </div>

        <div className="lg-card rounded-lg p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">权限状态</h2>
          {loading ? (
            <p>检查中...</p>
          ) : (
            <div>
              <p className="text-lg">
                新春图标权限:
                <span className={`ml-2 font-bold ${hasPermission ? 'text-green-400' : 'text-red-400'}`}>
                  {hasPermission ? '✓ 已拥有' : '✗ 未拥有'}
                </span>
              </p>
              {!hasPermission && userId && (
                <button
                  onClick={grantPermission}
                  className="mt-4 bg-gradient-to-r from-red-500 to-orange-500 text-white px-6 py-2 rounded-lg hover:shadow-lg"
                >
                  立即领取
                </button>
              )}
            </div>
          )}
        </div>

        <div className="lg-card rounded-lg p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">LocalStorage 数据</h2>
          <pre className="lg-code p-4 rounded overflow-auto text-sm">
            {JSON.stringify(localStorageData, null, 2)}
          </pre>
        </div>

        <div className="flex gap-4">
          <button
            onClick={() => router.push('/theme-store')}
            className="bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600"
          >
            前往主题商店
          </button>
          <button
            onClick={() => router.push('/home')}
            className="bg-[#374151] text-white px-6 py-2 rounded-lg hover:bg-[#4b5563]"
          >
            返回首页
          </button>
        </div>
      </div>
    </div>
  );
}
