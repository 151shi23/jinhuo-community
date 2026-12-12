'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

// 内部组件，使用 useSearchParams
function BindEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const provider = searchParams.get('provider') || '';
  const openid = searchParams.get('openid') || '';

  useEffect(() => {
    if (!provider || !openid) {
      router.push('/home');
    }
  }, [provider, openid, router]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  };

  const sendCode = async () => {
    if (!email || !email.includes('@')) {
      showMessage('error', '请输入有效的邮箱地址');
      return;
    }

    setIsLoading(true);
    try {
      // 添加超时处理（15秒超时）
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('请求超时')), 15000)
      );

      const fetchPromise = fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const response = await Promise.race([fetchPromise, timeoutPromise]) as Response;

      if (!response) {
        throw new Error('请求超时');
      }

      if (response.ok) {
        setCountdown(60);
        const timer = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              clearInterval(timer);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
        showMessage('success', '验证码已发送到邮箱');
      } else {
        const data = await response.json();
        showMessage('error', data.error || '发送失败');
      }
    } catch (error) {
      console.error('发送验证码错误:', error);
      if (error instanceof Error) {
        if (error.message === '请求超时') {
          showMessage('error', '请求超时，请检查网络或稍后重试');
        } else {
          showMessage('error', '网络错误');
        }
      } else {
        showMessage('error', '网络错误');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleBind = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !password || !code) {
      showMessage('error', '请填写所有信息');
      return;
    }

    if (password.length < 6) {
      showMessage('error', '密码长度至少6位');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/bind-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          code,
          provider,
          openid,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem('user', JSON.stringify(data.user));
        showMessage('success', '绑定成功');
        setTimeout(() => {
          router.push('/home');
        }, 1000);
      } else {
        showMessage('error', data.error || '绑定失败');
      }
    } catch (error) {
      showMessage('error', '网络错误');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f1117] px-4">
      <div className="w-full max-w-md">
        <div className="lg-modal p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-[#f9fafb] mb-2">
              绑定邮箱
            </h1>
            <p className="text-sm text-[#9ca3af]">
              为了完善您的账号信息，请绑定邮箱和设置密码
            </p>
          </div>

          {/* 消息提示 */}
          {message.text && (
            <div
              className={`mb-4 rounded-lg p-3 text-sm ${
                message.type === 'success'
                  ? 'bg-green-500/10 text-green-300'
                  : 'bg-red-500/10 text-red-300'
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleBind} className="space-y-6">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#e5e7eb]">
                邮箱地址
              </label>
              <input
                id="email"
                type="email"
                required
                className="mt-1 block w-full rounded-lg border border-[#2d323c] px-3 py-2.5 text-[#f9fafb] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                placeholder="example@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#e5e7eb]">
                设置密码
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                className="mt-1 block w-full rounded-lg border border-[#2d323c] px-3 py-2.5 text-[#f9fafb] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                placeholder="至少6位密码"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="code" className="block text-sm font-medium text-[#e5e7eb]">
                邮箱验证码
              </label>
              <div className="mt-1 flex gap-3">
                <input
                  id="code"
                  type="text"
                  required
                  maxLength={6}
                  className="flex-1 rounded-lg border border-[#2d323c] px-3 py-2.5 text-[#f9fafb] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  placeholder="6位验证码"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
                <button
                  type="button"
                  onClick={sendCode}
                  disabled={isLoading || countdown > 0}
                  className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
                >
                  {countdown > 0 ? `${countdown}秒后重发` : '发送验证码'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-blue-300"
            >
              {isLoading ? '绑定中...' : '完成绑定'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="text-sm text-[#9ca3af] hover:text-blue-400 transition-colors"
            >
              返回登录
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// 主页面组件，使用 Suspense 包裹
export default function BindEmailPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-[#0f1117] px-4">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
          <p className="mt-4 text-sm text-[#9ca3af]">加载中...</p>
        </div>
      </div>
    }>
      <BindEmailForm />
    </Suspense>
  );
}
