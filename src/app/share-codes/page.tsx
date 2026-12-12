'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { useIsDesktop } from '@/hooks/use-device';
import { ShareIcon, CoinIcon, FileTextIcon, CopyIcon, CheckIcon, XIcon, PlusIcon, MegaphoneIcon, GiftIcon, CodeIcon } from '@/components/icons';

type TabType = 'create' | 'my-codes' | 'redeem';
type CodeType = 'payment' | 'post_share' | 'announcement_share' | 'special_content' | 'red_packet';

interface ShareCode {
  id: number;
  code: string;
  type: string;
  fire_coins_amount: number;
  contribution_points_amount: number;
  max_uses: number;
  current_uses: number;
  status: string;
  description: string;
  created_at: string;
  redemption_count: number;
}

interface PostOption { id: number; title: string; }
interface AnnouncementOption { id: number; title: string; }

export default function ShareCodesPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<TabType>('create');
  const [loading, setLoading] = useState(true);

  // 创建口令
  const [codeType, setCodeType] = useState<CodeType>('payment');
  const [fireCoinsAmount, setFireCoinsAmount] = useState('');
  const [contributionPointsAmount, setContributionPointsAmount] = useState('');
  const [maxUses, setMaxUses] = useState('1');
  const [description, setDescription] = useState('');
  const [expiresInHours, setExpiresInHours] = useState('24');
  const [creating, setCreating] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // 帖子/公告选择
  const [targetId, setTargetId] = useState('');
  const [posts, setPosts] = useState<PostOption[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementOption[]>([]);

  // 特殊内容
  const [contentTab, setContentTab] = useState<'html' | 'markdown' | 'text'>('html');
  const [contentHtml, setContentHtml] = useState('');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [contentText, setContentText] = useState('');
  const htmlRef = useRef<HTMLTextAreaElement>(null);
  const markdownRef = useRef<HTMLTextAreaElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // 红包
  const [redPacketTotal, setRedPacketTotal] = useState('');
  const [redPacketCount, setRedPacketCount] = useState('');
  const [redPacketCurrency, setRedPacketCurrency] = useState<'fire_coins' | 'contribution_points'>('fire_coins');

  // 为他人创建
  const [forUserId, setForUserId] = useState('');

  // 我的口令
  const [myCodes, setMyCodes] = useState<ShareCode[]>([]);
  const [loadingCodes, setLoadingCodes] = useState(false);

  // 兑换口令
  const [redeemCode, setRedeemCode] = useState('');
  const [redeemInfo, setRedeemInfo] = useState<any>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemResult, setRedeemResult] = useState<string | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
    setLoading(false);
  }, [router]);

  useEffect(() => {
    if (user) {
      loadPosts();
      loadAnnouncements();
    }
  }, [user]);

  const loadPosts = async () => {
    try {
      const res = await fetch(`/api/user/posts/${user.id}`);
      const data = await res.json();
      if (data.success) setPosts(data.posts?.map((p: any) => ({ id: p.id, title: p.title })) || []);
    } catch (e) { console.error(e); }
  };

  const loadAnnouncements = async () => {
    try {
      const res = await fetch('/api/announcements?limit=50');
      const data = await res.json();
      if (data.success) setAnnouncements(data.announcements?.map((a: any) => ({ id: a.id, title: a.title })) || []);
    } catch (e) { console.error(e); }
  };

  const loadMyCodes = async () => {
    if (!user) return;
    setLoadingCodes(true);
    try {
      const res = await fetch('/api/share-codes', {
        headers: { Authorization: `Bearer ${user.id}` },
      });
      const data = await res.json();
      if (data.success) setMyCodes(data.codes || []);
    } catch (e) { console.error(e); }
    setLoadingCodes(false);
  };

  const handleCreate = async () => {
    if (!user) return;
    setCreating(true);
    try {
      const body: any = {
        type: codeType,
        maxUses: parseInt(maxUses) || 1,
        description,
        expiresInHours: parseInt(expiresInHours) || 24,
      };

      if (codeType === 'payment') {
        body.fireCoinsAmount = parseInt(fireCoinsAmount) || 0;
        body.contributionPointsAmount = parseInt(contributionPointsAmount) || 0;
        if (!body.fireCoinsAmount && !body.contributionPointsAmount) {
          alert('请至少设置一种收款金额');
          setCreating(false);
          return;
        }
      } else if (codeType === 'post_share') {
        body.targetType = 'post';
        body.targetId = parseInt(targetId);
        if (!body.targetId) { alert('请选择要分享的帖子'); setCreating(false); return; }
      } else if (codeType === 'announcement_share') {
        body.targetType = 'announcement';
        body.targetId = parseInt(targetId);
        if (!body.targetId) { alert('请选择要分享的公告'); setCreating(false); return; }
      } else if (codeType === 'special_content') {
        // 从 ref 读取最新值
        const htmlVal = htmlRef.current?.value || contentHtml;
        const mdVal = markdownRef.current?.value || contentMarkdown;
        const txtVal = textRef.current?.value || contentText;
        body.contentHtml = htmlVal;
        body.contentMarkdown = mdVal;
        body.contentText = txtVal;
        if (!htmlVal && !mdVal && !txtVal) {
          alert('请至少填写一种内容');
          setCreating(false);
          return;
        }
        if (forUserId) body.forUserId = parseInt(forUserId);
      } else if (codeType === 'red_packet') {
        body.redPacketTotal = parseInt(redPacketTotal) || 0;
        body.redPacketCount = parseInt(redPacketCount) || 0;
        if (redPacketCurrency === 'fire_coins') {
          body.fireCoinsAmount = 1;
        } else {
          body.contributionPointsAmount = 1;
        }
        if (!body.redPacketTotal || !body.redPacketCount) {
          alert('请设置红包金额和数量');
          setCreating(false);
          return;
        }
      }

      const res = await fetch('/api/share-codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.id}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        setCreatedCode(data.code);
      } else {
        alert(data.error || '创建失败');
      }
    } catch (e) {
      alert('创建失败');
    }
    setCreating(false);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleQueryCode = async () => {
    if (!user || !redeemCode.trim()) return;
    setRedeeming(true);
    setRedeemResult(null);
    try {
      const res = await fetch('/api/share-codes/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.id}`,
        },
        body: JSON.stringify({ code: redeemCode.trim().toUpperCase(), action: 'query' }),
      });
      const data = await res.json();
      if (data.success) {
        setRedeemInfo(data.shareCode);
      } else {
        setRedeemResult(data.error || '查询失败');
        setRedeemInfo(null);
      }
    } catch (e) {
      setRedeemResult('查询失败');
    }
    setRedeeming(false);
  };

  const handleRedeem = async () => {
    if (!user || !redeemCode.trim()) return;
    setRedeeming(true);
    try {
      const res = await fetch('/api/share-codes/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.id}`,
        },
        body: JSON.stringify({ code: redeemCode.trim().toUpperCase(), action: 'redeem' }),
      });
      const data = await res.json();
      if (data.success) {
        setRedeemResult(data.message);
        setRedeemInfo(null);
        if (data.targetInfo) {
          if (data.targetInfo.type === 'post') {
            setTimeout(() => router.push(`/posts/${data.targetInfo.id}`), 1500);
          } else if (data.targetInfo.type === 'announcement') {
            setTimeout(() => router.push(`/announcements/${data.targetInfo.id}`), 1500);
          }
        }
      } else {
        setRedeemResult(data.error || '兑换失败');
      }
    } catch (e) {
      setRedeemResult('兑换失败');
    }
    setRedeeming(false);
  };

  const handleDeleteCode = async (codeId: number) => {
    if (!user || !confirm('确定要取消此口令吗？')) return;
    try {
      await fetch(`/api/share-codes?id=${codeId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.id}` },
      });
      setMyCodes(myCodes.filter(c => c.id !== codeId));
    } catch (e) { console.error(e); }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
      </div>
    );
  }

  const isAdmin = user?.role === 'admin';

  const tabs = [
    { id: 'create' as TabType, label: '创建口令', icon: <PlusIcon size={16} /> },
    { id: 'my-codes' as TabType, label: '我的口令', icon: <ShareIcon size={16} /> },
    { id: 'redeem' as TabType, label: '使用口令', icon: <CheckIcon size={16} /> },
  ];

  // 口令类型选项
  const codeTypeOptions = [
    { type: 'payment' as CodeType, label: '收付款', icon: <CoinIcon size={18} /> },
    { type: 'post_share' as CodeType, label: '分享帖子', icon: <FileTextIcon size={18} /> },
    { type: 'announcement_share' as CodeType, label: '分享公告', icon: <MegaphoneIcon size={18} /> },
    { type: 'special_content' as CodeType, label: '特殊内容', icon: <CodeIcon size={18} /> },
  ];

  // 管理员可以创建红包
  if (isAdmin) {
    codeTypeOptions.push({ type: 'red_packet' as CodeType, label: '红包口令', icon: <GiftIcon size={18} /> });
  }

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'payment': return '收付款';
      case 'post_share': return '分享帖子';
      case 'announcement_share': return '分享公告';
      case 'special_content': return '特殊内容';
      case 'red_packet': return '红包口令';
      default: return '未知';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'payment': return 'bg-amber-500/20 text-amber-400';
      case 'post_share': return 'bg-blue-500/20 text-blue-400';
      case 'announcement_share': return 'bg-green-500/20 text-green-400';
      case 'special_content': return 'bg-purple-500/20 text-purple-400';
      case 'red_packet': return 'bg-red-500/20 text-red-400';
      default: return 'bg-gray-500/20 text-gray-400';
    }
  };

  return (
    <ResponsiveLayout user={user} title="分享口令" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部 */}
      <div className="lg-topbar sticky top-0 z-40">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <h1 className="text-lg font-bold text-[#f9fafb] mb-3">分享口令</h1>
          <div className="flex gap-1 bg-[#0f1117] rounded-lg p-1">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'my-codes') loadMyCodes();
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-amber-500 text-[#0f1117]'
                    : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-4">
        {/* 创建口令 */}
        {activeTab === 'create' && (
          <div className="space-y-4">
            {createdCode ? (
              <div className="lg-card rounded-xl p-6 text-center">
                <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckIcon size={24} className="text-green-400" />
                </div>
                <h3 className="text-lg font-bold text-[#f9fafb] mb-2">口令创建成功</h3>
                <div className="lg-soft rounded-lg p-4 mb-4">
                  <p className="text-2xl font-mono font-bold text-amber-400 tracking-widest">{createdCode}</p>
                </div>
                <p className="text-xs text-[#6b7280] mb-4">复制口令分享给其他人，打开烬火社区即可使用</p>
                <div className="flex gap-3">
                  <button
                    onClick={() => handleCopy(createdCode)}
                    className="lg-accent flex-1 py-2.5 text-[#0f1117] font-medium text-sm flex items-center justify-center gap-2"
                  >
                    {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
                    {copied ? '已复制' : '复制口令'}
                  </button>
                  <button
                    onClick={() => { setCreatedCode(null); setDescription(''); setFireCoinsAmount(''); setContributionPointsAmount(''); setTargetId(''); setContentHtml(''); setContentMarkdown(''); setContentText(''); setRedPacketTotal(''); setRedPacketCount(''); }}
                    className="flex-1 py-2.5 bg-[#23272f] text-[#e5e7eb] rounded-lg font-medium text-sm hover:bg-[#2d323c] transition-colors"
                  >
                    继续创建
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* 口令类型选择 */}
                <div className="lg-card rounded-xl p-4">
                  <h3 className="text-sm font-medium text-[#9ca3af] mb-3">口令类型</h3>
                  <div className={`grid gap-2 ${codeTypeOptions.length > 4 ? 'grid-cols-3' : 'grid-cols-3'}`}>
                    {codeTypeOptions.map(item => (
                      <button
                        key={item.type}
                        onClick={() => { setCodeType(item.type); setTargetId(''); }}
                        className={`flex flex-col items-center gap-1.5 py-3 rounded-lg border transition-colors ${
                          codeType === item.type
                            ? 'border-amber-500 bg-amber-500/10 text-amber-400'
                            : 'border-[#23272f] text-[#9ca3af] hover:border-[#2d323c]'
                        }`}
                      >
                        {item.icon}
                        <span className="text-xs font-medium">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 收付款设置 */}
                {codeType === 'payment' && (
                  <div className="lg-card rounded-xl p-4 space-y-4">
                    <h3 className="text-sm font-medium text-[#9ca3af]">收款金额</h3>
                    <div>
                      <label className="block text-xs text-[#6b7280] mb-1.5">火币 (可选)</label>
                      <div className="relative">
                        <input type="number" value={fireCoinsAmount} onChange={(e) => setFireCoinsAmount(e.target.value)} placeholder="0" min="0" className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280]" />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6b7280]">火币</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#6b7280] mb-1.5">贡献点 (可选)</label>
                      <div className="relative">
                        <input type="number" value={contributionPointsAmount} onChange={(e) => setContributionPointsAmount(e.target.value)} placeholder="0" min="0" className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280]" />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6b7280]">贡献点</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-[#6b7280]">付款方需支付火币手续费（等额），贡献点无手续费。两种货币可同时设置。</p>
                  </div>
                )}

                {/* 分享帖子 */}
                {codeType === 'post_share' && (
                  <div className="lg-card rounded-xl p-4">
                    <h3 className="text-sm font-medium text-[#9ca3af] mb-3">选择帖子</h3>
                    <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb]">
                      <option value="">请选择帖子</option>
                      {posts.map(p => (<option key={p.id} value={p.id}>{p.title}</option>))}
                    </select>
                  </div>
                )}

                {/* 分享公告 */}
                {codeType === 'announcement_share' && (
                  <div className="lg-card rounded-xl p-4">
                    <h3 className="text-sm font-medium text-[#9ca3af] mb-3">选择公告</h3>
                    <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb]">
                      <option value="">请选择公告</option>
                      {announcements.map(a => (<option key={a.id} value={a.id}>{a.title}</option>))}
                    </select>
                  </div>
                )}

                {/* 特殊内容 */}
                {codeType === 'special_content' && (
                  <div className="lg-card rounded-xl p-4 space-y-4">
                    <h3 className="text-sm font-medium text-[#9ca3af]">内容编辑</h3>
                    <div className="flex gap-1 bg-[#0f1117] rounded-lg p-1">
                      {(['html', 'markdown', 'text'] as const).map(tab => (
                        <button
                          key={tab}
                          onClick={() => setContentTab(tab)}
                          className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${
                            contentTab === tab ? 'bg-amber-500 text-[#0f1117]' : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                          }`}
                        >
                          {tab === 'html' ? 'HTML' : tab === 'markdown' ? 'Markdown' : '纯文本'}
                        </button>
                      ))}
                    </div>
                    {contentTab === 'html' && (
                      <textarea ref={htmlRef} defaultValue={contentHtml} onBlur={(e) => setContentHtml(e.target.value)} placeholder="<h1>标题</h1>&#10;<p>支持 HTML 格式，可以包含图片、链接等</p>&#10;<img src='https://...' alt='图片' />" rows={12} spellCheck={false} autoComplete="off" className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280] font-mono resize-y min-h-[200px]" />
                    )}
                    {contentTab === 'markdown' && (
                      <textarea ref={markdownRef} defaultValue={contentMarkdown} onBlur={(e) => setContentMarkdown(e.target.value)} placeholder="# 标题&#10;&#10;支持 Markdown 格式&#10;&#10;- 列表项 1&#10;- 列表项 2&#10;&#10;![图片](https://...)" rows={12} spellCheck={false} autoComplete="off" className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280] font-mono resize-y min-h-[200px]" />
                    )}
                    {contentTab === 'text' && (
                      <textarea ref={textRef} defaultValue={contentText} onBlur={(e) => setContentText(e.target.value)} placeholder="纯文本内容，不支持格式化" rows={8} className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280]" />
                    )}
                    {isAdmin && (
                      <div>
                        <label className="block text-xs text-[#6b7280] mb-1.5">为他人创建 (可选，填写用户ID)</label>
                        <input type="number" value={forUserId} onChange={(e) => setForUserId(e.target.value)} placeholder="留空则为自己创建" className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280]" />
                      </div>
                    )}
                  </div>
                )}

                {/* 红包口令 */}
                {codeType === 'red_packet' && isAdmin && (
                  <div className="lg-card rounded-xl p-4 space-y-4">
                    <h3 className="text-sm font-medium text-[#9ca3af]">红包设置</h3>
                    <div>
                      <label className="block text-xs text-[#6b7280] mb-1.5">货币类型</label>
                      <div className="flex gap-2">
                        <button onClick={() => setRedPacketCurrency('fire_coins')} className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${redPacketCurrency === 'fire_coins' ? 'bg-amber-500 text-[#0f1117]' : 'bg-[#23272f] text-[#9ca3af]'}`}>火币</button>
                        <button onClick={() => setRedPacketCurrency('contribution_points')} className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${redPacketCurrency === 'contribution_points' ? 'bg-amber-500 text-[#0f1117]' : 'bg-[#23272f] text-[#9ca3af]'}`}>贡献点</button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#6b7280] mb-1.5">总金额</label>
                      <input type="number" value={redPacketTotal} onChange={(e) => setRedPacketTotal(e.target.value)} placeholder="100" min="1" className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280]" />
                    </div>
                    <div>
                      <label className="block text-xs text-[#6b7280] mb-1.5">红包个数</label>
                      <input type="number" value={redPacketCount} onChange={(e) => setRedPacketCount(e.target.value)} placeholder="10" min="1" className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280]" />
                    </div>
                    <p className="text-[10px] text-[#6b7280]">红包金额随机分配，类似微信红包。创建后会从您的账户扣除总金额。</p>
                  </div>
                )}

                {/* 通用设置 */}
                {codeType !== 'red_packet' && (
                  <div className="lg-card rounded-xl p-4 space-y-4">
                    <h3 className="text-sm font-medium text-[#9ca3af]">通用设置</h3>
                    <div>
                      <label className="block text-xs text-[#6b7280] mb-1.5">描述 (可选)</label>
                      <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="给口令添加描述..." maxLength={200} className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280]" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#6b7280] mb-1.5">最大使用次数</label>
                        <input type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} min="1" max="9999" className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb]" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#6b7280] mb-1.5">有效期 (小时)</label>
                        <select value={expiresInHours} onChange={(e) => setExpiresInHours(e.target.value)} className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb]">
                          <option value="1">1 小时</option>
                          <option value="6">6 小时</option>
                          <option value="24">24 小时</option>
                          <option value="72">3 天</option>
                          <option value="168">7 天</option>
                          <option value="720">30 天</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                <button onClick={handleCreate} disabled={creating} className="w-full py-3 bg-amber-500 text-[#0f1117] rounded-lg font-medium text-sm hover:bg-amber-600 transition-colors disabled:opacity-50">
                  {creating ? '创建中...' : '生成口令'}
                </button>
              </>
            )}
          </div>
        )}

        {/* 我的口令 */}
        {activeTab === 'my-codes' && (
          <div className="space-y-3">
            {loadingCodes ? (
              <div className="flex justify-center py-12">
                <div className="w-6 h-6 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
              </div>
            ) : myCodes.length === 0 ? (
              <div className="text-center py-12">
                <ShareIcon size={40} className="text-[#2d323c] mx-auto mb-3" />
                <p className="text-sm text-[#6b7280]">还没有创建过口令</p>
              </div>
            ) : (
              myCodes.map(code => (
                <div key={code.id} className="lg-card rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${getTypeColor(code.type)}`}>
                        {getTypeLabel(code.type)}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] ${code.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                        {code.status === 'active' ? '有效' : '已取消'}
                      </span>
                    </div>
                    {code.status === 'active' && (
                      <button onClick={() => handleDeleteCode(code.id)} className="p-1 text-[#6b7280] hover:text-red-400 transition-colors">
                        <XIcon size={16} />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-lg font-mono font-bold text-amber-400 tracking-widest">{code.code}</span>
                    <button onClick={() => handleCopy(code.code)} className="p-1 text-[#6b7280] hover:text-amber-400 transition-colors">
                      <CopyIcon size={14} />
                    </button>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-[#6b7280]">
                    {code.fire_coins_amount > 0 && <span>{code.fire_coins_amount} 火币</span>}
                    {code.contribution_points_amount > 0 && <span>{code.contribution_points_amount} 贡献点</span>}
                    <span>已用 {code.current_uses}/{code.max_uses}</span>
                  </div>
                  {code.description && (<p className="text-xs text-[#9ca3af] mt-2">{code.description}</p>)}
                </div>
              ))
            )}
          </div>
        )}

        {/* 使用口令 */}
        {activeTab === 'redeem' && (
          <div className="space-y-4">
            <div className="lg-card rounded-xl p-4">
              <h3 className="text-sm font-medium text-[#9ca3af] mb-3">输入口令</h3>
              <div className="flex gap-2">
                <input type="text" value={redeemCode} onChange={(e) => setRedeemCode(e.target.value.toUpperCase().slice(0, 7))} placeholder="输入 7 位口令" maxLength={7} className="flex-1 px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 text-sm text-[#f9fafb] placeholder:text-[#6b7280] font-mono tracking-widest text-center uppercase" />
                <button onClick={handleQueryCode} disabled={redeeming || redeemCode.length !== 7} className="px-4 py-3 bg-[#23272f] text-[#e5e7eb] rounded-lg text-sm font-medium hover:bg-[#2d323c] transition-colors disabled:opacity-50">
                  查询
                </button>
              </div>
            </div>

            {redeemResult && (
              <div className={`rounded-xl border p-4 ${redeemResult.includes('成功') || redeemResult.includes('恭喜') ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                <p className={`text-sm ${redeemResult.includes('成功') || redeemResult.includes('恭喜') ? 'text-green-400' : 'text-red-400'}`}>{redeemResult}</p>
              </div>
            )}

            {redeemInfo && (
              <div className="lg-card rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${getTypeColor(redeemInfo.type)}`}>
                    {redeemInfo.typeLabel}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {redeemInfo.creator_avatar && (<img src={redeemInfo.creator_avatar} alt="" className="w-6 h-6 rounded-full" />)}
                  <span className="text-sm text-[#e5e7eb]">{redeemInfo.creator_username || '匿名用户'}</span>
                </div>

                {redeemInfo.description && (<p className="text-xs text-[#9ca3af]">{redeemInfo.description}</p>)}

                {redeemInfo.typeDescription && (
                  <p className="text-xs text-[#e5e7eb] lg-soft rounded-lg p-3">{redeemInfo.typeDescription}</p>
                )}

                {redeemInfo.type === 'payment' && (
                  <div className="lg-soft rounded-lg p-3 space-y-1">
                    {redeemInfo.fire_coins_amount > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-[#9ca3af]">火币</span>
                        <span className="text-amber-400 font-medium">{redeemInfo.fire_coins_amount}</span>
                      </div>
                    )}
                    {redeemInfo.contribution_points_amount > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-[#9ca3af]">贡献点</span>
                        <span className="text-amber-400 font-medium">{redeemInfo.contribution_points_amount}</span>
                      </div>
                    )}
                  </div>
                )}

                {redeemInfo.alreadyRedeemed && redeemInfo.type !== 'special_content' ? (
                  <div className="text-center text-xs text-[#6b7280] py-2">您已经使用过此口令</div>
                ) : redeemInfo.isOwnCode && redeemInfo.type !== 'special_content' ? (
                  <div className="text-center text-xs text-[#6b7280] py-2">不能使用自己创建的口令</div>
                ) : (
                  <button onClick={handleRedeem} disabled={redeeming} className="w-full py-2.5 bg-amber-500 text-[#0f1117] rounded-lg font-medium text-sm hover:bg-amber-600 transition-colors disabled:opacity-50">
                    {redeeming ? '处理中...' :
                      redeemInfo.type === 'payment' ? '确认付款' :
                      redeemInfo.type === 'red_packet' ? '领取红包' :
                      redeemInfo.type === 'special_content' ? '查看内容' :
                      '确认使用'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {!isDesktop && <BottomNavigation />}
    </div>
    </ResponsiveLayout>
  );
}
