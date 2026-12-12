'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import {
  FolderIcon,
  UploadIcon,
  TrashIcon,
  PlusIcon,
  ChevronRightIcon,
  FileTextIcon,
  DownloadIcon,
  LinkIcon,
  CopyIcon,
  CheckIcon,
  XIcon,
  ChevronLeftIcon,
} from '@/components/icons';

interface ResourceFolder {
  id: number;
  name: string;
  description: string;
  icon: string;
  parent_id: number | null;
  sort_order: number;
  is_public: boolean;
  resource_count: number;
  subfolder_count: number;
  created_by_name: string;
}

interface Resource {
  id: number;
  name: string;
  description: string;
  file_key: string;
  file_size: number;
  file_type: string;
  content_type: string;
  download_count: number;
  is_public: boolean;
  created_at: string;
  author_name: string;
  folder_name: string;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export default function AdminResourcesPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ id: number; username: string; role: string } | null>(null);
  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    try {
      const u = JSON.parse(userStr);
      if (u.role !== 'admin') {
        router.push('/home');
        return;
      }
      setUser(u);
    } catch {
      router.push('/login');
    }
  }, [router]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const folderParams = currentFolderId ? `?parent_id=${currentFolderId}` : '';
      const resourceParams = currentFolderId ? `?folder_id=${currentFolderId}` : '';

      const [foldersRes, resourcesRes] = await Promise.all([
        fetch(`/api/admin/resources/folders${folderParams}`, { headers }),
        fetch(`/api/admin/resources${resourceParams}`, { headers }),
      ]);

      if (foldersRes.ok) {
        const data = await foldersRes.json();
        setFolders(data.folders || []);
      }
      if (resourcesRes.ok) {
        const data = await resourcesRes.json();
        setResources(data.resources || []);
      }
    } catch (error) {
      console.error('加载数据失败:', error);
    } finally {
      setLoading(false);
    }
  }, [user, currentFolderId]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  const navigateToFolder = (folderId: number, folderName: string) => {
    setFolderPath((prev) => [...prev, { id: folderId, name: folderName }]);
    setCurrentFolderId(folderId);
  };

  const navigateToBreadcrumb = (index: number) => {
    if (index < 0) {
      setFolderPath([]);
      setCurrentFolderId(null);
    } else {
      const target = folderPath[index];
      setFolderPath(folderPath.slice(0, index + 1));
      setCurrentFolderId(target.id);
    }
  };

  const createFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/resources/folders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: newFolderName.trim(),
          description: newFolderDesc.trim(),
          parent_id: currentFolderId,
        }),
      });
      if (res.ok) {
        setShowCreateFolder(false);
        setNewFolderName('');
        setNewFolderDesc('');
        loadData();
      } else {
        const data = await res.json();
        alert(data.error || '创建失败');
      }
    } catch {
      alert('创建文件夹失败');
    }
  };

  const deleteFolder = async (id: number, name: string) => {
    if (!confirm(`确定要删除文件夹「${name}」吗？文件夹必须为空才能删除。`)) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/resources/folders?id=${id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        loadData();
      } else {
        const data = await res.json();
        alert(data.error || '删除失败');
      }
    } catch {
      alert('删除文件夹失败');
    }
  };

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadProgress(`正在上传 ${file.name}...`);

    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', file.name);
      formData.append('description', '');
      if (currentFolderId) {
        formData.append('folder_id', String(currentFolderId));
      }

      const res = await fetch('/api/admin/resources/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (res.ok) {
        setUploadProgress('上传成功！');
        setTimeout(() => {
          setUploadProgress('');
          setUploading(false);
          loadData();
        }, 1000);
      } else {
        const data = await res.json();
        alert(data.error || '上传失败');
        setUploading(false);
        setUploadProgress('');
      }
    } catch {
      alert('上传失败');
      setUploading(false);
      setUploadProgress('');
    }

    e.target.value = '';
  };

  const deleteResource = async (id: number, name: string) => {
    if (!confirm(`确定要删除资源「${name}」吗？`)) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/resources?id=${id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        loadData();
      } else {
        const data = await res.json();
        alert(data.error || '删除失败');
      }
    } catch {
      alert('删除资源失败');
    }
  };

  const copyShareLink = (resourceId: number) => {
    const domain = window.location.origin;
    const link = `${domain}/resources/${resourceId}`;
    navigator.clipboard.writeText(link);
    setCopiedId(resourceId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const copyFolderShareLink = (folderId: number) => {
    const domain = window.location.origin;
    const link = `${domain}/resources?folder=${folderId}`;
    navigator.clipboard.writeText(link);
    setCopiedId(-folderId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!user) return null;

  return (
    <ResponsiveLayout user={user} title="收录资源管理">
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb]">
        <div className="max-w-4xl mx-auto px-4 py-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-bold text-[#f9fafb]">收录资源管理</h1>
              <p className="text-sm text-[#9ca3af] mt-1">管理论坛收录的资源文件</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowCreateFolder(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-[#181b22] border border-[#23272f] rounded-lg text-sm text-[#e5e7eb] hover:bg-[#1a1f2b] transition-colors"
              >
                <PlusIcon size={16} />
                <span className="hidden sm:inline">新建文件夹</span>
              </button>
              <label className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-white transition-colors cursor-pointer ${uploading ? 'bg-[#6b7280]' : 'bg-[#f59e0b] hover:bg-[#d97706]'}`}>
                <UploadIcon size={16} />
                <span className="hidden sm:inline">{uploading ? '上传中...' : '上传文件'}</span>
                <input type="file" className="hidden" onChange={uploadFile} disabled={uploading} />
              </label>
            </div>
          </div>

          {/* Upload Progress */}
          {uploadProgress && (
            <div className="mb-4 px-4 py-2 bg-[#181b22] border border-[#23272f] rounded-lg text-sm text-[#f59e0b]">
              {uploadProgress}
            </div>
          )}

          {/* Breadcrumb */}
          <div className="flex items-center gap-1 mb-4 text-sm overflow-x-auto">
            <button
              onClick={() => navigateToBreadcrumb(-1)}
              className={`px-2 py-1 rounded transition-colors ${currentFolderId === null ? 'text-[#f59e0b]' : 'text-[#9ca3af] hover:text-[#e5e7eb]'}`}
            >
              根目录
            </button>
            {folderPath.map((fp, idx) => (
              <span key={fp.id} className="flex items-center gap-1">
                <ChevronRightIcon size={14} className="text-[#6b7280]" />
                <button
                  onClick={() => navigateToBreadcrumb(idx)}
                  className={`px-2 py-1 rounded transition-colors ${idx === folderPath.length - 1 ? 'text-[#f59e0b]' : 'text-[#9ca3af] hover:text-[#e5e7eb]'}`}
                >
                  {fp.name}
                </button>
              </span>
            ))}
          </div>

          {/* Create Folder Modal */}
          {showCreateFolder && (
            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
              <div className="lg-card rounded-xl p-6 w-full max-w-md">
                <h3 className="text-lg font-bold text-[#f9fafb] mb-4">新建文件夹</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-[#9ca3af] mb-1">文件夹名称</label>
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      className="w-full px-3 py-2 lg-input rounded-lg text-[#e5e7eb] focus:outline-none focus:border-[#f59e0b]"
                      placeholder="输入文件夹名称"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-[#9ca3af] mb-1">描述（可选）</label>
                    <input
                      type="text"
                      value={newFolderDesc}
                      onChange={(e) => setNewFolderDesc(e.target.value)}
                      className="w-full px-3 py-2 lg-input rounded-lg text-[#e5e7eb] focus:outline-none focus:border-[#f59e0b]"
                      placeholder="输入文件夹描述"
                    />
                  </div>
                </div>
                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => { setShowCreateFolder(false); setNewFolderName(''); setNewFolderDesc(''); }}
                    className="flex-1 px-4 py-2 bg-[#23272f] rounded-lg text-[#e5e7eb] hover:bg-[#2d323c] transition-colors"
                  >
                    取消
                  </button>
                  <button
                    onClick={createFolder}
                    disabled={!newFolderName.trim()}
                    className="lg-accent flex-1 px-4 py-2 text-[#0f1117] font-medium disabled:opacity-50"
                  >
                    创建
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Content */}
          {loading ? (
            <div className="text-center py-12 text-[#9ca3af]">加载中...</div>
          ) : (
            <div className="space-y-2">
              {/* Folders */}
              {folders.map((folder) => (
                <div
                  key={`folder-${folder.id}`}
                  className="flex items-center gap-3 px-4 py-3 bg-[#181b22] border border-[#23272f] rounded-xl hover:bg-[#1a1f2b] transition-colors group"
                >
                  <button
                    onClick={() => navigateToFolder(folder.id, folder.name)}
                    className="flex items-center gap-3 flex-1 min-w-0"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[#f59e0b]/10 flex items-center justify-center text-[#f59e0b] flex-shrink-0">
                      <FolderIcon size={20} />
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <div className="text-sm font-medium text-[#f9fafb] truncate">{folder.name}</div>
                      <div className="text-xs text-[#6b7280]">
                        {folder.resource_count} 个资源{folder.subfolder_count > 0 ? ` · ${folder.subfolder_count} 个子文件夹` : ''}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => copyFolderShareLink(folder.id)}
                      className="p-1.5 rounded-lg hover:bg-[#23272f] text-[#9ca3af] hover:text-[#f59e0b] transition-colors"
                      title="复制分享链接"
                    >
                      {copiedId === -folder.id ? <CheckIcon size={16} /> : <LinkIcon size={16} />}
                    </button>
                    <button
                      onClick={() => deleteFolder(folder.id, folder.name)}
                      className="p-1.5 rounded-lg hover:bg-[#23272f] text-[#9ca3af] hover:text-red-500 transition-colors"
                      title="删除文件夹"
                    >
                      <TrashIcon size={16} />
                    </button>
                  </div>
                  <ChevronRightIcon size={16} className="text-[#6b7280]" />
                </div>
              ))}

              {/* Resources */}
              {resources.map((resource) => (
                <div
                  key={`resource-${resource.id}`}
                  className="flex items-center gap-3 px-4 py-3 bg-[#181b22] border border-[#23272f] rounded-xl hover:bg-[#1a1f2b] transition-colors group"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#23272f] flex items-center justify-center text-[#9ca3af] flex-shrink-0">
                    <FileTextIcon size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-[#f9fafb] truncate">{resource.name}</div>
                    <div className="text-xs text-[#6b7280]">
                      {formatFileSize(resource.file_size)} · {resource.download_count} 次下载
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => copyShareLink(resource.id)}
                      className="p-1.5 rounded-lg hover:bg-[#23272f] text-[#9ca3af] hover:text-[#f59e0b] transition-colors"
                      title="复制分享链接"
                    >
                      {copiedId === resource.id ? <CheckIcon size={16} /> : <LinkIcon size={16} />}
                    </button>
                    <button
                      onClick={() => deleteResource(resource.id, resource.name)}
                      className="p-1.5 rounded-lg hover:bg-[#23272f] text-[#9ca3af] hover:text-red-500 transition-colors"
                      title="删除资源"
                    >
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </div>
              ))}

              {/* Empty State */}
              {folders.length === 0 && resources.length === 0 && (
                <div className="text-center py-12">
                  <FolderIcon size={48} className="mx-auto text-[#6b7280] mb-4" />
                  <p className="text-[#9ca3af]">当前目录为空</p>
                  <p className="text-sm text-[#6b7280] mt-1">上传文件或创建文件夹开始管理资源</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </ResponsiveLayout>
  );
}
