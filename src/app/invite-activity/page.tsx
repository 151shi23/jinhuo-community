'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { BackIcon, LoadingIcon } from '@/components/ui-icons';
import NewYearDecoration from '@/components/newyear-decoration';
import NewYearFallingPetals from '@/components/newyear-falling-petals';
import ActivityButton from '@/components/activity-button';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface LotteryInfo {
  invitationCode: string | null;
  lotteryTimes: number;
  inviteCount: number;
}

interface LotteryRecord {
  prize: string;
  prizeAmount: number;
  createdAt: string;
}

export default function InviteActivityPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<number | null>(null);
  const [lotteryInfo, setLotteryInfo] = useState<LotteryInfo>({
    invitationCode: null,
    lotteryTimes: 0,
    inviteCount: 0,
  });
  const [lotteryRecords, setLotteryRecords] = useState<LotteryRecord[]>([]);
  const [bindCode, setBindCode] = useState('');
  const [autoFilled, setAutoFilled] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawResult, setDrawResult] = useState<{ prize: string; amount: number } | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [themeConfig, setThemeConfig] = useState({ isActive: false, colors: { primary: '#3B82F6', accent: '#8B5CF6', background: '#F9FAFB' } });
  const [origin, setOrigin] = useState('');

  // 在客户端初始化主题配置和获取 origin
  useEffect(() => {
    setThemeConfig(getNewYearThemeConfig());
    setOrigin(window.location.origin);
  }, []);

  // 抽奖动画状态
  const [animatingPrize, setAnimatingPrize] = useState('');
  const [animationStep, setAnimationStep] = useState(0);
  const animationRef = useRef<NodeJS.Timeout | null>(null);

  // 奖品列表用于动画
  const prizeOptions = [
    '🎁 1贡献点',
    '🎁 2贡献点',
    '🎁 5贡献点',
    '🎁 50贡献点',
    '🎁 999贡献点',
    '😊 谢谢参与',
  ];

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      setUserId(user.id);
      fetchLotteryInfo(user.id);
      fetchLotteryRecords(user.id);
    }
    setThemeConfig(getNewYearThemeConfig());
    setLoading(false);
  }, []);

  // 检查URL中的邀请码参数
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const inviteCode = urlParams.get('code');
    if (inviteCode) {
      setBindCode(inviteCode);
      setAutoFilled(true);
      // 移除URL参数，避免重复触发
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // 清理动画定时器
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        clearTimeout(animationRef.current);
      }
    };
  }, []);

  const fetchLotteryInfo = async (id: number) => {
    try {
      const response = await fetch(`/api/invitation-code?userId=${id}`);
      if (response.ok) {
        const data = await response.json();
        setLotteryInfo({
          invitationCode: data.code || null,
          lotteryTimes: data.lotteryTimes || 0,
          inviteCount: data.inviteCount || 0,
        });
      }
    } catch (error) {
      console.error('获取抽奖信息失败:', error);
    }
  };

  const fetchLotteryRecords = async (id: number) => {
    try {
      const response = await fetch(`/api/lottery?userId=${id}&limit=10`);
      if (response.ok) {
        const data = await response.json();
        setLotteryRecords(data.records);
      }
    } catch (error) {
      console.error('获取抽奖记录失败:', error);
    }
  };

  const handleBindCode = async (e?: React.FormEvent) => {
    e?.preventDefault();

    // 获取实际的输入值，避免状态同步延迟问题
    const inputElement = document.querySelector('input[placeholder="请输入邀请码"]') as HTMLInputElement;
    const actualValue = inputElement?.value?.trim() || bindCode.trim();

    if (!userId || !actualValue) {
      alert('请输入邀请码');
      return;
    }

    try {
      const response = await fetch('/api/bind-invitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, code: actualValue }),
      });

      const data = await response.json();

      if (response.ok) {
        alert('绑定成功！您已获得抽奖次数！');
        setBindCode('');
        fetchLotteryInfo(userId);
      } else {
        alert(data.error || '绑定失败');
      }
    } catch (error) {
      alert('绑定失败，请重试');
    }
  };

  const handleDraw = async () => {
    if (!userId || lotteryInfo.lotteryTimes <= 0) {
      alert('抽奖次数不足');
      return;
    }

    setIsDrawing(true);
    setDrawResult(null);
    setAnimationStep(0);

    // 启动抽奖动画
    startAnimation();

    try {
      const response = await fetch('/api/lottery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });

      const data = await response.json();

      if (response.ok) {
        setDrawResult({ prize: data.prize, amount: data.prizeAmount });

        // 停止动画并显示结果
        stopAnimation(data.prize, () => {
          setLotteryInfo(prev => ({
            ...prev,
            lotteryTimes: data.remainingTimes,
          }));
          fetchLotteryRecords(userId);
          setShowResult(true);
        });
      } else {
        stopAnimation('', () => {
          alert(data.error || '抽奖失败');
        });
      }
    } catch (error) {
      stopAnimation('', () => {
        alert('抽奖失败，请重试');
      });
    } finally {
      setIsDrawing(false);
    }
  };

  // 开始抽奖动画
  const startAnimation = () => {
    let step = 0;
    const totalSteps = 20; // 动画总步数

    const animate = () => {
      if (step >= totalSteps) {
        setAnimatingPrize('');
        return;
      }

      // 随机显示奖品
      const randomIndex = Math.floor(Math.random() * prizeOptions.length);
      setAnimatingPrize(prizeOptions[randomIndex]);
      setAnimationStep(step);

      // 动画速度逐渐变慢
      const delay = 100 + step * 15; // 从100ms开始，每步增加15ms

      animationRef.current = setTimeout(() => {
        step++;
        animate();
      }, delay);
    };

    animate();
  };

  // 停止抽奖动画并显示结果
  const stopAnimation = (finalPrize: string, callback: () => void) => {
    if (animationRef.current) {
      clearTimeout(animationRef.current);
      animationRef.current = null;
    }

    setAnimatingPrize('');
    setAnimationStep(0);

    // 延迟一点显示结果，让动画更自然
    setTimeout(() => {
      callback();
    }, 300);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <LoadingIcon className="w-8 h-8 text-purple-500 animate-spin" />
      </div>
    );
  }

  // 根据主题获取样式
  const getBackgroundStyle = () => {
    if (themeConfig.isActive) {
      return 'bg-gradient-to-br from-red-50 via-white to-yellow-50/30';
    }
    return 'bg-gradient-to-br from-purple-50 via-white to-blue-50/30';
  };

  const getCardStyle = () => {
    if (themeConfig.isActive) {
      return 'bg-[#181b22] border-2 border-red-500/20';
    }
    return 'bg-[#181b22] shadow-md';
  };

  const getButtonStyle = (enabled: boolean) => {
    if (themeConfig.isActive) {
      return enabled
        ? 'bg-gradient-to-r from-red-500 to-orange-500 text-white hover:shadow-lg active:scale-95'
        : 'bg-[#2d323c] text-[#6b7280] cursor-not-allowed';
    }
    return enabled
      ? 'bg-gradient-to-r from-yellow-400 to-orange-500 text-white hover:shadow-lg active:scale-95'
      : 'bg-[#2d323c] text-[#6b7280] cursor-not-allowed';
  };

  const getGradientStyle = () => {
    if (themeConfig.isActive) {
      return 'from-red-500 to-orange-500';
    }
    return 'from-purple-500 to-blue-500';
  };

  return (
    <ResponsiveLayout title="邀请活动" showRightPanel={false}>
    <>
      {/* 新春装饰 */}
      {themeConfig.isActive && (
        <>
          <NewYearDecoration type="lantern-left" className="top-20" />
          <NewYearDecoration type="lantern-right" className="top-20" />
          <NewYearDecoration type="firework" className="top-32" />
          <NewYearFallingPetals />
        </>
      )}

      {/* 顶部导航栏 */}
      <div className={`sticky top-0 z-40 ${themeConfig.isActive ? 'lg-topbar !border-b-2 !border-red-500/25' : 'lg-topbar'}`}>
        <div className="max-w-2xl mx-auto px-4">
          <div className="flex items-center justify-between h-12">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb]"
            >
              <BackIcon className="w-5 h-5" />
              <span className="text-sm">返回</span>
            </button>
            <h1 className={`text-base font-semibold ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
              邀请新人领好礼
            </h1>
            <div className="w-16"></div>
          </div>
        </div>
      </div>

      {/* 主要内容 */}
      <div className={`min-h-screen pb-20 lg:pb-0 ${getBackgroundStyle()}`}>
        <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
          {/* 统计卡片 */}
          <div className={`rounded-2xl p-5 text-white bg-gradient-to-r ${getGradientStyle()} shadow-lg`}>
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <div className="text-3xl font-bold mb-1">{lotteryInfo.lotteryTimes}</div>
                <div className="text-xs opacity-90">抽奖次数</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold mb-1">{lotteryInfo.inviteCount}</div>
                <div className="text-xs opacity-90">邀请人数</div>
              </div>
            </div>
          </div>

          {/* 抽奖按钮和动画 */}
          <div className={`${getCardStyle()} rounded-2xl p-5 ${themeConfig.isActive ? '' : 'shadow-md'}`}>
            <h2 className={`text-sm font-semibold mb-3 text-center ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
              {themeConfig.isActive ? '🧧 春运大抽奖' : '幸运抽奖'}
            </h2>

            {/* 动画显示区域 */}
            {isDrawing && animatingPrize && (
              <div className="text-center py-4 mb-3">
                <div className={`inline-block px-6 py-3 rounded-xl ${
                  themeConfig.isActive
                    ? 'bg-gradient-to-r from-red-100 to-orange-100'
                    : 'bg-gradient-to-r from-yellow-100 to-orange-100'
                }`}>
                  <div className={`text-2xl font-bold animate-pulse ${
                    themeConfig.isActive ? 'text-red-400' : 'text-orange-400'
                  }`}>
                    {animatingPrize}
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={handleDraw}
              disabled={lotteryInfo.lotteryTimes <= 0 || isDrawing}
              className={`w-full py-6 rounded-xl font-bold text-xl transition-all relative overflow-hidden ${getButtonStyle(lotteryInfo.lotteryTimes > 0 && !isDrawing)}`}
            >
              {isDrawing ? (
                <div className="flex items-center justify-center gap-2">
                  <LoadingIcon className="w-6 h-6 animate-spin" />
                  <span>抽奖中...</span>
                </div>
              ) : (
                themeConfig.isActive ? '🧧 立即抽奖' : '立即抽奖'
              )}
            </button>

            {/* 抽奖进度条 */}
            {isDrawing && (
              <div className="mt-3">
                <div className="w-full bg-[#2d323c] rounded-full h-2 overflow-hidden">
                  <div
                    className={`bg-gradient-to-r ${getGradientStyle()} h-2 rounded-full transition-all duration-300`}
                    style={{
                      width: `${((animationStep + 1) / 20) * 100}%`,
                      transition: `width ${100 + animationStep * 15}ms linear`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 邀请码卡片 */}
          <div className={`${getCardStyle()} rounded-2xl p-5 ${themeConfig.isActive ? '' : 'shadow-md'}`}>
            <h2 className={`text-sm font-semibold mb-3 ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
              我的邀请码
            </h2>
            {lotteryInfo.invitationCode ? (
              <div className={`flex items-center justify-between p-4 rounded-xl ${
                themeConfig.isActive ? 'bg-red-500/10' : 'bg-[#0f1117]'
              }`}>
                <span className="text-2xl font-bold tracking-wider">
                  {lotteryInfo.invitationCode}
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(lotteryInfo.invitationCode!);
                    alert('已复制');
                  }}
                  className={`px-4 py-2 text-white text-sm rounded-lg hover:opacity-90 active:scale-95 transition-all ${
                    themeConfig.isActive ? 'bg-red-500 hover:bg-red-600' : 'bg-purple-500 hover:bg-purple-600'
                  }`}
                >
                  复制
                </button>
              </div>
            ) : (
              <button
                onClick={async () => {
                  const response = await fetch('/api/invitation-code', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId }),
                  });
                  if (response.ok) {
                    fetchLotteryInfo(userId!);
                  }
                }}
                className={`w-full py-3 text-white text-sm font-semibold rounded-xl active:scale-95 transition-all ${
                  themeConfig.isActive ? 'bg-red-500 hover:bg-red-600' : 'bg-purple-500 hover:bg-purple-600'
                }`}
              >
                生成邀请码
              </button>
            )}

            {/* 邀请链接 */}
            {lotteryInfo.invitationCode && (
              <div className="mt-4">
                <h3 className={`text-xs font-semibold mb-2 ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
                  邀请链接
                </h3>
                <div className={`flex items-center justify-between p-3 rounded-xl ${
                  themeConfig.isActive ? 'bg-red-500/10' : 'bg-[#0f1117]'
                }`}>
                  <span className="text-xs text-[#9ca3af] truncate flex-1">
                    {origin ? `${origin}/invite-activity?code=${lotteryInfo.invitationCode}` : '加载中...'}
                  </span>
                  <button
                    onClick={() => {
                      const link = `${origin}/invite-activity?code=${lotteryInfo.invitationCode}`;
                      navigator.clipboard.writeText(link);
                      alert('邀请链接已复制！分享给好友即可获得抽奖次数');
                    }}
                    className={`ml-2 px-3 py-1.5 text-white text-xs rounded-lg hover:opacity-90 active:scale-95 transition-all ${
                      themeConfig.isActive ? 'bg-red-500 hover:bg-red-600' : 'bg-purple-500 hover:bg-purple-600'
                    }`}
                  >
                    复制链接
                  </button>
                </div>
                <p className={`text-xs mt-2 ${themeConfig.isActive ? 'text-red-400' : 'text-[#9ca3af]'}`}>
                  💡 分享链接给好友，好友注册并绑定后，您可获得抽奖次数
                </p>
              </div>
            )}
          </div>

          {/* 绑定邀请码 */}
          <div className={`${getCardStyle()} rounded-2xl p-5 ${themeConfig.isActive ? '' : 'shadow-md'}`}>
            <h2 className={`text-sm font-semibold mb-3 ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
              绑定邀请码
            </h2>
            <form onSubmit={handleBindCode} className="flex gap-2">
              <input
                type="text"
                value={bindCode}
                onChange={(e) => {
                  const value = e.target.value || '';
                  setBindCode(value.toUpperCase());
                  setAutoFilled(false);
                }}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleBindCode();
                  }
                }}
                placeholder="请输入邀请码"
                className={`flex-1 px-4 py-3 border rounded-lg text-sm focus:outline-none transition-colors ${
                  themeConfig.isActive
                    ? 'border-red-500/25 focus:border-red-500'
                    : 'border-[#2d323c] focus:border-purple-500'
                }`}
                autoComplete="off"
              />
              <button
                type="submit"
                className={`px-5 py-3 text-white text-sm font-semibold rounded-lg hover:opacity-90 active:scale-95 transition-all ${
                  themeConfig.isActive ? 'bg-red-500' : 'bg-purple-500'
                }`}
              >
                绑定
              </button>
            </form>
            {autoFilled && bindCode && (
              <p className={`text-xs mt-2 ${themeConfig.isActive ? 'text-red-400' : 'text-purple-400'}`}>
                ✅ 已自动填充邀请码，点击"绑定"即可获得抽奖次数
              </p>
            )}
            <p className="text-xs text-[#9ca3af] mt-2">每成功邀请一人，双方抽奖次数+1</p>
          </div>

          {/* 里程碑奖励 */}
          <div className={`${getCardStyle()} rounded-2xl p-5 ${themeConfig.isActive ? '' : 'shadow-md'}`}>
            <h2 className={`text-sm font-semibold mb-3 ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
              邀请里程碑
            </h2>
            <div className="grid grid-cols-4 gap-2">
              {[1, 3, 5, 10].map((count) => (
                <div
                  key={count}
                  className={`text-center p-3 rounded-lg border-2 transition-all ${
                    lotteryInfo.inviteCount >= count
                      ? 'border-green-500 bg-green-500/10'
                      : themeConfig.isActive
                      ? 'border-red-500/25 bg-red-500/10'
                      : 'border-[#2d323c] bg-[#0f1117]'
                  }`}
                >
                  <div className="text-xs text-[#9ca3af] mb-1">{count}人</div>
                  <div className={`text-sm font-bold ${
                    lotteryInfo.inviteCount >= count ? 'text-green-400' : 'text-[#6b7280]'
                  }`}>
                    +{count === 1 ? 1 : count === 3 ? 2 : count === 5 ? 4 : 6}次
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 抽奖记录 */}
          <div className={`${getCardStyle()} rounded-2xl p-5 ${themeConfig.isActive ? '' : 'shadow-md'}`}>
            <h2 className={`text-sm font-semibold mb-3 ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
              抽奖记录
            </h2>
            {lotteryRecords.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {lotteryRecords.map((record, index) => (
                  <div
                    key={index}
                    className={`flex items-center justify-between p-3 rounded-lg ${
                      themeConfig.isActive ? 'bg-red-500/10' : 'bg-[#0f1117]'
                    }`}
                  >
                    <span className={`text-sm font-medium ${record.prizeAmount > 0 ? 'text-green-400' : 'text-[#9ca3af]'}`}>
                      {record.prize}
                    </span>
                    <span className="text-xs text-[#6b7280]">
                      {new Date(record.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-[#6b7280] text-sm py-6">暂无记录</div>
            )}
          </div>
        </div>
      </div>

      {/* 抽奖结果弹窗 - 带动画 */}
      {showResult && drawResult && (
        <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 animate-in fade-in duration-300" onClick={() => setShowResult(false)}>
          <div
            className={`bg-[#181b22] rounded-2xl shadow-xl w-full max-w-sm p-6 text-center animate-in zoom-in-95 duration-300 ${
              themeConfig.isActive ? 'border-4 border-red-300' : ''
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 表情动画 */}
            <div className="mb-4">
              <div
                className={`text-5xl inline-block animate-bounce ${
                  drawResult.amount > 0 ? '🎉' : '😊'
                }`}
              />
            </div>

            {/* 标题 */}
            <h3 className={`text-xl font-bold mb-2 ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
              抽奖结果
            </h3>

            {/* 奖品显示 */}
            <div
              className={`text-2xl font-bold mb-4 animate-in slide-in-from-bottom-4 duration-500 ${
                drawResult.amount > 0 ? 'text-red-500' : 'text-[#9ca3af]'
              }`}
            >
              {drawResult.prize}
            </div>

            {/* 中奖额外信息 */}
            {drawResult.amount > 0 && (
              <div className="mb-4 text-sm text-[#9ca3af] animate-in slide-in-from-bottom-4 duration-500 delay-100">
                恭喜您获得 {drawResult.amount} 贡献点！
              </div>
            )}

            {/* 按钮 */}
            <button
              onClick={() => setShowResult(false)}
              className={`w-full py-3 text-white font-semibold rounded-xl hover:opacity-90 active:scale-95 transition-all animate-in slide-in-from-bottom-4 duration-500 delay-200 ${
                themeConfig.isActive ? 'bg-gradient-to-r from-red-500 to-orange-500' : 'bg-purple-500'
              }`}
            >
              确定
            </button>
          </div>
        </div>
      )}

      {/* 活动按钮 */}
      <ActivityButton onClick={() => router.push('/activities')} />
    </>
    </ResponsiveLayout>
  );
}
