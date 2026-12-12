'use client';

import { useState, useEffect, useCallback } from 'react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  FolderIcon,
  FileTextIcon,
  DownloadIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  CopyIcon,
  CheckIcon,
  ExternalLinkIcon,
} from '@/components/icons';

interface ResourceFolder {
  id: number;
  name: string;
  description: string;
  resource_count: number;
  subfolder_count: number;
}

interface Resource {
  id: number;
  name: string;
  description: string;
  file_size: number;
  file_type: string;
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

interface FolderNode {
  folder: ResourceFolder;
  resources: Resource[];
  subfolders: FolderNode[];
  expanded: boolean;
}

export default function ResourcesDocPage() {
  const [user, setUser] = useState<{ id: number; username: string; role: string } | null>(null);
  const [tree, setTree] = useState<FolderNode[]>([]);
  const [rootResources, setRootResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        setUser(JSON.parse(userStr));
      } catch { /* ignore */ }
    }
  }, []);

  const loadFolderData = async (folderId: number | null): Promise<{ folders: ResourceFolder[]; resources: Resource[] }> => {
    const folderParams = folderId ? `?parent_id=${folderId}` : '';
    const resourceParams = folderId ? `?folder_id=${folderId}` : '';

    const [foldersRes, resourcesRes] = await Promise.all([
      fetch(`/api/resources/folders${folderParams}`),
      fetch(`/api/resources${resourceParams}`),
    ]);

    const folders = foldersRes.ok ? (await foldersRes.json()).folders || [] : [];
    const resources = resourcesRes.ok ? (await resourcesRes.json()).resources || [] : [];
    return { folders, resources };
  };

  const buildTree = async (): Promise<FolderNode[]> => {
    const { folders, resources: _ } = await loadFolderData(null);
    const nodes: FolderNode[] = [];

    for (const folder of folders) {
      const subData = await loadFolderData(folder.id);
      const subfolders: FolderNode[] = [];
      for (const sub of subData.folders) {
        const subSubData = await loadFolderData(sub.id);
        subfolders.push({
          folder: sub,
          resources: subSubData.resources,
          subfolders: [],
          expanded: false,
        });
      }
      nodes.push({
        folder,
        resources: subData.resources,
        subfolders,
        expanded: false,
      });
    }

    return nodes;
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [treeData, rootData] = await Promise.all([
          buildTree(),
          loadFolderData(null),
        ]);
        setTree(treeData);
        setRootResources(rootData.resources);
      } catch (error) {
        console.error('加载资源文档失败:', error);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const toggleFolder = (path: number[]) => {
    setTree((prev) => {
      const newTree = [...prev];
      let current = newTree;
      for (let i = 0; i < path.length - 1; i++) {
        current = current[path[i]].subfolders;
      }
      current[path[path.length - 1]].expanded = !current[path[path.length - 1]].expanded;
      return newTree;
    });
  };

  const copyLink = (resourceId: number) => {
    const domain = window.location.origin;
    const link = `${domain}/resources/${resourceId}`;
    navigator.clipboard.writeText(link);
    setCopiedId(resourceId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getShareLink = (resourceId: number) => {
    return `${window.location.origin}/resources/${resourceId}`;
  };

  const renderResourceItem = (resource: Resource, depth: number = 0) => (
    <div
      key={`res-${resource.id}`}
      className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-[#1a1f2b] transition-colors group"
      style={{ paddingLeft: `${12 + depth * 24}px` }}
    >
      <FileTextIcon size={16} className="text-[#9ca3af] flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <span className="text-sm text-[#e5e7eb] truncate block">{resource.name}</span>
        <span className="text-xs text-[#6b7280]">
          {formatFileSize(resource.file_size)} · {resource.download_count} 次下载
        </span>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
        <a
          href={`/resources/${resource.id}`}
          className="p-1 rounded hover:bg-[#23272f] text-[#9ca3af] hover:text-[#f59e0b] transition-colors"
          title="打开下载页"
        >
          <ExternalLinkIcon size={14} />
        </a>
        <button
          onClick={() => copyLink(resource.id)}
          className="p-1 rounded hover:bg-[#23272f] text-[#9ca3af] hover:text-[#f59e0b] transition-colors"
          title="复制分享链接"
        >
          {copiedId === resource.id ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
        </button>
      </div>
    </div>
  );

  const renderFolderNode = (node: FolderNode, path: number[], depth: number = 0) => (
    <div key={`folder-${node.folder.id}`}>
      <button
        onClick={() => toggleFolder(path)}
        className="w-full flex items-center gap-2 py-2 px-3 rounded-lg hover:bg-[#1a1f2b] transition-colors text-left"
        style={{ paddingLeft: `${12 + depth * 24}px` }}
      >
        {node.folder.subfolder_count > 0 || node.folder.resource_count > 0 ? (
          node.expanded ? (
            <ChevronDownIcon size={14} className="text-[#6b7280] flex-shrink-0" />
          ) : (
            <ChevronRightIcon size={14} className="text-[#6b7280] flex-shrink-0" />
          )
        ) : (
          <span className="w-3.5" />
        )}
        <FolderIcon size={16} className="text-[#f59e0b] flex-shrink-0" />
        <span className="text-sm font-medium text-[#f9fafb] truncate">{node.folder.name}</span>
        <span className="text-xs text-[#6b7280] flex-shrink-0">
          ({node.folder.resource_count})
        </span>
      </button>
      {node.expanded && (
        <div>
          {node.subfolders.map((sub, idx) =>
            renderFolderNode(sub, [...path, idx], depth + 1)
          )}
          {node.resources.map((res) => renderResourceItem(res, depth + 1))}
        </div>
      )}
    </div>
  );

  const totalResources = rootResources.length + tree.reduce((acc, node) => {
    const countSub = (n: FolderNode): number => n.resources.length + n.subfolders.reduce((a, s) => a + countSub(s), 0);
    return acc + countSub(node);
  }, 0);

  return (
    <ResponsiveLayout user={user} title="资源文档">
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] pb-20 lg:pb-0">
        <div className="max-w-4xl mx-auto px-4 py-6">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-xl font-bold text-[#f9fafb]">收录资源文档</h1>
            <p className="text-sm text-[#9ca3af] mt-1">
              共收录 {totalResources} 个资源 · 所有资源均可免登录下载
            </p>
          </div>

          {/* Document Content */}
          <div className="lg-card rounded-xl p-4 sm:p-6">
            {/* Title Section */}
            <div className="border-b border-[#23272f] pb-4 mb-4">
              <h2 className="text-lg font-bold text-[#f9fafb]">资源目录</h2>
              <p className="text-xs text-[#6b7280] mt-1">
                点击文件夹展开查看资源 · 悬停资源可复制分享链接
              </p>
            </div>

            {loading ? (
              <div className="text-center py-12 text-[#9ca3af]">加载中...</div>
            ) : (
              <div className="space-y-0.5">
                {/* Root Folders */}
                {tree.map((node, idx) => renderFolderNode(node, [idx], 0))}

                {/* Root Resources */}
                {rootResources.map((res) => renderResourceItem(res, 0))}

                {/* Empty State */}
                {tree.length === 0 && rootResources.length === 0 && (
                  <div className="text-center py-12">
                    <FolderIcon size={48} className="mx-auto text-[#6b7280] mb-4" />
                    <p className="text-[#9ca3af]">暂无收录资源</p>
                  </div>
                )}
              </div>
            )}

            {/* Footer */}
            <div className="border-t border-[#23272f] pt-4 mt-4">
              <div className="text-xs text-[#6b7280] space-y-1">
                <p>分享链接格式：<code className="text-[#f59e0b] bg-[#0f1117] px-1.5 py-0.5 rounded">{window.location.origin}/resources/[ID]</code></p>
                <p>所有分享链接均免登录下载，有效期 7 天</p>
              </div>
            </div>
          </div>
        </div>

        {!user?.role && <BottomNavigation />}
      </div>
    </ResponsiveLayout>
  );
}
