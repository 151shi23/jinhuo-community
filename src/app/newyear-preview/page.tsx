'use client';

import { useEffect } from 'react';
import { startNewYearTheme } from '@/lib/newyear-theme';
import NewYearDecorations from '@/components/newyear-decorations';

export default function NewYearPreviewPage() {
  useEffect(() => {
    // 启动新春主题（仅用于预览）
    startNewYearTheme();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-50 via-orange-50 to-red-50">
      {/* 新春装饰 */}
      <NewYearDecorations />

      {/* 内容区域 */}
      <div className="relative z-10 container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          {/* 标题 */}
          <div className="text-center mb-12">
            <h1 className="text-5xl md:text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-yellow-500 mb-4">
              🎊 新春主题预览 🎊
            </h1>
            <p className="text-lg text-[#9ca3af]">
              感受浓浓年味，体验传统春节元素
            </p>
          </div>

          {/* 功能卡片 */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
            <div className="lg-modal rounded-2xl p-6">
              <div className="text-4xl mb-3">🏮</div>
              <h3 className="text-xl font-bold text-red-400 mb-2">传统灯笼</h3>
              <p className="text-[#9ca3af]">
                左右摇摆的红灯笼，带有流苏和金色"福"字，增添喜庆氛围
              </p>
            </div>

            <div className="lg-modal rounded-2xl p-6">
              <div className="text-4xl mb-3">☁️</div>
              <h3 className="text-xl font-bold text-orange-400 mb-2">祥云装饰</h3>
              <p className="text-[#9ca3af]">
                金色渐变的祥云，四角飘动，寓意吉祥如意
              </p>
            </div>

            <div className="lg-modal rounded-2xl p-6">
              <div className="text-4xl mb-3">🧨</div>
              <h3 className="text-xl font-bold text-yellow-400 mb-2">喜庆鞭炮</h3>
              <p className="text-[#9ca3af]">
                摇摆的鞭炮串，带有爆炸闪光效果，点燃节日气氛
              </p>
            </div>

            <div className="lg-modal rounded-2xl p-6">
              <div className="text-4xl mb-3">🌸</div>
              <h3 className="text-xl font-bold text-pink-400 mb-2">飘落花瓣</h3>
              <p className="text-[#9ca3af]">
                多彩花瓣飘落，包括桃花、梅花、金币、银币，随机分布
              </p>
            </div>

            <div className="lg-modal rounded-2xl p-6">
              <div className="text-4xl mb-3">🎆</div>
              <h3 className="text-xl font-bold text-purple-400 mb-2">绚丽烟花</h3>
              <p className="text-[#9ca3af]">
                右上角绽放的烟花，动态粒子效果，色彩斑斓
              </p>
            </div>

            <div className="lg-modal rounded-2xl p-6">
              <div className="text-4xl mb-3">🪙</div>
              <h3 className="text-xl font-bold text-amber-400 mb-2">金币雨</h3>
              <p className="text-[#9ca3af]">
                飘落的金币和银币，带有"财"字，寓意财源滚滚
              </p>
            </div>
          </div>

          {/* 说明卡片 */}
          <div className="bg-gradient-to-r from-red-500 to-orange-500 rounded-2xl p-8 text-white shadow-xl">
            <h2 className="text-2xl font-bold mb-4">💡 使用说明</h2>
            <ul className="space-y-2 text-white/90">
              <li>• 新春主题会在春节倒计时归零后自动激活</li>
              <li>• 装饰元素会根据屏幕尺寸自动适配（手机/平板/电脑）</li>
              <li>• 所有装饰都带有流畅的动画效果，不影响页面交互</li>
              <li>• 可以在主题商店中开启/关闭新春图标（与主题独立）</li>
            </ul>
          </div>

          {/* 返回按钮 */}
          <div className="mt-8 text-center">
            <button
              onClick={() => window.history.back()}
              className="px-8 py-3 bg-[#181b22] rounded-full text-red-400 font-bold shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-300"
            >
              ← 返回上一页
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
