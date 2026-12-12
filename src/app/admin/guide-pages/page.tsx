'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';

interface GuidePage {
  id: number;
  title: string;
  slug: string;
  summary: string;
  category: string;
  status: number;
  views: number;
  created_at: string;
  published_at: string | null;
  author_email: string;
}

const CATEGORIES = [
  { value: 'guide', label: '新手引导' },
  { value: 'tutorial', label: '教程' },
  { value: 'faq', label: '常见问题' },
  { value: 'rules', label: '社区规则' },
  { value: 'welcome', label: '欢迎页' },
];

const CATEGORY_COLORS: Record<string, string> = {
  guide: 'bg-blue-500/20 text-blue-400',
  tutorial: 'bg-green-500/20 text-green-400',
  faq: 'bg-amber-500/20 text-amber-400',
  rules: 'bg-red-500/20 text-red-400',
  welcome: 'bg-purple-500/20 text-purple-400',
};

export default function AdminGuidePagesPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const editorRef = useRef<HTMLDivElement>(null);

  const [user, setUser] = useState<any>(null);
  const [pages, setPages] = useState<GuidePage[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [editingPage, setEditingPage] = useState<GuidePage | null>(null);

  // 编辑器状态
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [summary, setSummary] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [category, setCategory] = useState('guide');
  const [tags, setTags] = useState('');
  const [isPublished, setIsPublished] = useState(false);
  const [allowForumRefs, setAllowForumRefs] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const u = JSON.parse(userStr);
    if (u.role !== 'admin') {
      router.push('/profile');
      return;
    }
    setUser(u);
    loadPages();
  }, [router]);

  const loadPages = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/guide-pages', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setPages(data.pages || []);
      }
    } catch (error) {
      console.error('加载引导页列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const openEditor = (page?: GuidePage) => {
    if (page) {
      setEditingPage(page);
      loadPageDetail(page.id);
    } else {
      setEditingPage(null);
      setTitle('');
      setContent('');
      setSummary('');
      setCoverImage('');
      setCategory('guide');
      setTags('');
      setIsPublished(false);
      setAllowForumRefs(true);
    }
    setShowEditor(true);
  };

  const loadPageDetail = async (id: number) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/guide-pages/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && data.page) {
        const p = data.page;
        setTitle(p.title || '');
        setContent(p.content || '');
        setSummary(p.summary || '');
        setCoverImage(p.cover_image || '');
        setCategory(p.category || 'guide');
        setTags(p.tags || '');
        setIsPublished(p.status === 1);
        setAllowForumRefs(p.allow_forum_refs !== false);
      }
    } catch (error) {
      console.error('加载引导页详情失败:', error);
    }
  };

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

  const handleSave = async () => {
    if (!title.trim()) { alert('请输入标题'); return; }
    if (!content.trim()) { alert('请输入内容'); return; }

    const token = localStorage.getItem('token');
    if (!token) {
      alert('登录已过期，请重新登录');
      return;
    }

    setSaving(true);
    try {
      const url = editingPage
        ? `/api/admin/guide-pages/${editingPage.id}`
        : '/api/admin/guide-pages';
      const method = editingPage ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: title.trim(),
          content,
          summary: summary.trim(),
          cover_image: coverImage,
          category,
          tags: tags.trim(),
          status: isPublished ? 1 : 0,
          allow_forum_refs: allowForumRefs,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setShowEditor(false);
        loadPages();
      } else {
        alert(data.error || '保存失败');
      }
    } catch (error) {
      console.error('保存失败:', error);
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除此引导页吗？')) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/guide-pages/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        loadPages();
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      alert('删除失败');
    }
  };

  const copyShareLink = (page: GuidePage) => {
    const link = `${window.location.origin}/guide/${page.slug || page.id}`;
    navigator.clipboard.writeText(link);
    alert('分享链接已复制到剪贴板');
  };

  const pageContent = (
    <div className="space-y-5 pb-10">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#f9fafb]">引导页管理</h2>
          <p className="text-xs text-[#6b7280] mt-1">创建免登录分享页面，支持富文本、图片、论坛引用</p>
        </div>
        <button
          onClick={() => openEditor()}
          className="px-4 py-2 bg-[#f59e0b] text-[#0f1117] text-sm font-medium rounded-lg hover:bg-[#d97706] transition-colors"
        >
          + 新建引导页
        </button>
      </div>

      {/* 编辑器 */}
      {showEditor && (
        <div className="lg-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#f9fafb]">
              {editingPage ? '编辑引导页' : '新建引导页'}
            </h3>
            <button
              onClick={() => setShowEditor(false)}
              className="text-[#9ca3af] hover:text-[#e5e7eb] text-sm"
            >
              取消
            </button>
          </div>

          {/* 标题 */}
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="输入标题"
            className="w-full bg-[#0f1117] border border-[#23272f] rounded-lg px-4 py-3 text-[#f9fafb] text-sm focus:border-[#f59e0b] focus:outline-none"
          />

          {/* 分类和标签 */}
          <div className="flex gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="lg-input rounded-lg px-3 py-2 text-sm"
            >
              {CATEGORIES.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="标签（逗号分隔）"
              className="flex-1 lg-input rounded-lg px-3 py-2 text-sm"
            />
          </div>

          {/* 摘要 */}
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="页面摘要（可选，用于列表展示）"
            rows={2}
            className="w-full bg-[#0f1117] border border-[#23272f] rounded-lg px-4 py-3 text-[#e5e7eb] text-sm focus:border-[#f59e0b] focus:outline-none resize-none"
          />

          {/* 封面 */}
          <div className="flex items-center gap-3">
            <label className="px-3 py-2 bg-[#23272f] text-[#9ca3af] text-xs rounded-lg cursor-pointer hover:bg-[#2d323c] transition-colors">
              上传封面
              <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
            </label>
            {coverImage && (
              <div className="flex items-center gap-2">
                <img src={coverImage} alt="封面" className="w-16 h-10 object-cover rounded" />
                <button onClick={() => setCoverImage('')} className="text-xs text-[#ef4444] hover:text-red-400">移除</button>
              </div>
            )}
          </div>

          {/* 富文本编辑器工具栏 */}
          <div className="flex flex-wrap gap-1 p-2 bg-[#0f1117] rounded-lg border border-[#23272f]">
            <button onClick={() => execCommand('bold')} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded" title="粗体">B</button>
            <button onClick={() => execCommand('italic')} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded italic" title="斜体">I</button>
            <button onClick={() => execCommand('underline')} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded underline" title="下划线">U</button>
            <span className="w-px h-5 bg-[#23272f] mx-1" />
            <button onClick={() => execCommand('formatBlock', 'h2')} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded" title="标题">H2</button>
            <button onClick={() => execCommand('formatBlock', 'h3')} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded" title="小标题">H3</button>
            <button onClick={() => execCommand('formatBlock', 'p')} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded" title="正文">P</button>
            <span className="w-px h-5 bg-[#23272f] mx-1" />
            <button onClick={() => execCommand('insertUnorderedList')} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded" title="无序列表">UL</button>
            <button onClick={() => execCommand('insertOrderedList')} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded" title="有序列表">OL</button>
            <button onClick={() => execCommand('formatBlock', 'blockquote')} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded" title="引用">Q</button>
            <span className="w-px h-5 bg-[#23272f] mx-1" />
            <button onClick={handleImageUpload} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded" title="插入图片">IMG</button>
            <button onClick={() => {
              const url = prompt('输入链接地址:');
              if (url) execCommand('createLink', url);
            }} className="px-2 py-1 text-xs text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f] rounded" title="插入链接">LINK</button>
          </div>

          {/* 编辑区 */}
          <div
            ref={editorRef}
            contentEditable
            onInput={updateContent}
            className="min-h-[300px] bg-[#0f1117] border border-[#23272f] rounded-lg px-4 py-3 text-[#e5e7eb] text-sm focus:border-[#f59e0b] focus:outline-none prose prose-invert max-w-none"
            dangerouslySetInnerHTML={{ __html: content }}
            suppressContentEditableWarning
          />

          {/* 选项 */}
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="rounded border-[#23272f] bg-[#0f1117] text-[#f59e0b] focus:ring-[#f59e0b]"
              />
              立即发布
            </label>
            <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer">
              <input
                type="checkbox"
                checked={allowForumRefs}
                onChange={(e) => setAllowForumRefs(e.target.checked)}
                className="rounded border-[#23272f] bg-[#0f1117] text-[#f59e0b] focus:ring-[#f59e0b]"
              />
              允许引用论坛内容
            </label>
          </div>

          {/* 保存按钮 */}
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setShowEditor(false)}
              className="px-4 py-2 text-sm text-[#9ca3af] hover:text-[#e5e7eb] transition-colors"
            >
              取消
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 bg-[#f59e0b] text-[#0f1117] text-sm font-medium rounded-lg hover:bg-[#d97706] transition-colors disabled:opacity-50"
            >
              {saving ? '保存中...' : (editingPage ? '更新' : '创建')}
            </button>
          </div>
        </div>
      )}

      {/* 列表 */}
      {loading ? (
        <div className="text-center py-10 text-[#9ca3af] text-sm">加载中...</div>
      ) : pages.length === 0 ? (
        <div className="text-center py-10 text-[#9ca3af] text-sm">
          暂无引导页，点击上方按钮创建
        </div>
      ) : (
        <div className="space-y-3">
          {pages.map(page => (
            <div key={page.id} className="lg-card rounded-xl p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="text-sm font-bold text-[#f9fafb] truncate">{page.title}</h4>
                    <span className={`px-2 py-0.5 text-xs rounded-full ${CATEGORY_COLORS[page.category] || 'bg-[#23272f] text-[#9ca3af]'}`}>
                      {CATEGORIES.find(c => c.value === page.category)?.label || page.category}
                    </span>
                    {page.status === 1 ? (
                      <span className="px-2 py-0.5 text-xs rounded-full bg-green-500/20 text-green-400">已发布</span>
                    ) : (
                      <span className="px-2 py-0.5 text-xs rounded-full bg-[#23272f] text-[#9ca3af]">草稿</span>
                    )}
                  </div>
                  {page.summary && (
                    <p className="text-xs text-[#9ca3af] line-clamp-1 mb-2">{page.summary}</p>
                  )}
                  <div className="flex items-center gap-4 text-xs text-[#6b7280]">
                    <span>浏览 {page.views}</span>
                    <span>{new Date(page.created_at).toLocaleDateString('zh-CN')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-3">
                  {page.status === 1 && (
                    <button
                      onClick={() => copyShareLink(page)}
                      className="px-3 py-1.5 text-xs text-[#f59e0b] bg-[#f59e0b]/10 rounded-lg hover:bg-[#f59e0b]/20 transition-colors"
                    >
                      复制链接
                    </button>
                  )}
                  <button
                    onClick={() => openEditor(page)}
                    className="px-3 py-1.5 text-xs text-[#9ca3af] bg-[#23272f] rounded-lg hover:bg-[#2d323c] hover:text-[#e5e7eb] transition-colors"
                  >
                    编辑
                  </button>
                  <button
                    onClick={() => handleDelete(page.id)}
                    className="px-3 py-1.5 text-xs text-[#ef4444] bg-[#ef4444]/10 rounded-lg hover:bg-[#ef4444]/20 transition-colors"
                  >
                    删除
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="引导页管理">
      <div className={`${isDesktop ? 'max-w-4xl mx-auto px-6 py-6' : 'px-4 py-4'}`}>
        {pageContent}
      </div>
    </ResponsiveLayout>
  );
}
