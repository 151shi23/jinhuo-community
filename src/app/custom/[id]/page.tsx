'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { BackIcon, LoadingIcon } from '@/components/ui-icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface CustomConfig {
  type?: 'page' | 'widget';
  title?: string;
  description?: string;
  components?: CustomComponent[];
  theme?: {
    backgroundColor?: string;
    textColor?: string;
    primaryColor?: string;
    secondaryColor?: string;
    accentColor?: string;
  };
}

interface CustomStyle {
  backgroundColor?: string;
  backgroundImage?: string; // 渐变背景
  textColor?: string;
  borderColor?: string;
  padding?: string | number;
  margin?: string | number;
  borderRadius?: string | number;
  borderWidth?: string | number;
  borderStyle?: string;
  boxShadow?: string;
  opacity?: number;
  width?: string | number;
  maxWidth?: string | number;
  minWidth?: string | number;
  height?: string | number;
  minHeight?: string | number;
  textAlign?: 'left' | 'center' | 'right';
  fontWeight?: string | number;
  lineHeight?: string | number;
  letterSpacing?: string | number;

  // 高级样式
  backdropFilter?: string; // 模糊效果
  transform?: string; // 3D变换
  transition?: string; // 过渡动画
  overflow?: 'visible' | 'hidden' | 'scroll' | 'auto';

  // 定位
  position?: 'static' | 'relative' | 'absolute' | 'fixed' | 'sticky';
  top?: string | number;
  bottom?: string | number;
  left?: string | number;
  right?: string | number;
  zIndex?: number;

  // 响应式
  responsive?: {
    mobile?: Partial<CustomStyle>;
    tablet?: Partial<CustomStyle>;
    desktop?: Partial<CustomStyle>;
  };
}

interface CustomComponent {
  type: 'button' | 'banner' | 'text' | 'image' | 'link' | 'card' | 'list' | 'container' | 'api-data' |
        'input' | 'select' | 'checkbox' | 'switch' | 'divider' | 'badge' | 'spacer' | 'tabs' | 'accordion' | 'progress' |
        'form' | 'conditional' | 'loop' | 'dynamic-text' | 'modal' | 'iframe' | 'svg-icon' | 'paywall';
  id: string;
  data: any;
  style?: CustomStyle;
}

// 将 CustomStyle 转换为 React.CSSProperties（处理键名映射和 CSS 自定义属性）
function toCSSProperties(s: CustomStyle): React.CSSProperties {
  const css: React.CSSProperties & Record<string, string | number | undefined> = {};
  const mapping: Record<string, string> = {
    backgroundColor: 'backgroundColor',
    backgroundImage: 'backgroundImage',
    textColor: 'color',
    borderColor: 'borderColor',
    padding: 'padding',
    margin: 'margin',
    borderRadius: 'borderRadius',
    borderWidth: 'borderWidth',
    borderStyle: 'borderStyle',
    boxShadow: 'boxShadow',
    opacity: 'opacity',
    width: 'width',
    maxWidth: 'maxWidth',
    minWidth: 'minWidth',
    height: 'height',
    minHeight: 'minHeight',
    textAlign: 'textAlign',
    fontWeight: 'fontWeight',
    lineHeight: 'lineHeight',
    letterSpacing: 'letterSpacing',
    backdropFilter: 'backdropFilter',
    transform: 'transform',
    transition: 'transition',
    overflow: 'overflow',
    position: 'position',
    top: 'top',
    bottom: 'bottom',
    left: 'left',
    right: 'right',
    zIndex: 'zIndex',
  };
  for (const [k, v] of Object.entries(mapping)) {
    const val = (s as any)[k];
    if (val !== undefined) (css as any)[v] = val;
  }
  // 透传任何其他键（包含 --radix-* 等 CSS 自定义属性）
  for (const [k, v] of Object.entries(s)) {
    if (k in mapping || k === 'responsive') continue;
    (css as any)[k] = v as any;
  }
  return css;
}

// 错误边界组件
interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  componentId?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class ComponentErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error(`自定义界面组件错误 [${this.props.componentId || 'unknown'}]:`, error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="bg-red-500/10 border border-red-500/25 rounded-xl p-4 m-4">
          <p className="text-sm text-red-300 font-medium">⚠️ 组件渲染出错</p>
          <p className="text-xs text-red-400 mt-1">{this.state.error?.message}</p>
          {this.props.componentId && (
            <p className="text-xs text-red-500 mt-1">组件ID: {this.props.componentId}</p>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}

export default function CustomPagePage() {
  const router = useRouter();
  const params = useParams();
  const postId = params.id as string;
  
  const [config, setConfig] = useState<CustomConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // 全局弹窗状态
  const [modals, setModals] = useState<Record<string, boolean>>({});

  // 打开/关闭弹窗
  const toggleModal = (modalId: string, show?: boolean) => {
    setModals(prev => ({
      ...prev,
      [modalId]: show !== undefined ? show : !prev[modalId]
    }));
  };

  useEffect(() => {
    loadCustomPage();
  }, [postId]);

  const loadCustomPage = async () => {
    try {
      const response = await fetch(`/api/posts/${postId}`);
      const data = await response.json();
      
      if (!data.success || !data.post.customConfig) {
        setError('此帖子未配置自定义界面');
        return;
      }

      // 增强JSON解析错误处理
      let parsedConfig: CustomConfig;
      try {
        parsedConfig = JSON.parse(data.post.customConfig);
      } catch (parseError) {
        console.error('JSON解析失败:', parseError);
        setError('自定义界面配置格式错误，请检查JSON格式');
        return;
      }

      // 验证配置格式
      if (!parsedConfig || typeof parsedConfig !== 'object') {
        setError('自定义界面配置格式不正确');
        return;
      }

      // 确保components是数组
      if (!parsedConfig.components || !Array.isArray(parsedConfig.components)) {
        parsedConfig.components = [];
      }

      setConfig(parsedConfig);
    } catch (error) {
      console.error('加载自定义界面失败:', error);
      setError('加载自定义界面失败');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <LoadingIcon className="w-12 h-12 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (error || !config) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <p className="text-[#9ca3af] mb-4">{error || '配置不存在'}</p>
          <button
            onClick={() => router.back()}
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            返回
          </button>
        </div>
      </div>
    );
  }

  // 应用主题样式
  const theme = config.theme || {};
  const backgroundColor = theme.backgroundColor || '#f9fafb';
  const textColor = theme.textColor || '#1f2937';

  return (
    <ResponsiveLayout title="自定义界面" showRightPanel={false}>
    <div 
      className="min-h-screen pb-20 lg:pb-0"
      style={{ backgroundColor, color: textColor }}
    >
      {/* 顶部导航栏 */}
      <div className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex items-center justify-between h-14">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb]"
            >
              <BackIcon className="w-5 h-5" />
              <span className="text-sm">返回</span>
            </button>
            <h1 className="text-lg font-semibold text-[#f9fafb]">
              {config.title || '自定义界面'}
            </h1>
            <div className="w-16"></div>
          </div>
        </div>
      </div>

      {/* 页面内容 */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        {config.description && (
          <div className="mb-6">
            <p className="text-[#9ca3af] text-sm leading-relaxed">{config.description}</p>
          </div>
        )}

        {/* 渲染组件 */}
        {config.components && config.components.length > 0 ? (
          <div>
            {config.components.map((component) => (
              <ComponentErrorBoundary
                key={component.id}
                componentId={component.id}
                fallback={
                  <div className="bg-red-500/10 border border-red-500/25 rounded-xl p-4 m-4">
                    <p className="text-sm text-red-300 font-medium">⚠️ 组件渲染出错</p>
                    <p className="text-xs text-red-400 mt-1">组件类型: {component.type}</p>
                    <p className="text-xs text-red-500 mt-1">组件ID: {component.id}</p>
                  </div>
                }
              >
                <ComponentRenderer
                  component={component}
                  theme={theme}
                  postId={postId}
                />
              </ComponentErrorBoundary>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 text-[#6b7280]">
            <div className="text-4xl mb-3">📋</div>
            <p>暂无组件内容</p>
          </div>
        )}
      </div>
    </div>
    </ResponsiveLayout>
  );
}

function ComponentRenderer({ component, theme, postId }: { component: CustomComponent; theme: any; postId?: string }) {
  // 数据验证和默认值处理
  const style = component.style || {};
  const data = component.data || {};
  const primaryColor = theme?.primaryColor || '#3b82f6';
  const secondaryColor = theme?.secondaryColor || '#6366f1';
  const accentColor = theme?.accentColor || '#f59e0b';

  // 处理padding和margin
  const padding = style.padding !== undefined ? (typeof style.padding === 'number' ? `${style.padding}px` : style.padding) : undefined;
  const margin = style.margin !== undefined ? (typeof style.margin === 'number' ? `${style.margin}px` : style.margin) : undefined;
  const borderRadius = style.borderRadius !== undefined ? (typeof style.borderRadius === 'number' ? `${style.borderRadius}px` : style.borderRadius) : undefined;
  const borderWidth = style.borderWidth !== undefined ? (typeof style.borderWidth === 'number' ? `${style.borderWidth}px` : style.borderWidth) : undefined;

  // 组件类型验证
  if (!component.type) {
    return (
      <div className="bg-yellow-500/10 border border-yellow-500/25 rounded-xl p-4 m-4">
        <p className="text-sm text-yellow-300">⚠️ 组件类型未定义</p>
      </div>
    );
  }

  switch (component.type) {
    case 'button':
      return (
        <button
          onClick={() => {
            if (data.url) {
              window.open(data.url, '_blank');
            }
          }}
          className="font-medium text-white transition-all hover:opacity-90 shadow-md"
          style={{
            backgroundColor: data.backgroundColor || data.color || primaryColor,
            color: data.textColor || '#ffffff',
            fontSize: data.size || '16px',
            padding: padding || '16px 24px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || 0,
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor,
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            textAlign: style.textAlign || 'center',
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing,
            opacity: style.opacity,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin', 'borderRadius', 'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'width', 'maxWidth', 'height', 'minHeight', 'textAlign', 'fontWeight', 'lineHeight', 'letterSpacing', 'opacity', 'backgroundColor', 'textColor'].includes(key))
            )
          }}
        >
          {component.data.text || '按钮'}
        </button>
      );

    case 'banner':
      return (
        <div
          className="shadow-md"
          style={{
            backgroundColor: component.data.backgroundColor || component.data.color || primaryColor,
            color: component.data.textColor || '#ffffff',
            padding: padding || '16px 24px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || 0,
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor,
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            textAlign: style.textAlign || 'center',
            opacity: style.opacity,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin', 'borderRadius', 'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'width', 'maxWidth', 'height', 'minHeight', 'textAlign', 'opacity', 'backgroundColor', 'textColor'].includes(key))
            )
          }}
        >
          <p style={{ 
            fontSize: component.data.size || '16px',
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing
          }}>
            {component.data.text || '横幅'}
          </p>
        </div>
      );

    case 'text':
      return (
        <div
          className="shadow-sm"
          style={{
            backgroundColor: component.data.backgroundColor || style.backgroundColor || '#ffffff',
            color: component.data.textColor || style.textColor || '#1f2937',
            padding: padding || '16px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || '1px',
            borderStyle: style.borderStyle || 'solid',
            borderColor: component.data.borderColor || style.borderColor || '#e5e7eb',
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            textAlign: style.textAlign || 'left',
            opacity: style.opacity,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin', 'borderRadius', 'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'width', 'maxWidth', 'height', 'minHeight', 'textAlign', 'opacity', 'backgroundColor', 'textColor'].includes(key))
            )
          }}
        >
          <p style={{ 
            fontSize: component.data.size || '14px',
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing
          }}>
            {component.data.content || '文本内容'}
          </p>
        </div>
      );

    case 'image':
      return (
        <div
          className="shadow-sm overflow-hidden"
          style={{
            backgroundColor: component.data.backgroundColor || style.backgroundColor || 'transparent',
            padding: padding || 0,
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || 0,
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor,
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            opacity: style.opacity,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin', 'borderRadius', 'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'width', 'maxWidth', 'height', 'minHeight', 'opacity', 'backgroundColor'].includes(key))
            )
          }}
        >
          <img
            src={component.data.url}
            alt={component.data.alt || '图片'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: component.data.objectFit || 'cover',
              maxHeight: component.data.maxHeight || '400px',
            }}
          />
        </div>
      );

    case 'link':
      return (
        <a
          href={component.data.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between shadow-sm hover:shadow-md transition-all"
          style={{
            backgroundColor: component.data.backgroundColor || style.backgroundColor || '#ffffff',
            color: component.data.textColor || style.textColor || '#1f2937',
            padding: padding || '12px 16px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || '1px',
            borderStyle: style.borderStyle || 'solid',
            borderColor: component.data.borderColor || style.borderColor || '#e5e7eb',
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            textAlign: style.textAlign || 'left',
            opacity: style.opacity,
            textDecoration: 'none',
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin', 'borderRadius', 'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'width', 'maxWidth', 'height', 'minHeight', 'textAlign', 'opacity', 'backgroundColor', 'textColor'].includes(key))
            )
          }}
        >
          <span style={{ 
            fontSize: component.data.size || '14px',
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing
          }}>
            {component.data.text || '链接'}
          </span>
          <svg style={{ width: '20px', height: '20px', color: component.data.textColor || style.textColor || '#9ca3af' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      );

    case 'card':
      return (
        <div
          className="shadow-md"
          style={{
            backgroundColor: component.data.backgroundColor || style.backgroundColor || '#ffffff',
            color: component.data.textColor || style.textColor || '#1f2937',
            padding: padding || '24px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || '1px',
            borderStyle: style.borderStyle || 'solid',
            borderColor: component.data.borderColor || style.borderColor || '#e5e7eb',
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            textAlign: style.textAlign || 'left',
            opacity: style.opacity,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin', 'borderRadius', 'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'width', 'maxWidth', 'height', 'minHeight', 'textAlign', 'opacity', 'backgroundColor', 'textColor'].includes(key))
            )
          }}
        >
          {component.data.title && (
            <h3 style={{ 
              fontSize: '18px', 
              fontWeight: 'bold', 
              marginBottom: '12px',
              color: component.data.titleColor || style.textColor || '#1f2937'
            }}>
              {component.data.title}
            </h3>
          )}
          {component.data.content && (
            <p style={{ 
              fontSize: component.data.contentSize || '14px',
              lineHeight: style.lineHeight || '1.6',
              marginBottom: component.data.imageUrl ? '16px' : 0
            }}>
              {component.data.content}
            </p>
          )}
          {component.data.imageUrl && (
            <div
              style={{
                width: '100%',
                borderRadius: borderRadius || '8px',
                overflow: 'hidden',
                backgroundColor: '#f9fafb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <img
                src={component.data.imageUrl}
                alt={component.data.title || '卡片图片'}
                style={{
                  maxWidth: '100%',
                  maxHeight: '400px',
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain'
                }}
              />
            </div>
          )}
        </div>
      );

    case 'list':
      return (
        <div
          className="shadow-sm overflow-hidden"
          style={{
            backgroundColor: component.data.backgroundColor || style.backgroundColor || '#ffffff',
            color: component.data.textColor || style.textColor || '#1f2937',
            padding: padding || 0,
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || '1px',
            borderStyle: style.borderStyle || 'solid',
            borderColor: component.data.borderColor || style.borderColor || '#e5e7eb',
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            opacity: style.opacity,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin', 'borderRadius', 'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'width', 'maxWidth', 'height', 'minHeight', 'opacity', 'backgroundColor', 'textColor'].includes(key))
            )
          }}
        >
          {component.data.items && component.data.items.map((item: any, index: number) => (
            <div
              key={index}
              className={`flex items-center justify-between hover:opacity-75 transition-opacity ${
                item.url ? 'cursor-pointer' : ''
              }`}
              style={{
                padding: '12px 16px',
                borderBottom: index < component.data.items.length - 1 ? `1px solid ${component.data.borderColor || style.borderColor || '#e5e7eb'}` : 'none',
                backgroundColor: item.backgroundColor || 'transparent',
              }}
              onClick={() => {
                if (item.url) window.open(item.url, '_blank');
              }}
            >
              <div style={{ flex: 1 }}>
                <p style={{ 
                  fontSize: component.data.size || '14px',
                  fontWeight: style.fontWeight || '500',
                  color: item.textColor || component.data.textColor || style.textColor || '#1f2937',
                  marginBottom: item.description ? '4px' : 0
                }}>
                  {item.title || item.text}
                </p>
                {item.description && (
                  <p style={{ fontSize: '12px', color: '#9ca3af' }}>
                    {item.description}
                  </p>
                )}
              </div>
              {item.url && (
                <svg style={{ width: '16px', height: '16px', color: component.data.textColor || style.textColor || '#9ca3af', marginLeft: '12px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              )}
            </div>
          ))}
        </div>
      );

    case 'container':
      const layoutMode = component.data.layout || 'vertical';
      const gap = component.data.gap || 16;
      const align = component.data.align || 'stretch';
      const justify = component.data.justify || 'flex-start';
      const wrap = component.data.wrap !== false;

      return (
        <div
          style={{
            backgroundColor: component.data.backgroundColor || style.backgroundColor || 'transparent',
            padding: padding || 0,
            margin: margin || 0,
            borderRadius: borderRadius || 0,
            borderWidth: borderWidth || 0,
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor,
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            height: style.height,
            minHeight: style.minHeight,
            display: layoutMode === 'grid' ? 'grid' : 'flex',
            flexDirection: layoutMode === 'vertical' ? 'column' : layoutMode === 'horizontal' ? 'row' : 'column',
            gridTemplateColumns: layoutMode === 'grid' ? `repeat(${component.data.columns || 2}, 1fr)` : undefined,
            gap: `${gap}px`,
            alignItems: align,
            justifyContent: justify,
            flexWrap: wrap ? 'wrap' : 'nowrap',
            opacity: style.opacity,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin', 'borderRadius', 'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'width', 'maxWidth', 'height', 'minHeight', 'opacity', 'backgroundColor'].includes(key))
            )
          }}
        >
          {component.data.children && component.data.children.map((child: CustomComponent, index: number) => (
            <ComponentRenderer
              key={child.id || index}
              component={child}
              theme={theme}
            />
          ))}
        </div>
      );

    case 'api-data':
      return <ApiDataRenderer component={component} theme={theme} />;

    // ========== 新增交互组件 ==========
    case 'input':
      return (
        <div style={{ width: style.width || '100%', margin: margin || 0 }}>
          {component.data.label && (
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontSize: component.data.labelSize || '14px',
              fontWeight: component.data.labelWeight || '500',
              color: component.data.labelColor || style.textColor || '#1f2937'
            }}>
              {component.data.label}
              {component.data.required && <span style={{ color: '#ef4444', marginLeft: '4px' }}>*</span>}
            </label>
          )}
          <input
            type={component.data.type || 'text'}
            placeholder={component.data.placeholder || ''}
            defaultValue={component.data.defaultValue || ''}
            disabled={component.data.disabled || false}
            style={{
              width: '100%',
              padding: padding || '12px 16px',
              backgroundColor: component.data.backgroundColor || style.backgroundColor || '#ffffff',
              color: style.textColor || '#1f2937',
              border: `${borderWidth || '1px'} ${style.borderStyle || 'solid'} ${style.borderColor || '#e5e7eb'}`,
              borderRadius: borderRadius || '8px',
              fontSize: component.data.size || '14px',
              opacity: component.data.disabled ? 0.6 : style.opacity,
              transition: style.transition,
              transform: style.transform,
              backdropFilter: style.backdropFilter,
              ...Object.fromEntries(
                Object.entries(style).filter(([key]) => !['width', 'padding', 'backgroundColor', 'borderColor', 'borderRadius', 'borderWidth', 'borderStyle', 'opacity', 'transition', 'transform', 'backdropFilter'].includes(key))
              )
            }}
            onChange={(e) => {
              if (component.data.onChange) {
                // 简单的事件处理
                console.log('Input changed:', e.target.value);
              }
            }}
          />
          {component.data.helperText && (
            <p style={{ 
              marginTop: '4px', 
              fontSize: '12px', 
              color: component.data.helperTextColor || '#6b7280' 
            }}>
              {component.data.helperText}
            </p>
          )}
        </div>
      );

    case 'select':
      return (
        <div style={{ width: style.width || '100%', margin: margin || 0 }}>
          {component.data.label && (
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontSize: component.data.labelSize || '14px',
              fontWeight: component.data.labelWeight || '500',
              color: component.data.labelColor || style.textColor || '#1f2937'
            }}>
              {component.data.label}
              {component.data.required && <span style={{ color: '#ef4444', marginLeft: '4px' }}>*</span>}
            </label>
          )}
          <select
            defaultValue={component.data.defaultValue || ''}
            disabled={component.data.disabled || false}
            style={{
              width: '100%',
              padding: padding || '12px 16px',
              backgroundColor: component.data.backgroundColor || style.backgroundColor || '#ffffff',
              color: style.textColor || '#1f2937',
              border: `${borderWidth || '1px'} ${style.borderStyle || 'solid'} ${style.borderColor || '#e5e7eb'}`,
              borderRadius: borderRadius || '8px',
              fontSize: component.data.size || '14px',
              opacity: component.data.disabled ? 0.6 : style.opacity,
              transition: style.transition,
              transform: style.transform,
              cursor: component.data.disabled ? 'not-allowed' : 'pointer',
              ...Object.fromEntries(
                Object.entries(style).filter(([key]) => !['width', 'padding', 'backgroundColor', 'borderColor', 'borderRadius', 'borderWidth', 'borderStyle', 'opacity', 'transition', 'transform', 'cursor'].includes(key))
              )
            }}
          >
            {component.data.placeholder && (
              <option value="" disabled>{component.data.placeholder}</option>
            )}
            {component.data.options && component.data.options.map((option: any, idx: number) => (
              <option key={idx} value={option.value}>
                {option.label || option.text}
              </option>
            ))}
          </select>
        </div>
      );

    case 'checkbox':
      const [checked, setChecked] = useState(component.data.defaultChecked || false);
      return (
        <label style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '8px',
          padding: padding || '8px 0',
          margin: margin || 0,
          cursor: component.data.disabled ? 'not-allowed' : 'pointer',
          opacity: component.data.disabled ? 0.6 : style.opacity,
          transition: style.transition,
          ...Object.fromEntries(
            Object.entries(style).filter(([key]) => !['display', 'alignItems', 'gap', 'padding', 'margin', 'cursor', 'opacity', 'transition'].includes(key))
          )
        }}>
          <div
            style={{
              width: '20px',
              height: '20px',
              border: `2px solid ${checked ? (component.data.checkedColor || primaryColor) : (style.borderColor || '#e5e7eb')}`,
              borderRadius: component.data.rounded ? '4px' : '50%',
              backgroundColor: checked ? (component.data.checkedColor || primaryColor) : 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: style.transition || 'all 0.2s',
              backdropFilter: style.backdropFilter,
              transform: style.transform,
            }}
          >
            {checked && (
              <svg style={{ width: '14px', height: '14px', color: '#ffffff' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </div>
          <span style={{ 
            fontSize: component.data.size || '14px',
            color: style.textColor || '#1f2937',
            fontWeight: component.data.fontWeight || '400'
          }}>
            {component.data.label}
          </span>
        </label>
      );

    case 'switch':
      const [switchOn, setSwitchOn] = useState(component.data.defaultOn || false);
      return (
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          padding: padding || '8px 0',
          margin: margin || 0,
          ...Object.fromEntries(
            Object.entries(style).filter(([key]) => !['display', 'alignItems', 'justifyContent', 'padding', 'margin'].includes(key))
          )
        }}>
          {component.data.label && (
            <span style={{ 
              fontSize: component.data.labelSize || '14px',
              color: style.textColor || '#1f2937',
              fontWeight: component.data.labelWeight || '500'
            }}>
              {component.data.label}
            </span>
          )}
          <button
            type="button"
            disabled={component.data.disabled}
            onClick={() => setSwitchOn(!switchOn)}
            style={{
              width: component.data.size === 'large' ? '56px' : '44px',
              height: component.data.size === 'large' ? '32px' : '24px',
              backgroundColor: switchOn ? (component.data.onColor || primaryColor) : (component.data.offColor || '#e5e7eb'),
              borderRadius: component.data.size === 'large' ? '16px' : '12px',
              position: 'relative',
              transition: style.transition || 'all 0.3s',
              transform: style.transform,
              cursor: component.data.disabled ? 'not-allowed' : 'pointer',
              opacity: component.data.disabled ? 0.6 : style.opacity,
              backdropFilter: style.backdropFilter,
              border: component.data.borderWidth ? `${component.data.borderWidth}px solid ${component.data.borderColor}` : 'none'
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: '2px',
                left: switchOn ? (component.data.size === 'large' ? '26px' : '22px') : '2px',
                width: component.data.size === 'large' ? '28px' : '20px',
                height: component.data.size === 'large' ? '28px' : '20px',
                backgroundColor: '#ffffff',
                borderRadius: '50%',
                transition: style.transition || 'all 0.3s',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
              }}
            />
          </button>
        </div>
      );

    case 'divider':
      return (
        <div
          style={{
            width: style.width || '100%',
            height: component.data.height || '1px',
            backgroundColor: component.data.color || style.borderColor || '#e5e7eb',
            margin: margin || '16px 0',
            border: 'none',
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['width', 'height', 'backgroundColor', 'margin', 'border'].includes(key))
            )
          }}
        />
      );

    case 'badge':
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: component.data.padding || '4px 10px',
            backgroundColor: component.data.variant === 'success' ? '#d1fae5' :
                           component.data.variant === 'warning' ? '#fef3c7' :
                           component.data.variant === 'error' ? '#fee2e2' :
                           component.data.variant === 'info' ? '#dbeafe' :
                           component.data.backgroundColor || primaryColor,
            color: component.data.variant === 'success' ? '#065f46' :
                   component.data.variant === 'warning' ? '#92400e' :
                   component.data.variant === 'error' ? '#991b1b' :
                   component.data.variant === 'info' ? '#1e40af' :
                   component.data.textColor || '#ffffff',
            borderRadius: component.data.round ? '9999px' : (borderRadius || '6px'),
            fontSize: component.data.size || '12px',
            fontWeight: component.data.fontWeight || '500',
            margin: margin || 0,
            border: component.data.borderWidth ? `${component.data.borderWidth}px solid ${component.data.borderColor}` : 'none',
            transition: style.transition,
            transform: style.transform,
            backdropFilter: style.backdropFilter,
            opacity: style.opacity,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['display', 'alignItems', 'padding', 'backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight', 'margin', 'border', 'transition', 'transform', 'backdropFilter', 'opacity'].includes(key))
            )
          }}
        >
          {component.data.icon && <span style={{ marginRight: '4px' }}>{component.data.icon}</span>}
          {component.data.text || 'Badge'}
        </span>
      );

    case 'spacer':
      const spacerHeight = component.data.height || component.data.size || 16;
      return (
        <div
          style={{
            height: typeof spacerHeight === 'number' ? `${spacerHeight}px` : spacerHeight,
            width: style.width || '100%',
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['height', 'width'].includes(key))
            )
          }}
        />
      );

    case 'tabs':
      const [activeTab, setActiveTab] = useState(component.data.defaultTab || 0);
      return (
        <div style={{ margin: margin || 0, ...toCSSProperties(style) }}>
          {/* Tab 标题栏 */}
          <div
            style={{
              display: 'flex',
              borderBottom: `2px solid ${component.data.borderColor || style.borderColor || '#e5e7eb'}`,
              backgroundColor: style.backgroundColor || 'transparent',
              borderRadius: `${borderRadius || '8px'} ${borderRadius || '8px'} 0 0`,
              overflow: 'hidden'
            }}
          >
            {component.data.tabs && component.data.tabs.map((tab: any, idx: number) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveTab(idx)}
                style={{
                  flex: 1,
                  padding: component.data.tabPadding || '12px 16px',
                  backgroundColor: activeTab === idx ? (component.data.activeColor || primaryColor) : 'transparent',
                  color: activeTab === idx ? '#ffffff' : (style.textColor || '#1f2937'),
                  fontSize: component.data.tabSize || '14px',
                  fontWeight: activeTab === idx ? '600' : '500',
                  border: 'none',
                  cursor: 'pointer',
                  transition: style.transition || 'all 0.2s',
                  position: 'relative',
                  transform: style.transform,
                  backdropFilter: style.backdropFilter,
                  ...Object.fromEntries(
                    Object.entries(style).filter(([key]) => !['display', 'borderBottom', 'backgroundColor', 'borderRadius', 'overflow', 'flex', 'padding', 'color', 'fontSize', 'fontWeight', 'border', 'cursor', 'transition', 'position', 'transform', 'backdropFilter'].includes(key))
                  )
                }}
              >
                {tab.icon && <span style={{ marginRight: '4px' }}>{tab.icon}</span>}
                {tab.title || tab.label}
              </button>
            ))}
          </div>
          {/* Tab 内容 */}
          <div
            style={{
              padding: component.data.contentPadding || '16px',
              backgroundColor: style.backgroundColor || '#ffffff',
              borderRadius: `0 0 ${borderRadius || '8px'} ${borderRadius || '8px'}`,
              border: component.data.showBorder ? `1px solid ${component.data.borderColor || style.borderColor || '#e5e7eb'}` : 'none',
              borderTop: 'none'
            }}
          >
            {component.data.tabs && component.data.tabs[activeTab] && component.data.tabs[activeTab].content && (
              <div>
                {Array.isArray(component.data.tabs[activeTab].content) 
                  ? component.data.tabs[activeTab].content.map((child: CustomComponent, cIdx: number) => (
                      <ComponentRenderer key={cIdx} component={child} theme={theme} />
                    ))
                  : typeof component.data.tabs[activeTab].content === 'string'
                    ? <p>{component.data.tabs[activeTab].content}</p>
                    : <ComponentRenderer component={component.data.tabs[activeTab].content} theme={theme} />
                }
              </div>
            )}
          </div>
        </div>
      );

    case 'accordion':
      const [openItems, setOpenItems] = useState<Set<number>>(
        new Set(component.data.defaultOpen || (component.data.multiple ? [] : [0]))
      );

      const toggleAccordion = (index: number) => {
        setOpenItems(prev => {
          const newSet = new Set(prev);
          if (component.data.multiple) {
            if (newSet.has(index)) {
              newSet.delete(index);
            } else {
              newSet.add(index);
            }
          } else {
            if (newSet.has(index)) {
              newSet.clear();
            } else {
              newSet.clear();
              newSet.add(index);
            }
          }
          return newSet;
        });
      };

      return (
        <div style={{ margin: margin || 0, ...toCSSProperties(style) }}>
          {component.data.items && component.data.items.map((item: any, index: number) => {
            const isOpen = openItems.has(index);
            return (
              <div
                key={index}
                style={{
                  border: component.data.showBorder ? `1px solid ${component.data.borderColor || style.borderColor || '#e5e7eb'}` : 'none',
                  borderRadius: borderRadius || '8px',
                  marginBottom: component.data.gap ? `${component.data.gap}px` : '8px',
                  overflow: 'hidden',
                  backgroundColor: style.backgroundColor || '#ffffff',
                  transition: style.transition,
                  backdropFilter: style.backdropFilter,
                  transform: style.transform,
                }}
              >
                <button
                  type="button"
                  onClick={() => toggleAccordion(index)}
                  style={{
                    width: '100%',
                    padding: component.data.headerPadding || '16px',
                    backgroundColor: isOpen ? (component.data.headerActiveColor || primaryColor) : 'transparent',
                    color: isOpen ? '#ffffff' : (style.textColor || '#1f2937'),
                    border: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    transition: style.transition || 'all 0.2s',
                  }}
                >
                  <span style={{ 
                    fontSize: component.data.headerSize || '15px',
                    fontWeight: component.data.headerWeight || '600',
                    flex: 1,
                    textAlign: 'left'
                  }}>
                    {item.icon && <span style={{ marginRight: '8px' }}>{item.icon}</span>}
                    {item.title || item.label}
                  </span>
                  <svg
                    style={{
                      width: '20px',
                      height: '20px',
                      transition: 'transform 0.3s',
                      transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)'
                    }}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {isOpen && item.content && (
                  <div
                    style={{
                      padding: component.data.contentPadding || '16px',
                      borderTop: component.data.showDivider ? `1px solid ${style.borderColor || '#e5e7eb'}` : 'none',
                      animation: 'fadeIn 0.2s ease-in'
                    }}
                  >
                    {Array.isArray(item.content)
                      ? item.content.map((child: CustomComponent, cIdx: number) => (
                          <ComponentRenderer key={cIdx} component={child} theme={theme} />
                        ))
                      : typeof item.content === 'string'
                        ? <p>{item.content}</p>
                        : <ComponentRenderer component={item.content} theme={theme} />
                    }
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );

    case 'progress':
      const progressValue = Math.min(100, Math.max(0, component.data.value || 0));
      return (
        <div style={{ width: style.width || '100%', margin: margin || 0 }}>
          {component.data.showLabel && (
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              marginBottom: '8px',
              fontSize: component.data.labelSize || '14px',
              color: style.textColor || '#1f2937'
            }}>
              <span>{component.data.label || '进度'}</span>
              <span style={{ fontWeight: '600' }}>{progressValue}%</span>
            </div>
          )}
          <div
            style={{
              width: '100%',
              height: component.data.height || '8px',
              backgroundColor: component.data.backgroundColor || '#e5e7eb',
              borderRadius: borderRadius || '4px',
              overflow: 'hidden',
              transition: style.transition,
              backdropFilter: style.backdropFilter,
              transform: style.transform,
              ...Object.fromEntries(
                Object.entries(style).filter(([key]) => !['width', 'height', 'backgroundColor', 'borderRadius', 'overflow', 'transition', 'backdropFilter', 'transform'].includes(key))
              )
            }}
          >
            <div
              style={{
                width: `${progressValue}%`,
                height: '100%',
                backgroundColor: component.data.color || primaryColor,
                borderRadius: borderRadius || '4px',
                transition: component.data.animated ? 'width 0.3s ease-in-out' : 'none',
                backgroundImage: component.data.striped 
                  ? 'linear-gradient(45deg, rgba(255,255,255,.15) 25%, transparent 25%, transparent 50%, rgba(255,255,255,.15) 50%, rgba(255,255,255,.15) 75%, transparent 75%, transparent)'
                  : 'none',
                backgroundSize: component.data.striped ? '1rem 1rem' : 'auto',
                animation: component.data.animated && component.data.striped ? 'moveStripes 1s linear infinite' : 'none'
              }}
            />
          </div>
        </div>
      );

    // ========== 表单组件 ==========
    case 'form':
      const [formData, setFormData] = useState<Record<string, any>>({});
      const [formErrors, setFormErrors] = useState<Record<string, string>>({});
      const [isSubmitting, setIsSubmitting] = useState(false);

      const validateField = (fieldName: string, value: any) => {
        const field = component.data.fields.find((f: any) => f.name === fieldName);
        if (!field) return null;

        if (field.required && !value) {
          return `${field.label || fieldName}不能为空`;
        }

        if (field.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          return '请输入有效的邮箱地址';
        }

        if (field.minLength && value.length < field.minLength) {
          return `${field.label || fieldName}至少需要${field.minLength}个字符`;
        }

        if (field.maxLength && value.length > field.maxLength) {
          return `${field.label || fieldName}不能超过${field.maxLength}个字符`;
        }

        return null;
      };

      const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        // 验证所有字段
        const errors: Record<string, string> = {};
        let hasError = false;

        for (const field of component.data.fields) {
          const error = validateField(field.name, formData[field.name]);
          if (error) {
            errors[field.name] = error;
            hasError = true;
          }
        }

        setFormErrors(errors);

        if (!hasError && component.data.onSubmit) {
          try {
            await component.data.onSubmit(formData);
          } catch (error) {
            console.error('表单提交失败:', error);
          }
        }

        setIsSubmitting(false);
      };

      return (
        <form 
          onSubmit={handleSubmit}
          style={{
            padding: padding || '24px',
            backgroundColor: style.backgroundColor || '#ffffff',
            borderRadius: borderRadius || '12px',
            border: `${borderWidth || '1px'} ${style.borderStyle || 'solid'} ${style.borderColor || '#e5e7eb'}`,
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth,
            margin: margin || 0,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'backgroundColor', 'borderRadius', 'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'width', 'maxWidth', 'margin'].includes(key))
            )
          }}
        >
          {component.data.title && (
            <h3 style={{ 
              fontSize: '18px', 
              fontWeight: 'bold', 
              marginBottom: '20px',
              color: style.textColor || '#1f2937'
            }}>
              {component.data.title}
            </h3>
          )}

          {component.data.fields.map((field: any, index: number) => (
            <div key={index} style={{ marginBottom: '20px' }}>
              <label style={{ 
                display: 'block', 
                marginBottom: '8px', 
                fontSize: '14px',
                fontWeight: '500',
                color: style.textColor || '#1f2937'
              }}>
                {field.label}
                {field.required && <span style={{ color: '#ef4444', marginLeft: '4px' }}>*</span>}
              </label>

              {field.type === 'textarea' ? (
                <textarea
                  defaultValue={field.defaultValue || ''}
                  rows={field.rows || 4}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    border: `1px solid ${formErrors[field.name] ? '#ef4444' : '#e5e7eb'}`,
                    borderRadius: '8px',
                    fontSize: '14px',
                    resize: 'vertical'
                  }}
                  onChange={(e) => {
                    setFormData({ ...formData, [field.name]: e.target.value });
                    const error = validateField(field.name, e.target.value);
                    setFormErrors(prev => ({ ...prev, [field.name]: error || '' }));
                  }}
                />
              ) : (
                <input
                  type={field.type || 'text'}
                  defaultValue={field.defaultValue || ''}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    border: `1px solid ${formErrors[field.name] ? '#ef4444' : '#e5e7eb'}`,
                    borderRadius: '8px',
                    fontSize: '14px'
                  }}
                  onChange={(e) => {
                    setFormData({ ...formData, [field.name]: e.target.value });
                    const error = validateField(field.name, e.target.value);
                    setFormErrors(prev => ({ ...prev, [field.name]: error || '' }));
                  }}
                />
              )}

              {formErrors[field.name] && (
                <p style={{ marginTop: '4px', fontSize: '12px', color: '#ef4444' }}>
                  {formErrors[field.name]}
                </p>
              )}

              {field.helperText && !formErrors[field.name] && (
                <p style={{ marginTop: '4px', fontSize: '12px', color: '#6b7280' }}>
                  {field.helperText}
                </p>
              )}
            </div>
          ))}

          {component.data.submitButton && (
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                width: '100%',
                padding: '14px 24px',
                backgroundColor: component.data.submitButton.backgroundColor || primaryColor,
                color: component.data.submitButton.textColor || '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontSize: '16px',
                fontWeight: '600',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                opacity: isSubmitting ? 0.7 : 1,
                transition: 'all 0.2s'
              }}
            >
              {isSubmitting ? '提交中...' : (component.data.submitButton.text || '提交')}
            </button>
          )}
        </form>
      );

    // ========== 数据绑定与计算组件 ==========
    case 'dynamic-text':
      return (
        <div
          style={{
            padding: padding || '16px',
            margin: margin || 0,
            backgroundColor: style.backgroundColor || 'transparent',
            borderRadius: borderRadius || '8px',
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin', 'backgroundColor', 'borderRadius'].includes(key))
            )
          }}
        >
          <p style={{ 
            fontSize: component.data.size || '14px',
            color: style.textColor || '#1f2937',
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight
          }}>
            {component.data.template}
          </p>
        </div>
      );

    case 'conditional':
      const conditionMet = component.data.condition === true;
      return conditionMet ? (
        <div style={{ margin: margin || 0, ...toCSSProperties(style) }}>
          {Array.isArray(component.data.children)
            ? component.data.children.map((child: CustomComponent, index: number) => (
                <ComponentRenderer key={index} component={child} theme={theme} />
              ))
            : <ComponentRenderer component={component.data.children} theme={theme} />
          }
        </div>
      ) : component.data.elseChildren ? (
        <div style={{ margin: margin || 0, ...toCSSProperties(style) }}>
          {Array.isArray(component.data.elseChildren)
            ? component.data.elseChildren.map((child: CustomComponent, index: number) => (
                <ComponentRenderer key={index} component={child} theme={theme} />
              ))
            : <ComponentRenderer component={component.data.elseChildren} theme={theme} />
          }
        </div>
      ) : null;

    case 'loop':
      const loopData = component.data.items || [];
      return (
        <div 
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${component.data.columns || 1}, 1fr)`,
            gap: component.data.gap || '16px',
            margin: margin || 0,
            ...toCSSProperties(style)
          }}
        >
          {loopData.map((item: any, index: number) => (
            <div key={index} style={{ margin: 0 }}>
              {Array.isArray(component.data.template)
                ? component.data.template.map((child: CustomComponent, cIdx: number) => (
                    <ComponentRenderer key={cIdx} component={child} theme={theme} />
                  ))
                : <ComponentRenderer component={component.data.template} theme={theme} />
              }
            </div>
          ))}
        </div>
      );

    // ========== 弹窗组件 ==========
    case 'modal':
      return <ModalComponent component={component} theme={theme} />;

    // ========== 内嵌网页组件 ==========
    case 'iframe':
      return <IframeComponent component={component} theme={theme} />;

    // ========== SVG图标组件 ==========
    case 'svg-icon':
      return <SvgIconComponent component={component} theme={theme} />;

    // ========== 🔥币付费组件 ==========
    case 'paywall':
      return <PaywallComponent component={component} theme={theme} postId={postId || ''} />;

    default:
      return (
        <div className="bg-yellow-500/10 border border-yellow-500/25 rounded-xl p-4" style={toCSSProperties(style)}>
          <p className="text-sm text-yellow-300">
            ⚠️ 不支持的组件类型: {component.type}
          </p>
        </div>
      );
  }
}

// API数据渲染组件
function ApiDataRenderer({ component, theme }: { component: CustomComponent; theme: any }) {
  const [data, setData] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const style = component.style || {};
  const padding = style.padding !== undefined ? (typeof style.padding === 'number' ? `${style.padding}px` : style.padding) : undefined;
  const margin = style.margin !== undefined ? (typeof style.margin === 'number' ? `${style.margin}px` : style.margin) : undefined;
  const borderRadius = style.borderRadius !== undefined ? (typeof style.borderRadius === 'number' ? `${style.borderRadius}px` : style.borderRadius) : undefined;
  const borderWidth = style.borderWidth !== undefined ? (typeof style.borderWidth === 'number' ? `${style.borderWidth}px` : style.borderWidth) : undefined;

  const apiType = component.data.api;
  const params = component.data.params || {};
  const displayType = component.data.displayType || 'card-list';
  const fields = component.data.fields || {};
  const cardStyle = component.data.cardStyle || {};

  useEffect(() => {
    fetchData();
  }, [apiType, params]);

  const fetchData = async () => {
    try {
      setLoading(true);
      let apiUrl = '';
      let queryParams = new URLSearchParams();

      // 根据API类型构建URL
      switch (apiType) {
        case 'products':
          apiUrl = '/api/products';
          break;
        case 'featured-posts':
          apiUrl = '/api/posts/featured';
          if (params.limit) queryParams.append('limit', params.limit);
          if (params.offset) queryParams.append('offset', params.offset);
          if (params.categoryId) queryParams.append('categoryId', params.categoryId);
          if (params.adminOnly) queryParams.append('adminOnly', params.adminOnly);
          break;
        case 'latest-posts':
          apiUrl = '/api/posts/list';
          if (params.limit) queryParams.append('limit', params.limit);
          if (params.offset) queryParams.append('offset', params.offset);
          if (params.categoryId) queryParams.append('categoryId', params.categoryId);
          if (params.adminOnly) queryParams.append('adminOnly', params.adminOnly);
          if (params.userId) queryParams.append('userId', params.userId);
          break;
        case 'single-post':
          if (!params.id) {
            setError('缺少帖子ID参数');
            setLoading(false);
            return;
          }
          apiUrl = `/api/posts/${params.id}`;
          break;
        case 'leaderboard':
          apiUrl = '/api/leaderboard';
          if (params.periodType) queryParams.append('periodType', params.periodType);
          if (params.hideAdmins) queryParams.append('hideAdmins', params.hideAdmins);
          break;
        case 'tasks':
          apiUrl = '/api/tasks';
          break;
        case 'news':
          apiUrl = '/api/news';
          break;
        case 'announcements':
          apiUrl = '/api/announcements';
          break;
        default:
          setError(`不支持的API类型: ${apiType}`);
          setLoading(false);
          return;
      }

      const fullUrl = queryParams.toString() ? `${apiUrl}?${queryParams}` : apiUrl;
      const response = await fetch(fullUrl);
      const result = await response.json();

      if (response.ok) {
        // 根据不同的API返回格式提取数据
        let items: any[] = [];
        switch (apiType) {
          case 'products':
          case 'announcements':
            items = result.products || result.announcements || [];
            break;
          case 'featured-posts':
          case 'latest-posts':
            items = result.posts || [];
            break;
          case 'single-post':
            items = result.post ? [result.post] : [];
            break;
          case 'leaderboard':
            items = result.leaderboard || [];
            break;
          case 'tasks':
            items = result.tasks || [];
            break;
          case 'news':
            items = result.news || [];
            break;
        }
        setData(items);
      } else {
        setError(result.error || '加载数据失败');
      }
    } catch (err) {
      setError('网络错误，请重试');
      console.error('API调用失败:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div 
        className="shadow-sm"
        style={{
          backgroundColor: cardStyle.backgroundColor || style.backgroundColor || '#ffffff',
          padding: padding || '24px',
          margin: margin || 0,
          borderRadius: borderRadius || '12px',
          borderWidth: borderWidth || '1px',
          borderStyle: style.borderStyle || 'solid',
          borderColor: style.borderColor || cardStyle.borderColor || '#e5e7eb',
          boxShadow: style.boxShadow,
          width: style.width || '100%',
          maxWidth: style.maxWidth,
          textAlign: 'center'
        }}
      >
        <div className="flex items-center justify-center gap-2">
          <LoadingIcon className="w-5 h-5 text-blue-500 animate-spin" />
          <span className="text-[#9ca3af] text-sm">加载中...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div 
        className="bg-red-500/10 border border-red-500/25"
        style={{
          padding: padding || '24px',
          margin: margin || 0,
          borderRadius: borderRadius || '12px',
          width: style.width || '100%',
          maxWidth: style.maxWidth
        }}
      >
        <p className="text-red-400 text-sm">⚠️ {error}</p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div 
        className="lg-input"
        style={{
          padding: padding || '24px',
          margin: margin || 0,
          borderRadius: borderRadius || '12px',
          width: style.width || '100%',
          maxWidth: style.maxWidth,
          textAlign: 'center'
        }}
      >
        <p className="text-[#6b7280] text-sm">暂无数据</p>
      </div>
    );
  }

  // 根据显示类型渲染
  switch (displayType) {
    case 'card-list':
      return (
        <div 
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
          style={{
            padding: padding || 0,
            margin: margin || 0,
            ...Object.fromEntries(
              Object.entries(style).filter(([key]) => !['padding', 'margin'].includes(key))
            )
          }}
        >
          {data.map((item, index) => {
            // 获取字段值
            const title = item[fields.title] || item[fields.titleField] || '';
            const description = item[fields.description] || item[fields.descriptionField] || '';
            const image = item[fields.image] || item[fields.imageField] || '';
            
            // 处理价格/分数显示
            let priceDisplay = null;
            if (fields.price) {
              const priceValue = item[fields.price.field || fields.price];
              priceDisplay = (
                <div className="flex items-center gap-1">
                  <span className="text-sm font-medium text-[#9ca3af]">
                    {fields.price.label || ''}
                  </span>
                  <span className="text-lg font-bold" style={{ color: theme.accentColor || '#f59e0b' }}>
                    {priceValue}
                  </span>
                  <span className="text-xs text-[#9ca3af]">
                    {fields.price.unit || ''}
                  </span>
                </div>
              );
            }

            // 处理操作按钮
            let actionButton = null;
            if (fields.action) {
              const actionUrl = fields.action.urlTemplate
                ? fields.action.urlTemplate.replace('{id}', item.id)
                : item[fields.action.urlField] || '';
              
              if (actionUrl) {
                actionButton = (
                  <a
                    href={actionUrl}
                    className="inline-flex items-center gap-1 text-sm font-medium px-4 py-2 rounded-lg transition-all hover:opacity-90"
                    style={{
                      backgroundColor: theme.primaryColor || '#3b82f6',
                      color: '#ffffff'
                    }}
                  >
                    {fields.action.label || '查看详情'}
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </a>
                );
              }
            }

            return (
              <div
                key={index}
                className="shadow-md hover:shadow-lg transition-shadow"
                style={{
                  backgroundColor: cardStyle.backgroundColor || '#ffffff',
                  border: cardStyle.border || '1px solid #e5e7eb',
                  borderRadius: cardStyle.borderRadius || '12px',
                  padding: cardStyle.padding || '16px',
                  boxShadow: cardStyle.boxShadow || cardStyle.shadow || '0 1px 3px rgba(0,0,0,0.1)',
                }}
              >
                {image && (
                  <div
                    style={{
                      width: '100%',
                      height: '200px',
                      borderRadius: '8px',
                      marginBottom: '12px',
                      backgroundColor: '#f9fafb',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden'
                    }}
                  >
                    <img
                      src={image}
                      alt={title}
                      style={{
                        maxWidth: '100%',
                        maxHeight: '100%',
                        width: 'auto',
                        height: 'auto',
                        objectFit: 'contain'
                      }}
                    />
                  </div>
                )}
                <h3 
                  className="font-bold mb-2"
                  style={{
                    fontSize: '16px',
                    color: cardStyle.textColor || '#1f2937'
                  }}
                >
                  {title}
                </h3>
                {description && (
                  <p 
                    className="text-sm mb-4 line-clamp-2"
                    style={{
                      color: '#6b7280',
                      lineHeight: '1.5'
                    }}
                  >
                    {description}
                  </p>
                )}
                <div className="flex items-center justify-between">
                  {priceDisplay}
                  {actionButton}
                </div>
              </div>
            );
          })}
        </div>
      );

    case 'simple-list':
      return (
        <div 
          className="shadow-sm overflow-hidden"
          style={{
            backgroundColor: style.backgroundColor || '#ffffff',
            padding: padding || 0,
            margin: margin || 0,
            borderRadius: borderRadius || '12px',
            borderWidth: borderWidth || '1px',
            borderStyle: style.borderStyle || 'solid',
            borderColor: style.borderColor || '#e5e7eb',
            boxShadow: style.boxShadow,
            width: style.width || '100%',
            maxWidth: style.maxWidth
          }}
        >
          {data.map((item, index) => {
            const title = item[fields.title] || item[fields.titleField] || '';
            const description = item[fields.description] || item[fields.descriptionField] || '';
            
            return (
              <div
                key={index}
                className="flex items-center justify-between hover:bg-[#0f1117] transition-colors"
                style={{
                  padding: '12px 16px',
                  borderBottom: index < data.length - 1 ? `1px solid ${style.borderColor || '#e5e7eb'}` : 'none'
                }}
              >
                <div className="flex-1">
                  <p 
                    className="font-medium"
                    style={{
                      fontSize: '14px',
                      color: fields.textColor || style.textColor || '#1f2937'
                    }}
                  >
                    {title}
                  </p>
                  {description && (
                    <p 
                      className="text-xs mt-1"
                      style={{ color: '#9ca3af' }}
                    >
                      {description}
                    </p>
                  )}
                </div>
                {fields.action?.urlTemplate && (
                  <a
                    href={fields.action.urlTemplate.replace('{id}', item.id)}
                    className="ml-4 text-blue-500 hover:text-blue-400"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </a>
                )}
              </div>
            );
          })}
        </div>
      );

    default:
      return (
        <div 
          className="bg-yellow-500/10 border border-yellow-500/25"
          style={{
            padding: padding || '24px',
            margin: margin || 0,
            borderRadius: borderRadius || '12px'
          }}
        >
          <p className="text-sm text-yellow-300">
            ⚠️ 不支持的显示类型: {displayType}
          </p>
        </div>
      );
  }
}

// ========== 弹窗组件 ==========
function ModalComponent({ component, theme }: { component: CustomComponent; theme: any }) {
  const [isOpen, setIsOpen] = useState(component.data.defaultOpen || false);
  const style = component.style || {};
  const data = component.data || {};

  const padding = style.padding !== undefined ? (typeof style.padding === 'number' ? `${style.padding}px` : style.padding) : '24px';
  const borderRadius = style.borderRadius !== undefined ? (typeof style.borderRadius === 'number' ? `${style.borderRadius}px` : style.borderRadius) : '12px';

  return (
    <>
      {/* 触发按钮 */}
      {data.trigger && (
        <div style={{ margin: style.margin || 0 }}>
          <button
            onClick={() => setIsOpen(true)}
            className="font-medium text-white transition-all hover:opacity-90 shadow-md"
            style={{
              backgroundColor: data.trigger.backgroundColor || theme?.primaryColor || '#3b82f6',
              color: data.trigger.textColor || '#ffffff',
              fontSize: data.trigger.size || '16px',
              padding: data.trigger.padding || '12px 24px',
              borderRadius: data.trigger.borderRadius || '8px',
              width: style.width || '100%'
            }}
          >
            {data.trigger.text || '打开'}
          </button>
        </div>
      )}

      {/* 弹窗遮罩 */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            padding: '16px'
          }}
          onClick={() => data.closeOnOverlay !== false && setIsOpen(false)}
        >
          {/* 弹窗内容 */}
          <div
            className="lg-modal"
            style={{
              padding: padding,
              borderRadius: borderRadius,
              maxWidth: data.maxWidth || '90%',
              maxHeight: data.maxHeight || '90vh',
              overflow: 'auto',
              width: style.width || '100%',
              backgroundColor: style.backgroundColor || '#ffffff',
              boxShadow: style.boxShadow
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 关闭按钮 */}
            {data.showCloseButton !== false && (
              <button
                onClick={() => setIsOpen(false)}
                className="absolute top-4 right-4 text-[#9ca3af] hover:text-[#e5e7eb]"
                style={{ fontSize: '24px', lineHeight: 1 }}
              >
                ×
              </button>
            )}

            {/* 标题 */}
            {data.title && (
              <h2
                className="text-xl font-bold mb-4"
                style={{
                  color: data.titleColor || theme?.textColor || '#1f2937'
                }}
              >
                {data.title}
              </h2>
            )}

            {/* 内容 */}
            {data.content && (
              <div
                className="mb-6"
                style={{
                  color: style.textColor || '#4b5563',
                  lineHeight: '1.6'
                }}
                dangerouslySetInnerHTML={{ __html: data.content }}
              />
            )}

            {/* 子组件 */}
            {data.children && Array.isArray(data.children) && (
              <div>
                {data.children.map((child: CustomComponent, index: number) => (
                  <ComponentRenderer
                    key={child.id || index}
                    component={child}
                    theme={theme}
                  />
                ))}
              </div>
            )}

            {/* 底部按钮 */}
            {data.buttons && (
              <div className="flex gap-3 justify-end mt-6">
                {data.buttons.map((btn: any, index: number) => (
                  <button
                    key={index}
                    onClick={() => {
                      if (btn.action === 'close') {
                        setIsOpen(false);
                      } else if (btn.action === 'url' && btn.url) {
                        window.open(btn.url, '_blank');
                      } else if (btn.action === 'callback' && btn.callback) {
                        console.log('Callback:', btn.callback);
                      }
                    }}
                    className="font-medium transition-all shadow-md"
                    style={{
                      backgroundColor: btn.backgroundColor || (btn.type === 'primary' ? theme?.primaryColor : '#e5e7eb'),
                      color: btn.textColor || (btn.type === 'primary' ? '#ffffff' : '#1f2937'),
                      padding: '12px 24px',
                      borderRadius: '8px',
                      fontSize: '14px'
                    }}
                  >
                    {btn.text}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ========== 内嵌网页组件 ==========
function IframeComponent({ component, theme }: { component: CustomComponent; theme: any }) {
  const style = component.style || {};
  const data = component.data || {};

  const width = style.width || '100%';
  const height = style.height || '500px';
  const borderRadius = style.borderRadius !== undefined ? (typeof style.borderRadius === 'number' ? `${style.borderRadius}px` : style.borderRadius) : '8px';
  const margin = style.margin !== undefined ? (typeof style.margin === 'number' ? `${style.margin}px` : style.margin) : '0';

  // 处理不同平台的视频
  const getIframeProps = () => {
    const src = data.src || data.url || '';

    // B站视频
    if (src.includes('bilibili.com') || src.includes('player.bilibili.com')) {
      // 提取aid、bvid、cid等参数
      const params = new URLSearchParams();
      params.set('high_quality', data.highQuality !== false ? '1' : '0');
      params.set('danmaku', data.danmaku !== false ? '0' : '0');
      
      // 提取现有参数
      const urlParams = new URLSearchParams(src.split('?')[1]);
      if (urlParams.get('aid')) params.set('aid', urlParams.get('aid')!);
      if (urlParams.get('bvid')) params.set('bvid', urlParams.get('bvid')!);
      if (urlParams.get('cid')) params.set('cid', urlParams.get('cid')!);
      if (urlParams.get('page')) params.set('page', urlParams.get('page')!);

      return {
        src: `//player.bilibili.com/player.html?${params.toString()}`,
        allow: 'fullscreen',
        sandbox: 'allow-top-navigation allow-same-origin allow-forms allow-scripts',
        scrolling: 'no',
        frameborder: '0',
        framespacing: '0',
        allowfullscreen: true
      };
    }

    // 抖音视频
    if (src.includes('douyin.com') || src.includes('open.douyin.com')) {
      return {
        src: src,
        allow: 'autoplay fullscreen',
        referrerpolicy: 'unsafe-url',
        frameborder: '0',
        allowfullscreen: true
      };
    }

    // YouTube视频
    if (src.includes('youtube.com') || src.includes('youtu.be')) {
      return {
        src: src,
        allow: 'accelerometer autoplay clipboard-write encrypted-media gyroscope picture-in-picture',
        frameborder: '0',
        allowfullscreen: true
      };
    }

    // 普通iframe
    return {
      src: src,
      sandbox: data.sandbox || '',
      frameborder: style.borderWidth !== undefined ? style.borderWidth.toString() : '0',
      allowfullscreen: data.allowFullscreen !== false
    };
  };

  const iframeProps = getIframeProps();

  return (
    <div style={{ margin, width: '100%' }}>
      {data.title && (
        <h3
          className="text-lg font-bold mb-3"
          style={{
            color: data.titleColor || theme?.textColor || '#1f2937'
          }}
        >
          {data.title}
        </h3>
      )}
      <div
        style={{
          borderRadius: borderRadius,
          overflow: 'hidden',
          backgroundColor: '#000'
        }}
      >
        <iframe
          {...iframeProps}
          style={{
            width: '100%',
            height: height,
            border: 'none'
          }}
          title={data.title || '嵌入内容'}
        />
      </div>
      {data.description && (
        <p
          className="text-sm mt-3"
          style={{
            color: '#6b7280'
          }}
        >
          {data.description}
        </p>
      )}
    </div>
  );
}

// ========== SVG图标组件 ==========
function SvgIconComponent({ component, theme }: { component: CustomComponent; theme: any }) {
  const style = component.style || {};
  const data = component.data || {};

  const width = data.width || style.width || '24px';
  const height = data.height || style.height || '24px';
  const color = data.color || theme?.primaryColor || '#3b82f6';
  const margin = style.margin || '0';

  return (
    <div
      style={{
        display: 'inline-block',
        width,
        height,
        margin,
        cursor: data.onClick ? 'pointer' : 'default'
      }}
      onClick={() => {
        if (data.onClick) {
          if (data.onClick.type === 'url' && data.onClick.url) {
            window.open(data.onClick.url, '_blank');
          } else if (data.onClick.type === 'alert' && data.onClick.message) {
            alert(data.onClick.message);
          }
        }
      }}
      dangerouslySetInnerHTML={{ __html: data.svgCode }}
    />
  );
}

// ========== 🔥币付费组件 ==========
function PaywallComponent({ component, theme, postId }: { component: CustomComponent; theme: any; postId: string }) {
  const [user, setUser] = useState<any>(null);
  const [fireCoins, setFireCoins] = useState<number>(0);
  const [hasPurchased, setHasPurchased] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const style = component.style || {};
  const data = component.data || {};

  useEffect(() => {
    loadUserData();
    checkPurchaseStatus();
  }, [postId]);

  const loadUserData = async () => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const userData = JSON.parse(userStr);
        setUser(userData);
        
        // 获取用户🔥币余额
        const response = await fetch(`/api/admin/users/fire-coins?userId=${userData.id}`);
        const coinData = await response.json();
        if (coinData.success) {
          setFireCoins(coinData.user?.fireCoins || 0);
        }
      }
    } catch (error) {
      console.error('加载用户数据失败:', error);
    }
  };

  const checkPurchaseStatus = async () => {
    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) return;
      
      const userData = JSON.parse(userStr);
      const response = await fetch(`/api/custom/paywall/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userData.id,
          postId: postId,
          paywallId: component.id
        })
      });
      const result = await response.json();
      if (result.success) {
        setHasPurchased(result.hasPurchased);
      }
    } catch (error) {
      console.error('检查购买状态失败:', error);
    }
  };

  const handlePurchase = async () => {
    if (!user) {
      alert('请先登录');
      return;
    }

    if (fireCoins < data.price) {
      alert(`🔥币不足，需要 ${data.price} 个🔥币`);
      return;
    }

    setIsProcessing(true);
    try {
      const response = await fetch('/api/custom/paywall/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          postId: postId,
          paywallId: component.id,
          price: data.price,
          type: data.type || 'one-time'
        })
      });
      
      const result = await response.json();
      if (result.success) {
        setHasPurchased(true);
        setFireCoins(fireCoins - data.price);
        alert('购买成功！');
      } else {
        alert(result.error || '购买失败');
      }
    } catch (error) {
      console.error('购买失败:', error);
      alert('购买失败，请重试');
    } finally {
      setIsProcessing(false);
    }
  };

  const padding = style.padding !== undefined ? (typeof style.padding === 'number' ? `${style.padding}px` : style.padding) : '24px';
  const borderRadius = style.borderRadius !== undefined ? (typeof style.borderRadius === 'number' ? `${style.borderRadius}px` : style.borderRadius) : '12px';

  // 已购买：显示内容
  if (hasPurchased) {
    return (
      <div style={{ margin: style.margin || 0, ...toCSSProperties(style) }}>
        {data.children && Array.isArray(data.children) && (
          <div>
            {data.children.map((child: CustomComponent, index: number) => (
              <ComponentRenderer
                key={child.id || index}
                component={child}
                theme={theme}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // 未购买：显示付费墙
  return (
    <div
      className="bg-gradient-to-br from-orange-50 to-amber-50 border-2 border-orange-500/25"
      style={{
        padding,
        borderRadius,
        margin: style.margin || 0,
        backgroundColor: style.backgroundColor,
        boxShadow: style.boxShadow
      }}
    >
      <div className="text-center">
        {/* 图标 */}
        <div className="mb-4">
          <span style={{ fontSize: '48px' }}>🔒</span>
        </div>

        {/* 标题 */}
        <h3
          className="text-xl font-bold mb-2"
          style={{
            color: data.titleColor || '#1f2937'
          }}
        >
          {data.title || '付费内容'}
        </h3>

        {/* 描述 */}
        <p
          className="text-sm mb-4"
          style={{
            color: '#6b7280'
          }}
        >
          {data.description || '此内容需要支付🔥币才能访问'}
        </p>

        {/* 价格 */}
        <div className="mb-4">
          <div
            className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500/15 rounded-full"
          >
            <span style={{ fontSize: '20px' }}>🔥</span>
            <span
              className="text-xl font-bold"
              style={{
                color: '#ea580c'
              }}
            >
              {data.price || 0}
            </span>
            <span
              className="text-sm"
              style={{
                color: '#9a3412'
              }}
            >
              {data.type === 'buyout' ? '买断' : '一次性'}
            </span>
          </div>
        </div>

        {/* 用户余额 */}
        {user && (
          <p
            className="text-sm mb-4"
            style={{
              color: '#6b7280'
            }}
          >
            当前余额: <span style={{ fontWeight: 'bold', color: '#ea580c' }}>{fireCoins}</span> 🔥币
          </p>
        )}

        {/* 购买按钮 */}
        {user ? (
          <button
            onClick={handlePurchase}
            disabled={isProcessing || fireCoins < data.price}
            className="font-bold text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              padding: '14px 32px',
              backgroundColor: data.buttonColor || theme?.primaryColor || '#f97316',
              borderRadius: '12px',
              fontSize: '16px',
              minWidth: '200px'
            }}
          >
            {isProcessing ? '处理中...' : (data.buttonText || '立即购买')}
          </button>
        ) : (
          <button
            onClick={() => {
              window.location.href = '/';
            }}
            className="font-bold text-white shadow-lg transition-all hover:shadow-xl"
            style={{
              padding: '14px 32px',
              backgroundColor: '#6b7280',
              borderRadius: '12px',
              fontSize: '16px',
              minWidth: '200px'
            }}
          >
            请先登录
          </button>
        )}

        {/* 提示 */}
        {data.type === 'one-time' && (
          <p
            className="text-xs mt-3"
            style={{
              color: '#9ca3af'
            }}
          >
            ⚠️ 一次性购买，每次访问都需要支付
          </p>
        )}
      </div>
    </div>
  );
}
