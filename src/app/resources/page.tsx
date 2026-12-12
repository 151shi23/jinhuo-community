'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  FolderIcon,
  FileTextIcon,
  DownloadIcon,
  ChevronRightIcon,
  ChevronLeftIcon,
  SearchIcon,
  ShareIcon,
} from '@/components/icons';

interface ResourceFolder {
  id: number;
  name: string;
  description: string;
  icon: string;
  resource_count: number;
  subfolder_count: number;
}

interface Resource {
  id: number;
  name: string;
  description: string;
  file_size: number;
  file_type: string;
  content_type: string;
  download_count: number;
  created_at: string;
  author_name: string;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins}分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}天前`;
  return d.toLocaleDateString('zh-CN');
}

export default function ResourcesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<{ id: number; username: string; role: string } | null>(null);
  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        setUser(JSON.parse(userStr));
      } catch { /* ignore */ }
    }

    // Check if URL has folder param
    const folderParam = searchParams.get('folder');
    if (folderParam) {
      const fid = parseInt(folderParam);
      if (!isNaN(fid)) {
        setCurrentFolderId(fid);
      }
    }
  }, [searchParams]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const folderParams = currentFolderId ? `?parent_id=${currentFolderId}` : '';
      const resourceParams = currentFolderId ? `?folder_id=${currentFolderId}` : '';

      const [foldersRes, resourcesRes] = await Promise.all([
        fetch(`/api/resources/folders${folderParams}`),
        fetch(`/api/resources${resourceParams}`),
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
  }, [currentFolderId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const navigateToFolder = (folderId: number, folderName: string) => {
    // 防止递归：检查是否已经在路径中
    if (folderPath.some((f) => f.id === folderId)) {
      return;
    }
    setFolderPath((prev) => [...prev, { id: folderId, name: folderName }]);
    setCurrentFolderId(folderId);
  };

  const getShareLink = (type: 'folder' | 'file', id: number) => {
    const domain = typeof window !== 'undefined' ? window.location.origin : '';
    return `${domain}/share/${type}/${id}`;
  };

  const copyShareLink = async (type: 'folder' | 'file', id: number, name: string) => {
    const link = getShareLink(type, id);
    try {
      await navigator.clipboard.writeText(link);
      alert(`已复制分享链接: ${name}`);
    } catch {
      const input = document.createElement('input');
      input.value = link;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      alert(`已复制分享链接: ${name}`);
    }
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

  const downloadResource = async (resourceId: number, resourceName: string) => {
    setDownloadingId(resourceId);
    try {
      const res = await fetch(`/api/resources/${resourceId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.downloadUrl) {
          // Use fetch + blob for cross-origin download
          const response = await fetch(data.downloadUrl);
          const blob = await response.blob();
          const blobUrl = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = resourceName;
          link.click();
          window.URL.revokeObjectURL(blobUrl);
        }
      } else {
        alert('获取下载链接失败');
      }
    } catch {
      alert('下载失败');
    } finally {
      setDownloadingId(null);
    }
  };

  const filteredResources = searchQuery
    ? resources.filter((r) => r.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : resources;

  const filteredFolders = searchQuery
    ? folders.filter((f) => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : folders;

  return (
    <ResponsiveLayout user={user} title="收录资源">
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] pb-20 lg:pb-0">
        <div className="max-w-4xl mx-auto px-4 py-6">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-xl font-bold text-[#f9fafb]">收录资源</h1>
            <p className="text-sm text-[#9ca3af] mt-1">浏览和下载论坛收录的资源文件</p>
          </div>

          {/* Search */}
          <div className="relative mb-4">
            <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索资源..."
              className="w-full pl-9 pr-4 py-2.5 bg-[#181b22] border border-[#23272f] rounded-xl text-sm text-[#e5e7eb] placeholder-[#6b7280] focus:outline-none focus:border-[#f59e0b] transition-colors"
            />
          </div>

          {/* Breadcrumb */}
          {folderPath.length > 0 && (
            <div className="flex items-center gap-1 mb-4 text-sm overflow-x-auto">
              <button
                onClick={() => navigateToBreadcrumb(-1)}
                className={`px-2 py-1 rounded transition-colors flex-shrink-0 ${currentFolderId === null ? 'text-[#f59e0b]' : 'text-[#9ca3af] hover:text-[#e5e7eb]'}`}
              >
                根目录
              </button>
              {folderPath.map((fp, idx) => (
                <span key={fp.id} className="flex items-center gap-1 flex-shrink-0">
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
          )}

          {/* Content */}
          {loading ? (
            <div className="text-center py-12 text-[#9ca3af]">加载中...</div>
          ) : (
            <div className="space-y-2">
              {/* Folders */}
              {filteredFolders.map((folder) => (
                <button
                  key={`folder-${folder.id}`}
                  onClick={() => navigateToFolder(folder.id, folder.name)}
                  className="w-full flex items-center gap-3 px-4 py-3 bg-[#181b22] border border-[#23272f] rounded-xl hover:bg-[#1a1f2b] transition-colors text-left"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#f59e0b]/10 flex items-center justify-center text-[#f59e0b] flex-shrink-0">
                    <FolderIcon size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-[#f9fafb] truncate">{folder.name}</div>
                    <div className="text-xs text-[#6b7280]">
                      {folder.resource_count} 个资源{folder.subfolder_count > 0 ? ` · ${folder.subfolder_count} 个子文件夹` : ''}
                    </div>
                  </div>
                  <ChevronRightIcon size={16} className="text-[#6b7280] flex-shrink-0" />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      copyShareLink('folder', folder.id, folder.name);
                    }}
                    className="p-1.5 rounded-lg text-[#6b7280] hover:text-[#f59e0b] hover:bg-[#f59e0b]/10 transition-colors flex-shrink-0"
                    title="复制分享链接"
                  >
                    <ShareIcon size={14} />
                  </button>
                </button>
              ))}

              {/* Resources */}
              {filteredResources.map((resource) => (
                <div
                  key={`resource-${resource.id}`}
                  className="flex items-center gap-3 px-4 py-3 bg-[#181b22] border border-[#23272f] rounded-xl hover:bg-[#1a1f2b] transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#23272f] flex items-center justify-center text-[#9ca3af] flex-shrink-0">
                    <FileTextIcon size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-[#f9fafb] truncate">{resource.name}</div>
                    <div className="text-xs text-[#6b7280]">
                      {formatFileSize(resource.file_size)} · {resource.download_count} 次下载 · {formatDate(resource.created_at)}
                    </div>
                  </div>
                  <button
                    onClick={() => copyShareLink('file', resource.id, resource.name)}
                    className="p-1.5 rounded-lg text-[#6b7280] hover:text-[#f59e0b] hover:bg-[#f59e0b]/10 transition-colors flex-shrink-0"
                    title="复制分享链接"
                  >
                    <ShareIcon size={14} />
                  </button>
                  <button
                    onClick={() => downloadResource(resource.id, resource.name)}
                    disabled={downloadingId === resource.id}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors flex-shrink-0 ${
                      downloadingId === resource.id
                        ? 'bg-[#6b7280] text-white'
                        : 'bg-[#f59e0b]/10 text-[#f59e0b] hover:bg-[#f59e0b]/20'
                    }`}
                  >
                    <DownloadIcon size={14} />
                    <span className="hidden sm:inline">{downloadingId === resource.id ? '下载中' : '下载'}</span>
                  </button>
                </div>
              ))}

              {/* Empty State */}
              {filteredFolders.length === 0 && filteredResources.length === 0 && (
                <div className="text-center py-12">
                  <FolderIcon size={48} className="mx-auto text-[#6b7280] mb-4" />
                  <p className="text-[#9ca3af]">
                    {searchQuery ? '没有找到匹配的资源' : '当前目录为空'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {!user?.role && <BottomNavigation />}
      </div>
    </ResponsiveLayout>
  );
}
