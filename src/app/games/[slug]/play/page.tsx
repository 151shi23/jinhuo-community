'use client';

/**
 * 游戏运行时页 - /games/[slug]/play
 *
 * 沙箱模型（A1）：
 * - 第三方/包类游戏跑在 sandbox 透明源 iframe（allow-scripts + allow-pointer-lock，无 allow-same-origin）
 * - 游戏内无法读 parent.localStorage / parent.document / top.location（透明源隔离）
 * - 成绩上报与内购统一走 postMessage 桥：jinhuo:score / jinhuo:pay（游戏内不直接 fetch 论坛 API）
 * - 官方内置组件类游戏（game_type=builtin，如五子棋）直接渲染 React 组件，不经 iframe
 *
 * 桥协议：
 *   游戏 → 父：{ type: 'jinhuo:ready' }                     就绪心跳（B4 加载超时判定）
 *              { type: 'jinhuo:score', score }              成绩上报请求（B1/B2 自动补票+重试）
 *              { type: 'jinhuo:pay', payload }              内购请求（阶段五接入，当前回执暂未开放）
 *   父 → 游戏：{ type: 'jinhuo:score:ok' | 'jinhuo:score:fail', message }
 *              { type: 'jinhuo:pay:ok' | 'jinhuo:pay:fail', message }
 *              { type: 'jinhuo:toast', message }
 *
 * 兜底（B4）：签发门票后先 HEAD 探测入口（entry 缺失直接失败），再等 ready 12s 超时兜底
 * 处罚详情（B7）：403 时拉取进行中处罚展示 原因/剩余时间，并提供申诉入口
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import GomokuGame from '@/components/games/GomokuGame';

type Phase = 'boot' | 'loading' | 'playing' | 'denied' | 'expired' | 'error' | 'failed';

interface PunishmentInfo {
  typeText: string;
  reason: string;
  remainingText: string;
  featureText: string;
}

const READY_TIMEOUT_MS = 12_000; // B4：jinhuo:ready 等待上限

export default function GamePlayPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>('boot');
  const [errMsg, setErrMsg] = useState('');
  const [gameName, setGameName] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [iframeSrc, setIframeSrc] = useState('');
  const [punishment, setPunishment] = useState<PunishmentInfo | null>(null);
  const [builtinKey, setBuiltinKey] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState('');
  // 烬火社区·成绩分享弹窗（游戏内「分享成绩」→ jinhuo:share → 预填帖子 → 用户确认发布）
  const [shareDraft, setShareDraft] = useState<{ score: number; mode: string } | null>(null);
  const [sharePosting, setSharePosting] = useState(false);
  const [shareMsg, setShareMsg] = useState('');

  const shellRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const bootRef = useRef(false);
  const playTokenRef = useRef(''); // 门票兼容位（legacy），不进入沙箱
  const sessionTokenRef = useRef(''); // 一次性结算凭证：只在父页面持有，绝不注入沙箱
  const sessionInfoRef = useRef<{ userId: number | null; username: string; seed: string; config: Record<string, unknown> | null; debug: boolean }>({
    userId: null,
    username: '',
    seed: '',
    config: null,
    debug: false,
  });
  const readyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedSrcRef = useRef('');
  const shareReqIdRef = useRef(0); // 成绩分享回执对应的桥请求 id

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearReadyTimer = useCallback(() => {
    if (readyTimerRef.current) {
      clearTimeout(readyTimerRef.current);
      readyTimerRef.current = null;
    }
  }, []);

  const startCountdown = useCallback(
    (totalSec: number) => {
      stopTimer();
      setRemaining(totalSec);
      timerRef.current = setInterval(() => {
        setRemaining((prev) => {
          if (prev <= 1) {
            stopTimer();
            setPhase('expired');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [stopTimer]
  );

  const readToken = useCallback((): string => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      return user?.token || localStorage.getItem('token') || '';
    } catch {
      return localStorage.getItem('token') || '';
    }
  }, []);

  /** 会话信息辅助：当前用户 id / 昵称（下发进沙箱供游戏显示身份） */
  const readUserId = useCallback((): number | null => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      const id = Number(user?.id);
      return Number.isFinite(id) ? id : null;
    } catch {
      return null;
    }
  }, []);

  const readUsername = useCallback((): string => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      return String(user?.nickname || user?.username || `用户${user?.id ?? ''}`);
    } catch {
      return '玩家';
    }
  }, []);

  /** B7：拉取进行中的 AEGIS 处罚（原因/剩余时间），供 403 页展示 */
  const loadPunishmentInfo = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/aegis/my-punishments', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => null);
      const active = Array.isArray(json?.active) ? json.active : [];
      // my-punishments 的 features 是数组（features[0] = feature_key 或 '*'）
      const related = active.find((p: Record<string, unknown>) => {
        const f = Array.isArray(p.features) ? String((p.features as unknown[])[0] || '') : String(p.feature || '');
        return f === '*' || f.startsWith('game_');
      });
      if (related) {
        const featureNames = Array.isArray(related.featureNames) ? related.featureNames : [];
        setPunishment({
          typeText: String(related.typeText || '处罚'),
          reason: String(related.reason || '违反游戏行为规范'),
          remainingText: String(related.remainingText || ''),
          featureText: String(featureNames[0] || related.feature || '游戏'),
        });
      }
    } catch {
      // 拉取失败不阻断 403 页展示
    }
  }, []);

  /** B1：会话过期自动重新开局（一次）：旧会话失效时签发新会话，本局最终分改由新会话提交（非凭证重放） */
  const renewSession = useCallback(
    async (token: string): Promise<boolean> => {
      try {
        const res = await fetch(`/api/games/${slug}/play`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({}),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.data?.sessionToken) return false;
        playTokenRef.current = String(json.data.playToken);
        sessionTokenRef.current = String(json.data.sessionToken);
        startCountdown(Number(json.data.expiresInSec) || 600);
        return true;
      } catch {
        return false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug]
  );

  /** B2：向沙箱内游戏回执 */
  const postToGame = useCallback((msg: Record<string, unknown>) => {
    try {
      const frame = document.querySelector<HTMLIFrameElement>('iframe[title="游戏运行时"]');
      frame?.contentWindow?.postMessage(msg, '*');
    } catch {
      // iframe 可能已卸载
    }
  }, []);

  /** B1/B2 + 第5期：成绩上报（桥入口）。凭证 = 一次性会话 sessionToken（仅父页持有，不进沙箱） */
  const reportScore = useCallback(
    async (score: number, durationSec = 0) => {
      if (!Number.isFinite(score) || score < 0 || score > 10_000_000) {
        postToGame({ type: 'jinhuo:score:fail', message: '分数格式无效，未上报' });
        return;
      }
      let retriedNetwork = 0;
      let renewedSession = false;
      // 最多 3 次：初次 → 会话失效重开一次 → 网络失败重试
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch(`/api/games/${slug}/scores`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
            body: JSON.stringify({ sessionToken: sessionTokenRef.current, score: Math.floor(score), durationSec: Math.max(Math.floor(durationSec) || 0, 0) }),
          });
          if (res.ok) {
            postToGame({ type: 'jinhuo:score:ok' });
            return;
          }
          const failJson = await res.json().catch(() => ({}));
          if (res.status === 403) {
            // AC01 会话过期/无效 → 重开一次会话后用新凭证提交同一局成绩（非凭证重放）
            if (failJson?.code === 'AC01_SESSION_INVALID' && !renewedSession) {
              renewedSession = true;
              const ok = await renewSession(authToken);
              if (!ok) {
                postToGame({ type: 'jinhuo:score:fail', message: '游玩会话已过期且自动续期失败：请重新开局后再上报，本局成绩未静默丢弃' });
                return;
              }
              continue;
            }
            // AC02 已消费（重放）/其余 403 → 不重试
            postToGame({ type: 'jinhuo:score:fail', message: String(failJson?.error || '成绩被服务端判定拒绝，详情见响应 verdict') });
            return;
          }
          if (res.status === 429) {
            postToGame({ type: 'jinhuo:score:fail', message: '成绩上报太频繁，请稍后再试' });
            return;
          }
          if (res.status === 401) {
            postToGame({ type: 'jinhuo:score:fail', message: '登录状态已过期，请重新进入游戏页面' });
            return;
          }
          // 5xx / 其他 → 走网络重试
        } catch {
          // 网络异常 → 走重试
        }
        retriedNetwork = attempt;
        if (retriedNetwork < 2) {
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
      postToGame({ type: 'jinhuo:score:fail', message: '成绩上报失败（网络异常），请稍后重试，本局成绩未静默丢弃' });
    },
    [slug, authToken, renewSession, postToGame]
  );

  /** 桥消息入口 */
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as { type?: string; score?: unknown; durationSec?: unknown; reqId?: unknown } | null;
      if (!data || typeof data.type !== 'string') return;
      switch (data.type) {
        case 'jinhuo:ready':
          clearReadyTimer();
          // 第 5 期：游戏就绪后下发会话信息——身份/种子/服务端参数（不含结算凭证，凭证只在父页）
          postToGame({
            type: 'jinhuo:session',
            userId: sessionInfoRef.current.userId,
            username: sessionInfoRef.current.username,
            seed: sessionInfoRef.current.seed,
            config: sessionInfoRef.current.config,
            debug: sessionInfoRef.current.debug,
          });
          break;
        case 'jinhuo:score': {
          const score = Number(data.score);
          const durationSec = Number(data.durationSec) || 0;
          void reportScore(score, durationSec);
          break;
        }
        case 'jinhuo:newgame':
          // 游戏内重开一局 → 申领新会话（一次性凭证按局发放，旧会话已消费不影响新局）
          if (authToken) void renewSession(authToken);
          break;
        case 'jinhuo:pay':
          // 阶段五接入 PayDialogHost；当前明确回执，不做静默
          postToGame({ type: 'jinhuo:pay:fail', message: '内购功能即将开放，敬请期待' });
          break;
        case 'jinhuo:race': {
          // 烬火社区·多人竞速：父页代游戏转发竞速 API（凭证不出沙箱）
          const rReqId = Number(data.reqId) || 0;
          const rAction = String((data as Record<string, unknown>).action || '');
          const rData = ((data as Record<string, unknown>).data || {}) as Record<string, unknown>;
          void (async () => {
            try {
              const res = await fetch(`/api/games/${slug}/race`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
                body: JSON.stringify({ action: rAction, ...rData }),
              });
              const json = await res.json().catch(() => ({}));
              if (res.ok && json?.success) {
                postToGame({ type: 'jinhuo:race:ok', reqId: rReqId, data: json.data || {} });
              } else {
                postToGame({ type: 'jinhuo:race:fail', reqId: rReqId, message: String(json?.error || '竞速请求失败') });
              }
            } catch {
              postToGame({ type: 'jinhuo:race:fail', reqId: rReqId, message: '网络异常，竞速请求失败' });
            }
          })();
          break;
        }
        case 'jinhuo:ugc': {
          // 烬火社区·模组分享码：上传/列表/计数（父页代理）
          const uReqId = Number(data.reqId) || 0;
          const uAction = String((data as Record<string, unknown>).action || '');
          const uData = ((data as Record<string, unknown>).data || {}) as Record<string, unknown>;
          void (async () => {
            try {
              let res: Response;
              if (uAction === 'publish') {
                res = await fetch(`/api/games/${slug}/ugc-codes`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
                  body: JSON.stringify({ kind: uData.kind, name: uData.name, code: uData.code }),
                });
              } else if (uAction === 'list') {
                res = await fetch(`/api/games/${slug}/ugc-codes?sort=${encodeURIComponent(String(uData.sort || 'latest'))}`, {
                  headers: { Authorization: `Bearer ${authToken}` },
                });
              } else if (uAction === 'stat') {
                res = await fetch(`/api/games/${slug}/ugc-codes`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
                  body: JSON.stringify({ id: uData.id, action: uData.statAction }),
                });
              } else {
                postToGame({ type: 'jinhuo:ugc:fail', reqId: uReqId, message: '未知操作' });
                return;
              }
              const json = await res.json().catch(() => ({}));
              if (res.ok && json?.success) {
                postToGame({ type: 'jinhuo:ugc:ok', reqId: uReqId, data: json.data || {} });
              } else {
                postToGame({ type: 'jinhuo:ugc:fail', reqId: uReqId, message: String(json?.error || '社区模组请求失败') });
              }
            } catch {
              postToGame({ type: 'jinhuo:ugc:fail', reqId: uReqId, message: '网络异常，社区模组请求失败' });
            }
          })();
          break;
        }
        case 'jinhuo:share': {
          // 烬火社区·成绩分享：打开分享弹窗（预填帖子内容，用户确认后发布）
          const sData = ((data as Record<string, unknown>).data || {}) as Record<string, unknown>;
          const sReqId = Number(data.reqId) || 0;
          const sScore = Math.max(0, Math.floor(Number(sData.score) || 0));
          shareReqIdRef.current = sReqId;
          setShareDraft({ score: sScore, mode: String(sData.mode || '无尽') });
          setShareMsg('');
          break;
        }
        default:
          break;
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportScore, postToGame, clearReadyTimer, authToken, renewSession]);

  const startPlay = useCallback(async () => {
    if (!slug) return;
    setPhase('loading');
    setErrMsg('');
    setPunishment(null);
    setBuiltinKey(null);

    const token = readToken();
    if (!token) {
      // 残缺态（user 缺 token）：清掉本地缓存再引导登录
      try { localStorage.removeItem('user'); localStorage.removeItem('token'); } catch { /* ignore */ }
      router.replace(`/login?redirect=/games/${slug}/play`);
      return;
    }
    setAuthToken(token);

    // A4 调试逃生通道：URL ?debug=1 或 localStorage.jinhuo_game_debug=1 → 调试会话（检测零干扰）
    const debugParam = new URLSearchParams(window.location.search).get('debug');
    const isDebug = debugParam === '1' || localStorage.getItem('jinhuo_game_debug') === '1';

    try {
      const res = await fetch(`/api/games/${slug}/play`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ debug: isDebug }),
      });
      const json = await res.json().catch(() => ({}));

      if (res.status === 401) {
        // 凭据已失效：必须清掉本地缓存再引导登录。
        // 否则登录页「已登录自动跳转」会把用户弹回本页 → 再次 401 → 无限跳转循环。
        try { localStorage.removeItem('user'); localStorage.removeItem('token'); } catch { /* ignore */ }
        router.replace(`/login?redirect=/games/${slug}/play`);
        return;
      }
      if (res.status === 403) {
        setErrMsg(json.error || '你暂无游玩权限');
        setPhase('denied');
        void loadPunishmentInfo(token);
        return;
      }
      if (!res.ok || !json?.data?.playToken) {
        setErrMsg(json.error || '开始游戏失败，请稍后重试');
        setPhase('error');
        return;
      }

      playTokenRef.current = String(json.data.playToken);
      sessionTokenRef.current = String(json.data.sessionToken || '');
      const expiresInSec = Number(json.data.expiresInSec) || 600;
      const game = json.data.game || {};
      setGameName(game.name || '');
      setAuthToken(token);

      // 会话信息（下发进沙箱的内容：身份/种子/服务端参数；凭证除外）
      sessionInfoRef.current = {
        userId: json.data.config?.debug === true ? null : readUserId(),
        username: readUsername(),
        seed: String(json.data.seed || ''),
        config: (json.data.config as Record<string, unknown>) || null,
        debug: json.data.config?.debug === true,
      };

      // 内置组件类游戏（如官方五子棋）：直接渲染 React 组件，不经 iframe
      if (String(game.gameType || 'html5') === 'builtin') {
        setBuiltinKey(String(game.builtinKey || ''));
        setPhase('playing');
        startCountdown(expiresInSec);
        return;
      }

      // 包类游戏：入口预检（B4：entry 缺失 → 直接加载失败，不空等）
      const assetsVersion = String(json.data.assetsVersion || '');
      const src = `/api/games/${slug}/assets/index.html${assetsVersion ? `?v=${assetsVersion}` : ''}`;
      const head = await fetch(src, { method: 'HEAD' }).catch(() => null);
      if (!head || !head.ok) {
        setErrMsg('游戏包入口缺失或已损坏，无法开始游玩');
        setPhase('failed');
        return;
      }
      loadedSrcRef.current = src;
      setIframeSrc(src);
      setPhase('playing');
      startCountdown(expiresInSec);

      // B4：12s 内未收到 jinhuo:ready → 游戏加载失败兜底
      clearReadyTimer();
      readyTimerRef.current = setTimeout(() => {
        setPhase((cur) => (cur === 'playing' ? 'failed' : cur));
        setErrMsg('游戏未在预期时间内响应（包可能损坏或未接入桥协议）');
      }, READY_TIMEOUT_MS);
    } catch {
      setErrMsg('网络异常，请稍后重试');
      setPhase('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    if (bootRef.current) return;
    bootRef.current = true;
    startPlay();
    return () => {
      stopTimer();
      clearReadyTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const goFullscreen = () => {
    const el = shellRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen().catch(() => {});
    }
  };

  const reloadGame = () => {
    clearReadyTimer();
    setIframeSrc('');
    startPlay();
  };

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');

  if (phase === 'boot') {
    return <div className="min-h-screen bg-[#0f1117]" />;
  }

  return (
    <div ref={shellRef} className="relative flex h-screen flex-col bg-[#0f1117] text-[#e5e7eb]">
      {/* 顶栏 */}
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[#23272f] bg-[#181b22] px-3">
        <button
          onClick={() => router.push(`/games/${slug}`)}
          className="rounded-lg px-2 py-1.5 text-sm text-[#9ca3af] hover:bg-[#23272f] hover:text-[#e5e7eb] transition-colors"
        >
          ← 返回
        </button>
        <span className="truncate text-sm font-semibold text-[#f9fafb]">{gameName || '游戏'}</span>
        <div className="ml-auto flex items-center gap-2">
          {phase === 'playing' && (
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-mono tabular-nums ${
                remaining <= 60
                  ? 'border-red-500/40 bg-red-500/10 text-red-400'
                  : 'border-[#f59e0b]/30 bg-[#f59e0b]/10 text-[#f59e0b]'
              }`}
            >
              门票 {mm}:{ss}
            </span>
          )}
          {phase === 'playing' && !builtinKey && (
            <button
              onClick={reloadGame}
              className="rounded-lg px-2 py-1.5 text-xs text-[#9ca3af] hover:bg-[#23272f] hover:text-[#e5e7eb] transition-colors"
            >
              刷新
            </button>
          )}
          <button
            onClick={goFullscreen}
            className="rounded-lg px-2 py-1.5 text-xs text-[#9ca3af] hover:bg-[#23272f] hover:text-[#e5e7eb] transition-colors"
          >
            全屏
          </button>
        </div>
      </header>

      {/* 游戏区 */}
      <div className="relative min-h-0 flex-1">
        {phase === 'playing' && builtinKey === 'gomoku' && authToken && (
          <GomokuGame token={authToken} slug={slug} onExit={() => router.push(`/games/${slug}`)} />
        )}

        {phase === 'playing' && iframeSrc && !builtinKey && (
          <iframe
            key={iframeSrc}
            src={iframeSrc}
            title="游戏运行时"
            className="h-full w-full border-0 bg-black"
            /* A1：透明源沙箱——无 allow-same-origin，游戏内 parent.localStorage/document 不可达 */
            sandbox="allow-scripts allow-pointer-lock"
            allow="fullscreen; gamepad"
          />
        )}

        {phase === 'loading' && (
          <div className="flex h-full flex-col items-center justify-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#f59e0b] border-t-transparent" />
            <p className="text-sm text-[#9ca3af]">正在签发游玩门票...</p>
          </div>
        )}

        {phase === 'denied' && (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="text-4xl">🚫</div>
            <p className="text-base font-semibold text-[#f9fafb]">已被禁止游玩</p>
            {punishment ? (
              <div className="w-full max-w-sm space-y-2 rounded-xl border border-[#23272f] bg-[#181b22] p-4 text-left">
                <p className="text-sm">
                  <span className="text-[#9ca3af]">处罚类型：</span>
                  <span className="text-[#f9fafb]">{punishment.typeText}（{punishment.featureText}）</span>
                </p>
                <p className="text-sm">
                  <span className="text-[#9ca3af]">处罚原因：</span>
                  <span className="text-[#f9fafb]">{punishment.reason}</span>
                </p>
                <p className="text-sm">
                  <span className="text-[#9ca3af]">剩余时间：</span>
                  <span className="text-[#f59e0b]">{punishment.remainingText || '—'}</span>
                </p>
              </div>
            ) : (
              <p className="max-w-sm text-sm text-[#9ca3af]">{errMsg || '你的账号暂时无法使用游戏功能'}</p>
            )}
            <div className="flex items-center gap-3">
              <a
                href="/aegis"
                className="rounded-lg border border-[#23272f] px-5 py-2.5 text-sm text-[#e5e7eb] hover:bg-[#23272f] transition-colors"
              >
                前往安全中心申诉
              </a>
              <button
                onClick={reloadGame}
                className="rounded-lg bg-[#f59e0b] px-5 py-2.5 text-sm font-semibold text-[#0f1117] hover:bg-[#fbbf24] active:scale-95 transition-all"
              >
                重新检测
              </button>
            </div>
          </div>
        )}

        {phase === 'failed' && (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="text-4xl">🧩</div>
            <p className="text-base font-semibold text-[#f9fafb]">游戏加载失败</p>
            <p className="max-w-sm text-sm text-[#9ca3af]">{errMsg || '游戏包未能正常启动，请稍后重试'}</p>
            <button
              onClick={reloadGame}
              className="rounded-lg bg-[#f59e0b] px-5 py-2.5 text-sm font-semibold text-[#0f1117] hover:bg-[#fbbf24] active:scale-95 transition-all"
            >
              重新加载
            </button>
          </div>
        )}

        {(phase === 'error' || phase === 'expired') && (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="text-4xl">{phase === 'expired' ? '⏳' : '⚠️'}</div>
            <p className="text-base font-semibold text-[#f9fafb]">{phase === 'expired' ? '游玩门票已过期' : '出错了'}</p>
            <p className="max-w-sm text-sm text-[#9ca3af]">{errMsg || (phase === 'expired' ? '门票有效期为 10 分钟，请重新获取后继续。' : '')}</p>
            <button
              onClick={reloadGame}
              className="rounded-lg bg-[#f59e0b] px-5 py-2.5 text-sm font-semibold text-[#0f1117] hover:bg-[#fbbf24] active:scale-95 transition-all"
            >
              {phase === 'expired' ? '重新获取门票' : '重试'}
            </button>
          </div>
        )}
      </div>

      {/* 烬火社区·成绩分享弹窗 */}
      {shareDraft && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#23272f] bg-[#181b22] p-5 shadow-2xl">
            <h3 className="text-base font-bold text-[#f9fafb]">分享成绩到烬火社区</h3>
            <p className="mt-1 text-xs text-[#9ca3af]">将作为「资源分享」分类的帖子发布，公开可见</p>
            <div className="mt-4 rounded-xl border border-[#23272f] bg-[#0f1117] p-4 text-center">
              <p className="text-3xl font-black text-[#f59e0b]">{shareDraft.score} m</p>
              <p className="mt-1 text-xs text-[#9ca3af]">{gameName || '寂零快跑'} · {shareDraft.mode}模式</p>
            </div>
            {shareMsg && <p className="mt-3 text-xs text-red-400">{shareMsg}</p>}
            <div className="mt-4 flex items-center justify-end gap-3">
              <button
                onClick={() => {
                  setShareDraft(null);
                  postToGame({ type: 'jinhuo:share:fail', reqId: shareReqIdRef.current, message: '已取消分享' });
                }}
                className="rounded-lg border border-[#23272f] px-4 py-2 text-sm text-[#e5e7eb] hover:bg-[#23272f] transition-colors"
              >
                取消
              </button>
              <button
                disabled={sharePosting}
                onClick={() => {
                  if (sharePosting) return;
                  setSharePosting(true);
                  setShareMsg('');
                  void (async () => {
                    try {
                      const title = `我在${gameName || '寂零快跑'}跑了 ${shareDraft.score} 米！`;
                      const content = `【${gameName || '寂零快跑'}】${shareDraft.mode}模式跑了 ${shareDraft.score} 米，来挑战我吧！\n\n（本帖由游戏内「分享成绩」一键发布）`;
                      const res = await fetch('/api/posts', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
                        body: JSON.stringify({ title, content, categoryId: 3 }),
                      });
                      const json = await res.json().catch(() => ({}));
                      if (res.ok && (json?.success || json?.id || json?.data)) {
                        setShareDraft(null);
                        postToGame({ type: 'jinhuo:share:ok', reqId: shareReqIdRef.current, data: { score: shareDraft.score } });
                        postToGame({ type: 'jinhuo:toast', message: '成绩已发布到社区 ✓' });
                      } else {
                        setShareMsg(String(json?.error || '发布失败，请稍后重试'));
                        postToGame({ type: 'jinhuo:share:fail', reqId: shareReqIdRef.current, message: String(json?.error || '发布失败') });
                      }
                    } catch {
                      setShareMsg('网络异常，发布失败');
                    } finally {
                      setSharePosting(false);
                    }
                  })();
                }}
                className="rounded-lg bg-[#f59e0b] px-5 py-2 text-sm font-semibold text-[#0f1117] hover:bg-[#fbbf24] active:scale-95 transition-all disabled:opacity-60"
              >
                {sharePosting ? '发布中…' : '发布'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
