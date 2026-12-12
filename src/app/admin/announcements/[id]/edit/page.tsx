'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';

const CATEGORIES = [
  { value: 'system', label: '系统通知' },
  { value: 'event', label: '活动公告' },
  { value: 'rule', label: '社区规范' },
  { value: 'urgent', label: '紧急通知' },
  { value: 'other', label: '其他' },
];

export default function EditAnnouncementPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const editorRef = useRef<HTMLDivElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('system');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [attachments, setAttachments] = useState<Array<{ name: string; url: string; size: number }>>([]);
  const [isPinned, setIsPinned] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) fetchAnnouncement();
  }, [id]);

  const fetchAnnouncement = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/announcements/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && data.announcement) {
        const a = data.announcement;
        setTitle(a.title);
        setCategory(a.category);
        setSummary(a.summary || '');
        setContent(a.content);
        setCoverImage(a.cover_image || '');
        setAttachments(a.attachments || []);
        setIsPinned(a.pinned);
        setIsPublished(a.status);

        // 设置编辑器内容
        setTimeout(() => {
          if (editorRef.current) {
            editorRef.current.innerHTML = a.content;
          }
        }, 100);
      }
    } catch (error) {
      console.error('获取公告失败:', error);
    } finally {
      setLoading(false);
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

    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/announcements/${id}`, {
        method: 'PUT',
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
        alert(data.error || '保存失败');
      }
    } catch (error) {
      console.error('保存失败:', error);
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center text-[#6b7280]">加载中...</div>;

  return (
    <div className="min-h-screen bg-[#0f1117] dark:bg-[#0a0a12] p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#f9fafb] dark:text-white">编辑公告</h1>
            <p className="text-sm text-[#9ca3af] mt-1">修改公告内容</p>
          </div>
          <Link href="/admin/announcements" className="text-sm text-[#9ca3af] hover:text-[#e5e7eb] dark:hover:text-[#6b7280]">
            返回列表
          </Link>
        </div>

        <div className="space-y-6">
          {/* 标题 */}
          <div className="lg-card rounded-xl p-6">
            <label className="block text-sm font-medium text-[#e5e7eb] dark:text-[#6b7280] mb-2">
              公告标题 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-3 lg-input rounded-lg dark:border-[#2a2a3e] bg-[#0f1117] dark:bg-[#0a0a12] text-[#f9fafb] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#b8860b]/40 text-lg"
            />
          </div>

          {/* 分类 + 选项 */}
          <div className="lg-card rounded-xl p-6">
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] dark:text-[#6b7280] mb-2">分类</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-2.5 lg-input rounded-lg text-[#f9fafb]"
                >
                  {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div className="flex flex-col justify-end gap-4">
                <label className="flex items-center gap-3 cursor-pointer">
                  <button type="button" onClick={() => setIsPinned(!isPinned)} className={`w-10 h-6 rounded-full transition-colors ${isPinned ? 'bg-[#b8860b]' : 'bg-gray-300 dark:bg-gray-600'}`}>
                    <span className={`block w-4 h-4 rounded-full bg-[#181b22] shadow transform transition-transform ${isPinned ? 'translate-x-5' : 'translate-x-1'}`} />
                  </button>
                  <span className="text-sm text-[#e5e7eb] dark:text-[#6b7280]">置顶公告</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <button type="button" onClick={() => setIsPublished(!isPublished)} className={`w-10 h-6 rounded-full transition-colors ${isPublished ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}>
                    <span className={`block w-4 h-4 rounded-full bg-[#181b22] shadow transform transition-transform ${isPublished ? 'translate-x-5' : 'translate-x-1'}`} />
                  </button>
                  <span className="text-sm text-[#e5e7eb] dark:text-[#6b7280]">已发布</span>
                </label>
              </div>
            </div>
          </div>

          {/* 摘要 */}
          <div className="lg-card rounded-xl p-6">
            <label className="block text-sm font-medium text-[#e5e7eb] dark:text-[#6b7280] mb-2">摘要</label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={2}
              className="w-full px-4 py-3 lg-input rounded-lg dark:border-[#2a2a3e] bg-[#0f1117] dark:bg-[#0a0a12] text-[#f9fafb] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#b8860b]/40 resize-none"
            />
          </div>

          {/* 封面图 */}
          <div className="lg-card rounded-xl p-6">
            <label className="block text-sm font-medium text-[#e5e7eb] dark:text-[#6b7280] mb-2">封面图</label>
            <div className="flex items-center gap-4">
              {coverImage && <img src={coverImage} alt="" className="w-32 h-20 object-cover rounded-lg border border-[#2d323c] dark:border-[#2a2a3e]" />}
              <button onClick={() => coverInputRef.current?.click()} className="px-4 py-2 text-sm rounded-lg border border-dashed border-[#2d323c] dark:border-gray-600 text-[#9ca3af] hover:text-[#b8860b] hover:border-[#b8860b] transition-colors">
                {coverImage ? '更换封面' : '上传封面'}
              </button>
              <input ref={coverInputRef} type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
            </div>
          </div>

          {/* 富文本编辑器 - 与 new 页面相同 */}
          <div className="lg-card rounded-xl overflow-hidden">
            <label className="block text-sm font-medium text-[#e5e7eb] dark:text-[#6b7280] px-6 pt-6 mb-2">
              正文内容 <span className="text-red-500">*</span>
            </label>
            <div className="px-6 py-2 border-b border-[#23272f] dark:border-[#2a2a3e] flex flex-wrap gap-1">
              <TB onClick={() => execCommand('bold')}><b>B</b></TB>
              <TB onClick={() => execCommand('italic')}><i>I</i></TB>
              <TB onClick={() => execCommand('underline')}><u>U</u></TB>
              <TB onClick={() => execCommand('strikeThrough')}><s>S</s></TB>
              <div className="w-px h-6 bg-[#2d323c] dark:bg-[#2a2a3e] mx-1 self-center" />
              <TB onClick={() => execCommand('formatBlock', '<h2>')}>H2</TB>
              <TB onClick={() => execCommand('formatBlock', '<h3>')}>H3</TB>
              <TB onClick={() => execCommand('formatBlock', '<p>')}>P</TB>
              <div className="w-px h-6 bg-[#2d323c] dark:bg-[#2a2a3e] mx-1 self-center" />
              <TB onClick={() => execCommand('justifyLeft')}>⟨</TB>
              <TB onClick={() => execCommand('justifyCenter')}>≡</TB>
              <TB onClick={() => execCommand('justifyRight')}>⟩</TB>
              <div className="w-px h-6 bg-[#2d323c] dark:bg-[#2a2a3e] mx-1 self-center" />
              <TB onClick={() => { const u = prompt('链接地址:'); if (u) execCommand('createLink', u); }}>🔗</TB>
              <TB onClick={handleImageUpload}>🖼</TB>
              <TB onClick={() => execCommand('insertUnorderedList')}>•</TB>
              <TB onClick={() => execCommand('insertOrderedList')}>1.</TB>
              <TB onClick={() => execCommand('formatBlock', '<blockquote>')}>❝</TB>
              <TB onClick={() => execCommand('insertHorizontalRule')}>—</TB>
              <TB onClick={() => execCommand('removeFormat')}>✕</TB>
            </div>
            <div
              ref={editorRef}
              contentEditable
              onInput={updateContent}
              className="min-h-[400px] px-6 py-4 prose prose-sm max-w-none dark:prose-invert focus:outline-none prose-headings:text-[#f9fafb] dark:prose-headings:text-white prose-p:text-[#e5e7eb] dark:prose-p:text-[#6b7280] prose-a:text-[#b8860b] prose-blockquote:border-l-[#b8860b]"
            />
          </div>

          {/* 附件 */}
          <div className="lg-card rounded-xl p-6">
            <label className="block text-sm font-medium text-[#e5e7eb] dark:text-[#6b7280] mb-2">附件</label>
            <div className="space-y-2 mb-3">
              {attachments.map((file, i) => (
                <div key={i} className="flex items-center gap-3 p-2 rounded-lg border border-[#23272f] dark:border-[#2a2a3e]">
                  <span className="text-sm text-[#b8860b]">📎</span>
                  <span className="text-sm text-[#e5e7eb] dark:text-[#6b7280] flex-1 truncate">{file.name}</span>
                  <span className="text-xs text-[#6b7280]">{(file.size / 1024).toFixed(1)}KB</span>
                  <button onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-500">✕</button>
                </div>
              ))}
            </div>
            <button onClick={() => fileInputRef.current?.click()} className="px-4 py-2 text-sm rounded-lg border border-dashed border-[#2d323c] dark:border-gray-600 text-[#9ca3af] hover:text-[#b8860b] hover:border-[#b8860b] transition-colors">
              + 添加附件
            </button>
            <input ref={fileInputRef} type="file" multiple onChange={handleFileUpload} className="hidden" />
          </div>

          <div className="flex items-center gap-4">
            <button onClick={handleSubmit} disabled={saving} className="px-8 py-3 bg-[#b8860b] text-white rounded-lg font-medium hover:bg-[#9a7209] transition-colors disabled:opacity-50">
              {saving ? '保存中...' : '保存修改'}
            </button>
            <Link href="/admin/announcements" className="px-6 py-3 text-[#9ca3af] hover:text-[#e5e7eb] dark:hover:text-[#6b7280] transition-colors">取消</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function TB({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="w-8 h-8 rounded flex items-center justify-center text-[#9ca3af] dark:text-[#6b7280] hover:bg-[#23272f] dark:hover:bg-[#2a2a3e] hover:text-[#b8860b] transition-colors text-sm">
      {children}
    </button>
  );
}
