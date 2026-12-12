'use client';

/**
 * 管理后台 - 软件资源管理
 * - 资源 CRUD（字体/贴纸/转场等 7 类）+ 启停
 * - 文件管理：文件直传（≤100MB，可多选）/ URL 转存（≤500MB）、追加/替换、发布/下架、临时直链复制
 * - 下载量统计 + 分类/状态/关键词多维筛选
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import {
  FolderIcon,
  UploadIcon,
  PlusIcon,
  SearchIcon,
  RefreshIcon,
  XIcon,
  CheckIcon,
  LoaderIcon,
  DownloadIcon,
  EditIcon,
  CopyIcon,
  ShieldIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@/components/icons';

// ===================== 类型 =====================
interface AdminUser {
  id: number;
  username?: string;
  email?: string;
  token?: string;
}

interface SwResourceRow {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string | null;
  require_feature: string | null;
  status: 'active' | 'disabled';
  sort_order: number;
  created_at: string;
  file_count: number;
  files_total_size: string | number;
  version_count: number;
  total_downloads: number;
}

interface SwStats {
  total: number;
  active: number;
  disabled: number;
  downloads: number;
  by_category: Record<string, number>;
}

interface SwVersionRow {
  id: number;
  version_name: string;
  version_code: number;
  file_name: string;
  file_size_bytes: string | number;
  file_sha256: string;
  content_type: string;
  changelog: string | null;
  force_update: boolean;
  download_count: number;
  status: 'published' | 'archived';
  created_at: string;
  preview_url?: string;
}

interface BatchResultItem {
  file: string;
  action: 'created' | 'added' | 'replaced' | 'failed';
  slug: string;
  category: string;
  version_code: number;
  size_bytes: number;
  error: string | null;
}

// ===================== 批量导入辅助 =====================
/** 与后端 EXT_CATEGORY 一致的轻量分类预览 */
function guessCat(name: string): string {
  const dot = name.lastIndexOf('.');
  const ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
  if (['.ttf', '.otf', '.woff', '.woff2'].includes(ext)) return 'font';
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) return 'sticker';
  if (['.mp4', '.mov', '.webm', '.m4v'].includes(ext)) return 'transition';
  if (['.zip', '.apk'].includes(ext)) return 'software-pack';
  return 'other';
}

function slugPreview(name: string): string {
  const cat = guessCat(name);
  const dot = name.lastIndexOf('.');
  const base = (dot > 0 ? name.slice(0, dot) : name).trim().toLowerCase();
  const cleaned = base.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 44).replace(/-+$/g, '');
  if (cleaned.length < 2) return `${cat}-f-*`;
  return `${cat}-${cleaned}`;
}

// ===================== 常量 =====================
const CATEGORIES: { key: string; label: string }[] = [
  { key: 'software-pack', label: '软件包' },
  { key: 'data-pack', label: '数据包' },
  { key: 'plugin', label: '插件' },
  { key: 'font', label: '字体' },
  { key: 'sticker', label: '贴纸' },
  { key: 'transition', label: '转场' },
  { key: 'other', label: '其他' },
];

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));

const RESOURCE_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  active: { label: '已启用', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  disabled: { label: '已停用', cls: 'bg-red-500/15 text-red-400 border-red-500/30' },
};

const VERSION_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  published: { label: '已发布', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  archived: { label: '已归档', cls: 'bg-gray-500/15 text-gray-400 border-gray-500/30' },
};

// ===================== 工具 =====================
function getAuthHeaders(): Record<string, string> {
  let token = '';
  try {
    const stored = JSON.parse(localStorage.getItem('user') || 'null');
    if (stored && !stored.token) stored.token = localStorage.getItem('token') || '';
    token = stored?.token || localStorage.getItem('token') || '';
  } catch {
    token = localStorage.getItem('token') || '';
  }
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

/** FormData 上传用（不带 Content-Type，让浏览器自动生成 boundary） */
function getAuthOnlyHeaders(): Record<string, string> {
  return { Authorization: getAuthHeaders().Authorization };
}

function formatSize(bytes: string | number | null | undefined): string {
  const n = Number(bytes || 0);
  if (n <= 0) return '-';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

// ===================== 主组件 =====================
export default function AdminSwResourcesPage() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<SwResourceRow[]>([]);
  const [stats, setStats] = useState<SwStats>({ total: 0, active: 0, disabled: 0, downloads: 0, by_category: {} });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // 筛选
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // 新建/编辑资源
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingRes, setEditingRes] = useState<SwResourceRow | null>(null);
  const [formSlug, setFormSlug] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('other');
  const [formDesc, setFormDesc] = useState('');
  const [formFeature, setFormFeature] = useState('');
  const [saving, setSaving] = useState(false);

  // 版本管理
  const [showVerModal, setShowVerModal] = useState(false);
  const [verRes, setVerRes] = useState<SwResourceRow | null>(null);
  const [versions, setVersions] = useState<SwVersionRow[]>([]);
  const [verLoading, setVerLoading] = useState(false);
  const [verTab, setVerTab] = useState<'file' | 'url'>('file');
  const [verFiles, setVerFiles] = useState<File[]>([]);
  const [verUrl, setVerUrl] = useState('');
  const [verChangelog, setVerChangelog] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 批量导入
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [batchSlug, setBatchSlug] = useState('');
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const [batchResults, setBatchResults] = useState<BatchResultItem[]>([]);
  const [batchDragOver, setBatchDragOver] = useState(false);

  // 行操作
  const [operatingId, setOperatingId] = useState<number | null>(null);
  const [verOperatingId, setVerOperatingId] = useState<number | null>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('user') || 'null');
      if (stored && !stored.token) stored.token = localStorage.getItem('token') || '';
      if (stored?.email && ADMIN_EMAILS.includes(stored.email)) {
        setUser(stored);
      } else {
        window.location.href = '/';
        return;
      }
    } catch {
      window.location.href = '/login';
      return;
    }
    setAuthChecked(true);
  }, []);

  const loadResources = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (filterStatus !== 'all') params.append('status', filterStatus);
      if (filterCategory !== 'all') params.append('category', filterCategory);
      if (searchQuery.trim()) params.append('q', searchQuery.trim());

      const response = await fetch(`/api/admin/sw-resources?${params}`, { headers: getAuthHeaders() });
      const data = await response.json();
      if (data.success) {
        setResources(data.data.resources || []);
        setStats(data.data.stats || stats);
        setTotalPages(Math.max(1, Math.ceil((data.data.total || 0) / 20)));
        setTotal(data.data.total || 0);
      } else {
        console.error('加载失败:', data.error);
      }
    } catch (error) {
      console.error('加载资源失败:', error);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filterStatus, filterCategory, searchQuery]);

  useEffect(() => {
    if (authChecked) loadResources();
  }, [authChecked, loadResources]);

  // ===================== 资源 CRUD =====================
  const openCreate = () => {
    setEditingRes(null);
    setFormSlug('');
    setFormName('');
    setFormCategory('other');
    setFormDesc('');
    setFormFeature('');
    setShowEditModal(true);
  };

  const openEdit = (r: SwResourceRow) => {
    setEditingRes(r);
    setFormSlug(r.slug);
    setFormName(r.name);
    setFormCategory(r.category);
    setFormDesc(r.description || '');
    setFormFeature(r.require_feature || '');
    setShowEditModal(true);
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      alert('请填写资源名称');
      return;
    }
    if (!editingRes && !/^[a-z0-9][a-z0-9_-]{1,63}$/.test(formSlug.trim())) {
      alert('slug 需为小写字母/数字/_/-，2-64 位，且以字母或数字开头');
      return;
    }
    setSaving(true);
    try {
      const response = editingRes
        ? await fetch('/api/admin/sw-resources', {
            method: 'PATCH',
            headers: getAuthHeaders(),
            body: JSON.stringify({
              id: editingRes.id,
              name: formName.trim(),
              category: formCategory,
              description: formDesc.trim(),
              require_feature: formFeature.trim() || null,
            }),
          })
        : await fetch('/api/admin/sw-resources', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
              slug: formSlug.trim(),
              name: formName.trim(),
              category: formCategory,
              description: formDesc.trim(),
              require_feature: formFeature.trim() || null,
            }),
          });
      const data = await response.json();
      if (data.success) {
        setShowEditModal(false);
        loadResources();
      } else {
        alert(data.error || '保存失败');
      }
    } catch {
      alert('保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const handleRowAction = async (r: SwResourceRow, action: 'enable' | 'disable') => {
    if (action === 'disable' && !confirm(`确定停用资源「${r.name}」？App 端清单将不再返回该资源。`)) return;
    setOperatingId(r.id);
    try {
      const response = await fetch('/api/admin/sw-resources', {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id: r.id, action }),
      });
      const data = await response.json();
      if (data.success) {
        loadResources();
      } else {
        alert(data.error || '操作失败');
      }
    } catch {
      alert('操作失败，请重试');
    } finally {
      setOperatingId(null);
    }
  };

  // ===================== 版本管理 =====================
  const loadVersions = useCallback(async (resourceId: number) => {
    setVerLoading(true);
    try {
      const response = await fetch(`/api/admin/sw-resources/versions?resource_id=${resourceId}`, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      if (data.success) setVersions(data.data.versions || []);
      else alert(data.error || '版本列表加载失败');
    } catch {
      alert('版本列表加载失败，请重试');
    } finally {
      setVerLoading(false);
    }
  }, []);

  const openVersions = (r: SwResourceRow) => {
    setVerRes(r);
    setVersions([]);
    setVerTab('file');
    setVerFiles([]);
    setVerUrl('');
    setVerChangelog('');
    setShowVerModal(true);
    loadVersions(r.id);
  };

  /**
   * 上传文件（文件包模型）：
   * - 文件直传：一次请求上传全部选中文件；同名文件替换（保留序号/下载量），不同名追加
   * - URL 转存：单个文件追加
   */
  const handleUploadVersion = async () => {
    if (!verRes) return;
    if (verTab === 'file') {
      if (verFiles.length === 0) {
        alert('请选择要上传的文件（支持多选）');
        return;
      }
      setUploading(true);
      try {
        const fd = new FormData();
        fd.append('resource_id', String(verRes.id));
        if (verChangelog.trim()) fd.append('changelog', verChangelog.trim());
        for (const f of verFiles) fd.append('files', f);
        const response = await fetch('/api/admin/sw-resources/versions', {
          method: 'POST',
          headers: getAuthOnlyHeaders(),
          body: fd,
        });
        const data = await response.json();
        if (data.success) {
          const d = data.data || {};
          const fails = (d.results || []).filter((r: BatchResultItem) => r.action === 'failed');
          const failMsg = fails.length ? `\n失败：\n${fails.map((r: BatchResultItem) => `${r.file}: ${r.error}`).join('\n')}` : '';
          alert(`完成：追加 ${d.added ?? 0} 个 · 替换 ${d.replaced ?? 0} 个${d.failed ? ` · 失败 ${d.failed}` : ''}${failMsg}`);
          setVerFiles([]);
          if (fileInputRef.current) fileInputRef.current.value = '';
          loadVersions(verRes.id);
          loadResources();
        } else {
          alert(data.error || '上传失败');
        }
      } catch {
        alert('上传失败，请重试（大文件需耐心等待）');
      } finally {
        setUploading(false);
      }
      return;
    }

    // URL 转存（单文件）
    if (!/^https?:\/\//i.test(verUrl.trim())) {
      alert('请填写有效的 http/https 文件地址');
      return;
    }
    setUploading(true);
    try {
      const body: Record<string, unknown> = {
        resource_id: verRes.id,
        source_url: verUrl.trim(),
        changelog: verChangelog.trim(),
      };
      const response = await fetch('/api/admin/sw-resources/versions', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (data.success) {
        const r0 = data.data?.results?.[0];
        alert(r0?.action === 'replaced' ? '已替换包内同名文件' : '已追加为包内新文件');
        setVerUrl('');
        loadVersions(verRes.id);
        loadResources();
      } else {
        alert(data.error || '上传失败');
      }
    } catch {
      alert('上传失败，请重试（大文件需耐心等待）');
    } finally {
      setUploading(false);
    }
  };

  // ===================== 批量导入 =====================
  const addBatchFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setBatchFiles((prev) => Array.from(list));
    setBatchResults([]);
  };

  const runBatchUpload = async () => {
    if (batchFiles.length === 0 || batchRunning) return;
    setBatchRunning(true);
    const results: BatchResultItem[] = [];
    try {
      for (let i = 0; i < batchFiles.length; i++) {
        setBatchProgress({ done: i, total: batchFiles.length });
        const fd = new FormData();
        fd.append('files', batchFiles[i]);
        if (batchSlug.trim()) fd.append('slug', batchSlug.trim().toLowerCase());
        try {
          const response = await fetch('/api/admin/sw-resources/batch-upload', {
            method: 'POST',
            headers: getAuthOnlyHeaders(),
            body: fd,
          });
          const data = await response.json();
          if (data.success && data.data?.results?.[0]) {
            results.push(data.data.results[0]);
          } else {
            results.push({
              file: batchFiles[i].name, action: 'failed', slug: '', category: '',
              version_code: 0, size_bytes: 0,
              error: data.error || '上传失败',
            });
          }
        } catch {
          results.push({
            file: batchFiles[i].name, action: 'failed', slug: '', category: '',
            version_code: 0, size_bytes: 0, error: '网络错误',
          });
        }
        setBatchResults([...results]);
      }
    } finally {
      setBatchProgress({ done: batchFiles.length, total: batchFiles.length });
      setBatchRunning(false);
      loadResources();
    }
  };

  const handleVersionAction = async (v: SwVersionRow, action: 'publish' | 'archive') => {
    if (!verRes) return;
    if (action === 'archive' && v.status === 'published' && !confirm(`确定下架文件「${v.file_name}」？App 拉取该标识时将不再返回此文件的直链。`)) return;
    setVerOperatingId(v.id);
    try {
      const response = await fetch('/api/admin/sw-resources/versions', {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id: v.id, action }),
      });
      const data = await response.json();
      if (data.success) {
        loadVersions(verRes.id);
        loadResources();
      } else {
        alert(data.error || '操作失败');
      }
    } catch {
      alert('操作失败，请重试');
    } finally {
      setVerOperatingId(null);
    }
  };

  const copySlug = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(slug);
    } catch {
      /* 忽略 */
    }
  };

  if (!authChecked || !user) return null;

  const statCards: { key: string; label: string; value: number; filter: string | null; cls: string }[] = [
    { key: 'total', label: '资源总数', value: stats.total, filter: null, cls: 'text-gray-200' },
    { key: 'active', label: '已启用', value: stats.active, filter: 'active', cls: 'text-emerald-400' },
    { key: 'disabled', label: '已停用', value: stats.disabled, filter: 'disabled', cls: 'text-red-400' },
    { key: 'downloads', label: '总下载量', value: stats.downloads, filter: null, cls: 'text-blue-400' },
  ];

  return (
    <div className="min-h-screen bg-[#0f1117]">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-[#f9fafb] flex items-center gap-2">
                <FolderIcon size={20} className="text-cyan-400" />
                软件资源管理
              </h1>
              <p className="text-sm text-[#9ca3af] mt-1">
                App 端资源分发（字体 / 贴纸 / 转场等）· 文件包管理 · 下载统计
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setBatchFiles([]);
                  setBatchResults([]);
                  setBatchProgress({ done: 0, total: 0 });
                  setShowBatchModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
              >
                <UploadIcon size={16} />
                批量导入
              </button>
              <button
                onClick={openCreate}
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
              >
                <PlusIcon size={16} />
                新建资源
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 pb-24">
        {/* 统计卡片 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          {statCards.map((card) => (
            <button
              key={card.key}
              onClick={() => {
                if (card.filter === null) {
                  setFilterStatus('all');
                } else {
                  setFilterStatus(filterStatus === card.filter ? 'all' : card.filter);
                }
                setPage(1);
              }}
              className={`lg-card rounded-xl p-3 text-left transition-colors hover:border-[#3d4450] ${
                card.filter && filterStatus === card.filter ? 'ring-1 ring-cyan-500/50' : ''
              }`}
            >
              <p className="text-xs text-[#9ca3af] mb-1">{card.label}</p>
              <p className={`text-2xl font-bold ${card.cls}`}>{card.value}</p>
            </button>
          ))}
        </div>

        {/* 筛选栏 */}
        <div className="lg-card rounded-xl p-4 mb-4">
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-[220px]">
              <div className="relative">
                <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
                <input
                  type="text"
                  placeholder="搜索资源名称 / slug（回车搜索）"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setSearchQuery(searchInput);
                      setPage(1);
                    }
                  }}
                  className="w-full pl-9 pr-4 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] placeholder-[#6b7280] focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>
            </div>
            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                setPage(1);
              }}
              className="px-4 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            >
              <option value="all">全部分类</option>
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                  {stats.by_category[c.key] ? ` (${stats.by_category[c.key]})` : ''}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              className="px-4 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            >
              <option value="all">全部状态</option>
              <option value="active">已启用</option>
              <option value="disabled">已停用</option>
            </select>
            <button
              onClick={() => {
                setSearchInput('');
                setSearchQuery('');
                setFilterCategory('all');
                setFilterStatus('all');
                setPage(1);
              }}
              className="flex items-center gap-1 px-3 py-2 border border-[#2d323c] rounded-lg text-sm text-[#9ca3af] hover:bg-[#181b22] transition-colors"
            >
              <RefreshIcon size={14} />
              重置
            </button>
          </div>
        </div>

        {/* 列表 */}
        <div className="lg-card rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-10 flex justify-center">
              <LoaderIcon className="animate-spin text-[#6b7280]" size={28} />
            </div>
          ) : resources.length === 0 ? (
            <div className="p-10 text-center text-[#9ca3af]">
              <FolderIcon size={44} className="mx-auto mb-4 text-[#4b5563]" />
              <p>暂无资源，点击右上角"新建资源"创建</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px]">
                <thead className="bg-[#0f1117] border-b border-[#23272f]">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">资源</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">分类</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">文件</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">下载量</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">状态</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">创建时间</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#23272f]">
                  {resources.map((r) => {
                    const badge = RESOURCE_STATUS_BADGE[r.status] || RESOURCE_STATUS_BADGE.active;
                    const isOperating = operatingId === r.id;
                    return (
                      <tr key={r.id} className="hover:bg-[#141720]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div>
                              <p className="text-sm text-[#f9fafb] font-medium max-w-[200px] truncate" title={r.name}>
                                {r.name}
                              </p>
                              <div className="flex items-center gap-1">
                                <code className="text-xs text-[#6b7280] font-mono">{r.slug}</code>
                                <button
                                  onClick={() => copySlug(r.slug)}
                                  className="p-0.5 rounded text-[#4b5563] hover:text-[#e5e7eb] hover:bg-[#23272f]"
                                  title="复制 slug"
                                >
                                  <CopyIcon size={11} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded text-xs bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 whitespace-nowrap">
                            {CATEGORY_LABEL[r.category] || r.category}
                          </span>
                          {r.require_feature ? (
                            <p className="text-[10px] text-[#6b7280] mt-1 font-mono" title={`需激活功能：${r.require_feature}`}>
                              🔑 {r.require_feature}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {r.file_count > 0 ? (
                            <div>
                              <p className="text-sm text-[#e5e7eb]">{r.file_count} 个文件</p>
                              <p className="text-xs text-[#6b7280]">{formatSize(r.files_total_size)}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-[#4b5563]">空</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-1 text-sm text-blue-400">
                            <DownloadIcon size={13} />
                            {r.total_downloads}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded text-xs border whitespace-nowrap ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#9ca3af] whitespace-nowrap">{r.created_at}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => openVersions(r)}
                              className="flex items-center gap-1 px-2 py-1 rounded text-xs text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/10 transition-colors"
                            >
                              <UploadIcon size={12} />
                              文件
                            </button>
                            <button
                              onClick={() => openEdit(r)}
                              className="flex items-center gap-1 px-2 py-1 rounded text-xs text-[#9ca3af] border border-[#2d323c] hover:bg-[#181b22] transition-colors"
                            >
                              <EditIcon size={12} />
                              编辑
                            </button>
                            {r.status === 'active' ? (
                              <button
                                disabled={isOperating}
                                onClick={() => handleRowAction(r, 'disable')}
                                className="flex items-center gap-1 px-2 py-1 rounded text-xs text-red-400 border border-red-500/30 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                              >
                                {isOperating ? <LoaderIcon size={12} className="animate-spin" /> : <XIcon size={12} />}
                                停用
                              </button>
                            ) : (
                              <button
                                disabled={isOperating}
                                onClick={() => handleRowAction(r, 'enable')}
                                className="flex items-center gap-1 px-2 py-1 rounded text-xs text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/10 transition-colors disabled:opacity-50"
                              >
                                {isOperating ? <LoaderIcon size={12} className="animate-spin" /> : <CheckIcon size={12} />}
                                启用
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* 分页 */}
          {!loading && resources.length > 0 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-[#23272f]">
              <p className="text-xs text-[#9ca3af]">
                共 {total} 个资源 · 第 {page} / {totalPages} 页
              </p>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded border border-[#2d323c] text-[#9ca3af] hover:bg-[#181b22] transition-colors disabled:opacity-40"
                >
                  <ChevronLeftIcon size={16} />
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded border border-[#2d323c] text-[#9ca3af] hover:bg-[#181b22] transition-colors disabled:opacity-40"
                >
                  <ChevronRightIcon size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 底部说明 */}
        <div className="mt-4 flex items-start gap-2 text-xs text-[#6b7280]">
          <ShieldIcon size={14} className="mt-0.5 shrink-0" />
          <p>
            App 端通过 HMAC 签名接口获取资源清单与 24 小时签名直链（详见 docs/software-resource-api.md）；
            停用资源后清单立即隐藏，但已有直链在有效期内仍可下载；一个标识是一个文件包，App 拉取时返回包内全部已发布文件的直链。
          </p>
        </div>
      </div>

      {/* 新建/编辑资源弹窗 */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="w-full max-w-md bg-[#181b22] border border-[#2d323c] rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#f9fafb]">{editingRes ? '编辑资源' : '新建资源'}</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-1 rounded text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f]"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#9ca3af] mb-1.5">
                  资源标识 slug <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64))}
                  disabled={!!editingRes}
                  placeholder="font-hachicro"
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500/40 disabled:opacity-50"
                />
                <p className="text-xs text-[#6b7280] mt-1">
                  {editingRes ? '创建后 slug 不可修改' : 'App 端按此标识请求下载，创建后不可修改'}
                </p>
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-1.5">
                  资源名称 <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value.slice(0, 128))}
                  placeholder="Hachicro 字体"
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-1.5">分类</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-1.5">描述</label>
                <textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value.slice(0, 2000))}
                  rows={3}
                  placeholder="资源用途说明（可选）"
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] resize-none focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-1.5">需激活的功能标识</label>
                <input
                  type="text"
                  value={formFeature}
                  onChange={(e) => setFormFeature(e.target.value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64))}
                  placeholder="留空 = 所有用户可下载"
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
                <p className="text-xs text-[#6b7280] mt-1">填写后 App 端需持有对应功能的激活码才能下载该资源</p>
              </div>

              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
              >
                {saving ? <LoaderIcon size={14} className="animate-spin" /> : <CheckIcon size={14} />}
                {editingRes ? '保存修改' : '创建资源'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 版本管理弹窗 */}
      {showVerModal && verRes && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="w-full max-w-3xl bg-[#181b22] border border-[#2d323c] rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-bold text-[#f9fafb]">文件管理</h2>
              <button
                onClick={() => setShowVerModal(false)}
                className="p-1 rounded text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f]"
              >
                <XIcon size={18} />
              </button>
            </div>
            <p className="text-sm text-[#9ca3af] mb-4">
              {verRes.name} <code className="text-xs text-[#6b7280] font-mono">({verRes.slug})</code>
              <span className="text-xs text-[#6b7280]"> · 包内每个文件独立直链，App 拉取一次全部返回</span>
            </p>

            {/* 上传区域 */}
            <div className="bg-[#0f1117] border border-[#2d323c] rounded-xl p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <button
                  onClick={() => setVerTab('file')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    verTab === 'file' ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30' : 'text-[#9ca3af] border border-[#2d323c]'
                  }`}
                >
                  文件直传（≤100MB，可多选）
                </button>
                <button
                  onClick={() => setVerTab('url')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    verTab === 'url' ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30' : 'text-[#9ca3af] border border-[#2d323c]'
                  }`}
                >
                  URL 转存（≤500MB）
                </button>
              </div>

              <div className="mb-3">
                <label className="block text-xs text-[#9ca3af] mb-1">更新说明（可选）</label>
                <input
                  type="text"
                  value={verChangelog}
                  onChange={(e) => setVerChangelog(e.target.value.slice(0, 4000))}
                  placeholder="首次发布"
                  className="w-full px-3 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>

              {verTab === 'file' ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={(e) => setVerFiles(Array.from(e.target.files || []))}
                    className="w-full text-sm text-[#9ca3af] file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-[#23272f] file:text-[#e5e7eb] file:text-xs file:cursor-pointer"
                  />
                  {verFiles.length > 1 ? (
                    <p className="text-xs text-cyan-400 mt-2">
                      已选 {verFiles.length} 个文件一次上传：新文件名自动追加进包内，与包内同名的文件将被替换（保留下载量）
                    </p>
                  ) : null}
                </div>
              ) : (
                <input
                  type="url"
                  value={verUrl}
                  onChange={(e) => setVerUrl(e.target.value)}
                  placeholder="https://example.com/file.zip"
                  className="w-full px-3 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              )}

              <button
                onClick={handleUploadVersion}
                disabled={uploading}
                className="mt-3 w-full flex items-center justify-center gap-2 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
              >
                {uploading ? <LoaderIcon size={14} className="animate-spin" /> : <UploadIcon size={14} />}
                {uploading ? '上传中，请勿关闭…' : '上传到包内'}
              </button>
            </div>

            {/* 文件列表 */}
            {verLoading ? (
              <div className="p-8 flex justify-center">
                <LoaderIcon className="animate-spin text-[#6b7280]" size={24} />
              </div>
            ) : versions.length === 0 ? (
              <div className="p-8 text-center text-[#9ca3af] text-sm">包内还没有文件，使用上方表单上传第一个文件</div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#23272f]">
                <table className="w-full min-w-[640px]">
                  <thead className="bg-[#0f1117] border-b border-[#23272f]">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">序号</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">文件</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">大小</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">SHA256</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">下载</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">状态</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#23272f]">
                    {versions.map((v) => {
                      const badge = VERSION_STATUS_BADGE[v.status] || VERSION_STATUS_BADGE.archived;
                      const isOp = verOperatingId === v.id;
                      return (
                        <tr key={v.id} className="hover:bg-[#141720]">
                          <td className="px-3 py-2">
                            <p className="text-sm text-[#f9fafb] font-mono whitespace-nowrap">#{v.version_code}</p>
                            <p className="text-[10px] text-[#6b7280]">
                              {v.version_name || '-'} · {v.created_at}
                            </p>
                          </td>
                          <td className="px-3 py-2 max-w-[180px]">
                            <p className="text-xs text-[#e5e7eb] truncate" title={v.file_name}>
                              {v.file_name}
                            </p>
                            {v.changelog ? (
                              <p className="text-[10px] text-[#6b7280] truncate" title={v.changelog}>
                                {v.changelog}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 text-xs text-[#9ca3af] whitespace-nowrap">{formatSize(v.file_size_bytes)}</td>
                          <td className="px-3 py-2">
                            <code className="text-[10px] text-[#6b7280] font-mono">{v.file_sha256.slice(0, 10)}…</code>
                          </td>
                          <td className="px-3 py-2 text-xs text-blue-400">{v.download_count}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded text-xs border whitespace-nowrap ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {v.preview_url ? (
                                <button
                                  onClick={() => {
                                    navigator.clipboard.writeText(v.preview_url || '').then(
                                      () => alert('直链已复制（10 分钟内有效）'),
                                      () => alert('复制失败，请重试')
                                    );
                                  }}
                                  className="flex items-center gap-1 px-2 py-1 rounded text-xs text-blue-400 border border-blue-500/30 hover:bg-blue-500/10 transition-colors"
                                  title="复制该文件的临时直链"
                                >
                                  <CopyIcon size={12} />
                                  直链
                                </button>
                              ) : null}
                              {v.status === 'published' ? (
                                <button
                                  disabled={isOp}
                                  onClick={() => handleVersionAction(v, 'archive')}
                                  className="flex items-center gap-1 px-2 py-1 rounded text-xs text-[#9ca3af] border border-[#2d323c] hover:bg-[#181b22] transition-colors disabled:opacity-50"
                                >
                                  {isOp ? <LoaderIcon size={12} className="animate-spin" /> : <XIcon size={12} />}
                                  下架
                                </button>
                              ) : (
                                <button
                                  disabled={isOp}
                                  onClick={() => handleVersionAction(v, 'publish')}
                                  className="flex items-center gap-1 px-2 py-1 rounded text-xs text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/10 transition-colors disabled:opacity-50"
                                >
                                  {isOp ? <LoaderIcon size={12} className="animate-spin" /> : <CheckIcon size={12} />}
                                  发布
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
      {/* 批量导入弹窗 */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="w-full max-w-2xl bg-[#181b22] border border-[#2d323c] rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-bold text-[#f9fafb]">批量导入</h2>
              <button
                onClick={() => setShowBatchModal(false)}
                className="p-1 rounded text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f]"
              >
                <XIcon size={18} />
              </button>
            </div>
            <p className="text-sm text-[#9ca3af] mb-4">
              一次选择多个文件：未填归入标识时按扩展名自动归类并自动创建资源标识；填了标识则全部文件追加进该标识的包内（同名替换）
            </p>

            {/* 拖拽/选择区 */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setBatchDragOver(true);
              }}
              onDragLeave={() => setBatchDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setBatchDragOver(false);
                addBatchFiles(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors mb-4 ${
                batchDragOver ? 'border-cyan-500/60 bg-cyan-500/5' : 'border-[#2d323c] bg-[#0f1117]'
              }`}
            >
              <UploadIcon size={28} className="mx-auto mb-2 text-[#6b7280]" />
              <p className="text-sm text-[#9ca3af] mb-3">把文件拖到这里，或</p>
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#23272f] text-[#e5e7eb] rounded-lg text-sm cursor-pointer hover:bg-[#2d323c] transition-colors">
                <PlusIcon size={14} />
                选择文件（可多选）
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    addBatchFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              <p className="text-xs text-[#6b7280] mt-3">
                字体 .ttf/.otf/.woff → 字体分类 · 图片 .png/.jpg/.webp/.gif → 贴纸 · 视频 .mp4/.mov/.webm → 转场 · 单个 ≤100MB · 一次 ≤50 个
              </p>
            </div>

            {/* 归入标识（可选） */}
            <div className="mb-4">
              <label className="block text-xs text-[#9ca3af] mb-1">
                归入已有资源标识（可选，填了则所有文件追加进该标识的包内）
              </label>
              <input
                type="text"
                value={batchSlug}
                onChange={(e) => setBatchSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                placeholder="留空 = 按文件名自动创建，如 font-pack"
                className="w-full px-3 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            {/* 文件预览 */}
            {batchFiles.length > 0 && !batchRunning && batchResults.length === 0 ? (
              <div className="rounded-xl border border-[#23272f] overflow-hidden mb-4 max-h-52 overflow-y-auto">
                <table className="w-full">
                  <tbody className="divide-y divide-[#23272f]">
                    {batchFiles.map((f, i) => (
                      <tr key={`${f.name}-${i}`} className="hover:bg-[#141720]">
                        <td className="px-3 py-2 text-sm text-[#e5e7eb] truncate max-w-[280px]" title={f.name}>
                          {f.name}
                        </td>
                        <td className="px-3 py-2 text-xs text-[#9ca3af] whitespace-nowrap">{formatSize(f.size)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-xs bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                            {CATEGORY_LABEL[guessCat(f.name)] || '其他'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-xs text-[#6b7280] whitespace-nowrap font-mono">
                          {slugPreview(f.name)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {/* 进度与结果 */}
            {batchProgress.total > 0 ? (
              <div className="mb-4">
                <div className="flex items-center justify-between text-xs text-[#9ca3af] mb-1.5">
                  <span>
                    {batchRunning ? '上传中…' : '上传完成'}
                    {` ${batchProgress.done}/${batchProgress.total}`}
                  </span>
                  {!batchRunning ? (
                    <span>
                      新建 {batchResults.filter((r) => r.action === 'created').length} · 追加{' '}
                      {batchResults.filter((r) => r.action === 'added').length} · 替换{' '}
                      {batchResults.filter((r) => r.action === 'replaced').length} · 失败{' '}
                      {batchResults.filter((r) => r.action === 'failed').length}
                    </span>
                  ) : null}
                </div>
                <div className="h-1.5 bg-[#23272f] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-500 transition-all duration-300"
                    style={{ width: `${batchProgress.total ? Math.round((batchProgress.done / batchProgress.total) * 100) : 0}%` }}
                  />
                </div>
              </div>
            ) : null}

            {batchResults.length > 0 ? (
              <div className="rounded-xl border border-[#23272f] overflow-hidden mb-4 max-h-52 overflow-y-auto">
                <table className="w-full">
                  <tbody className="divide-y divide-[#23272f]">
                    {batchResults.map((r, i) => (
                      <tr key={`${r.file}-${i}`} className="hover:bg-[#141720]">
                        <td className="px-3 py-2">
                          {r.action === 'created' ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">新建</span>
                          ) : r.action === 'added' ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-500/15 text-blue-400 border border-blue-500/30">追加</span>
                          ) : r.action === 'replaced' ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-400 border border-amber-500/30">替换</span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-500/15 text-red-400 border border-red-500/30">失败</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-sm text-[#e5e7eb] truncate max-w-[220px]" title={r.file}>
                          {r.file}
                        </td>
                        <td className="px-3 py-2 text-xs text-[#9ca3af] font-mono whitespace-nowrap">
                          {r.action !== 'failed' ? `${r.slug} · #${r.version_code}` : r.error || '失败'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            <button
              onClick={runBatchUpload}
              disabled={batchRunning || batchFiles.length === 0}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
            >
              {batchRunning ? <LoaderIcon size={14} className="animate-spin" /> : <UploadIcon size={14} />}
              {batchRunning ? `上传中 ${batchProgress.done}/${batchProgress.total}，请勿关闭…` : `开始导入（${batchFiles.length} 个文件）`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
