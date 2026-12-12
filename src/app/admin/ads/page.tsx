'use client';

/**
 * 广告配置后台
 * - 广告管理：创建/编辑/启停/删除，支持 6 种类型与 5 种展示形态
 * - 广告位管理：内置广告位清单（页面位置说明）+ 启停
 * 鉴权：ADMIN_EMAILS 配置 + 后端 is_admin 双重校验
 */
import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { AD_TYPE_NAMES, AD_POSITION_NAMES } from '@/lib/ads/slots';

interface AdItem {
  id: number;
  slot_id: string;
  slot_name: string | null;
  name: string;
  description: string | null;
  link_url: string | null;
  type: string;
  media_url: string | null;
  media_key: string | null;
  position: string;
  weight: number;
  max_show_per_day: number;
  is_active: boolean;
  total_impressions: number;
  total_clicks: number;
}

interface SlotItem {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  ad_count: string | number;
  meta_path: string | null;
  meta_device: string;
  meta_position: string;
  meta_desc: string | null;
}

const EMPTY_FORM = {
  id: 0,
  slot_id: '',
  name: '',
  description: '',
  link_url: '',
  type: 'image',
  media_url: '',
  media_key: '',
  position: 'top',
  weight: 1,
  max_show_per_day: 0,
  is_active: true,
};

const TYPE_BADGE: Record<string, string> = {
  image: 'bg-sky-500/10 text-sky-300',
  video: 'bg-violet-500/10 text-violet-300',
  text: 'bg-[#23272f] text-[#9ca3af]',
  card: 'bg-amber-500/10 text-amber-300',
  float: 'bg-emerald-500/10 text-emerald-300',
  popup: 'bg-rose-500/10 text-rose-300',
};

export default function AdminAdsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'ads' | 'slots'>('ads');
  const [ads, setAds] = useState<AdItem[]>([]);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');

  const getAuthHeaders = useCallback((): Record<string, string> => {
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}');
      const token = u.token || localStorage.getItem('token') || '';
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  }, []);

  const loadAds = useCallback(async () => {
    const res = await fetch('/api/ads', { headers: getAuthHeaders() });
    const data = await res.json();
    if (data.success) setAds(data.ads || []);
  }, [getAuthHeaders]);

  const loadSlots = useCallback(async () => {
    const res = await fetch('/api/ads/slots');
    const data = await res.json();
    if (data.success) setSlots(data.slots || []);
  }, []);

  useEffect(() => {
    const u = localStorage.getItem('user');
    if (!u) { router.push('/login'); return; }
    const ud = JSON.parse(u);
    if (!ADMIN_EMAILS.includes(ud.email) && !ud.isAdmin) { router.push('/home'); return; }
    Promise.all([loadAds(), loadSlots()]).finally(() => setLoading(false));
  }, [router, loadAds, loadSlots]);

  const openCreate = () => {
    const defaultSlot = slots[0]?.id || '';
    setForm({ ...EMPTY_FORM, slot_id: defaultSlot });
    setMsg('');
    setShowForm(true);
  };

  const openEdit = (ad: AdItem) => {
    setForm({
      id: ad.id,
      slot_id: ad.slot_id,
      name: ad.name || '',
      description: ad.description || '',
      link_url: ad.link_url || '',
      type: ad.type,
      media_url: ad.media_url || '',
      media_key: ad.media_key || '',
      position: ad.position || 'top',
      weight: ad.weight || 1,
      max_show_per_day: ad.max_show_per_day || 0,
      is_active: ad.is_active !== false,
    });
    setMsg('');
    setShowForm(true);
  };

  const uploadMedia = async (file: File) => {
    setUploading(true);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/ads/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (data.success) {
        setForm(f => ({ ...f, media_url: data.url || '', media_key: data.fileKey || '' }));
      } else {
        setMsg(data.error || '上传失败');
      }
    } catch {
      setMsg('上传失败，请重试');
    } finally {
      setUploading(false);
    }
  };

  const submitForm = async () => {
    if (!form.slot_id || !form.name.trim()) { setMsg('请填写广告位与名称'); return; }
    if (form.type !== 'text' && !form.media_url && !form.media_key) { setMsg('该类型需要上传或填写媒体地址'); return; }
    setSaving(true);
    setMsg('');
    try {
      const isEdit = form.id > 0;
      const res = await fetch('/api/ads', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(isEdit ? {
          id: form.id,
          slot_id: form.slot_id,
          name: form.name,
          description: form.description,
          link_url: form.link_url,
          type: form.type,
          media_url: form.media_url,
          media_key: form.media_key,
          position: form.position,
          weight: form.weight,
          max_show_per_day: form.max_show_per_day,
          is_active: form.is_active,
        } : {
          slot_id: form.slot_id,
          name: form.name,
          description: form.description,
          link_url: form.link_url,
          type: form.type,
          media_url: form.media_url,
          media_key: form.media_key,
          position: form.position,
          weight: form.weight,
          max_show_per_day: form.max_show_per_day,
          is_active: form.is_active,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowForm(false);
        await loadAds();
      } else {
        setMsg(data.error || '保存失败');
      }
    } catch {
      setMsg('保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const toggleAd = async (ad: AdItem) => {
    await fetch('/api/ads', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ id: ad.id, is_active: !ad.is_active }),
    });
    loadAds();
  };

  const deleteAd = async (ad: AdItem) => {
    if (!confirm(`确定删除广告「${ad.name}」？`)) return;
    await fetch(`/api/ads?id=${ad.id}`, { method: 'DELETE', headers: getAuthHeaders() });
    loadAds();
  };

  const toggleSlot = async (slot: SlotItem) => {
    await fetch('/api/ads/slots', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ id: slot.id, is_active: !slot.is_active }),
    });
    loadSlots();
  };

  const ctr = (ad: AdItem) => {
    const imp = Number(ad.total_impressions) || 0;
    const clk = Number(ad.total_clicks) || 0;
    return imp > 0 ? `${((clk / imp) * 100).toFixed(1)}%` : '-';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] flex items-center justify-center">
        <div className="text-[#6b7280] text-sm">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb]">
      {/* 顶栏 */}
      <div className="sticky top-0 z-20 lg-topbar">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => router.push('/admin')} className="p-2 -ml-2 rounded-lg text-[#9ca3af] hover:text-white transition-colors" aria-label="返回">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            </button>
            <h1 className="font-bold text-[#f9fafb]">广告配置后台</h1>
          </div>
          <button onClick={openCreate} className="lg-accent px-3 py-1.5 rounded-lg text-sm font-medium text-[#0f1117]">
            + 新建广告
          </button>
        </div>
        {/* Tabs */}
        <div className="max-w-6xl mx-auto px-4 flex gap-1">
          {([['ads', `广告管理 (${ads.length})`], ['slots', `广告位 (${slots.length})`]] as const).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3 py-2 text-sm rounded-t-lg transition-colors ${tab === k ? 'text-[#f59e0b] border-b-2 border-[#f59e0b] font-medium' : 'text-[#9ca3af] hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-4 pb-24">
        {tab === 'ads' && (
          <div className="space-y-3">
            {ads.length === 0 && (
              <div className="lg-card rounded-xl p-10 text-center text-[#6b7280] text-sm">
                暂无广告，点击右上角「新建广告」开始配置
              </div>
            )}
            {ads.map(ad => (
              <div key={ad.id} className="lg-card rounded-xl p-3 flex gap-3 items-center">
                {/* 缩略图 */}
                <div className="w-20 h-14 rounded-lg bg-[#0f1117] border border-[#23272f] overflow-hidden flex-shrink-0 flex items-center justify-center">
                  {ad.type === 'video' && ad.media_url ? (
                    <span className="text-[10px] text-[#6b7280]">视频</span>
                  ) : ad.media_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ad.media_url} alt={ad.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[10px] text-[#6b7280]">文字</span>
                  )}
                </div>
                {/* 信息 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${TYPE_BADGE[ad.type] || 'bg-[#23272f] text-[#9ca3af]'}`}>
                      {AD_TYPE_NAMES[ad.type] || ad.type}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#23272f] text-[#9ca3af]">
                      {ad.slot_name || ad.slot_id}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#23272f] text-[#9ca3af]">
                      {AD_POSITION_NAMES[ad.position] || ad.position}
                    </span>
                    {!ad.is_active && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/10 text-red-300">已停用</span>
                    )}
                  </div>
                  <div className="text-sm font-medium text-[#f9fafb] mt-1 truncate">{ad.name}</div>
                  {ad.description && <div className="text-xs text-[#9ca3af] truncate">{ad.description}</div>}
                  <div className="text-[11px] text-[#6b7280] mt-0.5 flex gap-3">
                    <span>曝光 {ad.total_impressions ?? 0}</span>
                    <span>点击 {ad.total_clicks ?? 0}</span>
                    <span>CTR {ctr(ad)}</span>
                    <span>权重 {ad.weight}</span>
                    {ad.max_show_per_day > 0 && <span>日上限 {ad.max_show_per_day}</span>}
                  </div>
                </div>
                {/* 操作 */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button onClick={() => toggleAd(ad)} className="px-2 py-1 rounded-lg text-xs bg-[#23272f] text-[#9ca3af] hover:text-white transition-colors">
                    {ad.is_active ? '停用' : '启用'}
                  </button>
                  <button onClick={() => openEdit(ad)} className="px-2 py-1 rounded-lg text-xs bg-[#23272f] text-[#9ca3af] hover:text-white transition-colors">
                    编辑
                  </button>
                  <button onClick={() => deleteAd(ad)} className="px-2 py-1 rounded-lg text-xs bg-red-500/10 text-red-300 hover:bg-red-500/20 transition-colors">
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'slots' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {slots.map(slot => (
              <div key={slot.id} className="lg-card rounded-xl p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-[#f9fafb]">{slot.name}</span>
                      <code className="text-[10px] px-1.5 py-0.5 rounded bg-[#0f1117] border border-[#23272f] text-[#9ca3af]">{slot.id}</code>
                    </div>
                    <div className="text-[11px] text-[#9ca3af] mt-1">
                      {slot.meta_desc || slot.description || '—'}
                    </div>
                    <div className="text-[11px] text-[#6b7280] mt-1 flex gap-2 flex-wrap">
                      {slot.meta_path && <span>页面：{slot.meta_path}</span>}
                      <span>端：{slot.meta_device === 'mobile' ? '移动端' : slot.meta_device === 'desktop' ? '桌面端' : '全端'}</span>
                      <span>形态：{AD_POSITION_NAMES[slot.meta_position] || slot.meta_position}</span>
                      <span>广告数：{slot.ad_count ?? 0}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleSlot(slot)}
                    className={`px-2 py-1 rounded-lg text-xs flex-shrink-0 transition-colors ${slot.is_active ? 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20' : 'bg-[#23272f] text-[#6b7280] hover:text-white'}`}
                  >
                    {slot.is_active ? '启用中' : '已停用'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 新建/编辑弹窗 */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={() => setShowForm(false)}>
          <div className="lg-modal rounded-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto p-5" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-[#f9fafb]">{form.id > 0 ? '编辑广告' : '新建广告'}</h2>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg text-[#9ca3af] hover:text-white transition-colors" aria-label="关闭">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="space-y-3">
              {/* 广告位 */}
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1.5">投放广告位 *</label>
                <select
                  value={form.slot_id}
                  onChange={e => {
                    const slot = slots.find(s => s.id === e.target.value);
                    setForm(f => ({ ...f, slot_id: e.target.value, position: slot?.meta_position || f.position }));
                  }}
                  className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb]"
                >
                  <option value="">选择广告位</option>
                  {slots.map(s => (
                    <option key={s.id} value={s.id} disabled={!s.is_active}>
                      {s.name}（{s.meta_path || s.id}）{!s.is_active ? ' - 已停用' : ''}
                    </option>
                  ))}
                </select>
                {form.slot_id && slots.find(s => s.id === form.slot_id)?.meta_desc && (
                  <p className="text-[11px] text-[#6b7280] mt-1">{slots.find(s => s.id === form.slot_id)?.meta_desc}</p>
                )}
              </div>

              {/* 类型 */}
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1.5">广告类型</label>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(AD_TYPE_NAMES).map(([k, label]) => (
                    <button
                      key={k}
                      onClick={() => setForm(f => ({ ...f, type: k }))}
                      className={`px-2.5 py-1 rounded-lg text-xs transition-colors ${form.type === k ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'bg-[#23272f] text-[#9ca3af] hover:text-white'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {(form.type === 'float' || form.type === 'popup') && (
                  <p className="text-[11px] text-amber-300/80 mt-1.5">
                    {form.type === 'float' ? '悬浮广告：展示在页面底部悬浮条（全局组件），用户可关闭' : '弹窗广告：进入站点时弹出展示（全局组件），用户可关闭'}
                  </p>
                )}
              </div>

              {/* 名称 */}
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1.5">广告名称 *</label>
                <input
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="内部管理用名称，如：618活动"
                  className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] placeholder-[#6b7280]"
                />
              </div>

              {/* 媒体 */}
              {form.type !== 'text' && (
                <div>
                  <label className="block text-xs text-[#9ca3af] mb-1.5">
                    媒体素材 {form.type === 'video' ? '（视频）' : '（图片）'}
                  </label>
                  <div className="flex gap-2">
                    <label className={`flex-1 text-center px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${uploading ? 'bg-[#23272f] text-[#6b7280]' : 'bg-[#23272f] text-[#9ca3af] hover:text-white'}`}>
                      {uploading ? '上传中...' : '上传文件'}
                      <input
                        type="file"
                        accept={form.type === 'video' ? 'video/*' : 'image/*'}
                        className="hidden"
                        disabled={uploading}
                        onChange={e => {
                          const file = e.target.files?.[0];
                          if (file) uploadMedia(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  {form.media_url && (
                    <div className="mt-2 rounded-lg border border-[#23272f] bg-[#0f1117] p-2 flex items-center gap-2">
                      {form.type === 'video' ? (
                        <video src={form.media_url} className="h-16 rounded" muted />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={form.media_url} alt="预览" className="h-16 rounded object-cover" />
                      )}
                      <span className="text-[11px] text-[#6b7280] truncate flex-1">
                        {form.media_key || form.media_url}
                      </span>
                    </div>
                  )}
                  <input
                    value={form.media_url}
                    onChange={e => setForm(f => ({ ...f, media_url: e.target.value, media_key: '' }))}
                    placeholder="或直接填写图片/视频外链 URL"
                    className="w-full lg-input rounded-lg px-3 py-2 text-xs text-[#e5e7eb] placeholder-[#6b7280] mt-2"
                  />
                </div>
              )}

              {/* 描述 */}
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1.5">
                  广告文案 {form.type === 'text' ? '*' : '（可选）'}
                </label>
                <textarea
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder={form.type === 'card' ? '卡片描述，同时作为 CTA 按钮文案' : '展示文案'}
                  className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] placeholder-[#6b7280] h-16 resize-none"
                />
              </div>

              {/* 链接 */}
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1.5">跳转链接（可选）</label>
                <input
                  value={form.link_url}
                  onChange={e => setForm(f => ({ ...f, link_url: e.target.value }))}
                  placeholder="https://..."
                  className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] placeholder-[#6b7280]"
                />
              </div>

              {/* 进阶 */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs text-[#9ca3af] mb-1.5">权重</label>
                  <input
                    type="number" min={1} max={10}
                    value={form.weight}
                    onChange={e => setForm(f => ({ ...f, weight: parseInt(e.target.value) || 1 }))}
                    className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9ca3af] mb-1.5">日上限</label>
                  <input
                    type="number" min={0}
                    value={form.max_show_per_day}
                    onChange={e => setForm(f => ({ ...f, max_show_per_day: parseInt(e.target.value) || 0 }))}
                    className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9ca3af] mb-1.5">状态</label>
                  <button
                    onClick={() => setForm(f => ({ ...f, is_active: !f.is_active }))}
                    className={`w-full px-3 py-2 rounded-lg text-sm transition-colors ${form.is_active ? 'bg-emerald-500/10 text-emerald-300' : 'bg-[#23272f] text-[#6b7280]'}`}
                  >
                    {form.is_active ? '启用' : '停用'}
                  </button>
                </div>
              </div>

              {msg && <p className="text-xs text-red-300">{msg}</p>}

              <div className="flex gap-2 pt-1">
                <button onClick={() => setShowForm(false)} className="flex-1 px-4 py-2.5 rounded-lg text-sm bg-[#23272f] text-[#9ca3af] hover:text-white transition-colors">
                  取消
                </button>
                <button onClick={submitForm} disabled={saving} className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#f59e0b] text-[#0f1117] hover:bg-[#d97706] transition-colors disabled:opacity-50">
                  {saving ? '保存中...' : '保存'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
