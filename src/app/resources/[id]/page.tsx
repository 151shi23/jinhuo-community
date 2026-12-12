'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  FileTextIcon,
  DownloadIcon,
  ChevronLeftIcon,
  CalendarIcon,
  UserIcon,
} from '@/components/icons';

interface ResourceDetail {
  id: number;
  name: string;
  description: string;
  file_size: number;
  file_type: string;
  content_type: string;
  download_count: number;
  created_at: string;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export default function ResourceDetailPage() {
  const params = useParams();
  const [user, setUser] = useState<{ id: number; username: string; role: string } | null>(null);
  const [resource, setResource] = useState<ResourceDetail | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        setUser(JSON.parse(userStr));
      } catch { /* ignore */ }
    }
  }, []);

  useEffect(() => {
    const loadResource = async () => {
      if (!params.id) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/resources/${params.id}`);
        if (res.ok) {
          const data = await res.json();
          setResource(data.resource);
          setDownloadUrl(data.downloadUrl);
        } else {
          const data = await res.json();
          setError(data.error || '资源不存在');
        }
      } catch {
        setError('加载失败');
      } finally {
        setLoading(false);
      }
    };
    loadResource();
  }, [params.id]);

  const handleDownload = async () => {
    if (!downloadUrl || !resource) return;
    setDownloading(true);
    try {
      const response = await fetch(downloadUrl);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = resource.name;
      link.click();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      alert('下载失败');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <ResponsiveLayout user={user} title="资源详情">
        <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
          <div className="text-[#9ca3af]">加载中...</div>
        </div>
      </ResponsiveLayout>
    );
  }

  if (error || !resource) {
    return (
      <ResponsiveLayout user={user} title="资源详情">
        <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
          <div className="text-center">
            <FileTextIcon size={48} className="mx-auto text-[#6b7280] mb-4" />
            <p className="text-[#9ca3af]">{error || '资源不存在'}</p>
            <a href="/resources" className="lg-accent inline-block mt-4 px-4 py-2 text-[#0f1117] text-sm font-medium">
              返回资源列表
            </a>
          </div>
        </div>
      </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout user={user} title={resource.name}>
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] pb-20 lg:pb-0">
        <div className="max-w-2xl mx-auto px-4 py-6">
          {/* Back Button */}
          <a
            href="/resources"
            className="inline-flex items-center gap-1.5 text-sm text-[#9ca3af] hover:text-[#f59e0b] transition-colors mb-6"
          >
            <ChevronLeftIcon size={16} />
            返回资源列表
          </a>

          {/* Resource Card */}
          <div className="lg-card rounded-xl p-6">
            {/* Icon & Name */}
            <div className="flex items-start gap-4 mb-6">
              <div className="w-14 h-14 rounded-xl bg-[#f59e0b]/10 flex items-center justify-center text-[#f59e0b] flex-shrink-0">
                <FileTextIcon size={28} />
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-lg font-bold text-[#f9fafb] break-words">{resource.name}</h1>
                {resource.description && (
                  <p className="text-sm text-[#9ca3af] mt-1">{resource.description}</p>
                )}
              </div>
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="lg-soft rounded-lg p-3">
                <div className="flex items-center gap-2 text-xs text-[#6b7280] mb-1">
                  <FileTextIcon size={12} />
                  文件大小
                </div>
                <div className="text-sm font-medium text-[#f9fafb]">{formatFileSize(resource.file_size)}</div>
              </div>
              <div className="lg-soft rounded-lg p-3">
                <div className="flex items-center gap-2 text-xs text-[#6b7280] mb-1">
                  <DownloadIcon size={12} />
                  下载次数
                </div>
                <div className="text-sm font-medium text-[#f9fafb]">{resource.download_count} 次</div>
              </div>
              <div className="lg-soft rounded-lg p-3">
                <div className="flex items-center gap-2 text-xs text-[#6b7280] mb-1">
                  <FileTextIcon size={12} />
                  文件类型
                </div>
                <div className="text-sm font-medium text-[#f9fafb] uppercase">{resource.file_type || '未知'}</div>
              </div>
              <div className="lg-soft rounded-lg p-3">
                <div className="flex items-center gap-2 text-xs text-[#6b7280] mb-1">
                  <CalendarIcon size={12} />
                  上传时间
                </div>
                <div className="text-sm font-medium text-[#f9fafb]">
                  {new Date(resource.created_at).toLocaleDateString('zh-CN')}
                </div>
              </div>
            </div>

            {/* Download Button */}
            <button
              onClick={handleDownload}
              disabled={downloading}
              className={`w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-base font-medium transition-colors ${
                downloading
                  ? 'bg-[#6b7280] text-white'
                  : 'bg-[#f59e0b] text-[#0f1117] hover:bg-[#d97706]'
              }`}
            >
              <DownloadIcon size={20} />
              {downloading ? '下载中...' : '免费下载'}
            </button>

            <p className="text-xs text-[#6b7280] text-center mt-3">
              无需登录即可下载 · 链接有效期 7 天
            </p>
          </div>
        </div>

        {!user?.role && <BottomNavigation />}
      </div>
    </ResponsiveLayout>
  );
}
