'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

export default function QQCallbackPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // 获取URL参数
        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get('code');
        const state = urlParams.get('state');

        if (!code) {
          setError('授权失败：未获取到授权码');
          setLoading(false);
          return;
        }

        // 调用后端API处理回调
        const response = await fetch('/api/auth/callback/qq', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, state }),
        });

        if (response.ok) {
          const data = await response.json();

          // 保存用户信息到localStorage
          if (data.user) {
            localStorage.setItem('user', JSON.stringify(data.user));

            // 跳转到对应页面
            setTimeout(() => {
              const isAdmin = ADMIN_EMAILS.includes(data.user.email);
              if (isAdmin) {
                router.push('/admin');
              } else {
                router.push('/home');
              }
            }, 500);
          } else if (data.needsBinding) {
            // 需要绑定邮箱
            router.push(`/auth/bind-email?provider=qq&openid=${data.openid}`);
          }
        } else {
          const errorData = await response.json();
          setError(errorData.error || '授权登录失败');
        }
      } catch (err) {
        console.error('QQ回调处理失败:', err);
        setError('授权登录失败，请稍后再试');
      } finally {
        setLoading(false);
      }
    };

    handleCallback();
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1117]">
        <div className="text-center">
          <div className="mb-4">
            <svg className="mx-auto h-12 w-12 animate-spin text-blue-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
          <p className="text-[#9ca3af]">正在处理QQ授权登录...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1117] px-4">
        <div className="max-w-md w-full lg-modal p-8">
          <div className="text-center mb-6">
            <div className="mx-auto h-16 w-16 bg-red-500/15 rounded-full flex items-center justify-center mb-4">
              <svg className="h-8 w-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-[#f9fafb] mb-2">授权失败</h2>
            <p className="text-[#9ca3af]">{error}</p>
          </div>
          <button
            onClick={() => router.push('/login')}
            className="w-full rounded-xl bg-blue-600 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-blue-700"
          >
            返回登录
          </button>
        </div>
      </div>
    );
  }

  return null;
}
