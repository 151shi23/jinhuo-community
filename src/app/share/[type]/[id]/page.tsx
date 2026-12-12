'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  FolderIcon,
  FileTextIcon,
  DownloadIcon,
  ChevronRightIcon,
  ChevronLeftIcon,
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
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

export default function SharePage() {
  const params = useParams();
  const shareType = params.type as string; // 'folder' or 'file'
  const shareId = parseInt(params.id as string);

  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [shareInfo, setShareInfo] = useState<{ name: string; description: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 初始化：根据分享类型设置初始状态
  useEffect(() => {
    if (shareType === 'folder' && !isNaN(shareId)) {
      setCurrentFolderId(shareId);
      // 获取文件夹信息
      fetch(`/api/resources/folders`)
        .then(res => res.json())
        .then(data => {
          const folder = (data.folders || []).find((f: ResourceFolder) => f.id === shareId);
          if (folder) {
            setShareInfo({ name: folder.name, description: folder.description });
            setFolderPath([{ id: folder.id, name: folder.name }]);
          } else {
            setShareInfo({ name: '分享文件夹', description: '' });
            setFolderPath([{ id: shareId, name: '分享文件夹' }]);
          }
        })
        .catch(() => {
          setShareInfo({ name: '分享文件夹', description: '' });
          setFolderPath([{ id: shareId, name: '分享文件夹' }]);
        });
    } else if (shareType === 'file' && !isNaN(shareId)) {
      // 直接下载文件
      fetch(`/api/resources/${shareId}`)
        .then(res => res.json())
        .then(data => {
          if (data.resource) {
            setShareInfo({ name: data.resource.name, description: data.resource.description });
            setResources([data.resource]);
          }
        })
        .catch(() => setError('资源不存在或已删除'));
    } else {
      setError('无效的分享链接');
    }
    setLoading(false);
  }, [shareType, shareId]);

  // 加载文件夹内容
  const loadFolderContent = useCallback(async (folderId: number | null) => {
    setLoading(true);
    try {
      const folderParams = folderId ? `?parent_id=${folderId}` : '';
      const resourceParams = folderId ? `?folder_id=${folderId}` : '';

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
    } catch (err) {
      console.error('加载数据失败:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (shareType === 'folder') {
      loadFolderContent(currentFolderId);
    }
  }, [currentFolderId, loadFolderContent, shareType]);

  const navigateToFolder = (folderId: number, folderName: string) => {
    // 防止递归：检查是否已经在路径中
    if (folderPath.some(f => f.id === folderId)) {
      return; // 已经在路径中，不重复进入
    }
    setFolderPath(prev => [...prev, { id: folderId, name: folderName }]);
    setCurrentFolderId(folderId);
  };

  const navigateToBreadcrumb = (index: number) => {
    if (index < 0) {
      // 返回到分享的根文件夹
      setFolderPath([{ id: shareId, name: shareInfo?.name || '分享文件夹' }]);
      setCurrentFolderId(shareId);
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

  if (error) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#181b22] flex items-center justify-center">
            <svg className="w-8 h-8 text-[#ef4444]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-[#f9fafb] mb-2">链接无效</h1>
          <p className="text-[#9ca3af]">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb]">
      {/* Header */}
      <header className="sticky top-0 z-30 lg-topbar">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#f59e0b]/10 flex items-center justify-center">
              <svg className="w-4 h-4 text-[#f59e0b]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-medium text-[#f9fafb]">{shareInfo?.name || '分享'}</h1>
              <p className="text-xs text-[#6b7280]">方块社区 · 资源分享</p>
            </div>
          </div>
          <a
            href="/resources"
            className="text-xs text-[#9ca3af] hover:text-[#f59e0b] transition-colors"
          >
            浏览更多资源
          </a>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Share Info */}
        {shareInfo?.description && (
          <div className="mb-6 p-4 bg-[#181b22] rounded-xl border border-[#23272f]">
            <p className="text-sm text-[#9ca3af]">{shareInfo.description}</p>
          </div>
        )}

        {/* Breadcrumb */}
        {shareType === 'folder' && folderPath.length > 0 && (
          <div className="flex items-center gap-1 mb-4 text-sm overflow-x-auto">
            {folderPath.map((folder, index) => (
              <div key={folder.id} className="flex items-center gap-1 flex-shrink-0">
                {index > 0 && <ChevronRightIcon size={14} className="text-[#6b7280]" />}
                <button
                  onClick={() => navigateToBreadcrumb(index)}
                  className={`px-2 py-1 rounded transition-colors ${
                    index === folderPath.length - 1
                      ? 'text-[#f59e0b]'
                      : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                  }`}
                >
                  {folder.name}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="w-6 h-6 border-2 border-[#23272f] border-t-[#f59e0b] rounded-full animate-spin" />
          </div>
        )}

        {/* Content */}
        {!loading && (
          <>
            {/* Folders */}
            {folders.length > 0 && (
              <div className="mb-6">
                <h2 className="text-sm font-medium text-[#9ca3af] mb-3">文件夹</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {folders.map(folder => (
                    <button
                      key={folder.id}
                      onClick={() => navigateToFolder(folder.id, folder.name)}
                      className="flex items-center gap-3 p-4 bg-[#181b22] rounded-xl border border-[#23272f] hover:border-[#f59e0b]/30 hover:bg-[#1a1f2b] transition-all text-left group"
                    >
                      <div className="w-10 h-10 rounded-lg bg-[#f59e0b]/10 flex items-center justify-center flex-shrink-0 group-hover:bg-[#f59e0b]/20 transition-colors">
                        <FolderIcon size={20} className="text-[#f59e0b]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-[#f9fafb] truncate">{folder.name}</div>
                        <div className="text-xs text-[#6b7280] mt-0.5">
                          {folder.resource_count} 个资源
                          {folder.subfolder_count > 0 && ` · ${folder.subfolder_count} 个子文件夹`}
                        </div>
                      </div>
                      <ChevronRightIcon size={16} className="text-[#6b7280] group-hover:text-[#f59e0b] transition-colors" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Resources */}
            {resources.length > 0 && (
              <div>
                <h2 className="text-sm font-medium text-[#9ca3af] mb-3">文件</h2>
                <div className="space-y-2">
                  {resources.map(resource => (
                    <div
                      key={resource.id}
                      className="flex items-center gap-3 p-4 bg-[#181b22] rounded-xl border border-[#23272f] hover:border-[#f59e0b]/30 transition-all group"
                    >
                      <div className="w-10 h-10 rounded-lg bg-[#23272f] flex items-center justify-center flex-shrink-0">
                        <FileTextIcon size={20} className="text-[#9ca3af]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-[#f9fafb] truncate">{resource.name}</div>
                        <div className="text-xs text-[#6b7280] mt-0.5">
                          {formatFileSize(resource.file_size)} · {resource.download_count} 次下载
                        </div>
                      </div>
                      <button
                        onClick={() => downloadResource(resource.id, resource.name)}
                        disabled={downloadingId === resource.id}
                        className="px-3 py-1.5 bg-[#f59e0b] text-[#0f1117] text-xs font-medium rounded-lg hover:bg-[#d97706] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
                      >
                        {downloadingId === resource.id ? (
                          <>
                            <div className="w-3 h-3 border-2 border-[#0f1117]/30 border-t-[#0f1117] rounded-full animate-spin" />
                            下载中
                          </>
                        ) : (
                          <>
                            <DownloadIcon size={14} />
                            下载
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty State */}
            {folders.length === 0 && resources.length === 0 && (
              <div className="text-center py-12">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#181b22] flex items-center justify-center">
                  <FolderIcon size={24} className="text-[#6b7280]" />
                </div>
                <p className="text-[#9ca3af]">此文件夹为空</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-[#23272f] py-6 mt-8">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <p className="text-xs text-[#6b7280]">
            方块社区 · 资源分享平台
          </p>
          <a
            href="/resources"
            className="text-xs text-[#f59e0b] hover:underline mt-2 inline-block"
          >
            浏览更多资源
          </a>
        </div>
      </footer>
    </div>
  );
}
