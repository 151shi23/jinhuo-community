'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';

const CATEGORIES = [
  { value: 'system', label: '系统通知', badge: 'bg-blue-500/10 text-blue-400' },
  { value: 'event',  label: '活动公告', badge: 'bg-green-500/10 text-green-400' },
  { value: 'rule',   label: '社区规范', badge: 'bg-purple-500/10 text-purple-400' },
  { value: 'urgent', label: '紧急通知', badge: 'bg-red-500/10 text-red-400' },
  { value: 'other',  label: '其他',     badge: 'bg-[#0f1117] text-[#9ca3af]' },
];

export default function NewAnnouncementPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('system');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [attachments, setAttachments] = useState<Array<{ name: string; url: string; size: number }>>([]);
  const [isPinned, setIsPinned] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');

  useEffect(() => {
    try {
      const u = localStorage.getItem('user');
      if (u) setUser(JSON.parse(u));
    } catch {}
  }, []);

  const execCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    editorRef.current?.focus();
    updateContent();
  };

  const updateContent = () => {
    if (editorRef.current) {
      setContent(editorRef.current.innerHTML);
    }
  };

  const handleImageUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const formData = new FormData();
      formData.append('file', file);
      try {
        const res = await fetch('/api/upload', { method: 'POST', body: formData });
        const data = await res.json();
        if (data.url) {
          document.execCommand('insertImage', false, data.url);
          updateContent();
        }
      } catch (error) {
        console.error('图片上传失败:', error);
      }
    };
    input.click();
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.url) setCoverImage(data.url);
    } catch (error) {
      console.error('封面上传失败:', error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append('file', file);
      try {
        const res = await fetch('/api/upload', { method: 'POST', body: formData });
        const data = await res.json();
        if (data.url) {
          setAttachments(prev => [...prev, { name: file.name, url: data.url, size: file.size }]);
        }
      } catch (error) {
        console.error('附件上传失败:', error);
      }
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) { alert('请输入公告标题'); return; }
    if (!content.trim()) { alert('请输入公告内容'); return; }

    const token = localStorage.getItem('token');
    if (!token) {
      alert('登录已过期，请重新登录后再试');
      router.push('/login?redirect=' + encodeURIComponent('/admin/announcements/new'));
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/announcements/new', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: title.trim(),
          category,
          summary: summary.trim(),
          content,
          cover_image: coverImage,
          attachments,
          pinned: isPinned,
          status: isPublished,
        }),
      });

      const data = await res.json();
      if (data.success) {
        router.push('/admin/announcements');
      } else {
        alert(data.error || '发布失败');
      }
    } catch (error) {
      console.error('发布失败:', error);
      alert('发布失败');
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    router.push('/admin/announcements');
  };

  const selectedCat = CATEGORIES.find(c => c.value === category) || CATEGORIES[0];

  const pageContent = (
    <div className="space-y-5 max-w-3xl mx-auto pb-10">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBack}
            className="w-8 h-8 rounded-xl bg-[#23272f] flex items-center justify-center text-[#9ca3af] hover:bg-[#2d323c] hover:text-[#e5e7eb] transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h2 className="text-lg font-bold text-[#f9fafb]">发布公告</h2>
            <p className="text-xs text-[#6b7280]">编辑并发布官方公告</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleBack}
            className="px-4 py-2 text-sm text-[#9ca3af] hover:text-[#e5e7eb] transition-colors rounded-lg hover:bg-[#23272f]"
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="px-5 py-2 bg-gray-900 text-white text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                保存中...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                {isPublished ? '发布' : '保存草稿'}
              </>
            )}
          </button>
        </div>
      </div>

      {/* 标题 */}
      <div className="lg-card rounded-2xl p-5">
        <label className="block text-xs font-semibold text-[#9ca3af] uppercase tracking-wider mb-2">
          标题 <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="输入公告标题"
          className="w-full px-4 py-3 lg-input rounded-xl text-[#f9fafb] placeholder-[#6b7280] focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:bg-[#181b22] transition-all text-base font-medium"
        />
      </div>

      {/* 摘要 + 分类 + 选项 */}
      <div className="lg-card rounded-2xl p-5">
        <div className="grid gap-5">
          <div>
            <label className="block text-xs font-semibold text-[#9ca3af] uppercase tracking-wider mb-2">摘要</label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="公告简短描述，在列表和弹窗中展示"
              rows={2}
              className="w-full px-4 py-3 lg-input rounded-xl text-[#f9fafb] placeholder-[#6b7280] focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:bg-[#181b22] transition-all resize-none text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* 分类选择 */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6b7280] mr-1">分类</span>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => setCategory(cat.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    category === cat.value
                      ? cat.badge + ' ring-1 ring-current'
                      : 'bg-[#0f1117] text-[#9ca3af] hover:bg-[#23272f]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="w-px h-5 bg-[#2d323c]" />

            {/* 选项开关 */}
            <button
              onClick={() => setIsPinned(!isPinned)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                isPinned
                  ? 'bg-orange-500/10 text-orange-400 ring-1 ring-orange-200'
                  : 'bg-[#0f1117] text-[#9ca3af] hover:bg-[#23272f]'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill={isPinned ? 'currentColor' : 'none'} viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
              置顶
            </button>

            <button
              onClick={() => setIsPublished(!isPublished)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                isPublished
                  ? 'bg-green-500/10 text-green-400 ring-1 ring-green-200'
                  : 'bg-[#0f1117] text-[#9ca3af] hover:bg-[#23272f]'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isPublished ? 'bg-green-500' : 'bg-gray-300'}`} />
              {isPublished ? '立即发布' : '存为草稿'}
            </button>
          </div>
        </div>
      </div>

      {/* 封面图 */}
      <div className="lg-card rounded-2xl p-5">
        <label className="block text-xs font-semibold text-[#9ca3af] uppercase tracking-wider mb-3">封面图</label>
        <div className="flex items-center gap-4">
          {coverImage && (
            <div className="relative group">
              <img src={coverImage} alt="" className="w-40 h-24 object-cover rounded-xl border border-[#23272f]" />
              <button
                onClick={() => setCoverImage('')}
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-gray-900 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
              >
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}
          <button
            onClick={() => coverInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-[#2d323c] text-[#6b7280] hover:text-[#9ca3af] hover:border-[#2d323c] transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-sm">{coverImage ? '更换封面' : '上传封面'}</span>
          </button>
          <input ref={coverInputRef} type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
        </div>
      </div>

      {/* 正文编辑器 */}
      <div className="lg-card rounded-2xl overflow-hidden">
        {/* Tab 切换 */}
        <div className="flex items-center px-5 pt-4">
          <div className="lg-soft flex items-center gap-1 rounded-lg p-0.5 border border-[rgba(255,255,255,0.06)]">
            <button
              onClick={() => setActiveTab('edit')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                activeTab === 'edit'
                  ? 'bg-[#181b22] text-[#f9fafb] shadow-sm'
                  : 'text-[#9ca3af] hover:text-[#e5e7eb]'
              }`}
            >
              编辑
            </button>
            <button
              onClick={() => setActiveTab('preview')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                activeTab === 'preview'
                  ? 'bg-[#181b22] text-[#f9fafb] shadow-sm'
                  : 'text-[#9ca3af] hover:text-[#e5e7eb]'
              }`}
            >
              预览
            </button>
          </div>
          <span className="ml-auto text-xs text-[#6b7280]">
            正文内容 <span className="text-red-500">*</span>
          </span>
        </div>

        {activeTab === 'edit' ? (
          <>
            {/* 工具栏 */}
            <div className="px-5 py-2 flex flex-wrap gap-0.5 mt-2">
              <ToolbarBtn onClick={() => execCommand('bold')} icon={<b className="text-sm font-bold">B</b>} />
              <ToolbarBtn onClick={() => execCommand('italic')} icon={<i className="text-sm">I</i>} />
              <ToolbarBtn onClick={() => execCommand('underline')} icon={<u className="text-sm">U</u>} />
              <ToolbarBtn onClick={() => execCommand('strikeThrough')} icon={<s className="text-sm">S</s>} />
              <ToolbarDivider />
              <ToolbarBtn onClick={() => execCommand('formatBlock', '<h2>')} icon={<span className="text-xs font-bold">H2</span>} />
              <ToolbarBtn onClick={() => execCommand('formatBlock', '<h3>')} icon={<span className="text-xs font-bold">H3</span>} />
              <ToolbarBtn onClick={() => execCommand('formatBlock', '<p>')} icon={<span className="text-xs font-medium">P</span>} />
              <ToolbarDivider />
              <ToolbarBtn onClick={() => execCommand('justifyLeft')} icon={<AlignLeftIcon />} />
              <ToolbarBtn onClick={() => execCommand('justifyCenter')} icon={<AlignCenterIcon />} />
              <ToolbarBtn onClick={() => execCommand('justifyRight')} icon={<AlignRightIcon />} />
              <ToolbarDivider />
              <ToolbarBtn onClick={() => { const url = prompt('输入链接地址:'); if (url) execCommand('createLink', url); }} icon={<LinkIcon />} />
              <ToolbarBtn onClick={handleImageUpload} icon={<ImageIcon />} />
              <ToolbarBtn onClick={() => execCommand('insertUnorderedList')} icon={<ListIcon />} />
              <ToolbarBtn onClick={() => execCommand('insertOrderedList')} icon={<OrderedListIcon />} />
              <ToolbarBtn onClick={() => execCommand('insertHorizontalRule')} icon={<DividerIcon />} />
              <ToolbarDivider />
              <ToolbarBtn onClick={() => execCommand('removeFormat')} icon={<ClearIcon />} />
            </div>

            {/* 编辑区 */}
            <div
              ref={editorRef}
              contentEditable
              onInput={updateContent}
              className="min-h-[360px] px-5 py-4 prose prose-sm max-w-none focus:outline-none
                prose-headings:text-[#f9fafb] prose-headings:font-semibold
                prose-p:text-[#e5e7eb] prose-p:leading-relaxed prose-p:my-3
                prose-a:text-orange-400 prose-a:no-underline hover:prose-a:underline
                prose-blockquote:border-l-orange-400 prose-blockquote:bg-orange-500/10/30 prose-blockquote:py-1 prose-blockquote:px-3 prose-blockquote:rounded-r-lg
                prose-img:rounded-xl
                prose-ul:list-disc prose-ul:pl-5
                prose-ol:list-decimal prose-ol:pl-5
                prose-table:border prose-table:border-[#2d323c] prose-table:rounded-lg
                prose-th:bg-[#0f1117] prose-th:px-3 prose-th:py-2 prose-th:text-xs prose-th:font-semibold prose-th:text-[#9ca3af]
                prose-td:border prose-td:border-[#23272f] prose-td:px-3 prose-td:py-2 prose-td:text-sm
                prose-pre:bg-[#0f1117] prose-pre:rounded-xl
                prose-code:text-orange-400 prose-code:bg-orange-500/10 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-xs
                prose-hr:border-[#23272f]"
              style={{ wordBreak: 'break-word' }}
            />
          </>
        ) : (
          <div
            className="min-h-[360px] px-5 py-4 prose prose-sm max-w-none
              prose-headings:text-[#f9fafb] prose-headings:font-semibold
              prose-p:text-[#e5e7eb] prose-p:leading-relaxed prose-p:my-3
              prose-a:text-orange-400 prose-a:no-underline hover:prose-a:underline
              prose-blockquote:border-l-orange-400 prose-blockquote:bg-orange-500/10/30 prose-blockquote:py-1 prose-blockquote:px-3 prose-blockquote:rounded-r-lg
              prose-img:rounded-xl
              prose-ul:list-disc prose-ul:pl-5
              prose-ol:list-decimal prose-ol:pl-5
              prose-table:border prose-table:border-[#2d323c] prose-table:rounded-lg
              prose-th:bg-[#0f1117] prose-th:px-3 prose-th:py-2 prose-th:text-xs prose-th:font-semibold prose-th:text-[#9ca3af]
              prose-td:border prose-td:border-[#23272f] prose-td:px-3 prose-td:py-2 prose-td:text-sm
              prose-pre:bg-[#0f1117] prose-pre:rounded-xl
              prose-code:text-orange-400 prose-code:bg-orange-500/10 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-xs
              prose-hr:border-[#23272f]"
            dangerouslySetInnerHTML={{ __html: content || '<p class="text-[#6b7280] text-sm">点击上方「编辑」标签开始输入内容...</p>' }}
          />
        )}
      </div>

      {/* 附件 */}
      <div className="lg-card rounded-2xl p-5">
        <label className="block text-xs font-semibold text-[#9ca3af] uppercase tracking-wider mb-3">附件</label>
        <div className="space-y-2 mb-3">
          {attachments.map((file, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl border border-[#23272f] hover:border-[#2d323c] transition-colors">
              <div className="w-8 h-8 rounded-lg bg-[#0f1117] flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-[#6b7280]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
              </div>
              <span className="text-sm text-[#e5e7eb] flex-1 truncate">{file.name}</span>
              <span className="text-xs text-[#6b7280] flex-shrink-0">{(file.size / 1024).toFixed(1)}KB</span>
              <button
                onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))}
                className="w-6 h-6 rounded-lg flex items-center justify-center text-[#6b7280] hover:text-red-500 hover:bg-red-500/10 transition-colors flex-shrink-0"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-[#2d323c] text-[#6b7280] hover:text-[#9ca3af] hover:border-[#2d323c] transition-colors text-sm"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          添加附件
        </button>
        <input ref={fileInputRef} type="file" multiple onChange={handleFileUpload} className="hidden" />
      </div>
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="发布公告" showRightPanel={false}>
      {pageContent}
    </ResponsiveLayout>
  );
}

function ToolbarBtn({ onClick, icon }: { onClick: () => void; icon: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9ca3af] hover:bg-[#23272f] hover:text-[#f9fafb] transition-colors"
    >
      {icon}
    </button>
  );
}

function ToolbarDivider() {
  return <div className="w-px h-5 bg-[#2d323c] self-center mx-0.5" />;
}

function AlignLeftIcon() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h10M4 18h14" /></svg>;
}
function AlignCenterIcon() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M7 12h10M5 18h14" /></svg>;
}
function AlignRightIcon() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M10 12h10M6 18h14" /></svg>;
}
function LinkIcon() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>;
}
function ImageIcon() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>;
}
function ListIcon() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /></svg>;
}
function OrderedListIcon() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M7 7h12M7 12h12M7 17h12M3 7h.01M3 12h.01M3 17h.01" /></svg>;
}
function DividerIcon() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 12h16" /></svg>;
}
function ClearIcon() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>;
}
