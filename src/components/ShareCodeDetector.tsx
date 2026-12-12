'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface ShareCodeInfo {
  id: number;
  code: string;
  type: string;
  typeLabel: string;
  typeDescription: string;
  fire_coins_amount: number;
  contribution_points_amount: number;
  creator_username: string;
  creator_avatar: string;
  description: string;
  alreadyRedeemed: boolean;
  isOwnCode: boolean;
  target_type: string;
  target_id: number;
  red_packet_remaining: number;
  red_packet_count: number;
}

export default function ShareCodeDetector() {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [detectedCode, setDetectedCode] = useState<string | null>(null);
  const [codeInfo, setCodeInfo] = useState<ShareCodeInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [specialContent, setSpecialContent] = useState<{ html: string; markdown: string; text: string } | null>(null);
  const [contentTab, setContentTab] = useState<'html' | 'markdown' | 'text'>('html');

  useEffect(() => {
    // 检测剪贴板中的口令
    const checkClipboard = async () => {
      try {
        const userStr = localStorage.getItem('user');
        if (!userStr) return;

        const text = await navigator.clipboard.readText();
        if (!text) return;

        // 匹配 7 位大写字母+数字组合
        const match = text.match(/^[A-Z0-9]{7}$/);
        if (!match) return;

        const code = match[0];
        
        // 检查是否已经处理过这个口令
        const lastProcessed = localStorage.getItem('last_share_code');
        if (lastProcessed === code) return;

        setDetectedCode(code);
        await queryCode(code);
      } catch (e) {
        // 剪贴板权限被拒绝，静默处理
      }
    };

    // 页面加载后延迟检测
    const timer = setTimeout(checkClipboard, 1000);
    return () => clearTimeout(timer);
  }, []);

  const queryCode = async (code: string) => {
    setLoading(true);
    try {
      const userStr = localStorage.getItem('user');
      const userData = userStr ? JSON.parse(userStr) : null;
      if (!userData) return;

      const res = await fetch('/api/share-codes/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userData.id}`,
        },
        body: JSON.stringify({ code, action: 'query' }),
      });
      const data = await res.json();
      if (data.success) {
        setCodeInfo(data.shareCode);
        setShowModal(true);
      }
    } catch (e) {
      console.error('查询口令失败:', e);
    }
    setLoading(false);
  };

  const handleRedeem = async () => {
    if (!detectedCode || !codeInfo) return;
    setRedeeming(true);
    setResult(null);
    try {
      const userStr = localStorage.getItem('user');
      const userData = userStr ? JSON.parse(userStr) : null;
      if (!userData) return;

      const res = await fetch('/api/share-codes/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userData.id}`,
        },
        body: JSON.stringify({ code: detectedCode, action: 'redeem' }),
      });
      const data = await res.json();
      if (data.success) {
        setResult(data.message);
        localStorage.setItem('last_share_code', detectedCode);

        // 处理跳转
        if (data.targetInfo) {
          setTimeout(() => {
            if (data.targetInfo.type === 'post') {
              router.push(`/posts/${data.targetInfo.id}`);
            } else if (data.targetInfo.type === 'announcement') {
              router.push(`/announcements/${data.targetInfo.id}`);
            }
            setShowModal(false);
          }, 1500);
        }

        // 处理特殊内容
        if (data.type === 'special_content' && data.content) {
          setSpecialContent(data.content);
        }

        // 非跳转类型延迟关闭
        if (!data.targetInfo && data.type !== 'special_content') {
          setTimeout(() => setShowModal(false), 2000);
        }
      } else {
        setResult(data.error || '兑换失败');
      }
    } catch (e) {
      setResult('兑换失败');
    }
    setRedeeming(false);
  };

  const handleClose = () => {
    if (detectedCode) {
      localStorage.setItem('last_share_code', detectedCode);
    }
    setShowModal(false);
    setSpecialContent(null);
  };

  if (!showModal || !codeInfo) return null;

  // 特殊内容展示模式
  if (specialContent) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4" onClick={handleClose}>
        <div className="lg-modal w-full max-w-2xl max-h-[80vh] overflow-hidden" onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between p-4 border-b border-[#23272f]">
            <h3 className="text-sm font-bold text-[#f9fafb]">特殊内容</h3>
            <button onClick={handleClose} className="text-[#6b7280] hover:text-[#f9fafb]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
          {/* 标签页切换 */}
          <div className="flex border-b border-[#23272f]">
            {specialContent.html && (
              <button
                onClick={() => setContentTab('html')}
                className={`px-4 py-2 text-xs font-medium transition-colors ${contentTab === 'html' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-[#6b7280]'}`}
              >
                HTML
              </button>
            )}
            {specialContent.markdown && (
              <button
                onClick={() => setContentTab('markdown')}
                className={`px-4 py-2 text-xs font-medium transition-colors ${contentTab === 'markdown' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-[#6b7280]'}`}
              >
                Markdown
              </button>
            )}
            {specialContent.text && (
              <button
                onClick={() => setContentTab('text')}
                className={`px-4 py-2 text-xs font-medium transition-colors ${contentTab === 'text' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-[#6b7280]'}`}
              >
                纯文本
              </button>
            )}
          </div>
          <div className="p-4 overflow-y-auto max-h-[60vh]">
            {contentTab === 'html' && specialContent.html && (
              <div dangerouslySetInnerHTML={{ __html: specialContent.html }} className="prose prose-invert max-w-none text-sm text-[#e5e7eb]" />
            )}
            {contentTab === 'markdown' && specialContent.markdown && (
              <div className="text-sm text-[#e5e7eb] whitespace-pre-wrap">{specialContent.markdown}</div>
            )}
            {contentTab === 'text' && specialContent.text && (
              <div className="text-sm text-[#e5e7eb] whitespace-pre-wrap">{specialContent.text}</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4" onClick={handleClose}>
      <div className="lg-modal w-full max-w-sm" onClick={e => e.stopPropagation()}>
        {/* 头部 */}
        <div className="p-4 border-b border-[#23272f] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#f9fafb]">检测到分享口令</h3>
          <button onClick={handleClose} className="text-[#6b7280] hover:text-[#f9fafb]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>

        {/* 内容 */}
        <div className="p-4">
          {/* 口令显示 */}
          <div className="lg-soft rounded-lg p-3 mb-4 text-center">
            <p className="text-xl font-mono font-bold text-amber-400 tracking-widest">{detectedCode}</p>
          </div>

          {/* 口令信息 */}
          <div className="space-y-2 mb-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#6b7280]">类型</span>
              <span className="text-xs font-medium text-amber-400">{codeInfo.typeLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#6b7280]">创建者</span>
              <span className="text-xs text-[#e5e7eb]">{codeInfo.creator_username}</span>
            </div>
            {codeInfo.description && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#6b7280]">描述</span>
                <span className="text-xs text-[#e5e7eb]">{codeInfo.description}</span>
              </div>
            )}
            {codeInfo.type === 'payment' && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#6b7280]">需支付</span>
                <span className="text-xs text-[#ef4444]">
                  {codeInfo.fire_coins_amount > 0 ? `${codeInfo.fire_coins_amount} 火币` : ''}
                  {codeInfo.fire_coins_amount > 0 && codeInfo.contribution_points_amount > 0 ? ' + ' : ''}
                  {codeInfo.contribution_points_amount > 0 ? `${codeInfo.contribution_points_amount} 贡献点` : ''}
                </span>
              </div>
            )}
            {codeInfo.type === 'red_packet' && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#6b7280]">剩余红包</span>
                <span className="text-xs text-green-400">{codeInfo.red_packet_remaining}/{codeInfo.red_packet_count}</span>
              </div>
            )}
          </div>

          {/* 结果提示 */}
          {result && (
            <div className={`p-3 rounded-lg mb-4 text-xs text-center ${result.includes('成功') || result.includes('恭喜') ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
              {result}
            </div>
          )}

          {/* 操作按钮 */}
          {!result && (
            <div className="space-y-2">
              {codeInfo.alreadyRedeemed && codeInfo.type !== 'special_content' ? (
                <div className="text-center text-xs text-[#6b7280] py-2">您已经使用过此口令</div>
              ) : codeInfo.isOwnCode && codeInfo.type !== 'special_content' ? (
                <div className="text-center text-xs text-[#6b7280] py-2">不能使用自己创建的口令</div>
              ) : (
                <button
                  onClick={handleRedeem}
                  disabled={redeeming}
                  className="w-full py-2.5 bg-amber-500 text-[#0f1117] rounded-lg font-medium text-sm hover:bg-amber-600 transition-colors disabled:opacity-50"
                >
                  {redeeming ? '处理中...' : 
                    codeInfo.type === 'payment' ? '确认付款' :
                    codeInfo.type === 'red_packet' ? '领取红包' :
                    codeInfo.type === 'special_content' ? '查看内容' :
                    '确认使用'}
                </button>
              )}
              <button
                onClick={handleClose}
                className="w-full py-2.5 bg-[#23272f] text-[#e5e7eb] rounded-lg font-medium text-sm hover:bg-[#2d323c] transition-colors"
              >
                忽略
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
