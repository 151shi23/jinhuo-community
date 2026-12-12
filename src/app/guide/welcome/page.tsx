'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon, ChevronRightIcon, CheckCircleIcon } from 'lucide-react';

interface User {
  id: number;
  username: string;
  nickname?: string;
  email: string;
}

interface GuideStep {
  id: string;
  title: string;
  description: string;
  icon: string;
  action?: {
    label: string;
    path: string;
  };
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'profile',
    title: '完善个人资料',
    description: '上传头像、设置昵称和个性签名，让其他用户更好地认识你。完成资料设置可获得 50 经验值奖励。',
    icon: '👤',
    action: { label: '去设置', path: '/settings' },
  },
  {
    id: 'explore',
    title: '探索版块',
    description: '论坛有多个主题版块，包括 MC 资源、游戏攻略、社区闲聊等。找到你感兴趣的版块，开始你的社区之旅。',
    icon: '🧭',
    action: { label: '浏览版块', path: '/categories' },
  },
  {
    id: 'post',
    title: '发布第一篇帖子',
    description: '分享你的想法、问题或创作内容。发布帖子可获得 20 经验值，被点赞还能额外获得 5 经验值。',
    icon: '📝',
    action: { label: '去发帖', path: '/new-post' },
  },
  {
    id: 'interact',
    title: '参与社区互动',
    description: '给喜欢的帖子点赞、发表评论，与其他用户交流。每日签到可获得 10-30 经验值，连续签到奖励更高。',
    icon: '💬',
    action: { label: '看看热帖', path: '/home' },
  },
  {
    id: 'chat',
    title: '加入聊天室',
    description: '实时聊天室让你与其他用户即时交流，分享游戏心得、结交新朋友。',
    icon: '🗨️',
    action: { label: '进入聊天', path: '/chat' },
  },
  {
    id: 'level',
    title: '了解等级系统',
    description: '通过发帖、评论、签到等活动积累经验值，提升社区等级。等级越高，解锁更多特权和头衔。',
    icon: '⭐',
    action: { label: '查看等级', path: '/profile' },
  },
];

export default function WelcomeGuidePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        setUser(JSON.parse(userStr));
      } catch {
        // ignore
      }
    }
  }, []);

  const handleCompleteStep = (stepId: string) => {
    setCompletedSteps(prev => new Set([...prev, stepId]));
  };

  const handleAction = (step: GuideStep) => {
    handleCompleteStep(step.id);
    if (step.action) {
      router.push(step.action.path);
    }
  };

  const progress = Math.round((completedSteps.size / GUIDE_STEPS.length) * 100);

  return (
    <div className="min-h-screen bg-[#0f1117]">
      {/* Header */}
      <div className="sticky top-0 z-10 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => router.push('/home')}
            className="p-2 -ml-2 text-[#9ca3af] hover:text-white transition-colors"
          >
            <ArrowLeftIcon size={20} />
          </button>
          <div className="flex-1">
            <h1 className="text-lg font-bold text-white">新手引导</h1>
            <p className="text-xs text-[#9ca3af]">完成以下步骤，快速融入社区</p>
          </div>
          <div className="text-right">
            <div className="text-sm font-bold text-[#f59e0b]">{progress}%</div>
            <div className="text-xs text-[#9ca3af]">{completedSteps.size}/{GUIDE_STEPS.length}</div>
          </div>
        </div>
        {/* Progress bar */}
        <div className="h-1 bg-[#23272f]">
          <div
            className="h-full bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Welcome section */}
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="bg-gradient-to-br from-[#1a1f2b] to-[#181b22] rounded-xl p-6 border border-[#23272f] mb-6">
          <div className="text-center">
            <div className="text-4xl mb-3">🔥</div>
            <h2 className="text-xl font-bold text-white mb-2">
              欢迎来到烬火社区
            </h2>
            <p className="text-sm text-[#9ca3af]">
              {user ? `${user.nickname || user.username}，` : ''}
              这里有几个简单的步骤帮助你快速上手
            </p>
          </div>
        </div>

        {/* Guide steps */}
        <div className="space-y-4">
          {GUIDE_STEPS.map((step, index) => {
            const isCompleted = completedSteps.has(step.id);
            const isCurrent = index === currentStep;

            return (
              <div
                key={step.id}
                className={`
                  relative bg-[#181b22] rounded-xl border transition-all duration-300
                  ${isCompleted
                    ? 'border-[#22c55e]/30 opacity-75'
                    : isCurrent
                      ? 'border-[#f59e0b]/50 shadow-lg shadow-[#f59e0b]/5'
                      : 'border-[#23272f]'
                  }
                `}
              >
                <div className="p-5">
                  <div className="flex items-start gap-4">
                    {/* Step icon */}
                    <div className={`
                      flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center text-2xl
                      ${isCompleted
                        ? 'bg-[#22c55e]/10'
                        : isCurrent
                          ? 'bg-[#f59e0b]/10'
                          : 'bg-[#23272f]'
                      }
                    `}>
                      {isCompleted ? (
                        <CheckCircleIcon size={24} className="text-[#22c55e]" />
                      ) : (
                        step.icon
                      )}
                    </div>

                    {/* Step content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs text-[#9ca3af]">步骤 {index + 1}</span>
                        {isCompleted && (
                          <span className="text-xs text-[#22c55e] font-medium">已完成</span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-white mb-1">{step.title}</h3>
                      <p className="text-sm text-[#9ca3af] leading-relaxed">{step.description}</p>

                      {/* Action button */}
                      {step.action && !isCompleted && (
                        <button
                          onClick={() => handleAction(step)}
                          className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 bg-[#f59e0b] hover:bg-[#d97706] text-[#0f1117] text-sm font-medium rounded-lg transition-colors"
                        >
                          {step.action.label}
                          <ChevronRightIcon size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Step number indicator */}
                {!isCompleted && (
                  <div className="absolute -top-2 -right-2 w-6 h-6 bg-[#f59e0b] rounded-full flex items-center justify-center">
                    <span className="text-xs font-bold text-[#0f1117]">{index + 1}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Completion message */}
        {completedSteps.size === GUIDE_STEPS.length && (
          <div className="mt-6 bg-gradient-to-br from-[#22c55e]/10 to-[#16a34a]/10 rounded-xl p-6 border border-[#22c55e]/30 text-center">
            <div className="text-4xl mb-3">🎉</div>
            <h3 className="text-lg font-bold text-white mb-2">恭喜完成所有引导！</h3>
            <p className="text-sm text-[#9ca3af] mb-4">
              你已经掌握了社区的基本功能，开始你的社区之旅吧！
            </p>
            <button
              onClick={() => router.push('/home')}
              className="px-6 py-2.5 bg-[#f59e0b] hover:bg-[#d97706] text-[#0f1117] font-medium rounded-lg transition-colors"
            >
              返回首页
            </button>
          </div>
        )}

        {/* Quick links */}
        <div className="mt-6 bg-[#181b22] rounded-xl p-5 border border-[#23272f]">
          <h3 className="text-sm font-bold text-white mb-3">快速链接</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: '社区规则', path: '/rules', icon: '📋' },
              { label: '帮助中心', path: '/help', icon: '❓' },
              { label: '联系管理', path: '/contact', icon: '📧' },
              { label: 'API文档', path: '/api-docs', icon: '📄' },
            ].map(link => (
              <button
                key={link.path}
                onClick={() => router.push(link.path)}
                className="flex items-center gap-2 p-3 bg-[#23272f] hover:bg-[#2d323c] rounded-lg transition-colors text-left"
              >
                <span className="text-lg">{link.icon}</span>
                <span className="text-sm text-[#e5e7eb]">{link.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
