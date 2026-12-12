'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import LevelBadge from '@/components/level-badge';
import { getLevelByExperience, getLevelProgress, getExperienceToNextLevel, LEVEL_CONFIG, type LevelInfo } from '@/lib/level-system';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  CalendarIcon,
  GiftIcon,
  StarIcon,
  ZapIcon,
  TrophyIcon,
  TargetIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface ExperienceData {
  experience: number;
  hasSignedInToday: boolean;
  consecutiveDays: number;
  totalSignInDays: number;
  lastSignInDate: string | null;
  lastSignInExperience: number;
  lastBonusExperience: number;
  lastBonusReason: string;
}

const LoadingSpinner = ({ size = 20 }: { size?: number }) => (
  <div
    className="border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin"
    style={{ width: size, height: size }}
  />
);

export default function RankPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [experienceData, setExperienceData] = useState<ExperienceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [signInMessage, setSignInMessage] = useState<string | null>(null);
  const [signInHistory, setSignInHistory] = useState<Date[]>([]);
  const [currentLevel, setCurrentLevel] = useState<LevelInfo>(LEVEL_CONFIG[1]);
  const [showPrivilegeInfo, setShowPrivilegeInfo] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const guestMode = localStorage.getItem('guest_mode');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    if (user?.id) {
      loadExperienceData();
      loadSignInHistory();
    }
  }, [user]);

  useEffect(() => {
    if (experienceData) {
      setCurrentLevel(getLevelByExperience(experienceData.experience));
    }
  }, [experienceData]);

  const loadExperienceData = async () => {
    try {
      const response = await fetch('/api/user/sign-in', {
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await response.json();
      if (data.success) setExperienceData(data);
    } catch (error) {
      console.error('加载经验数据失败:', error);
    }
  };

  const loadSignInHistory = () => {
    const history: Date[] = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      history.push(date);
    }
    setSignInHistory(history);
  };

  const handleSignIn = async () => {
    if (experienceData?.hasSignedInToday || signingIn) return;

    setSigningIn(true);
    setSignInMessage(null);

    try {
      const response = await fetch('/api/user/sign-in', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${user.id}` },
      });

      const data = await response.json();

      if (data.success) {
        setSignInMessage(data.message);
        setExperienceData({
          experience: data.currentExperience,
          hasSignedInToday: true,
          consecutiveDays: data.consecutiveDays || 0,
          totalSignInDays: data.totalSignInDays || 0,
          lastSignInDate: data.signDate || new Date().toISOString().split('T')[0],
          lastSignInExperience: data.experienceAdded || 0,
          lastBonusExperience: data.bonusExperience || 0,
          lastBonusReason: data.bonusReason || '',
        });

        const updatedUser = { ...user, experience: data.currentExperience };
        localStorage.setItem('user', JSON.stringify(updatedUser));
        setUser(updatedUser);

        setTimeout(() => setSignInMessage(null), 3000);
      } else {
        setSignInMessage(data.error || '签到失败');
      }
    } catch (error) {
      setSignInMessage('签到失败，请重试');
    } finally {
      setSigningIn(false);
    }
  };

  const isDateSignedIn = (date: Date) => {
    if (!experienceData?.lastSignInDate) return false;
    const lastDate = new Date(experienceData.lastSignInDate);
    return date.toDateString() === lastDate.toDateString();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <LoadingSpinner size={32} />
      </div>
    );
  }

  const progress = experienceData ? getLevelProgress(experienceData.experience) : 0;
  const experienceToNext = experienceData ? getExperienceToNextLevel(experienceData.experience) : 0;

  return (
    <ResponsiveLayout user={user} title="等级排行" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部标题栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-center">
          <h1 className="text-base font-semibold text-[#f9fafb]">等级与签到</h1>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
        {/* 等级卡片 */}
        <div className={`rounded-2xl p-5 border-2 ${currentLevel.borderColor} ${currentLevel.bgColor}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className={`text-2xl font-bold ${currentLevel.color} mb-1`}>{currentLevel.name}</h2>
              <p className="text-sm text-[#9ca3af]">
                当前经验值: <span className="font-semibold">{experienceData?.experience || 0}</span>
              </p>
            </div>
            <LevelBadge points={experienceData?.experience || 0} size="large" />
          </div>

          {/* 经验进度条 */}
          {currentLevel.level < 6 && (
            <div>
              <div className="flex justify-between text-xs text-[#9ca3af] mb-2">
                <span>升级进度</span>
                <span>{experienceToNext > 0 ? `${experienceToNext} 经验升级` : '已满级'}</span>
              </div>
              <div className="w-full bg-[#2d323c] rounded-full h-2 overflow-hidden">
                <div
                  className="h-full bg-gray-900 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-[#9ca3af] mt-1">{Math.floor(progress)}%</p>
            </div>
          )}

          {/* 满级提示 */}
          {currentLevel.level >= 6 && (
            <div className="text-center py-2">
              <span className="inline-flex items-center px-3 py-1.5 bg-yellow-500/15 text-yellow-300 rounded-full text-xs font-semibold">
                <TrophyIcon size={14} className="mr-1" />
                已达到最高等级
              </span>
            </div>
          )}
        </div>

        {/* 签到卡片 */}
        <div className="lg-card rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-4">每日签到</h3>

          {/* 签到按钮 */}
          <div className="text-center mb-5">
            <button
              onClick={handleSignIn}
              disabled={experienceData?.hasSignedInToday || signingIn}
              className={`px-8 py-3 rounded-xl text-sm font-semibold transition-all ${
                !experienceData?.hasSignedInToday
                  ? 'bg-gray-900 text-white hover:bg-gray-800'
                  : 'bg-[#23272f] text-[#9ca3af] cursor-not-allowed'
              }`}
            >
              {signingIn ? (
                <span className="flex items-center justify-center gap-2">
                  <LoadingSpinner size={16} />
                  签到中...
                </span>
              ) : !experienceData?.hasSignedInToday ? (
                '立即签到 +3经验'
              ) : (
                '今日已签到'
              )}
            </button>

            {signInMessage && (
              <div className={`mt-3 text-sm font-medium ${signInMessage.includes('成功') ? 'text-green-400' : 'text-red-400'}`}>
                {signInMessage}
              </div>
            )}
          </div>

          {/* 签到统计 */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="lg-soft rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-[#f9fafb]">{experienceData?.consecutiveDays || 0}</p>
              <p className="text-xs text-[#9ca3af]">连续签到</p>
            </div>
            <div className="lg-soft rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-[#f9fafb]">{experienceData?.totalSignInDays || 0}</p>
              <p className="text-xs text-[#9ca3af]">累计签到</p>
            </div>
          </div>

          {/* 签到历史 */}
          <div className="grid grid-cols-7 gap-2">
            {signInHistory.map((date, index) => {
              const isSignedIn = isDateSignedIn(date);
              const isToday = index === 0;

              return (
                <div
                  key={index}
                  className={`flex flex-col items-center p-2 rounded-xl ${
                    isSignedIn
                      ? 'bg-gray-900 text-white'
                      : isToday
                      ? 'bg-[#23272f] border-2 border-[#2d323c]'
                      : 'bg-[#0f1117]'
                  }`}
                >
                  <span className={`text-[10px] ${isToday && !isSignedIn ? 'font-semibold text-[#9ca3af]' : isSignedIn ? 'text-[#6b7280]' : 'text-[#6b7280]'}`}>
                    {['日', '一', '二', '三', '四', '五', '六'][date.getDay()]}
                  </span>
                  <span className={`text-sm font-semibold ${isToday && !isSignedIn ? 'text-[#f9fafb]' : ''}`}>
                    {date.getDate()}
                  </span>
                  {isSignedIn && <span className="text-[10px] mt-0.5">✓</span>}
                </div>
              );
            })}
          </div>
        </div>

        {/* 等级特权 */}
        <div className="lg-card rounded-2xl overflow-hidden">
          <button
            onClick={() => setShowPrivilegeInfo(!showPrivilegeInfo)}
            className="w-full px-4 py-3 flex items-center justify-between text-sm font-semibold text-[#f9fafb]"
          >
            <span>等级特权</span>
            {showPrivilegeInfo ? <ChevronUpIcon size={16} /> : <ChevronDownIcon size={16} />}
          </button>

          {showPrivilegeInfo && (
            <div className="px-4 pb-4 space-y-3">
              <div className="flex items-start gap-3 p-3 bg-[#0f1117] rounded-xl">
                <div className="w-8 h-8 bg-[#2d323c] rounded-lg flex items-center justify-center flex-shrink-0">
                  <CalendarIcon size={16} className="text-[#9ca3af]" />
                </div>
                <div>
                  <h4 className="text-sm font-medium text-[#f9fafb]">每日签到</h4>
                  <p className="text-xs text-[#9ca3af]">每天访问论坛可获得3点经验值</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-[#0f1117] rounded-xl">
                <div className="w-8 h-8 bg-[#2d323c] rounded-lg flex items-center justify-center flex-shrink-0">
                  <TargetIcon size={16} className="text-[#9ca3af]" />
                </div>
                <div>
                  <h4 className="text-sm font-medium text-[#f9fafb]">发布帖子</h4>
                  <p className="text-xs text-[#9ca3af]">发布优质帖子可获得额外经验奖励</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-[#0f1117] rounded-xl">
                <div className="w-8 h-8 bg-[#2d323c] rounded-lg flex items-center justify-center flex-shrink-0">
                  <ZapIcon size={16} className="text-[#9ca3af]" />
                </div>
                <div>
                  <h4 className="text-sm font-medium text-[#f9fafb]">参与讨论</h4>
                  <p className="text-xs text-[#9ca3af]">评论互动也可以获得经验值</p>
                </div>
              </div>

              <div className="p-3 bg-[#0f1117] rounded-xl">
                <p className="text-xs text-[#9ca3af]">
                  <strong>提示：</strong>等级越高，显示的徽章越高级。持续签到可以快速提升等级！
                </p>
              </div>
            </div>
          )}
        </div>

        {/* 等级列表 */}
        <div className="lg-card rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-4">等级说明</h3>

          <div className="space-y-2">
            {Object.values(LEVEL_CONFIG).map((level) => (
              <div
                key={level.level}
                className={`p-3 rounded-xl border-2 ${level.borderColor} ${level.bgColor} ${currentLevel.level === level.level ? 'ring-2 ring-gray-900 ring-offset-2' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{level.icon}</span>
                    <span className={`text-base font-bold ${level.color}`}>{level.name}</span>
                    {currentLevel.level === level.level && (
                      <span className="px-2 py-0.5 bg-gray-900 text-white text-[10px] rounded-full">当前</span>
                    )}
                  </div>
                  <span className={`text-xs font-medium ${level.color}`}>
                    {level.minExperience}-{level.level === 6 ? '∞' : level.maxExperience} 经验
                  </span>
                </div>
                <p className="text-xs text-[#9ca3af] mt-1">
                  {level.description}（{level.estimatedDays}）
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 等级说明 */}
        <div className="lg-soft rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-2">等级说明</h3>
          <p className="text-xs text-[#9ca3af]">
            等级仅用于显示您的活跃程度，<strong>没有任何特权</strong>。所有用户在论坛中享有相同的权利和机会。等级只是您在论坛中活跃程度的体现，努力签到、积极参与互动即可提升等级！
          </p>
        </div>

        {/* 经验获取说明 */}
        <div className="lg-soft rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-2">经验获取方式</h3>
          <ul className="space-y-1 text-xs text-[#9ca3af]">
            <li className="flex items-center gap-2">
              <span className="text-green-400">✓</span>
              <span>每日访问论坛：<strong>+3</strong> 经验（自动获取）</span>
            </li>
          </ul>
          <p className="text-xs text-[#6b7280] mt-2">* 更多经验获取方式正在开发中...</p>
        </div>
      </div>

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
