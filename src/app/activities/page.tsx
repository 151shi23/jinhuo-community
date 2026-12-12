'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BackIcon, LoadingIcon } from '@/components/ui-icons';
import NewYearDecoration from '@/components/newyear-decoration';
import NewYearFallingPetals from '@/components/newyear-falling-petals';
import SpringFestivalLiveModal, { openSpringFestivalLive } from '@/components/spring-festival-live-modal';
import NewYearCountdown from '@/components/newyear-countdown';
import {
  getAllActivities,
  getParentActivities,
  getChildrenActivities,
  getActivityById,
  Activity,
} from '@/lib/activities';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

export default function ActivitiesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [selectedParentId, setSelectedParentId] = useState<string>('');
  const [themeConfig, setThemeConfig] = useState({ isActive: false });
  const [parentActivities, setParentActivities] = useState<Activity[]>([]);
  const [allActivities, setAllActivities] = useState<Activity[]>([]);
  const [showNotStartedModal, setShowNotStartedModal] = useState(false);
  const [currentActivity, setCurrentActivity] = useState<Activity | null>(null);
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  const [showAllActivities, setShowAllActivities] = useState(false); // 开发者模式：显示所有活动

  useEffect(() => {
    // 在客户端初始化主题配置
    const config = getNewYearThemeConfig();
    setThemeConfig(config);
    
    console.log('[活动中心] 主题配置:', config);
    
    // 使用主题配置来过滤活动（如果启用了开发者模式，则显示所有活动）
    const allActivities = showAllActivities 
      ? getAllActivities({ isActive: true }) // 强制显示所有活动
      : getAllActivities(config);
    const parentActivities = showAllActivities
      ? getParentActivities({ isActive: true }) // 强制显示所有父活动
      : getParentActivities(config);
    
    console.log('[活动中心] 所有活动:', allActivities);
    console.log('[活动中心] 父活动:', parentActivities);
    console.log('[活动中心] 开发者模式:', showAllActivities);
    
    setAllActivities(allActivities);
    setParentActivities(parentActivities);

    // 默认选中第一个父活动
    if (parentActivities.length > 0) {
      setSelectedParentId(parentActivities[0].id);
    }

    setLoading(false);
  }, [showAllActivities]);

  // 获取当前选中的子活动列表
  const currentChildren = selectedParentId
    ? getChildrenActivities(selectedParentId, themeConfig)
    : [];

  // 处理活动点击
  const handleActivityClick = (activity: Activity) => {
    // 检查活动是否已开始
    if (activity.startDate) {
      const now = new Date();
      const startDate = new Date(activity.startDate);
      if (now < startDate) {
        // 活动未开始，保存当前活动并显示提示
        setCurrentActivity(activity);
        setShowNotStartedModal(true);
        return;
      }
    }

    if (activity.action) {
      switch (activity.action.type) {
        case 'modal':
          if (activity.action.modalComponent === 'SpringFestivalLiveModal') {
            openSpringFestivalLive();
          }
          break;
        case 'navigate':
          if (activity.action.value) {
            router.push(activity.action.value);
          }
          break;
        case 'external':
          if (activity.action.value) {
            window.open(activity.action.value, '_blank');
          }
          break;
      }
    }
  };

  // 倒计时逻辑
  useEffect(() => {
    if (!showNotStartedModal || !currentActivity?.startDate) {
      return;
    }

    const updateCountdown = () => {
      const now = new Date();
      const startDate = new Date(currentActivity.startDate!);
      const diff = startDate.getTime() - now.getTime();

      if (diff <= 0) {
        // 活动已开始
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        setShowNotStartedModal(false);
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setCountdown({ days, hours, minutes, seconds });
    };

    // 立即更新一次
    updateCountdown();

    // 每秒更新一次
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [showNotStartedModal, currentActivity]);

  // 获取活动状态样式
  const getStatusStyle = (status: Activity['status']) => {
    switch (status) {
      case 'active':
        return 'bg-green-500/15 text-green-300 border-green-500/25';
      case 'upcoming':
        return 'bg-blue-500/15 text-blue-300 border-blue-500/25';
      case 'ended':
        return 'bg-[#23272f] text-[#9ca3af] border-[#2d323c]';
      default:
        return 'bg-[#23272f] text-[#e5e7eb] border-[#2d323c]';
    }
  };

  // 获取状态文字
  const getStatusText = (status: Activity['status']) => {
    switch (status) {
      case 'active':
        return '进行中';
      case 'upcoming':
        return '即将开始';
      case 'ended':
        return '已结束';
      default:
        return '';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <LoadingIcon className="w-12 h-12 text-red-500 animate-spin" />
      </div>
    );
  }

  return (
    <ResponsiveLayout title="活动" showRightPanel={false}>
    <>
      {/* 新春装饰（仅春节主题） */}
      {themeConfig.isActive && (
        <>
          <NewYearDecoration type="lantern-left" />
          <NewYearDecoration type="lantern-right" />
          <NewYearDecoration type="firework" />
          <NewYearFallingPetals />
        </>
      )}

      {/* 春晚直播弹窗 - 已禁用 */}
      {/* <SpringFestivalLiveModal /> */}

      {/* 春节倒计时横幅 */}
      <NewYearCountdown />

      {/* 页面容器 */}
      <div className={`min-h-screen ${themeConfig.isActive ? 'bg-gradient-to-br from-red-50 via-white to-orange-50/30' : 'bg-gradient-to-br from-gray-50 via-white to-blue-50/30'}`}>
        {/* 顶部导航栏 */}
        <div className={`sticky top-0 z-40 lg-topbar ${themeConfig.isActive ? '!border-red-500/25' : ''}`}>
          <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8">
            <div className="flex items-center justify-between h-14 sm:h-16">
              {/* 返回按钮 */}
              <button
                onClick={() => router.back()}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg sm:rounded-xl transition-all duration-300 group ${themeConfig.isActive ? 'text-[#e5e7eb] hover:text-red-400 hover:bg-red-500/10' : 'text-[#e5e7eb] hover:text-blue-400 hover:bg-blue-500/10'}`}
              >
                <BackIcon className="w-4 h-4 sm:w-5 sm:h-5 group-hover:-translate-x-1 transition-transform" />
                <span className="font-medium text-sm sm:text-base">返回</span>
              </button>

              {/* 标题 */}
              <h1 className={`text-xl sm:text-2xl font-bold ${themeConfig.isActive ? 'bg-gradient-to-r from-red-600 to-orange-500' : 'bg-gradient-to-r from-blue-600 to-purple-500'} bg-clip-text text-transparent`}>
                活动中心
              </h1>

              {/* 开发者开关 */}
              <button
                onClick={() => setShowAllActivities(!showAllActivities)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg sm:rounded-xl transition-all duration-300 text-xs ${
                  showAllActivities
                    ? 'bg-green-500/15 text-green-300 border-2 border-green-300'
                    : 'bg-[#23272f] text-[#9ca3af] border-2 border-[#2d323c]'
                }`}
                title="开发者模式：显示所有活动"
              >
                <svg className={`w-4 h-4 ${showAllActivities ? 'text-green-400' : 'text-[#6b7280]'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {showAllActivities ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  )}
                </svg>
                <span className="hidden sm:inline">显示全部</span>
              </button>
            </div>
          </div>
        </div>

        {/* 主要内容 */}
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 py-6 sm:py-8">
          {/* 父活动标签页 */}
          {parentActivities.length > 0 && (
            <div className="mb-6 sm:mb-8">
              <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-2 scrollbar-hide -mx-3 px-3 sm:mx-0 sm:px-0">
                {parentActivities.map((activity) => (
                  <button
                    key={activity.id}
                    onClick={() => setSelectedParentId(activity.id)}
                    className={`flex-shrink-0 px-4 py-2 sm:px-6 sm:py-3 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-semibold transition-all duration-300 transform hover:scale-105 active:scale-95 ${
                      selectedParentId === activity.id
                        ? `${themeConfig.isActive ? 'bg-gradient-to-r from-red-600 to-orange-500 shadow-red-500/30' : 'bg-gradient-to-r from-blue-600 to-purple-500 shadow-blue-500/30'} text-white shadow-lg`
                        : 'bg-[#181b22] text-[#e5e7eb] border-2 border-[#2d323c] hover:border-blue-300 hover:text-blue-400 shadow-md'
                    }`}
                  >
                    <span className="text-base sm:text-lg mr-1 sm:mr-2">{activity.icon}</span>
                    {activity.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 子活动列表 */}
          <div className="space-y-3 sm:space-y-4">
            {currentChildren.length > 0 ? (
              currentChildren.map((activity) => (
                <div
                  key={activity.id}
                  className={`relative group rounded-2xl sm:rounded-3xl shadow-lg hover:shadow-2xl transition-all duration-300 transform hover:scale-[1.02] sm:hover:scale-[1.02] ${
                    activity.action ? 'cursor-pointer active:scale-[0.98]' : ''
                  }`}
                  style={{
                    background: themeConfig.isActive
                      ? 'linear-gradient(to bottom right, white, white, rgba(254, 242, 242, 0.3))'
                      : 'linear-gradient(to bottom right, white, white, rgba(239, 246, 255, 0.3))',
                  }}
                  onClick={activity.action ? () => handleActivityClick(activity) : undefined}
                >
                  {/* 新春装饰背景 */}
                  <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-30">
                    <div className={`absolute -top-6 -right-6 sm:-top-10 sm:-right-10 w-24 h-24 sm:w-40 sm:h-40 bg-gradient-to-br ${themeConfig.isActive ? 'from-red-400/20 to-orange-400/20' : 'from-blue-400/20 to-purple-400/20'} rounded-full blur-2xl sm:blur-3xl`}></div>
                    <div className={`absolute -bottom-6 -left-6 sm:-bottom-10 sm:-left-10 w-24 h-24 sm:w-40 sm:h-40 bg-gradient-to-br ${themeConfig.isActive ? 'from-orange-400/20 to-red-400/20' : 'from-purple-400/20 to-blue-400/20'} rounded-full blur-2xl sm:blur-3xl`}></div>
                  </div>

                  {/* 内容 */}
                  <div className="relative p-4 sm:p-6 lg:p-8">
                    {/* 移动端：垂直布局 */}
                    <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6">
                      {/* 图标 */}
                      <div className={`flex-shrink-0 w-14 h-14 sm:w-20 sm:h-20 bg-gradient-to-br ${themeConfig.isActive ? 'from-red-100 to-orange-100' : 'from-blue-100 to-purple-100'} rounded-xl sm:rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                        <span className="text-2xl sm:text-4xl">{activity.icon}</span>
                      </div>

                      {/* 信息 */}
                      <div className="flex-1 min-w-0">
                        {/* 标题和状态 */}
                        <div className="mb-2">
                          <h3 className="text-xl sm:text-2xl font-bold text-[#f9fafb] mb-2 sm:mb-0">{activity.name}</h3>
                          {/* 状态标签 */}
                          {activity.status && (
                            <span
                              className={`inline-block px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs font-semibold border ${getStatusStyle(activity.status)}`}
                            >
                              {getStatusText(activity.status)}
                            </span>
                          )}
                        </div>

                        <p className="text-[#9ca3af] text-sm sm:text-base mb-3 sm:mb-4">{activity.description}</p>

                        {/* 时间范围 */}
                        {(activity.startDate || activity.endDate) && (
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#9ca3af] mb-3 sm:mb-0">
                            <svg
                              className="w-3 h-3 sm:w-4 sm:h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                              />
                            </svg>
                            <span className="line-clamp-2">
                              {activity.startDate && `开始: ${new Date(activity.startDate).toLocaleDateString()}`}
                              {activity.startDate && activity.endDate && ' | '}
                              {activity.endDate && `结束: ${new Date(activity.endDate).toLocaleDateString()}`}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* 操作按钮 */}
                      {activity.action && (
                        <div className={`flex-shrink-0 w-full sm:w-auto`}>
                          <button className={`w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-gradient-to-r ${themeConfig.isActive ? 'from-red-600 to-orange-500' : 'from-blue-600 to-purple-500'} text-white rounded-lg sm:rounded-xl font-semibold shadow-lg group-hover:shadow-${themeConfig.isActive ? 'red' : 'blue'}-500/30 transition-all duration-300 group-hover:scale-105 active:scale-95 text-sm sm:text-base`}>
                            {activity.action.type === 'modal' && '立即参与'}
                            {activity.action.type === 'navigate' && '前往查看'}
                            {activity.action.type === 'external' && '外部链接'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 主题标识 */}
                  {activity.themeRequired && (
                    <div className={`absolute top-3 sm:top-4 right-3 sm:right-4 flex items-center gap-1 px-2 py-0.5 sm:px-3 sm:py-1 ${themeConfig.isActive ? 'bg-red-500/15 text-red-400' : 'bg-blue-500/15 text-blue-400'} rounded-full text-[10px] sm:text-xs font-semibold`}>
                      <span className={`inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 ${themeConfig.isActive ? 'bg-red-500' : 'bg-blue-500'} rounded-full animate-pulse`}></span>
                      <span className="hidden sm:inline">{themeConfig.isActive ? '春节专属' : '主题活动'}</span>
                      <span className="sm:hidden">{themeConfig.isActive ? '春节' : '主题'}</span>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-12 sm:py-16">
                <div className="text-5xl sm:text-6xl mb-3 sm:mb-4">🎉</div>
                <h3 className="text-lg sm:text-xl font-bold text-[#e5e7eb] mb-2">暂无活动</h3>
                <p className="text-[#9ca3af] text-sm sm:text-base">请选择其他活动分类</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 活动未开启提示弹窗 */}
      {showNotStartedModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#181b22] rounded-2xl shadow-2xl overflow-hidden animate-slide-up">
            {/* 头部 */}
            <div className="bg-gradient-to-r from-orange-500 to-red-500 px-6 py-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">📢 活动未开启</h2>
                <button
                  onClick={() => setShowNotStartedModal(false)}
                  className="p-2 rounded-full text-white hover:text-gray-200 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* 内容 */}
            <div className="px-6 py-6">
              <div className="text-center">
                <div className="text-5xl mb-4">⏰</div>
                <p className="text-[#e5e7eb] text-lg mb-4">该活动即将开启</p>

                {/* 倒计时显示 */}
                <div className="mb-4">
                  <div className="flex justify-center gap-2 sm:gap-3 mb-3">
                    {[
                      { value: countdown.days, label: '天' },
                      { value: countdown.hours, label: '时' },
                      { value: countdown.minutes, label: '分' },
                      { value: countdown.seconds, label: '秒' },
                    ].map((item, index) => (
                      <div
                        key={index}
                        className="flex flex-col items-center bg-gradient-to-b from-orange-50 to-red-50 rounded-xl p-2 sm:p-3 min-w-[60px] sm:min-w-[70px]"
                      >
                        <div className="text-2xl sm:text-3xl font-bold text-orange-400 mb-1">
                          {String(item.value).padStart(2, '0')}
                        </div>
                        <div className="text-xs text-[#9ca3af]">{item.label}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-[#9ca3af] text-sm">活动开启时间：{currentActivity?.startDate ? new Date(currentActivity.startDate).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '2月3日'}</p>
              </div>
            </div>

            {/* 底部 */}
            <div className="px-6 py-4 bg-[#0f1117] border-t border-[#2d323c]">
              <button
                onClick={() => setShowNotStartedModal(false)}
                className="w-full px-6 py-3 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-xl font-semibold hover:from-orange-600 hover:to-red-600 transition-all duration-300"
              >
                知道了
              </button>
            </div>
          </div>

          <style jsx>{`
            @keyframes slide-up {
              from {
                opacity: 0;
                transform: translateY(20px) scale(0.95);
              }
              to {
                opacity: 1;
                transform: translateY(0) scale(1);
              }
            }
            .animate-slide-up {
              animation: slide-up 0.3s ease-out;
            }
          `}</style>
        </div>
      )}
    </>
    </ResponsiveLayout>
  );
}
