'use client';

import React from 'react';
import { ShieldIcon, CheckCircleIcon } from '@/components/icons';
import { Puzzle } from 'lucide-react';

// ============== 类型定义 ==============

interface DisplayComponentBase {
  type: string;
}

interface ImageComponent extends DisplayComponentBase {
  type: 'image';
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

interface ChatComponent extends DisplayComponentBase {
  type: 'chat';
  label: string;
  url: string;
  platform?: string;
  icon?: string;
}

interface LinkComponent extends DisplayComponentBase {
  type: 'link';
  label: string;
  url: string;
  color?: string;
  icon?: string;
  target?: string;
}

interface BadgeComponent extends DisplayComponentBase {
  type: 'badge';
  text: string;
  bgColor?: string;
  textColor?: string;
  borderColor?: string;
}

interface DescriptionComponent extends DisplayComponentBase {
  type: 'description';
  text: string;
  maxLines?: number;
}

interface DividerComponent extends DisplayComponentBase {
  type: 'divider';
  style?: 'solid' | 'dashed' | 'dotted';
}

interface GroupComponent extends DisplayComponentBase {
  type: 'group';
  items: DisplayComponent[];
  layout?: 'row' | 'column';
}

export type DisplayComponent =
  | ImageComponent
  | ChatComponent
  | LinkComponent
  | BadgeComponent
  | DescriptionComponent
  | DividerComponent
  | GroupComponent;

export interface DisplayData {
  layout?: 'compact' | 'full' | 'list';
  components?: DisplayComponent[];
}

export interface AppInfo {
  appName: string;
  appUrl: string;
  iconUrl?: string;
  description?: string;
}

export interface DisplayRendererProps {
  apps: Array<AppInfo & { displayData?: DisplayData | null }>;
  layout?: 'compact' | 'full' | 'list';
  className?: string;
}

// ============== 单组件渲染 ==============

function RenderComponent({ component }: { component: DisplayComponent }) {
  switch (component.type) {
    case 'image':
      return (
        <img
          src={component.url}
          alt={component.alt || ''}
          width={component.width || 28}
          height={component.height || 28}
          className="rounded-md object-cover flex-shrink-0"
          style={{ width: component.width || 28, height: component.height || 28 }}
        />
      );

    case 'chat':
      return (
        <a
          href={component.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-500/10 hover:bg-green-500/15 border border-green-500/25 rounded-lg text-xs text-green-300 font-medium transition-all duration-200 hover:shadow-sm"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          {component.label || '私信我'}
        </a>
      );

    case 'link':
      return (
        <a
          href={component.url}
          target={component.target || '_blank'}
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-500/10 hover:bg-blue-500/15 border border-blue-500/25 rounded-lg text-xs font-medium transition-all duration-200 hover:shadow-sm"
          style={component.color ? { color: component.color, borderColor: component.color + '40', backgroundColor: component.color + '10' } : { color: '#3B82F6' }}
        >
          {component.icon && <span className="text-sm">{component.icon}</span>}
          {component.label}
        </a>
      );

    case 'badge':
      return (
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold"
          style={{
            backgroundColor: component.bgColor || '#E5E7EB',
            color: component.textColor || '#374151',
            border: component.borderColor ? `1px solid ${component.borderColor}` : undefined,
          }}
        >
          {component.text}
        </span>
      );

    case 'description':
      return (
        <p
          className="text-xs text-[#9ca3af] leading-relaxed"
          style={component.maxLines ? {
            display: '-webkit-box',
            WebkitLineClamp: component.maxLines,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          } : undefined}
        >
          {component.text}
        </p>
      );

    case 'divider':
      return (
        <hr
          className="my-1.5 border-0"
          style={{
            borderTop: `1px ${component.style || 'solid'} #E5E7EB`,
          }}
        />
      );

    case 'group':
      return (
        <div className={`flex ${component.layout === 'column' ? 'flex-col' : 'flex-row flex-wrap'} gap-1.5`}>
          {component.items.map((item, i) => (
            <RenderComponent key={i} component={item} />
          ))}
        </div>
      );

    default:
      return null;
  }
}

// ============== 单应用渲染 ==============

function AppDisplayCompact({ app }: { app: AppInfo & { displayData?: DisplayData | null } }) {
  const hasCustomDisplay = app.displayData?.components && app.displayData.components.length > 0;
  const customImage = hasCustomDisplay
    ? app.displayData!.components!.find(c => c.type === 'image') as ImageComponent | undefined
    : undefined;

  return (
    <a
      href={app.appUrl || '#'}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-2 px-2.5 py-1.5 bg-[#181b22]/80 hover:bg-[#181b22] border border-blue-500/20 hover:border-blue-500/25 rounded-lg transition-all duration-200 hover:shadow-sm"
      title={`访问 ${app.appName}${app.appUrl ? ` (${app.appUrl})` : ''}`}
    >
      {/* 图标：自定义 > 应用图标 > 默认 */}
      {customImage ? (
        <RenderComponent component={customImage} />
      ) : app.iconUrl ? (
        <img src={app.iconUrl} alt={app.appName} width={20} height={20} className="rounded flex-shrink-0" style={{ width: 20, height: 20 }} />
      ) : (
        <Puzzle size={12} className="text-blue-500 flex-shrink-0" />
      )}
      <span className="text-xs text-[#e5e7eb] font-medium truncate max-w-[120px]">{app.appName}</span>
      <CheckCircleIcon size={12} className="text-green-500 flex-shrink-0 opacity-70 group-hover:opacity-100 transition-opacity" />
    </a>
  );
}

function AppDisplayFull({ app }: { app: AppInfo & { displayData?: DisplayData | null } }) {
  const hasCustomDisplay = app.displayData?.components && app.displayData.components.length > 0;
  const customImage = hasCustomDisplay
    ? app.displayData!.components!.find(c => c.type === 'image') as ImageComponent | undefined
    : undefined;
  const otherComponents = hasCustomDisplay
    ? app.displayData!.components!.filter(c => c.type !== 'image')
    : [];

  return (
    <div className="lg-card rounded-xl p-3 space-y-2">
      {/* 头部：图标 + 应用名 */}
      <div className="flex items-center gap-2.5">
        {customImage ? (
          <RenderComponent component={customImage} />
        ) : app.iconUrl ? (
          <img src={app.iconUrl} alt={app.appName} width={32} height={32} className="rounded-lg flex-shrink-0" style={{ width: 32, height: 32 }} />
        ) : (
          <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center flex-shrink-0">
            <Puzzle size={14} className="text-blue-500" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <a
              href={app.appUrl || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-semibold text-[#f9fafb] hover:text-blue-400 transition-colors"
            >
              {app.appName}
            </a>
            <CheckCircleIcon size={12} className="text-green-500 flex-shrink-0" />
          </div>
          {app.description && (
            <p className="text-[10px] text-[#6b7280] truncate">{app.description}</p>
          )}
        </div>
      </div>

      {/* 自定义组件 */}
      {otherComponents.length > 0 && (
        <div className="space-y-1.5">
          {otherComponents.map((comp, i) => (
            <RenderComponent key={i} component={comp} />
          ))}
        </div>
      )}

      {/* 无自定义数据时显示默认样式 */}
      {!hasCustomDisplay && (
        <a
          href={app.appUrl || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-medium"
        >
          访问应用
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M7 17L17 7M17 7H7M17 7V17" />
          </svg>
        </a>
      )}
    </div>
  );
}

function AppDisplayList({ app }: { app: AppInfo & { displayData?: DisplayData | null } }) {
  const hasCustomDisplay = app.displayData?.components && app.displayData.components.length > 0;
  const customImage = hasCustomDisplay
    ? app.displayData!.components!.find(c => c.type === 'image') as ImageComponent | undefined
    : undefined;
  const otherComponents = hasCustomDisplay
    ? app.displayData!.components!.filter(c => c.type !== 'image')
    : [];

  return (
    <div className="flex items-start gap-3 py-2">
      {/* 图标 */}
      {customImage ? (
        <RenderComponent component={customImage} />
      ) : app.iconUrl ? (
        <img src={app.iconUrl} alt={app.appName} width={28} height={28} className="rounded-lg flex-shrink-0 mt-0.5" style={{ width: 28, height: 28 }} />
      ) : (
        <div className="w-7 h-7 bg-blue-500/10 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
          <Puzzle size={12} className="text-blue-500" />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <a
            href={app.appUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-[#f9fafb] hover:text-blue-400 transition-colors"
          >
            {app.appName}
          </a>
          <CheckCircleIcon size={11} className="text-green-500" />
        </div>
        {otherComponents.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-1">
            {otherComponents.map((comp, i) => (
              <RenderComponent key={i} component={comp} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============== 主渲染器 ==============

export default function DisplayRenderer({ apps, layout = 'compact', className = '' }: DisplayRendererProps) {
  if (!apps || apps.length === 0) return null;

  return (
    <div className={`bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-500/20 rounded-xl p-3 ${className}`}>
      <div className="flex items-start gap-2.5">
        <div className="w-7 h-7 bg-blue-500/15 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
          <ShieldIcon size={14} className="text-blue-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-semibold text-blue-300">可信认证</span>
            <span className="px-1.5 py-0.5 bg-blue-500/15 text-blue-400 text-[10px] font-medium rounded-full">
              {apps.length} 个应用
            </span>
          </div>

          {layout === 'compact' && (
            <div className="flex flex-wrap gap-1.5">
              {apps.map((app, idx) => (
                <AppDisplayCompact key={idx} app={app} />
              ))}
            </div>
          )}

          {layout === 'full' && (
            <div className="space-y-2">
              {apps.map((app, idx) => (
                <AppDisplayFull key={idx} app={app} />
              ))}
            </div>
          )}

          {layout === 'list' && (
            <div className="divide-y divide-blue-100/50">
              {apps.map((app, idx) => (
                <AppDisplayList key={idx} app={app} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
