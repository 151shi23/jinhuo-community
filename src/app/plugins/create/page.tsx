'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  ChevronLeftIcon,
  XIcon,
  CheckIcon,
} from '@/components/icons';
import {
  Info,
  AlertCircle,
  Puzzle,
  Palette,
  Code,
  Link2,
  Shield,
  DollarSign,
  Image,
  Tag,
  FileText,
  Upload,
  FileCode,
  Braces,
  File,
  ChevronDown,
  ChevronUp,
  Play,
  Eye,
} from 'lucide-react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

const CATEGORY_OPTIONS = [
  { id: 'ui', name: '界面增强', description: '美化界面、优化布局等' },
  { id: 'feature', name: '功能扩展', description: '新增功能、增强交互等' },
  { id: 'integration', name: '第三方集成', description: '接入第三方服务' },
  { id: 'theme', name: '主题皮肤', description: '主题样式、配色方案' },
  { id: 'security', name: '安全增强', description: '安全防护、隐私保护' },
  { id: 'social', name: '社交互动', description: '社交功能、互动体验' },
  { id: 'media', name: '多媒体', description: '图片、视频、音频处理' },
  { id: 'analytics', name: '数据分析', description: '统计、图表、报表' },
  { id: 'other', name: '其他', description: '其他类型插件' },
];

const SAFE_PERMISSIONS = [
  { id: 'read', name: '读取公开数据', level: 'basic', description: '读取公开的帖子、评论、用户信息' },
  { id: 'write', name: '创建/修改内容', level: 'standard', description: '创建和修改自己的帖子、评论' },
  { id: 'notification', name: '发送通知', level: 'standard', description: '向用户发送通知消息' },
  { id: 'storage', name: '本地存储', level: 'standard', description: '使用浏览器本地存储功能' },
  { id: 'network', name: '网络请求', level: 'standard', description: '发起网络请求' },
  { id: 'user_data', name: '访问用户数据', level: 'advanced', description: '读取当前登录用户的详细资料' },
  { id: 'theme', name: '修改界面主题', level: 'advanced', description: '修改用户的界面主题设置' },
  { id: 'custom_page', name: '自定义页面', level: 'advanced', description: '添加自定义页面到导航' },
];

const LEVEL_COLORS: Record<string, string> = {
  basic: 'bg-[#23272f] text-[#9ca3af]',
  standard: 'bg-blue-500/10 text-blue-400',
  advanced: 'bg-amber-500/10 text-amber-400',
};

const LEVEL_LABELS: Record<string, string> = {
  basic: '基础',
  standard: '标准',
  advanced: '高级',
};

// 代码模板
const CODE_TEMPLATES = {
  js: `// 插件入口文件
// 当插件被加载时，此代码会自动执行

(function() {
  'use strict';
  
  // 插件配置
  const PLUGIN_NAME = '我的插件';
  const PLUGIN_VERSION = '1.0.0';
  
  // 插件初始化
  function init() {
    console.log(\`\${PLUGIN_NAME} v\${PLUGIN_VERSION} 已加载\`);
    
    // 在这里编写你的插件逻辑
    // 例如：添加按钮、修改页面、监听事件等
    
  }
  
  // 页面加载完成后初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  
  // 导出插件API（可选）
  window.myPlugin = {
    version: PLUGIN_VERSION,
    // 添加更多API...
  };
})();`,
  html: `<!-- 插件UI模板 -->
<!-- 这里的HTML会被注入到页面中 -->

<div id="my-plugin-container" class="my-plugin">
  <!-- 在这里添加你的UI元素 -->
  <div class="plugin-header">
    <h3>插件标题</h3>
  </div>
  <div class="plugin-body">
    <!-- 内容区域 -->
  </div>
</div>`,
  css: `/* 插件样式 */
/* 在这里定义插件的CSS样式 */

.my-plugin {
  /* 插件容器样式 */
}

.my-plugin .plugin-header {
  /* 头部样式 */
}

.my-plugin .plugin-body {
  /* 内容区域样式 */
}`,
};

const STEP_LABELS = ['基本信息', '定价与权限', '代码编写', '详细描述', '确认提交'];

export default function CreatePluginPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  
  // 表单数据
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [longDescription, setLongDescription] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState<'free' | 'paid'>('free');
  const [price, setPrice] = useState(0);
  const [iconUrl, setIconUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [homepageUrl, setHomepageUrl] = useState('');
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [supportUrl, setSupportUrl] = useState('');
  
  // 代码相关
  const [codeJs, setCodeJs] = useState(CODE_TEMPLATES.js);
  const [codeHtml, setCodeHtml] = useState('');
  const [codeCss, setCodeCss] = useState('');
  const [activeCodeTab, setActiveCodeTab] = useState<'js' | 'html' | 'css'>('js');
  const [showPreview, setShowPreview] = useState(false);
  
  // 错误提示
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
  }, [router]);

  // 自动生成slug
  useEffect(() => {
    if (name && !slug) {
      const generatedSlug = name
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
        .replace(/^-|-$/g, '');
      setSlug(generatedSlug);
    }
  }, [name]);

  const togglePermission = (permId: string) => {
    setPermissions(prev => 
      prev.includes(permId)
        ? prev.filter(p => p !== permId)
        : [...prev, permId]
    );
  };

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !tags.includes(tag) && tags.length < 5) {
      setTags([...tags, tag]);
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter(t => t !== tag));
  };

  const validateStep = (currentStep: number): boolean => {
    const newErrors: Record<string, string> = {};
    
    if (currentStep === 1) {
      if (!name.trim()) newErrors.name = '请输入插件名称';
      else if (name.length > 50) newErrors.name = '插件名称不能超过50个字符';
      
      if (!slug.trim()) newErrors.slug = '请输入插件标识';
      else if (!/^[a-z0-9-]+$/.test(slug)) newErrors.slug = '标识只能包含小写字母、数字和连字符';
      
      if (!description.trim()) newErrors.description = '请输入简短描述';
      else if (description.length > 200) newErrors.description = '描述不能超过200个字符';
      
      if (!category) newErrors.category = '请选择分类';
    }
    
    if (currentStep === 2) {
      if (type === 'paid' && price <= 0) {
        newErrors.price = '付费插件请设置价格';
      }
    }
    
    if (currentStep === 3) {
      if (!codeJs.trim()) {
        newErrors.codeJs = '请编写插件主代码';
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep(step + 1);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(step)) return;
    
    setLoading(true);
    try {
      const response = await fetch('/api/plugins/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          slug,
          description,
          longDescription,
          category,
          type,
          price,
          iconUrl,
          coverUrl,
          permissions,
          tags,
          homepageUrl,
          repositoryUrl,
          supportUrl,
          codeMain: codeJs,
          codeHtml,
          codeCss,
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        alert('插件已提交审核，请等待管理员审核');
        router.push('/plugins/my');
      } else {
        alert(data.error || '提交失败');
      }
    } catch (error) {
      console.error('提交失败:', error);
      alert('提交失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  // 代码编辑器组件
  const CodeEditor = ({ 
    value, 
    onChange, 
    language, 
    placeholder 
  }: { 
    value: string; 
    onChange: (v: string) => void; 
    language: string;
    placeholder?: string;
  }) => (
    <div className="relative">
      <div className="absolute top-2 right-2 flex items-center gap-2 z-10">
        <span className="text-xs text-[#6b7280] bg-gray-800 px-2 py-1 rounded">
          {language.toUpperCase()}
        </span>
        <span className="text-xs text-[#6b7280]">
          {value.length} 字符
        </span>
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-80 px-4 py-3 bg-gray-900 text-gray-100 rounded-xl text-sm font-mono border border-gray-700 focus:outline-none focus:border-orange-400 resize-none"
        placeholder={placeholder}
        spellCheck={false}
      />
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="创建插件" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => router.push('/plugins')}
              className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb] active:scale-95 transition-all"
            >
              <ChevronLeftIcon size={20} />
              <span className="text-sm font-medium">返回</span>
            </button>
            <h1 className="font-bold text-[#f9fafb]">发布插件</h1>
            <div className="w-16" />
          </div>
        </div>
      </header>

      {/* 进度条 */}
      <div className="lg-soft border-b border-[rgba(255,255,255,0.05)] px-4 py-3 overflow-x-auto">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between min-w-[500px]">
            {STEP_LABELS.map((label, index) => (
              <div key={index} className="flex items-center">
                <div className={`
                  w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium
                  ${step > index + 1 
                    ? 'bg-green-500 text-white' 
                    : step === index + 1 
                      ? 'bg-orange-500 text-white' 
                      : 'bg-[#2d323c] text-[#9ca3af]'}
                `}>
                  {step > index + 1 ? <CheckIcon size={14} /> : index + 1}
                </div>
                <span className={`ml-1.5 text-xs whitespace-nowrap ${step >= index + 1 ? 'text-[#f9fafb]' : 'text-[#6b7280]'}`}>
                  {label}
                </span>
                {index < STEP_LABELS.length - 1 && (
                  <div className={`w-6 h-0.5 mx-2 ${step > index + 1 ? 'bg-green-500' : 'bg-[#2d323c]'}`} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 表单内容 */}
      <main className="max-w-2xl mx-auto px-4 py-6">
        {/* Step 1: 基本信息 */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="lg-card rounded-xl p-4">
              <h2 className="font-semibold text-[#f9fafb] mb-4 flex items-center gap-2">
                <Puzzle size={18} className="text-orange-500" />
                插件基本信息
              </h2>
              
              {/* 插件名称 */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                  插件名称 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full px-4 py-3 lg-input rounded-xl text-sm border ${
                    errors.name ? 'border-red-300' : 'border-[#2d323c]'
                  } focus:outline-none focus:border-orange-400`}
                  placeholder="给你的插件起个名字"
                  maxLength={50}
                />
                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                <p className="text-[#6b7280] text-xs mt-1">{name.length}/50</p>
              </div>
              
              {/* 插件标识 */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                  插件标识 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  className={`w-full px-4 py-3 lg-input rounded-xl text-sm border font-mono ${
                    errors.slug ? 'border-red-300' : 'border-[#2d323c]'
                  } focus:outline-none focus:border-orange-400`}
                  placeholder="my-plugin-name"
                />
                {errors.slug && <p className="text-red-500 text-xs mt-1">{errors.slug}</p>}
                <p className="text-[#6b7280] text-xs mt-1">用于URL，只能包含小写字母、数字和连字符</p>
              </div>
              
              {/* 简短描述 */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                  简短描述 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={`w-full px-4 py-3 lg-input rounded-xl text-sm border ${
                    errors.description ? 'border-red-300' : 'border-[#2d323c]'
                  } focus:outline-none focus:border-orange-400`}
                  placeholder="一句话描述你的插件功能"
                  maxLength={200}
                />
                {errors.description && <p className="text-red-500 text-xs mt-1">{errors.description}</p>}
                <p className="text-[#6b7280] text-xs mt-1">{description.length}/200</p>
              </div>
              
              {/* 分类选择 */}
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-2">
                  插件分类 <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {CATEGORY_OPTIONS.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setCategory(cat.id)}
                      className={`p-3 rounded-xl text-left transition-all ${
                        category === cat.id
                          ? 'bg-orange-500/10 border-2 border-orange-400'
                          : 'lg-input hover:border-[#2d323c]'
                      }`}
                    >
                      <p className="font-medium text-sm">{cat.name}</p>
                      <p className="text-xs text-[#9ca3af] mt-0.5">{cat.description}</p>
                    </button>
                  ))}
                </div>
                {errors.category && <p className="text-red-500 text-xs mt-2">{errors.category}</p>}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: 定价与权限 */}
        {step === 2 && (
          <div className="space-y-6">
            {/* 定价 */}
            <div className="lg-card rounded-xl p-4">
              <h2 className="font-semibold text-[#f9fafb] mb-4 flex items-center gap-2">
                <DollarSign size={18} className="text-orange-500" />
                定价设置
              </h2>
              
              <div className="flex gap-3 mb-4">
                <button
                  onClick={() => setType('free')}
                  className={`flex-1 py-3 rounded-xl text-sm font-medium transition-all ${
                    type === 'free'
                      ? 'bg-green-500 text-white'
                      : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                  }`}
                >
                  免费插件
                </button>
                <button
                  onClick={() => setType('paid')}
                  className={`flex-1 py-3 rounded-xl text-sm font-medium transition-all ${
                    type === 'paid'
                      ? 'bg-amber-500 text-white'
                      : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                  }`}
                >
                  付费插件
                </button>
              </div>
              
              {type === 'paid' && (
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    价格（火币）
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(Math.max(0, parseInt(e.target.value) || 0))}
                      className={`w-full px-4 py-3 lg-input rounded-xl text-sm border ${
                        errors.price ? 'border-red-300' : 'border-[#2d323c]'
                      } focus:outline-none focus:border-orange-400`}
                      placeholder="输入价格"
                      min={1}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#6b7280] text-sm">
                      火币
                    </span>
                  </div>
                  {errors.price && <p className="text-red-500 text-xs mt-1">{errors.price}</p>}
                </div>
              )}
            </div>

            {/* 权限申请 */}
            <div className="lg-card rounded-xl p-4">
              <h2 className="font-semibold text-[#f9fafb] mb-2 flex items-center gap-2">
                <Shield size={18} className="text-orange-500" />
                权限申请
              </h2>
              <p className="text-sm text-[#9ca3af] mb-4">
                选择你的插件需要使用的权限，管理员将审核这些权限申请
              </p>
              
              <div className="space-y-2">
                {SAFE_PERMISSIONS.map((perm) => (
                  <div
                    key={perm.id}
                    onClick={() => togglePermission(perm.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      permissions.includes(perm.id)
                        ? 'bg-orange-500/10 border-orange-300'
                        : 'bg-[#0f1117] border-[#2d323c] hover:border-[#2d323c]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                          permissions.includes(perm.id)
                            ? 'bg-orange-500 border-orange-500'
                            : 'border-[#2d323c]'
                        }`}>
                          {permissions.includes(perm.id) && (
                            <CheckIcon size={10} className="text-white" />
                          )}
                        </div>
                        <span className="text-sm font-medium">{perm.name}</span>
                        <span className={`px-1.5 py-0.5 rounded text-xs ${LEVEL_COLORS[perm.level]}`}>
                          {LEVEL_LABELS[perm.level]}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-[#9ca3af] mt-1 ml-6">{perm.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 3: 代码编写 */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="lg-card rounded-xl p-4">
              <h2 className="font-semibold text-[#f9fafb] mb-2 flex items-center gap-2">
                <Code size={18} className="text-orange-500" />
                插件代码
              </h2>
              <p className="text-sm text-[#9ca3af] mb-4">
                编写插件的JavaScript/TypeScript主代码，可选添加HTML模板和CSS样式
              </p>
              
              {/* 代码标签页 */}
              <div className="flex border-b border-[#2d323c] mb-4">
                <button
                  onClick={() => setActiveCodeTab('js')}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-all ${
                    activeCodeTab === 'js'
                      ? 'text-orange-500 border-orange-500'
                      : 'text-[#9ca3af] border-transparent hover:text-[#e5e7eb]'
                  }`}
                >
                  <Braces size={16} />
                  JavaScript <span className="text-red-500">*</span>
                </button>
                <button
                  onClick={() => setActiveCodeTab('html')}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-all ${
                    activeCodeTab === 'html'
                      ? 'text-orange-500 border-orange-500'
                      : 'text-[#9ca3af] border-transparent hover:text-[#e5e7eb]'
                  }`}
                >
                  <FileCode size={16} />
                  HTML (可选)
                </button>
                <button
                  onClick={() => setActiveCodeTab('css')}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-all ${
                    activeCodeTab === 'css'
                      ? 'text-orange-500 border-orange-500'
                      : 'text-[#9ca3af] border-transparent hover:text-[#e5e7eb]'
                  }`}
                >
                  <Palette size={16} />
                  CSS (可选)
                </button>
              </div>
              
              {/* 代码编辑器 */}
              {activeCodeTab === 'js' && (
                <div>
                  <CodeEditor
                    value={codeJs}
                    onChange={setCodeJs}
                    language="js"
                    placeholder="编写插件主代码..."
                  />
                  {errors.codeJs && <p className="text-red-500 text-xs mt-2">{errors.codeJs}</p>}
                </div>
              )}
              {activeCodeTab === 'html' && (
                <CodeEditor
                  value={codeHtml}
                  onChange={setCodeHtml}
                  language="html"
                  placeholder="可选：编写HTML模板..."
                />
              )}
              {activeCodeTab === 'css' && (
                <CodeEditor
                  value={codeCss}
                  onChange={setCodeCss}
                  language="css"
                  placeholder="可选：编写CSS样式..."
                />
              )}
              
              {/* 使用模板 */}
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => setCodeJs(CODE_TEMPLATES.js)}
                  className="px-3 py-1.5 bg-[#23272f] text-[#9ca3af] rounded-lg text-xs hover:bg-[#2d323c] transition-all"
                >
                  使用JS模板
                </button>
                <button
                  onClick={() => setCodeHtml(CODE_TEMPLATES.html)}
                  className="px-3 py-1.5 bg-[#23272f] text-[#9ca3af] rounded-lg text-xs hover:bg-[#2d323c] transition-all"
                >
                  使用HTML模板
                </button>
                <button
                  onClick={() => setCodeCss(CODE_TEMPLATES.css)}
                  className="px-3 py-1.5 bg-[#23272f] text-[#9ca3af] rounded-lg text-xs hover:bg-[#2d323c] transition-all"
                >
                  使用CSS模板
                </button>
              </div>
            </div>
            
            {/* 代码说明 */}
            <div className="bg-blue-500/10 rounded-xl p-4 border border-blue-500/25">
              <h3 className="font-medium text-blue-300 mb-2 flex items-center gap-2">
                <Info size={16} />
                代码编写说明
              </h3>
              <ul className="text-sm text-blue-300 space-y-1">
                <li>• <strong>JavaScript</strong>：插件的主逻辑代码，会在页面加载时自动执行</li>
                <li>• <strong>HTML</strong>：可选的UI模板，会被注入到页面中</li>
                <li>• <strong>CSS</strong>：可选的样式代码，会自动应用到页面</li>
                <li>• 请确保代码安全、无恶意行为</li>
                <li>• 使用 <code className="bg-blue-500/15 px-1 rounded">window.myPlugin</code> 导出插件API</li>
              </ul>
            </div>
          </div>
        )}

        {/* Step 4: 详细描述 */}
        {step === 4 && (
          <div className="space-y-6">
            {/* 图标和封面 */}
            <div className="lg-card rounded-xl p-4">
              <h2 className="font-semibold text-[#f9fafb] mb-4 flex items-center gap-2">
                <Image size={18} className="text-orange-500" />
                图标和封面（可选）
              </h2>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    图标URL
                  </label>
                  <input
                    type="text"
                    value={iconUrl}
                    onChange={(e) => setIconUrl(e.target.value)}
                    className="w-full px-4 py-3 lg-input rounded-xl text-sm border border-[#2d323c] focus:outline-none focus:border-orange-400"
                    placeholder="https://..."
                  />
                  {iconUrl && (
                    <div className="mt-2 w-12 h-12 rounded-xl overflow-hidden bg-[#23272f]">
                      <img src={iconUrl} alt="icon" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    封面URL
                  </label>
                  <input
                    type="text"
                    value={coverUrl}
                    onChange={(e) => setCoverUrl(e.target.value)}
                    className="w-full px-4 py-3 lg-input rounded-xl text-sm border border-[#2d323c] focus:outline-none focus:border-orange-400"
                    placeholder="https://..."
                  />
                </div>
              </div>
            </div>

            {/* 详细描述 */}
            <div className="lg-card rounded-xl p-4">
              <h2 className="font-semibold text-[#f9fafb] mb-4 flex items-center gap-2">
                <FileText size={18} className="text-orange-500" />
                详细描述（支持Markdown）
              </h2>
              
              <textarea
                value={longDescription}
                onChange={(e) => setLongDescription(e.target.value)}
                className="w-full px-4 py-3 lg-input rounded-xl text-sm border border-[#2d323c] focus:outline-none focus:border-orange-400 resize-none"
                rows={8}
                placeholder="详细描述你的插件功能、使用方法、注意事项等..."
              />
            </div>

            {/* 标签 */}
            <div className="lg-card rounded-xl p-4">
              <h2 className="font-semibold text-[#f9fafb] mb-4 flex items-center gap-2">
                <Tag size={18} className="text-orange-500" />
                标签（最多5个）
              </h2>
              
              <div className="flex flex-wrap gap-2 mb-3">
                {tags.map((tag, index) => (
                  <span
                    key={index}
                    className="px-3 py-1 bg-orange-500/15 text-orange-400 rounded-full text-sm flex items-center gap-1"
                  >
                    {tag}
                    <button onClick={() => removeTag(tag)}>
                      <XIcon size={12} />
                    </button>
                  </span>
                ))}
              </div>
              
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addTag()}
                  className="flex-1 px-4 py-2 bg-[#0f1117] rounded-xl text-sm border border-[#2d323c] focus:outline-none focus:border-orange-400"
                  placeholder="输入标签后按回车添加"
                  disabled={tags.length >= 5}
                />
                <button
                  onClick={addTag}
                  disabled={!tagInput.trim() || tags.length >= 5}
                  className="px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-medium disabled:opacity-50"
                >
                  添加
                </button>
              </div>
            </div>

            {/* 链接 */}
            <div className="lg-card rounded-xl p-4">
              <h2 className="font-semibold text-[#f9fafb] mb-4 flex items-center gap-2">
                <Link2 size={18} className="text-orange-500" />
                相关链接（可选）
              </h2>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    主页地址
                  </label>
                  <input
                    type="text"
                    value={homepageUrl}
                    onChange={(e) => setHomepageUrl(e.target.value)}
                    className="w-full px-4 py-3 lg-input rounded-xl text-sm border border-[#2d323c] focus:outline-none focus:border-orange-400"
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    代码仓库
                  </label>
                  <input
                    type="text"
                    value={repositoryUrl}
                    onChange={(e) => setRepositoryUrl(e.target.value)}
                    className="w-full px-4 py-3 lg-input rounded-xl text-sm border border-[#2d323c] focus:outline-none focus:border-orange-400"
                    placeholder="https://github.com/..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    支持页面
                  </label>
                  <input
                    type="text"
                    value={supportUrl}
                    onChange={(e) => setSupportUrl(e.target.value)}
                    className="w-full px-4 py-3 lg-input rounded-xl text-sm border border-[#2d323c] focus:outline-none focus:border-orange-400"
                    placeholder="https://..."
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: 确认提交 */}
        {step === 5 && (
          <div className="space-y-6">
            <div className="lg-card rounded-xl p-4">
              <h2 className="font-semibold text-[#f9fafb] mb-4 flex items-center gap-2">
                <Info size={18} className="text-orange-500" />
                确认信息
              </h2>
              
              <div className="space-y-4">
                <div className="flex justify-between py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af]">插件名称</span>
                  <span className="font-medium">{name}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af]">插件标识</span>
                  <span className="font-mono text-sm">{slug}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af]">分类</span>
                  <span className="font-medium">
                    {CATEGORY_OPTIONS.find(c => c.id === category)?.name}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af]">类型</span>
                  <span className={`px-2 py-0.5 rounded text-xs ${
                    type === 'free' ? 'bg-green-500/15 text-green-400' : 'bg-amber-500/15 text-amber-400'
                  }`}>
                    {type === 'free' ? '免费' : `付费 ${price} 火币`}
                  </span>
                </div>
                <div className="py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af] block mb-2">申请权限</span>
                  <div className="flex flex-wrap gap-2">
                    {permissions.length > 0 ? permissions.map(perm => (
                      <span key={perm} className="px-2 py-1 bg-[#23272f] rounded text-xs">
                        {SAFE_PERMISSIONS.find(p => p.id === perm)?.name}
                      </span>
                    )) : (
                      <span className="text-[#6b7280] text-sm">无</span>
                    )}
                  </div>
                </div>
                <div className="py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af] block mb-2">代码</span>
                  <div className="flex gap-2">
                    <span className="px-2 py-1 bg-blue-500/15 text-blue-400 rounded text-xs">
                      JS: {codeJs.length} 字符
                    </span>
                    {codeHtml && (
                      <span className="px-2 py-1 bg-green-500/15 text-green-400 rounded text-xs">
                        HTML: {codeHtml.length} 字符
                      </span>
                    )}
                    {codeCss && (
                      <span className="px-2 py-1 bg-purple-500/15 text-purple-400 rounded text-xs">
                        CSS: {codeCss.length} 字符
                      </span>
                    )}
                  </div>
                </div>
                {tags.length > 0 && (
                  <div className="py-2 border-b border-[#23272f]">
                    <span className="text-[#9ca3af] block mb-2">标签</span>
                    <div className="flex flex-wrap gap-2">
                      {tags.map(tag => (
                        <span key={tag} className="px-2 py-1 bg-orange-500/15 text-orange-400 rounded text-xs">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 提交须知 */}
            <div className="bg-amber-500/10 rounded-xl p-4 border border-amber-500/25">
              <h3 className="font-medium text-amber-300 mb-2 flex items-center gap-2">
                <AlertCircle size={16} />
                提交须知
              </h3>
              <ul className="text-sm text-amber-300 space-y-1">
                <li>• 插件提交后将进入审核队列</li>
                <li>• 管理员将审核你的插件代码和权限申请</li>
                <li>• 审核通过后插件将上架到插件商店</li>
                <li>• 请确保插件不包含恶意代码</li>
                <li>• 插件权限将被严格审核，禁止申请管理员级别权限</li>
              </ul>
            </div>
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex gap-3 mt-6">
          {step > 1 && (
            <button
              onClick={() => setStep(step - 1)}
              className="flex-1 py-3 bg-[#23272f] text-[#e5e7eb] rounded-xl font-medium hover:bg-[#2d323c] transition-all"
            >
              上一步
            </button>
          )}
          {step < STEP_LABELS.length ? (
            <button
              onClick={handleNext}
              className="flex-1 py-3 bg-orange-500 text-white rounded-xl font-medium hover:bg-orange-600 transition-all"
            >
              下一步
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="flex-1 py-3 bg-orange-500 text-white rounded-xl font-medium hover:bg-orange-600 transition-all disabled:opacity-50"
            >
              {loading ? '提交中...' : '提交审核'}
            </button>
          )}
        </div>
      </main>

      <BottomNavigation activeTab="home" />
    </div>
    </ResponsiveLayout>
  );
}
