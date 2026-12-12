'use client';

import { useState, useEffect, useCallback } from 'react';

// 配置类型
interface SidebarConfig {
  position: 'left' | 'right';
  verticalPosition: 'top' | 'center' | 'bottom';  // 新增：垂直位置
  collapsedWidth: number;  // 收起时宽度 (px)
  expandedWidth: number;   // 展开时宽度 (px)
  opacity: number;         // 背景透明度 (0-1)
  borderRadius: number;    // 圆角大小 (px)
  offsetX: number;         // 水平偏移量 (px)
}

// 默认配置
const DEFAULT_CONFIG: SidebarConfig = {
  position: 'left',
  verticalPosition: 'center',
  collapsedWidth: 56,
  expandedWidth: 240,
  opacity: 0.65,
  borderRadius: 16,
  offsetX: 0,
};

const CONFIG_KEY = 'musicSidebarConfig';

// 图标组件
const Icons = {
  Settings: ({ size = 18, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  ),
  ChevronLeft: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polyline points="15 18 9 12 15 6"/>
    </svg>
  ),
  ChevronRight: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polyline points="9 18 15 12 9 6"/>
    </svg>
  ),
  X: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  ),
  RotateCcw: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polyline points="1 4 1 10 7 10"/>
      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
    </svg>
  ),
};

// 获取配置
export function getSidebarConfig(): SidebarConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  
  try {
    const saved = localStorage.getItem(CONFIG_KEY);
    if (saved) {
      return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_CONFIG;
}

// 保存配置
export function saveSidebarConfig(config: SidebarConfig) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

// ============== 侧边栏设置面板组件 ==============
interface SidebarSettingsProps {
  isOpen: boolean;
  onClose: () => void;
  config: SidebarConfig;
  onConfigChange: (config: SidebarConfig) => void;
}

export function SidebarSettingsPanel({ 
  isOpen, 
  onClose, 
  config, 
  onConfigChange 
}: SidebarSettingsProps) {
  const [localConfig, setLocalConfig] = useState(config);

  useEffect(() => {
    setLocalConfig(config);
  }, [config]);

  const updateConfig = useCallback((key: keyof SidebarConfig, value: number | string) => {
    const newConfig = { ...localConfig, [key]: value };
    setLocalConfig(newConfig);
    onConfigChange(newConfig);
    saveSidebarConfig(newConfig);
  }, [localConfig, onConfigChange]);

  const resetToDefault = useCallback(() => {
    setLocalConfig(DEFAULT_CONFIG);
    onConfigChange(DEFAULT_CONFIG);
    saveSidebarConfig(DEFAULT_CONFIG);
  }, [onConfigChange]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-[200] p-4"
      onClick={onClose}
      style={{ animation: 'fadeIn 0.2s ease-out' }}
    >
      <div 
        className="lg-modal w-full max-w-sm overflow-hidden"
        onClick={e => e.stopPropagation()}
        style={{ 
          animation: 'scaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* 头部 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#23272f]">
          <h3 className="text-lg font-semibold text-[#f9fafb] flex items-center gap-2">
            <Icons.Settings size={18} className="text-[#9ca3af]" />
            侧边栏设置
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-[#23272f] flex items-center justify-center transition-colors"
          >
            <Icons.X size={18} className="text-[#9ca3af]" />
          </button>
        </div>

        {/* 设置内容 */}
        <div className="p-5 space-y-6">
          {/* 位置可视化选择器 */}
          <div>
            <label className="block text-sm font-medium text-[#e5e7eb] mb-3">位置预览</label>
            <div className="relative bg-[#23272f] rounded-xl p-4 h-32">
              {/* 预览区域 */}
              <div className="absolute inset-4 border-2 border-dashed border-[#2d323c] rounded-lg flex items-center justify-center">
                <span className="text-xs text-[#6b7280]">屏幕区域</span>
              </div>
              
              {/* 可点击的位置按钮 */}
              <button
                onClick={() => {
                  const newConfig = { ...localConfig, position: 'left' as const, verticalPosition: 'center' as const };
                  setLocalConfig(newConfig);
                  onConfigChange(newConfig);
                  saveSidebarConfig(newConfig);
                }}
                className={`absolute left-4 top-1/2 -translate-y-1/2 w-6 h-16 rounded-lg transition-all duration-300 ${
                  localConfig.position === 'left' ? 'bg-gray-900 scale-110 shadow-lg' : 'bg-gray-400 hover:bg-[#0f1117]0'
                }`}
              />
              <button
                onClick={() => {
                  const newConfig = { ...localConfig, position: 'right' as const, verticalPosition: 'center' as const };
                  setLocalConfig(newConfig);
                  onConfigChange(newConfig);
                  saveSidebarConfig(newConfig);
                }}
                className={`absolute right-4 top-1/2 -translate-y-1/2 w-6 h-16 rounded-lg transition-all duration-300 ${
                  localConfig.position === 'right' ? 'bg-gray-900 scale-110 shadow-lg' : 'bg-gray-400 hover:bg-[#0f1117]0'
                }`}
              />
              <button
                onClick={() => {
                  const newConfig = { ...localConfig, position: 'left' as const, verticalPosition: 'top' as const };
                  setLocalConfig(newConfig);
                  onConfigChange(newConfig);
                  saveSidebarConfig(newConfig);
                }}
                className={`absolute left-4 top-4 w-6 h-10 rounded-lg transition-all duration-300 ${
                  localConfig.position === 'left' && localConfig.verticalPosition === 'top' ? 'bg-gray-900 scale-110 shadow-lg' : 'bg-gray-300 hover:bg-gray-400'
                }`}
              />
              <button
                onClick={() => {
                  const newConfig = { ...localConfig, position: 'right' as const, verticalPosition: 'top' as const };
                  setLocalConfig(newConfig);
                  onConfigChange(newConfig);
                  saveSidebarConfig(newConfig);
                }}
                className={`absolute right-4 top-4 w-6 h-10 rounded-lg transition-all duration-300 ${
                  localConfig.position === 'right' && localConfig.verticalPosition === 'top' ? 'bg-gray-900 scale-110 shadow-lg' : 'bg-gray-300 hover:bg-gray-400'
                }`}
              />
              <button
                onClick={() => {
                  const newConfig = { ...localConfig, position: 'left' as const, verticalPosition: 'bottom' as const };
                  setLocalConfig(newConfig);
                  onConfigChange(newConfig);
                  saveSidebarConfig(newConfig);
                }}
                className={`absolute left-4 bottom-4 w-6 h-10 rounded-lg transition-all duration-300 ${
                  localConfig.position === 'left' && localConfig.verticalPosition === 'bottom' ? 'bg-gray-900 scale-110 shadow-lg' : 'bg-gray-300 hover:bg-gray-400'
                }`}
              />
              <button
                onClick={() => {
                  const newConfig = { ...localConfig, position: 'right' as const, verticalPosition: 'bottom' as const };
                  setLocalConfig(newConfig);
                  onConfigChange(newConfig);
                  saveSidebarConfig(newConfig);
                }}
                className={`absolute right-4 bottom-4 w-6 h-10 rounded-lg transition-all duration-300 ${
                  localConfig.position === 'right' && localConfig.verticalPosition === 'bottom' ? 'bg-gray-900 scale-110 shadow-lg' : 'bg-gray-300 hover:bg-gray-400'
                }`}
              />
            </div>
            <p className="text-xs text-[#9ca3af] mt-2 text-center">点击选择侧边栏位置</p>
          </div>

          {/* 位置选择 - 快捷按钮 */}
          <div>
            <label className="block text-sm font-medium text-[#e5e7eb] mb-3">水平位置</label>
            <div className="flex gap-2">
              <button
                onClick={() => updateConfig('position', 'left')}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-all duration-300 ${
                  localConfig.position === 'left'
                    ? 'bg-gray-900 text-white shadow-md'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                <Icons.ChevronLeft size={14} className="inline mr-1.5" />
                左侧
              </button>
              <button
                onClick={() => updateConfig('position', 'right')}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-all duration-300 ${
                  localConfig.position === 'right'
                    ? 'bg-gray-900 text-white shadow-md'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                右侧
                <Icons.ChevronRight size={14} className="inline ml-1.5" />
              </button>
            </div>
          </div>

          {/* 垂直位置 */}
          <div>
            <label className="block text-sm font-medium text-[#e5e7eb] mb-3">垂直位置</label>
            <div className="flex gap-2">
              {(['top', 'center', 'bottom'] as const).map((pos) => (
                <button
                  key={pos}
                  onClick={() => updateConfig('verticalPosition', pos)}
                  className={`flex-1 py-2 px-3 rounded-xl text-sm font-medium transition-all duration-300 ${
                    localConfig.verticalPosition === pos
                      ? 'bg-gray-900 text-white shadow-md'
                      : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                  }`}
                >
                  {pos === 'top' ? '顶部' : pos === 'center' ? '居中' : '底部'}
                </button>
              ))}
            </div>
          </div>

          {/* 收起宽度 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-[#e5e7eb]">收起宽度</label>
              <span className="text-sm text-[#9ca3af]">{localConfig.collapsedWidth}px</span>
            </div>
            <input
              type="range"
              min="40"
              max="80"
              value={localConfig.collapsedWidth}
              onChange={(e) => updateConfig('collapsedWidth', parseInt(e.target.value))}
              className="w-full h-2 bg-[#2d323c] rounded-lg appearance-none cursor-pointer accent-gray-900"
            />
            <div className="flex justify-between text-xs text-[#6b7280] mt-1">
              <span>窄</span>
              <span>宽</span>
            </div>
          </div>

          {/* 展开宽度 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-[#e5e7eb]">展开宽度</label>
              <span className="text-sm text-[#9ca3af]">{localConfig.expandedWidth}px</span>
            </div>
            <input
              type="range"
              min="180"
              max="320"
              step="10"
              value={localConfig.expandedWidth}
              onChange={(e) => updateConfig('expandedWidth', parseInt(e.target.value))}
              className="w-full h-2 bg-[#2d323c] rounded-lg appearance-none cursor-pointer accent-gray-900"
            />
            <div className="flex justify-between text-xs text-[#6b7280] mt-1">
              <span>180px</span>
              <span>320px</span>
            </div>
          </div>

          {/* 背景透明度 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-[#e5e7eb]">背景透明度</label>
              <span className="text-sm text-[#9ca3af]">{Math.round(localConfig.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="1"
              step="0.05"
              value={localConfig.opacity}
              onChange={(e) => updateConfig('opacity', parseFloat(e.target.value))}
              className="w-full h-2 bg-[#2d323c] rounded-lg appearance-none cursor-pointer accent-gray-900"
            />
            <div className="flex justify-between text-xs text-[#6b7280] mt-1">
              <span>透明</span>
              <span>不透明</span>
            </div>
          </div>

          {/* 圆角大小 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-[#e5e7eb]">圆角大小</label>
              <span className="text-sm text-[#9ca3af]">{localConfig.borderRadius}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="24"
              value={localConfig.borderRadius}
              onChange={(e) => updateConfig('borderRadius', parseInt(e.target.value))}
              className="w-full h-2 bg-[#2d323c] rounded-lg appearance-none cursor-pointer accent-gray-900"
            />
            <div className="flex justify-between text-xs text-[#6b7280] mt-1">
              <span>直角</span>
              <span>圆润</span>
            </div>
          </div>
        </div>

        {/* 底部 */}
        <div className="px-5 py-4 border-t border-[#23272f] flex justify-between">
          <button
            onClick={resetToDefault}
            className="flex items-center gap-1.5 px-4 py-2 text-sm text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded-lg transition-colors"
          >
            <Icons.RotateCcw size={14} />
            恢复默认
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
          >
            完成
          </button>
        </div>
      </div>

      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
}

// ============== 设置按钮组件 ==============
interface SettingsButtonProps {
  onClick: () => void;
  isExpanded: boolean;
}

export function SidebarSettingsButton({ onClick, isExpanded }: SettingsButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`
        w-full flex items-center gap-3 rounded-xl transition-all duration-200
        ${isExpanded ? 'px-3 py-2.5 justify-between bg-[#23272f]/80 hover:bg-[#2d323c]/80' : 'py-2.5 justify-center'}
        active:scale-95
      `}
    >
      <div className="w-8 h-8 rounded-lg bg-[#2d323c] flex items-center justify-center">
        <Icons.Settings size={16} className="text-[#9ca3af]" />
      </div>
      {isExpanded && (
        <span className="text-sm text-[#9ca3af]">侧边栏设置</span>
      )}
    </button>
  );
}

export { DEFAULT_CONFIG, CONFIG_KEY };
export type { SidebarConfig };
