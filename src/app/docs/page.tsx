'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
  CheckIcon,
  PlusIcon,
} from '@/components/icons';
import {
  Book,
  User,
  Puzzle,
  Palette,
  Code,
  HelpCircle,
  FileText,
  Edit3,
  Folder,
  FolderOpen,
  File,
  Trash2,
  Save,
  Plus,
  ChevronDown,
  ChevronUp,
  GripVertical,
  RefreshCw,
} from 'lucide-react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface DocCategory {
  id: number;
  slug: string;
  name: string;
  description: string;
  icon: string;
  sections: DocSection[];
}

interface DocSection {
  id: number;
  slug: string;
  name: string;
  description: string;
  docs: DocItem[];
}

interface DocItem {
  id: number;
  slug: string;
  title: string;
}

interface DocContent {
  id: number;
  slug: string;
  title: string;
  content: string;
  category_name: string;
  section_name: string;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  'book': <Book size={20} />,
  'user': <User size={20} />,
  'puzzle': <Puzzle size={20} />,
  'palette': <Palette size={20} />,
  'code': <Code size={20} />,
  'help-circle': <HelpCircle size={20} />,
};

export default function DocsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [categories, setCategories] = useState<DocCategory[]>([]);
  const [currentDoc, setCurrentDoc] = useState<DocContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  // 编辑模式
  const [editMode, setEditMode] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [saving, setSaving] = useState(false);
  
  // 新建弹窗
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState<'category' | 'section' | 'doc'>('doc');
  const [createParentId, setCreateParentId] = useState<number | null>(null);
  const [createForm, setCreateForm] = useState({
    slug: '',
    name: '',
    description: '',
  });

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userData = JSON.parse(userStr);
      setUser(userData);
      setIsAdmin(ADMIN_EMAILS.includes(userData.email || ''));
    }
    
    fetchDocs();
  }, []);

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/docs');
      const data = await response.json();
      
      if (data.success) {
        setCategories(data.data.categories);
      }
    } catch (error) {
      console.error('获取文档失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDocContent = async (slug: string) => {
    try {
      const response = await fetch(`/api/docs?action=content&docSlug=${slug}`);
      const data = await response.json();
      
      if (data.success) {
        setCurrentDoc(data.data.doc);
        setEditTitle(data.data.doc.title);
        setEditContent(data.data.doc.content || '');
        setEditMode(false);
      }
    } catch (error) {
      console.error('获取文档内容失败:', error);
    }
  };

  const handleSaveDoc = async () => {
    if (!currentDoc) return;
    
    setSaving(true);
    try {
      const response = await fetch('/api/docs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateDoc',
          data: {
            id: currentDoc.id,
            title: editTitle,
            content: editContent,
          },
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        setCurrentDoc({ ...currentDoc, title: editTitle, content: editContent });
        setEditMode(false);
        fetchDocs(); // 刷新侧边栏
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

  const handleCreate = async () => {
    try {
      let action = '';
      const data: any = { ...createForm };
      
      if (createType === 'category') {
        action = 'createCategory';
      } else if (createType === 'section') {
        action = 'createSection';
        data.categoryId = createParentId;
      } else {
        action = 'createDoc';
        data.sectionId = createParentId;
        data.content = '# ' + createForm.name + '\n\n文档内容待编写...';
      }
      
      const response = await fetch('/api/docs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, data }),
      });
      
      const result = await response.json();
      
      if (result.success) {
        setShowCreateModal(false);
        setCreateForm({ slug: '', name: '', description: '' });
        fetchDocs();
      } else {
        alert(result.error || '创建失败');
      }
    } catch (error) {
      console.error('创建失败:', error);
      alert('创建失败');
    }
  };

  const handleDelete = async (type: 'category' | 'section' | 'doc', id: number) => {
    if (!confirm('确定要删除吗？')) return;
    
    try {
      const action = type === 'category' ? 'deleteCategory' : type === 'section' ? 'deleteSection' : 'deleteDoc';
      
      const response = await fetch('/api/docs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, data: { id } }),
      });
      
      const result = await response.json();
      
      if (result.success) {
        if (type === 'doc' && currentDoc?.id === id) {
          setCurrentDoc(null);
        }
        fetchDocs();
      } else {
        alert(result.error || '删除失败');
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    }
  };

  // 渲染Markdown内容（简化版）
  const renderMarkdown = (content: string) => {
    if (!content) return null;
    
    const lines = content.split('\n');
    return lines.map((line, i) => {
      // 标题
      if (line.startsWith('# ')) {
        return <h1 key={i} className="text-2xl font-bold text-[#f9fafb] mb-4 mt-6">{line.slice(2)}</h1>;
      }
      if (line.startsWith('## ')) {
        return <h2 key={i} className="text-xl font-semibold text-[#e5e7eb] mb-3 mt-5">{line.slice(3)}</h2>;
      }
      if (line.startsWith('### ')) {
        return <h3 key={i} className="text-lg font-medium text-[#e5e7eb] mb-2 mt-4">{line.slice(4)}</h3>;
      }
      
      // 列表
      if (line.startsWith('- ')) {
        return <li key={i} className="text-[#e5e7eb] ml-4 text-sm">{line.slice(2)}</li>;
      }
      
      // 代码块
      if (line.startsWith('```')) {
        return null; // 简化处理
      }
      
      // 空行
      if (!line.trim()) {
        return <div key={i} className="h-3" />;
      }
      
      // 普通段落
      return <p key={i} className="text-[#e5e7eb] text-sm leading-relaxed">{line}</p>;
    });
  };

  return (
    <ResponsiveLayout user={user} title="文档" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 text-[#9ca3af] hover:text-[#e5e7eb] lg:hidden"
              >
                <FileText size={20} />
              </button>
              <h1 className="font-bold text-[#f9fafb]">文档中心</h1>
            </div>
            
            <div className="flex items-center gap-2">
              {isAdmin && (
                <>
                  <button
                    onClick={fetchDocs}
                    className="p-2 text-[#9ca3af] hover:text-[#e5e7eb]"
                    title="刷新"
                  >
                    <RefreshCw size={18} />
                  </button>
                  {currentDoc && (
                    <button
                      onClick={() => setEditMode(!editMode)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1 ${
                        editMode ? 'bg-orange-500 text-white' : 'bg-[#23272f] text-[#e5e7eb]'
                      }`}
                    >
                      <Edit3 size={14} />
                      {editMode ? '编辑中' : '编辑'}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setCreateType('category');
                      setCreateParentId(null);
                      setShowCreateModal(true);
                    }}
                    className="px-3 py-1.5 bg-gray-900 text-white rounded-lg text-sm font-medium flex items-center gap-1"
                  >
                    <Plus size={14} />
                    新建
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="flex max-w-7xl mx-auto">
        {/* 侧边栏 */}
        <aside 
          className={`fixed lg:static inset-y-0 left-0 z-30 w-72 bg-[#181b22] border-r border-[#23272f] transform transition-transform lg:transform-none ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="h-full overflow-y-auto pt-16 lg:pt-0">
            {loading ? (
              <div className="flex justify-center py-10">
                <div className="w-6 h-6 border-3 border-[#2d323c] border-t-gray-600 rounded-full animate-spin" />
              </div>
            ) : (
              <nav className="p-4">
                {categories.map((category) => (
                  <CategoryItem
                    key={category.id}
                    category={category}
                    isAdmin={isAdmin}
                    currentDocSlug={currentDoc?.slug}
                    onSelectDoc={fetchDocContent}
                    onCreateSection={() => {
                      setCreateType('section');
                      setCreateParentId(category.id);
                      setShowCreateModal(true);
                    }}
                    onCreateDoc={(sectionId) => {
                      setCreateType('doc');
                      setCreateParentId(sectionId);
                      setShowCreateModal(true);
                    }}
                    onDelete={(type, id) => handleDelete(type, id)}
                  />
                ))}
              </nav>
            )}
          </div>
        </aside>

        {/* 主内容区 */}
        <main className="flex-1 p-4 lg:p-6">
          {currentDoc ? (
            <div className="lg-card rounded-xl p-6">
              {editMode ? (
                <div className="space-y-4">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-4 py-2 lg-input rounded-lg text-lg font-semibold focus:outline-none focus:border-gray-400"
                  />
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full h-[60vh] px-4 py-3 lg-input rounded-lg text-sm font-mono focus:outline-none focus:border-gray-400 resize-none"
                    placeholder="支持 Markdown 格式..."
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => {
                        setEditMode(false);
                        setEditTitle(currentDoc.title);
                        setEditContent(currentDoc.content || '');
                      }}
                      className="px-4 py-2 bg-[#23272f] text-[#e5e7eb] rounded-lg text-sm font-medium"
                    >
                      取消
                    </button>
                    <button
                      onClick={handleSaveDoc}
                      disabled={saving}
                      className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium flex items-center gap-1"
                    >
                      <Save size={16} />
                      {saving ? '保存中...' : '保存'}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-xs text-[#6b7280] mb-2">
                    {currentDoc.category_name} / {currentDoc.section_name}
                  </div>
                  <h1 className="text-2xl font-bold text-[#f9fafb] mb-6">{currentDoc.title}</h1>
                  <div className="prose prose-sm max-w-none">
                    {renderMarkdown(currentDoc.content || '')}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-20">
              <FileText size={48} className="mx-auto text-[#6b7280] mb-4" />
              <p className="text-[#9ca3af]">从左侧选择文档开始阅读</p>
              {isAdmin && (
                <button
                  onClick={() => {
                    setCreateType('category');
                    setShowCreateModal(true);
                  }}
                  className="mt-4 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
                >
                  创建第一个分类
                </button>
              )}
            </div>
          )}
        </main>
      </div>

      {/* 移动端侧边栏遮罩 */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/30 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <BottomNavigation activeTab="profile" />

      {/* 创建弹窗 */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreateModal(false)}>
          <div 
            className="w-full max-w-md bg-[#181b22] rounded-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">
                {createType === 'category' ? '创建分类' : createType === 'section' ? '创建板块' : '创建文档'}
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="p-1 text-[#6b7280]">
                <XIcon size={20} />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#9ca3af] mb-1">标识符（英文）</label>
                <input
                  type="text"
                  value={createForm.slug}
                  onChange={(e) => setCreateForm({ ...createForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-gray-400"
                  placeholder="例如: getting-started"
                />
              </div>
              
              <div>
                <label className="block text-sm text-[#9ca3af] mb-1">名称</label>
                <input
                  type="text"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-gray-400"
                  placeholder="例如: 快速入门"
                />
              </div>
              
              <div>
                <label className="block text-sm text-[#9ca3af] mb-1">描述</label>
                <textarea
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-gray-400 resize-none"
                  rows={2}
                />
              </div>
              
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-[#23272f] text-[#e5e7eb] rounded-lg text-sm font-medium"
                >
                  取消
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!createForm.slug || !createForm.name}
                  className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                >
                  创建
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </ResponsiveLayout>
  );
}

// 分类组件
function CategoryItem({ 
  category, 
  isAdmin, 
  currentDocSlug,
  onSelectDoc, 
  onCreateSection,
  onCreateDoc,
  onDelete 
}: { 
  category: DocCategory;
  isAdmin: boolean;
  currentDocSlug: string | undefined;
  onSelectDoc: (slug: string) => void;
  onCreateSection: () => void;
  onCreateDoc: (sectionId: number) => void;
  onDelete: (type: 'category' | 'section' | 'doc', id: number) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  
  return (
    <div className="mb-2">
      <div 
        className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#0f1117] cursor-pointer group"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          {CATEGORY_ICONS[category.icon] || <Folder size={20} className="text-[#6b7280]" />}
          <span className="font-medium text-[#e5e7eb] text-sm">{category.name}</span>
        </div>
        <div className="flex items-center gap-1">
          {isAdmin && (
            <button
              onClick={(e) => { e.stopPropagation(); onCreateSection(); }}
              className="p-1 text-[#6b7280] hover:text-[#9ca3af] opacity-0 group-hover:opacity-100"
            >
              <Plus size={14} />
            </button>
          )}
          {isAdmin && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete('category', category.id); }}
              className="p-1 text-[#6b7280] hover:text-red-500 opacity-0 group-hover:opacity-100"
            >
              <Trash2 size={14} />
            </button>
          )}
          {expanded ? <ChevronUp size={14} className="text-[#6b7280]" /> : <ChevronDown size={14} className="text-[#6b7280]" />}
        </div>
      </div>
      
      {expanded && category.sections?.map((section) => (
        <SectionItem
          key={section.id}
          section={section}
          isAdmin={isAdmin}
          currentDocSlug={currentDocSlug}
          onSelectDoc={onSelectDoc}
          onCreateDoc={onCreateDoc}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

// 板块组件
function SectionItem({
  section,
  isAdmin,
  currentDocSlug,
  onSelectDoc,
  onCreateDoc,
  onDelete,
}: {
  section: DocSection;
  isAdmin: boolean;
  currentDocSlug: string | undefined;
  onSelectDoc: (slug: string) => void;
  onCreateDoc: (sectionId: number) => void;
  onDelete: (type: 'category' | 'section' | 'doc', id: number) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  
  return (
    <div className="ml-4">
      <div 
        className="flex items-center justify-between px-3 py-1.5 rounded-lg hover:bg-[#0f1117] cursor-pointer group"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <FolderOpen size={16} className="text-[#6b7280]" />
          <span className="text-[#e5e7eb] text-sm">{section.name}</span>
        </div>
        <div className="flex items-center gap-1">
          {isAdmin && (
            <button
              onClick={(e) => { e.stopPropagation(); onCreateDoc(section.id); }}
              className="p-1 text-[#6b7280] hover:text-[#9ca3af] opacity-0 group-hover:opacity-100"
            >
              <Plus size={12} />
            </button>
          )}
          {isAdmin && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete('section', section.id); }}
              className="p-1 text-[#6b7280] hover:text-red-500 opacity-0 group-hover:opacity-100"
            >
              <Trash2 size={12} />
            </button>
          )}
          {expanded ? <ChevronUp size={12} className="text-[#6b7280]" /> : <ChevronDown size={12} className="text-[#6b7280]" />}
        </div>
      </div>
      
      {expanded && section.docs?.map((doc) => (
        <div
          key={doc.id}
          className={`flex items-center justify-between px-3 py-1.5 ml-4 rounded-lg cursor-pointer group ${
            currentDocSlug === doc.slug ? 'bg-orange-500/10 text-orange-400' : 'hover:bg-[#0f1117] text-[#9ca3af]'
          }`}
          onClick={() => onSelectDoc(doc.slug)}
        >
          <div className="flex items-center gap-2">
            <File size={14} className={currentDocSlug === doc.slug ? 'text-orange-500' : 'text-[#6b7280]'} />
            <span className="text-sm">{doc.title}</span>
          </div>
          {isAdmin && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete('doc', doc.id); }}
              className="p-1 text-[#6b7280] hover:text-red-500 opacity-0 group-hover:opacity-100"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
