'use client';

/**
 * 机器人绑定确认页 —— /bot-bind?bt=xxx（bt = bind token，公网网关会过滤 token 参数名）
 *
 * 流程：AstrBot 机器人发绑定链接 -> 用户打开本页 -> 立刻弹窗展示绑定意图
 *      -> 未登录先登录 -> 确认绑定（校验登录账号邮箱与发起时填写邮箱一致）-> 完成
 */

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

interface BindInfo {
  status: string;
  platform: string;
  masked_platform_id: string;
  platform_user_name: string | null;
  masked_email: string;
  expires_in: number;
}

const PLATFORM_NAMES: Record<string, string> = {
  qq: 'QQ', wechat: '微信', telegram: 'Telegram',
  discord: 'Discord', dingtalk: '钉钉', feishu: '飞书',
};

function BindConfirm() {
  const router = useRouter();
  const params = useSearchParams();
  // 参数名用 bt：平台公网网关会过滤名为 token 的查询参数（token 作为变量名不受影响）
  const token = params.get('bt') || params.get('token') || '';

  const [phase, setPhase] = useState<'loading' | 'ready' | 'done' | 'error'>('loading');
  const [info, setInfo] = useState<BindInfo | null>(null);
  const [errCode, setErrCode] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [accountName, setAccountName] = useState('');

  // 登录态（与全站一致：localStorage user.token，回退独立 token）
  useEffect(() => {
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw);
        const t = u.token || localStorage.getItem('token') || '';
        if (t) {
          setLoggedIn(true);
          setAccountName(u.username || u.email || '已登录用户');
          return;
        }
      }
    } catch { /* ignore */ }
    setLoggedIn(false);
  }, []);

  // 加载绑定意图
  useEffect(() => {
    if (!token) {
      setErrCode('INVALID_TOKEN');
      setErrMsg('链接缺少绑定令牌，请在机器人处重新获取绑定链接');
      setPhase('error');
      return;
    }
    (async () => {
      try {
        const r = await fetch(`/api/bot/bind-info?bt=${encodeURIComponent(token)}`);
        const j = await r.json();
        if (j.success) {
          setInfo(j.data);
          setPhase('ready');
        } else {
          setErrCode(j.code || 'UNKNOWN');
          setErrMsg(j.message || '无法加载绑定信息');
          setPhase('error');
        }
      } catch {
        setErrCode('NETWORK');
        setErrMsg('网络异常，请刷新重试');
        setPhase('error');
      }
    })();
  }, [token]);

  const confirm = useCallback(async () => {
    if (confirming) return;
    setConfirming(true);
    try {
      const raw = localStorage.getItem('user');
      const u = raw ? JSON.parse(raw) : {};
      const jwt = u.token || localStorage.getItem('token') || '';
      const r = await fetch('/api/bot/bind-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ token }),
      });
      const j = await r.json();
      if (j.success) {
        setPhase('done');
      } else {
        setErrCode(j.code || 'UNKNOWN');
        setErrMsg(j.message || '绑定失败');
        setPhase('error');
      }
    } catch {
      setErrCode('NETWORK');
      setErrMsg('网络异常，请重试');
      setPhase('error');
    } finally {
      setConfirming(false);
    }
  }, [confirming, token]);

  const loginUrl = `/login?redirect=${encodeURIComponent(`/bot-bind?token=${token}`)}`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      {/* 打开即弹出的确认对话框 */}
      {(phase === 'ready' || phase === 'done' || phase === 'error' || phase === 'loading') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            {/* 标题条 */}
            <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4">
              <h1 className="text-lg font-bold text-white">机器人账号绑定</h1>
              <p className="text-xs text-indigo-200 mt-0.5">AstrBot x 论坛联动</p>
            </div>

            <div className="px-6 py-5">
              {phase === 'loading' && (
                <div className="py-8 text-center text-sm text-slate-500">
                  <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
                  正在读取绑定信息…
                </div>
              )}

              {phase === 'ready' && info && (
                <>
                  <p className="text-sm text-slate-600 mb-4">
                    {PLATFORM_NAMES[info.platform] || info.platform} 机器人请求与您的论坛账号绑定。绑定后即可在聊天中使用机器人专属联动功能。
                  </p>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 divide-y divide-slate-100 text-sm">
                    <div className="flex justify-between px-4 py-2.5">
                      <span className="text-slate-500">机器人平台</span>
                      <span className="font-medium text-slate-800">{PLATFORM_NAMES[info.platform] || info.platform}</span>
                    </div>
                    <div className="flex justify-between px-4 py-2.5">
                      <span className="text-slate-500">平台账号</span>
                      <span className="font-mono text-slate-800">
                        {info.platform_user_name ? `${info.platform_user_name} · ` : ''}{info.masked_platform_id}
                      </span>
                    </div>
                    <div className="flex justify-between px-4 py-2.5">
                      <span className="text-slate-500">发起时填写的邮箱</span>
                      <span className="font-mono text-slate-800">{info.masked_email}</span>
                    </div>
                    <div className="flex justify-between px-4 py-2.5">
                      <span className="text-slate-500">链接有效期</span>
                      <span className="text-amber-600 font-medium">{Math.ceil(info.expires_in / 60)} 分钟</span>
                    </div>
                  </div>

                  {loggedIn === false && (
                    <div className="mt-4">
                      <p className="text-xs text-slate-500 mb-3">
                        检测到您尚未登录。请先登录与该邮箱（{info.masked_email}）一致的论坛账号，登录后自动回到本页完成绑定。
                      </p>
                      <button
                        onClick={() => router.push(loginUrl)}
                        className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
                      >
                        去登录
                      </button>
                    </div>
                  )}

                  {loggedIn === true && (
                    <div className="mt-4">
                      <p className="text-xs text-slate-500 mb-3">
                        当前登录账号：<span className="font-medium text-slate-700">{accountName}</span>
                        <br />需与发起绑定时填写的邮箱一致，否则将无法绑定。
                      </p>
                      <button
                        onClick={confirm}
                        disabled={confirming}
                        className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
                      >
                        {confirming ? '正在绑定…' : '确认绑定'}
                      </button>
                    </div>
                  )}

                  <p className="mt-3 text-center text-[11px] text-slate-400">
                    绑定即表示同意机器人读取您的论坛公开数据（昵称、发帖统计）
                  </p>
                </>
              )}

              {phase === 'done' && (
                <div className="py-6 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                    <svg className="h-8 w-8 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <h2 className="text-base font-bold text-slate-800 mb-1">绑定成功</h2>
                  <p className="text-sm text-slate-500 mb-5">
                    您的论坛账号已与机器人完成绑定，聊天专属联动功能已解锁。<br />返回聊天软件即可继续使用。
                  </p>
                  <button
                    onClick={() => window.close()}
                    className="rounded-xl bg-slate-100 px-6 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-200 transition-colors"
                  >
                    关闭页面
                  </button>
                </div>
              )}

              {phase === 'error' && (
                <div className="py-6 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-100">
                    <svg className="h-8 w-8 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <h2 className="text-base font-bold text-slate-800 mb-1">
                    {errCode === 'EMAIL_MISMATCH' ? '账号不匹配' : '无法完成绑定'}
                  </h2>
                  <p className="text-sm text-slate-500 mb-5">{errMsg}</p>
                  <div className="flex gap-2 justify-center">
                    {errCode === 'UNAUTHORIZED' && (
                      <button
                        onClick={() => router.push(loginUrl)}
                        className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
                      >
                        去登录
                      </button>
                    )}
                    {errCode === 'TOKEN_EXPIRED' && (
                      <span className="text-xs text-slate-400">请在聊天软件中重新发送绑定指令获取新链接</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BotBindPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">加载中…</div>
    }>
      <BindConfirm />
    </Suspense>
  );
}
