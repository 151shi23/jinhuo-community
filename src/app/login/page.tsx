'use client';

import { useState, useEffect, useRef, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import CaptchaModal from '@/components/captcha-modal';
import TurnstileWidget from '@/components/TurnstileWidget';
import { safeRedirectOr } from '@/lib/url-safety';


type AuthMode = 'login' | 'register';
type LoginMethod = 'password' | 'code' | 'key';

/* ============ Atmospheric Left Panel ============ */
function LeftPanel() {
  return (
    <div className="relative hidden lg:flex lg:w-1/2 flex-col justify-between overflow-hidden rounded-l-2xl">
      {/* Real atmospheric background image */}
      <div className="absolute inset-0">
        <img
          src="/login-bg.jpg"
          alt=""
          className="w-full h-full object-cover"
        />
        {/* Dark overlay for text readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/50" />
        {/* Warm light overlay */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            background: 'radial-gradient(ellipse at center top, #c8956c 0%, transparent 60%)',
          }}
        />
      </div>

      {/* Content overlay */}
      <div className="relative z-10 flex flex-col justify-between h-full p-10">
        {/* Top section */}
        <div className="flex items-start justify-between">
          {/* Brand icon */}
          <div className="w-10 h-10 rounded-full border-2 border-white/40 flex items-center justify-center">
            <div className="w-3 h-3 rounded-full bg-[#181b22]/80" />
          </div>
          {/* Quote */}
          <div className="text-right">
            <p className="text-white/60 text-xs leading-relaxed font-light tracking-wide">
              The quieter<br />
              you become,<br />
              the more<br />
              you can hear.
            </p>
            <div className="mt-2 ml-auto w-8 h-[1px] bg-[#181b22]/30" />
          </div>
        </div>

        {/* Center text */}
        <div>
          <h1 className="text-white text-4xl xl:text-5xl font-light leading-tight tracking-tight">
            Good<br />
            to see you<br />
            again.
          </h1>
        </div>

        {/* Bottom text */}
        <div className="flex items-center gap-2">
          <span className="text-white/70 text-sm font-light">登录探索更多可能</span>
          <svg className="w-4 h-4 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </div>
  );
}

/* ============ Dark Underline Input ============ */
function DarkUnderlineInput({
  id,
  type = 'text',
  placeholder,
  label,
  value,
  onChange,
  required,
  minLength,
  maxLength,
  autoComplete,
  rightElement,
}: {
  id: string;
  type?: string;
  placeholder: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  autoComplete?: string;
  rightElement?: ReactNode;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <div className="relative pt-4 pb-2">
      <label htmlFor={id} className="block text-[11px] text-[#9ca3af] mb-1 font-light tracking-wide">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={type}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          autoComplete={autoComplete}
          className="w-full bg-transparent border-b border-gray-700 px-0 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none transition-colors duration-200"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {rightElement && (
          <div className="absolute right-0 top-1/2 -translate-y-1/2">
            {rightElement}
          </div>
        )}
      </div>
      {/* Animated focus line */}
      <div
        className={`absolute bottom-0 left-0 right-0 h-[1px] bg-[#181b22]/60 origin-center transition-transform duration-300 ease-out ${
          focused ? 'scale-x-100' : 'scale-x-0'
        }`}
      />
    </div>
  );
}

/* ============ Main Login Page Content ============ */
function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');

  // Check if already logged in
  useEffect(() => {
    // 客户端 JWT exp 预检（payload 无需密钥即可解码）：
    // 过期/无效凭据一律清除。否则「已登录自动跳转」与 play 页 401 跳登录形成
    // play ↔ login 无限循环，用户永远到不了登录表单。
    const validJwt = (raw: string | null | undefined): boolean => {
      if (!raw) return false;
      try {
        const seg = raw.split('.')[1];
        if (!seg) return false;
        const payload = JSON.parse(atob(seg.replace(/-/g, '+').replace(/_/g, '/')));
        return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now();
      } catch {
        return false;
      }
    };
    try {
      const userStr = localStorage.getItem('user');
      const token = localStorage.getItem('token');
      let userToken: string | null = null;
      try {
        const u = JSON.parse(userStr || 'null');
        userToken = typeof u?.token === 'string' ? u.token : null;
      } catch { /* ignore */ }

      // 任一存储位置存在有效 token 即视为已登录（user.token 优先，与 play 页读取顺序一致）
      const effToken = validJwt(userToken) ? userToken : validJwt(token) ? token : null;

      if (userStr && effToken) {
        // 双键同步为有效 token，避免 play 页读到另一个已过期的键
        try {
          if (effToken !== userToken) {
            const u = JSON.parse(userStr);
            u.token = effToken;
            localStorage.setItem('user', JSON.stringify(u));
          }
          if (effToken !== token) localStorage.setItem('token', effToken);
        } catch { /* ignore */ }
        const redirect = searchParams.get('redirect');
        // A5：redirect 仅接受站内路径（//evil.com 等外站协议相对地址一律拒绝）
        router.push(safeRedirectOr(redirect ? decodeURIComponent(redirect) : null, '/home'));
      } else if (userStr || token) {
        // 无有效凭据：清除全部本地登录态，让用户正常看到登录表单
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      }
    } catch { /* ignore */ }
  }, [router, searchParams]);

  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('password');
  const [loginKey, setLoginKey] = useState('');
  const [systemKey, setSystemKey] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [loginEnabled, setLoginEnabled] = useState(true);
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [showCaptcha, setShowCaptcha] = useState(false);
  const [pendingLogin, setPendingLogin] = useState<{ type: 'password' | 'code' | 'key' | 'register' } | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    requestAnimationFrame(() => setMounted(true));
  }, []);

  // Load system config
  useEffect(() => {
    const checkSystemConfig = async () => {
      try {
        const response = await fetch('/api/system-config');
        if (response.ok) {
          const config = await response.json();
          setLoginEnabled(config.login_enabled);
          setRegistrationEnabled(config.registration_enabled);
        }
      } catch (error) {
        console.error('获取系统配置失败:', error);
      }
    };
    checkSystemConfig();
  }, []);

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
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('请求超时')), 15000)
      );
      const fetchPromise = fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const response = await Promise.race([fetchPromise, timeoutPromise]) as Response;
      if (!response) throw new Error('请求超时');
      const data = await response.json();
      if (response.ok) {
        setCountdown(60);
        const timer = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) { clearInterval(timer); return 0; }
            return prev - 1;
          });
        }, 1000);
        showMessage('success', '验证码已发送到邮箱');
      } else {
        showMessage('error', data.error || '发送失败，请重试');
      }
    } catch (error) {
      console.error('发送验证码错误:', error);
      if (error instanceof Error) {
        showMessage('error', error.message === '请求超时' ? '请求超时，请稍后重试' : '网络错误，请重试');
      } else {
        showMessage('error', '网络错误，请重试');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const registerWithPassword = async () => {
    if (!email || !password || !code) { showMessage('error', '请填写邮箱、密码和验证码'); return; }
    if (password.length < 6) { showMessage('error', '密码长度至少6位'); return; }
    setIsLoading(true);
    try {
      const captchaCheck = await fetch(`/api/captcha/check?email=${encodeURIComponent(email)}`);
      const captchaData = await captchaCheck.json();
      if (captchaData.needsVerification) {
        setIsLoading(false);
        setPendingLogin({ type: 'register' });
        setShowCaptcha(true);
        return;
      }
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, code }),
      });
      const data = await response.json();
      if (response.ok) {
        showMessage('success', data.message);
        localStorage.setItem('user', JSON.stringify(data.user));
        if (data.token) localStorage.setItem('token', data.token);
        setTimeout(() => {
          const redirect = searchParams.get('redirect');
          router.push(safeRedirectOr(redirect ? decodeURIComponent(redirect) : null, '/home'));
        }, 500);
      } else {
        showMessage('error', data.error || '注册失败');
      }
    } catch {
      showMessage('error', '网络错误，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithPassword = async () => {
    if (!email || !password) { showMessage('error', '请填写邮箱和密码'); return; }
    setIsLoading(true);
    try {
      const captchaCheck = await fetch(`/api/captcha/check?email=${encodeURIComponent(email)}`);
      const captchaData = await captchaCheck.json();
      if (captchaData.needsVerification) {
        setIsLoading(false);
        setPendingLogin({ type: 'password' });
        setShowCaptcha(true);
        return;
      }
      const response = await fetch('/api/auth/login-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (response.ok) {
        showMessage('success', data.message);
        localStorage.setItem('user', JSON.stringify(data.user));
        if (data.token) localStorage.setItem('token', data.token);
        setTimeout(() => {
          const redirect = searchParams.get('redirect');
          router.push(safeRedirectOr(redirect ? decodeURIComponent(redirect) : null, '/home'));
        }, 500);
      } else if (response.status === 403 && data.banReason) {
        showMessage('error', `${data.error}: ${data.banReason}`);
      } else {
        showMessage('error', data.error || '登录失败');
      }
    } catch {
      showMessage('error', '网络错误，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithCode = async () => {
    if (!email || !code) { showMessage('error', '请填写邮箱和验证码'); return; }
    setIsLoading(true);
    try {
      const captchaCheck = await fetch(`/api/captcha/check?email=${encodeURIComponent(email)}`);
      const captchaData = await captchaCheck.json();
      if (captchaData.needsVerification) {
        setIsLoading(false);
        setPendingLogin({ type: 'code' });
        setShowCaptcha(true);
        return;
      }
      const response = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      const data = await response.json();
      if (response.ok) {
        showMessage('success', data.message);
        localStorage.setItem('user', JSON.stringify(data.user));
        if (data.token) localStorage.setItem('token', data.token);
        setTimeout(() => {
          const redirect = searchParams.get('redirect');
          router.push(safeRedirectOr(redirect ? decodeURIComponent(redirect) : null, '/home'));
        }, 500);
      } else if (response.status === 403 && data.banReason) {
        showMessage('error', `${data.error}: ${data.banReason}`);
      } else {
        showMessage('error', data.error || '登录失败');
      }
    } catch {
      showMessage('error', '网络错误，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  const verifyTurnstile = async (): Promise<boolean> => {
    if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return true;
    if (!turnstileToken) { showMessage('error', '请先完成人机验证'); return false; }
    try {
      const res = await fetch('/api/verify-turnstile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: turnstileToken }),
      });
      if (!res.ok) {
        const data = await res.json();
        showMessage('error', data.error || '人机验证失败');
        setTurnstileToken('');
        setTurnstileError(true);
        return false;
      }
      return true;
    } catch {
      showMessage('error', '验证服务异常');
      return false;
    }
  };

  // 密钥登录：邮箱 + 5位自定义登录密钥 + 4位系统密钥
  const loginWithKey = async (isCaptcha = false) => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMessage({ text: '请输入有效的邮箱地址', type: 'error' });
      return;
    }
    if (!/^\d{5}$/.test(loginKey)) {
      setMessage({ text: '登录密钥为5位数字', type: 'error' });
      return;
    }
    if (!/^\d{4}$/.test(systemKey)) {
      setMessage({ text: '系统密钥为4位数字', type: 'error' });
      return;
    }
    if (!isCaptcha) {
      const captchaCheck = await fetch(`/api/captcha/check?email=${encodeURIComponent(email.trim().toLowerCase())}`);
      const captchaData = await captchaCheck.json();
      if (captchaData.needsVerification) {
        setPendingLogin({ type: 'key' });
        setShowCaptcha(true);
        return;
      }
    }
    setIsLoading(true);
    setMessage({ text: '', type: '' });
    try {
      const response = await fetch('/api/auth/login-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), userKey: loginKey, systemKey })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('token', data.token);
        setMessage({ text: '登录成功，正在跳转...', type: 'success' });
        // redirect 优先取 URL 参数（play 页等场景带 ?redirect=），回退 sessionStorage（验证码登录路径写入）
        const urlRedirect = searchParams.get('redirect');
        const redirect = urlRedirect ? decodeURIComponent(urlRedirect) : sessionStorage.getItem('loginRedirect');
        sessionStorage.removeItem('loginRedirect');
        router.push(safeRedirectOr(redirect, '/home'));
      } else {
        setMessage({ text: data.error || '登录失败', type: 'error' });
      }
    } catch (error) {
      setMessage({ text: '登录失败，请重试', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    const ok = await verifyTurnstile();
    if (!ok) return;
    if (authMode === 'login') {
      if (loginMethod === 'password') loginWithPassword();
      else if (loginMethod === 'key') loginWithKey();
      else loginWithCode();
    } else {
      registerWithPassword();
    }
  };

  const handleCaptchaSuccess = async () => {
    setShowCaptcha(false);
    await fetch('/api/captcha/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, success: true, captchaType: 'verify' }),
    });
    if (pendingLogin?.type === 'password') loginWithPassword();
    else if (pendingLogin?.type === 'code') loginWithCode();
    else if (pendingLogin?.type === 'key') loginWithKey();
    else if (pendingLogin?.type === 'register') registerWithPassword();
  };

  const handleCaptchaFail = async () => {
    setShowCaptcha(false);
    await fetch('/api/captcha/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, success: false, captchaType: 'verify' }),
    });
    showMessage('error', '人机验证失败，请稍后再试');
  };

  const handleGuestEnter = () => {
    setGuestLoading(true);
    localStorage.setItem('guest_mode', 'true');
    setTimeout(() => {
      router.push('/home');
    }, 300);
  };

  const showPasswordField = (loginMethod === 'password' && authMode === 'login') || authMode === 'register';
  const showCodeField = loginMethod === 'code' || authMode === 'register';

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 lg:p-8">
      {/* Main container */}
      <div
        ref={cardRef}
        className={`relative w-full max-w-[1100px] min-h-[600px] lg:min-h-[680px] bg-[#111318] rounded-2xl overflow-hidden flex transition-all duration-700 ease-out ${
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
        }`}
      >
        {/* Left Panel - atmospheric visual */}
        <LeftPanel />

        {/* Right Panel - login form */}
        <div className="w-full lg:w-1/2 flex flex-col justify-center px-8 sm:px-12 lg:px-14 py-10 relative">
          {/* Top right - language selector (decorative) */}
          <div className="absolute top-6 right-8">
            <button className="flex items-center gap-1 text-xs text-[#9ca3af] hover:text-[#6b7280] transition-colors">
              <span>中文</span>
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>

          {/* Title section */}
          <div className="mb-10">
            <div className="flex items-center gap-4">
              <h2 className="text-3xl font-bold text-white tracking-tight">
                {authMode === 'login' ? '登录' : '注册'}
              </h2>
              {/* Circular decoration */}
              <div className="w-8 h-8 rounded-full border-2 border-gray-600 relative">
                <div className="absolute inset-0 rounded-full border-2 border-white/20 border-t-transparent animate-spin" style={{ animationDuration: '3s' }} />
              </div>
            </div>
          </div>

          {/* Auth mode toggle */}
          <div className="flex gap-6 mb-6">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`text-sm transition-colors duration-200 ${
                authMode === 'login' ? 'text-white' : 'text-[#9ca3af] hover:text-[#6b7280]'
              }`}
            >
              登录
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`text-sm transition-colors duration-200 ${
                authMode === 'register' ? 'text-white' : 'text-[#9ca3af] hover:text-[#6b7280]'
              }`}
            >
              注册
            </button>
          </div>

          {/* System status messages */}
          {authMode === 'login' && !loginEnabled && (
            <div className="mb-4 rounded-lg bg-yellow-900/20 border border-yellow-800/30 p-3 text-center">
              <p className="text-xs font-medium text-yellow-400">登录功能已关闭</p>
              <p className="mt-0.5 text-[11px] text-yellow-400">登录功能暂时不可用，请稍后再试</p>
            </div>
          )}
          {authMode === 'register' && !registrationEnabled && (
            <div className="mb-4 rounded-lg bg-yellow-900/20 border border-yellow-800/30 p-3 text-center">
              <p className="text-xs font-medium text-yellow-400">注册功能已关闭</p>
              <p className="mt-0.5 text-[11px] text-yellow-400">注册功能暂时不可用，请稍后再试</p>
            </div>
          )}

          {/* Login method toggle (only in login mode) */}
          {authMode === 'login' && loginEnabled && (
            <div className="mb-4">
              <div className="inline-flex gap-1 rounded-lg bg-[#181b22]/5 p-0.5">
                <button
                  type="button"
                  onClick={() => setLoginMethod('password')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                    loginMethod === 'password'
                      ? 'bg-[#181b22]/10 text-white'
                      : 'text-[#9ca3af] hover:text-[#6b7280]'
                  }`}
                >
                  密码登录
                </button>
                <button
                  type="button"
                  onClick={() => setLoginMethod('code')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                    loginMethod === 'code'
                      ? 'bg-[#181b22]/10 text-white'
                      : 'text-[#9ca3af] hover:text-[#6b7280]'
                  }`}
                >
                  验证码登录
                </button>
                <button
                  type="button"
                  onClick={() => setLoginMethod('key')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                    loginMethod === 'key'
                      ? 'bg-[#181b22]/10 text-white'
                      : 'text-[#9ca3af] hover:text-[#6b7280]'
                  }`}
                >
                  密钥登录
                </button>
              </div>
            </div>
          )}

          {/* Message toast */}
          {message.text && (
            <div className="mb-4">
              <div
                className={`rounded-lg p-2.5 text-xs transition-all duration-200 ${
                  message.type === 'success'
                    ? 'bg-green-900/20 text-green-400 border border-green-800/30'
                    : 'bg-red-900/20 text-red-400 border border-red-800/30'
                }`}
              >
                {message.text}
              </div>
            </div>
          )}

          {/* Form */}
          <div className="space-y-1">
            <DarkUnderlineInput
              id="email"
              type="email"
              label="邮箱/手机号"
              placeholder="请输入邮箱或手机号"
              value={email}
              onChange={setEmail}
              required
              autoComplete="email"
            />

            {showPasswordField && (
              <DarkUnderlineInput
                id="password"
                type={showPassword ? 'text' : 'password'}
                label="密码"
                placeholder="请输入密码"
                value={password}
                onChange={setPassword}
                required
                minLength={6}
                autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-[#9ca3af] hover:text-[#6b7280] transition-colors p-1"
                  >
                    {showPassword ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    )}
                  </button>
                }
              />
            )}

            {showCodeField && (
              <div className="pt-4 pb-2">
                <label className="block text-[11px] text-[#9ca3af] mb-1 font-light tracking-wide">
                  邮箱验证码
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    className="flex-1 bg-transparent border-b border-gray-700 px-0 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none transition-colors duration-200"
                    placeholder="请输入验证码"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    maxLength={6}
                  />
                  <button
                    type="button"
                    onClick={sendCode}
                    disabled={isLoading || countdown > 0 || (authMode === 'register' && !registrationEnabled)}
                    className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                      countdown > 0 || isLoading || (authMode === 'register' && !registrationEnabled)
                        ? 'cursor-not-allowed text-[#9ca3af]'
                        : 'text-[#6b7280] hover:text-white bg-[#181b22]/5 hover:bg-[#181b22]/10'
                    }`}
                  >
                    {countdown > 0 ? `${countdown}s` : '发送验证码'}
                  </button>
                </div>
              </div>
            )}

            {/* 登录密钥（仅登录模式） */}
            {authMode === 'login' && loginMethod === 'key' && (
              <div className="space-y-5 pt-2">
                <div>
                  <label className="mb-1 block text-xs text-[#9ca3af]">
                    登录密钥（5位数字）
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="w-full bg-transparent border-b border-gray-700 px-0 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none transition-colors duration-200 tracking-[0.3em]"
                    placeholder="-----"
                    value={loginKey}
                    onChange={(e) => setLoginKey(e.target.value.replace(/\D/g, '').slice(0, 5))}
                    maxLength={5}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9ca3af]">
                    系统密钥（设置登录密钥时生成的4位数字）
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="w-full bg-transparent border-b border-gray-700 px-0 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none transition-colors duration-200 tracking-[0.3em]"
                    placeholder="----"
                    value={systemKey}
                    onChange={(e) => setSystemKey(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    maxLength={4}
                  />
                  <p className="mt-2 text-[11px] text-[#6b7280]">
                    在「设置 - 账号安全 - 登录密钥」中创建密钥后获得
                  </p>
                </div>
              </div>
            )}

            {/* Turnstile */}
            {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
              <div className="pt-3">
                <TurnstileWidget
                  onVerify={(token: string) => { setTurnstileToken(token); setTurnstileError(false); }}
                  onError={() => { setTurnstileToken(''); setTurnstileError(true); showMessage('error', '人机验证加载失败'); }}
                  onExpire={() => { setTurnstileToken(''); }}
                  theme="dark"
                  size="normal"
                />
                {turnstileError && (
                  <p className="mt-1 text-center text-[11px] text-red-400">请完成人机验证</p>
                )}
              </div>
            )}

            {/* Remember me & Forgot password */}
            {authMode === 'login' && loginMethod === 'password' && (
              <div className="flex items-center justify-between pt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <div
                    className={`w-4 h-4 rounded-full border transition-colors ${
                      rememberMe ? 'border-white bg-[#181b22]/20' : 'border-gray-600'
                    }`}
                    onClick={() => setRememberMe(!rememberMe)}
                  >
                    {rememberMe && (
                      <div className="w-full h-full flex items-center justify-center">
                        <div className="w-1.5 h-1.5 rounded-full bg-[#181b22]" />
                      </div>
                    )}
                  </div>
                  <span className="text-xs text-[#9ca3af]">记住我</span>
                </label>
                <button className="text-xs text-[#9ca3af] hover:text-[#6b7280] transition-colors">
                  忘记密码?
                </button>
              </div>
            )}

            {/* Submit button - circular glowing */}
            <div className="pt-8 flex items-center gap-4">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={
                  isLoading ||
                  (authMode === 'login' && !loginEnabled) ||
                  (authMode === 'register' && !registrationEnabled) ||
                  (!!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !turnstileToken)
                }
                className="group relative w-14 h-14 rounded-full bg-[#181b22] flex items-center justify-center transition-all duration-300 hover:shadow-[0_0_30px_rgba(255,255,255,0.3)] active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:shadow-none"
              >
                {isLoading ? (
                  <span className="w-5 h-5 border-2 border-[#2d323c] border-t-gray-800 rounded-full animate-spin" />
                ) : (
                  <svg className="w-5 h-5 text-[#e5e7eb] transition-transform duration-200 group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                )}
                {/* Glow effect */}
                <div className="absolute inset-0 rounded-full bg-[#181b22]/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </button>
              <span className="text-sm text-white font-light">
                {authMode === 'login' ? '登录' : '注册'}
              </span>
            </div>
          </div>

          {/* Divider */}
          <div className="mt-10 mb-6">
            <div className="h-[1px] bg-gray-800" />
          </div>

          {/* Other login methods */}
          <div>
            <p className="text-xs text-[#9ca3af] mb-4">其他登录方式</p>
            <div className="flex items-center gap-4">
              {/* WeChat */}
              <button
                type="button"
                onClick={() => router.push('/third-party')}
                className="w-10 h-10 rounded-full bg-[#181b22]/5 hover:bg-[#181b22]/10 flex items-center justify-center transition-colors"
                title="微信登录"
              >
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 01.213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 00.167-.054l1.903-1.114a.864.864 0 01.717-.098 10.16 10.16 0 002.837.403c.276 0 .543-.027.811-.05-.857-2.578.157-4.972 1.932-6.446 1.703-1.415 3.882-1.98 5.853-1.838-.576-3.583-4.196-6.348-8.596-6.348zM5.785 5.991c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 01-1.162 1.178A1.17 1.17 0 014.623 7.17c0-.651.52-1.18 1.162-1.18zm5.813 0c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 01-1.162 1.178 1.17 1.17 0 01-1.162-1.178c0-.651.52-1.18 1.162-1.18zm5.34 2.867c-1.797-.052-3.746.512-5.28 1.786-1.72 1.428-2.687 3.72-1.78 6.22.942 2.453 3.666 4.229 6.884 4.229.826 0 1.622-.12 2.361-.336a.722.722 0 01.598.082l1.584.926a.272.272 0 00.14.047c.134 0 .24-.111.24-.247 0-.06-.023-.12-.038-.177l-.327-1.233a.582.582 0 01-.023-.156.49.49 0 01.201-.398C23.024 18.48 24 16.82 24 14.98c0-3.21-2.931-5.837-7.062-6.122zm-2.18 2.907c.535 0 .969.44.969.982a.976.976 0 01-.969.983.976.976 0 01-.969-.983c0-.542.434-.982.97-.982zm4.844 0c.535 0 .969.44.969.982a.976.976 0 01-.969.983.976.976 0 01-.969-.983c0-.542.434-.982.97-.982z" />
                </svg>
              </button>
              {/* QQ */}
              <button
                type="button"
                onClick={() => router.push('/third-party')}
                className="w-10 h-10 rounded-full bg-[#181b22]/5 hover:bg-[#181b22]/10 flex items-center justify-center transition-colors"
                title="QQ登录"
              >
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12.003 2C6.004 2 3 6.077 3 9.928c0 1.927.484 3.706 1.236 5.025-.116.564-.556 2.195-.768 2.864-.105.334-.02.484.164.484.184 0 .784-.4 1.584-1.064.8.364 1.684.6 2.62.724-.164-.564-.244-1.164-.244-1.784 0-3.85 3.584-6.98 8.004-6.98.284 0 .564.014.84.04C15.924 5.588 14.284 2 12.003 2zm-5.5 8.5c-.552 0-1-.448-1-1s.448-1 1-1 1 .448 1 1-.448 1-1 1zm3 0c-.552 0-1-.448-1-1s.448-1 1-1 1 .448 1 1-.448 1-1 1zm5.5 1.22c-3.868 0-7.004 2.728-7.004 6.096 0 3.368 3.136 6.096 7.004 6.096 3.868 0 7.004-2.728 7.004-6.096 0-3.368-3.136-6.096-7.004-6.096zm-2.5 4.5c-.552 0-1-.448-1-1s.448-1 1-1 1 .448 1 1-.448 1-1 1zm5 0c-.552 0-1-.448-1-1s.448-1 1-1 1 .448 1 1-.448 1-1 1z" />
                </svg>
              </button>
              {/* Apple */}
              <button
                type="button"
                onClick={() => router.push('/third-party')}
                className="w-10 h-10 rounded-full bg-[#181b22]/5 hover:bg-[#181b22]/10 flex items-center justify-center transition-colors"
                title="Apple登录"
              >
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                </svg>
              </button>
            </div>
          </div>

          {/* Guest mode entry */}
          <div className="absolute bottom-6 left-8 sm:left-12 lg:left-14">
            <button
              type="button"
              onClick={handleGuestEnter}
              disabled={guestLoading}
              className="group flex items-center gap-2 text-xs text-[#9ca3af] hover:text-[#6b7280] transition-all duration-300"
            >
              {guestLoading ? (
                <span className="w-3.5 h-3.5 border-2 border-gray-600 border-t-gray-400 rounded-full animate-spin" />
              ) : (
                <svg className="w-3.5 h-3.5 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
              <span>以访客身份浏览</span>
              <svg
                className="w-3 h-3 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Captcha Modal */}
      <CaptchaModal
        isOpen={showCaptcha}
        onClose={() => { setShowCaptcha(false); setPendingLogin(null); }}
        onSuccess={handleCaptchaSuccess}
        onFail={handleCaptchaFail}
      />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-gray-700 border-t-gray-300 rounded-full animate-spin" />
      </div>
    }>
      <LoginPageContent />
    </Suspense>
  );
}
