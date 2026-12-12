'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { LoadingIcon } from '@/components/ui-icons';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import {
  PlayIcon,
  PauseIcon,
  TrashIcon,
  EditIcon,
  PlusIcon,
  SaveIcon,
  XIcon,
  CoinIcon,
  ClockIcon,
  LinkIcon,
  SettingsIcon
} from '@/components/icons';

interface VideoAd {
  id: number;
  name: string;
  description?: string;
  video_url: string;
  thumbnail_url?: string;
  duration: number;
  weight: number;
  reward_coins: number;
  required_watch_time: number;
  link_url?: string;
  link_text?: string;
  is_active: boolean;
  total_views?: number;
  rewarded_views?: number;
}

interface VideoSettings {
  play_mode: 'random' | 'weighted';
  require_click_action: boolean;
  daily_view_limit: number;
  cooldown_seconds: number;
}

type ViewMode = 'list' | 'settings' | 'create' | 'edit';

export default function VideoAdsManagePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  
  // 数据状态
  const [videos, setVideos] = useState<VideoAd[]>([]);
  const [settings, setSettings] = useState<VideoSettings>({
    play_mode: 'random',
    require_click_action: false,
    daily_view_limit: 10,
    cooldown_seconds: 30
  });
  
  // 视图状态
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  
  // 表单状态
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    video_url: '',
    thumbnail_url: '',
    duration: 0,
    weight: 1,
    reward_coins: 1,
    required_watch_time: 0,
    link_url: '',
    link_text: ''
  });
  const [editingVideo, setEditingVideo] = useState<VideoAd | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    
    const adminCheck = ADMIN_EMAILS.includes(userData.email);
    setIsAdmin(adminCheck);
    
    if (!adminCheck) {
      router.push('/profile');
      return;
    }
    
    setLoading(false);
  }, [router]);

  useEffect(() => {
    if (isAdmin) {
      initDatabase();
      loadVideos();
      loadSettings();
    }
  }, [isAdmin]);

  const initDatabase = async () => {
    try {
      await fetch('/api/video-ads/init');
    } catch (error) {
      console.error('初始化视频广告数据库失败:', error);
    }
  };

  const loadVideos = async () => {
    try {
      const response = await fetch('/api/video-ads');
      const data = await response.json();
      if (data.success) {
        setVideos(data.videos || []);
      }
    } catch (error) {
      console.error('加载视频列表失败:', error);
    }
  };

  const loadSettings = async () => {
    try {
      const response = await fetch('/api/video-ads/settings');
      const data = await response.json();
      if (data.success && data.settings) {
        setSettings(data.settings);
      }
    } catch (error) {
      console.error('加载设置失败:', error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      alert('只支持视频文件');
      return;
    }

    // 检查文件大小
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (file.size > maxSize) {
      alert('视频大小不能超过 100MB');
      return;
    }

    setUploading(true);
    try {
      const formDataObj = new FormData();
      formDataObj.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formDataObj,
      });

      const data = await response.json();
      
      if (response.ok && data.success && data.fileUrl) {
        setFormData(prev => ({
          ...prev,
          video_url: data.fileUrl
        }));
      } else {
        const errorMsg = data.error || `上传失败 (${response.status})`;
        console.error('上传失败:', errorMsg);
        alert(errorMsg);
      }
    } catch (error) {
      console.error('上传视频失败:', error);
      alert('上传失败，请检查网络连接');
    } finally {
      setUploading(false);
      // 重置文件输入
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/video-ads/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });

      const data = await response.json();
      if (data.success) {
        alert('设置已保存');
      } else {
        alert('保存失败：' + data.error);
      }
    } catch (error) {
      console.error('保存设置失败:', error);
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateVideo = async () => {
    if (!formData.name || !formData.video_url) {
      alert('请填写视频名称和视频地址');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/video-ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          creator_id: user.id
        })
      });

      const data = await response.json();
      if (data.success) {
        alert('视频创建成功');
        setViewMode('list');
        resetForm();
        loadVideos();
      } else {
        alert('创建失败：' + data.error);
      }
    } catch (error) {
      console.error('创建视频失败:', error);
      alert('创建失败');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateVideo = async () => {
    if (!editingVideo) return;

    setSaving(true);
    try {
      const response = await fetch(`/api/video-ads/${editingVideo.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await response.json();
      if (data.success) {
        alert('视频已更新');
        setViewMode('list');
        resetForm();
        loadVideos();
      } else {
        alert('更新失败：' + data.error);
      }
    } catch (error) {
      console.error('更新视频失败:', error);
      alert('更新失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVideo = async (videoId: number) => {
    if (!confirm('确定要删除这个视频吗？')) return;

    try {
      const response = await fetch(`/api/video-ads/${videoId}`, {
        method: 'DELETE'
      });

      const data = await response.json();
      if (data.success) {
        alert('视频已删除');
        loadVideos();
      } else {
        alert('删除失败：' + data.error);
      }
    } catch (error) {
      console.error('删除视频失败:', error);
      alert('删除失败');
    }
  };

  const toggleVideoStatus = async (video: VideoAd) => {
    try {
      const response = await fetch(`/api/video-ads/${video.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !video.is_active })
      });

      const data = await response.json();
      if (data.success) {
        loadVideos();
      } else {
        alert('操作失败');
      }
    } catch (error) {
      console.error('切换状态失败:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      video_url: '',
      thumbnail_url: '',
      duration: 0,
      weight: 1,
      reward_coins: 1,
      required_watch_time: 0,
      link_url: '',
      link_text: ''
    });
    setEditingVideo(null);
  };

  const startEdit = (video: VideoAd) => {
    setFormData({
      name: video.name,
      description: video.description || '',
      video_url: video.video_url,
      thumbnail_url: video.thumbnail_url || '',
      duration: video.duration,
      weight: video.weight,
      reward_coins: video.reward_coins,
      required_watch_time: video.required_watch_time,
      link_url: video.link_url || '',
      link_text: video.link_text || ''
    });
    setEditingVideo(video);
    setViewMode('edit');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <LoadingIcon />
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#0f1117] pb-20">
      {/* 顶部导航 */}
      <div className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => router.push('/profile')} className="text-[#9ca3af] hover:text-[#e5e7eb]">
                ← 返回
              </button>
              <h1 className="text-lg font-bold text-[#e5e7eb]">视频广告配置</h1>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setViewMode('settings')}
                className={`p-2 rounded-lg ${viewMode === 'settings' ? 'bg-blue-500/15 text-blue-400' : 'text-[#9ca3af]'}`}
              >
                <SettingsIcon size={20} />
              </button>
              <button
                onClick={() => { resetForm(); setViewMode('create'); }}
                className="flex items-center gap-1 px-3 py-1.5 bg-blue-500 text-white rounded-lg text-sm"
              >
                <PlusIcon size={16} /> 添加视频
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* 设置页面 */}
        {viewMode === 'settings' && (
          <div className="lg-card rounded-xl p-6">
            <h2 className="text-lg font-semibold text-[#e5e7eb] mb-6">全局设置</h2>
            
            {/* 播放模式 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-[#e5e7eb] mb-2">播放模式</label>
              <div className="flex gap-3">
                <button
                  onClick={() => setSettings(s => ({ ...s, play_mode: 'random' }))}
                  className={`flex-1 py-3 px-4 rounded-lg border-2 transition-colors ${
                    settings.play_mode === 'random'
                      ? 'border-blue-500 bg-blue-500/10 text-blue-300'
                      : 'border-[#2d323c] text-[#9ca3af]'
                  }`}
                >
                  <div className="font-medium">随机播放</div>
                  <div className="text-xs mt-1 opacity-70">随机选择视频播放</div>
                </button>
                <button
                  onClick={() => setSettings(s => ({ ...s, play_mode: 'weighted' }))}
                  className={`flex-1 py-3 px-4 rounded-lg border-2 transition-colors ${
                    settings.play_mode === 'weighted'
                      ? 'border-blue-500 bg-blue-500/10 text-blue-300'
                      : 'border-[#2d323c] text-[#9ca3af]'
                  }`}
                >
                  <div className="font-medium">权重播放</div>
                  <div className="text-xs mt-1 opacity-70">按权重比例分配播放</div>
                </button>
              </div>
            </div>

            {/* 每日观看限制 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-[#e5e7eb] mb-2">每日观看上限</label>
              <input
                type="number"
                value={settings.daily_view_limit}
                onChange={e => setSettings(s => ({ ...s, daily_view_limit: parseInt(e.target.value) || 10 }))}
                className="w-full px-4 py-2 lg-input rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="1"
                max="100"
              />
              <p className="text-xs text-[#6b7280] mt-1">每个用户每天最多观看视频广告的次数</p>
            </div>

            {/* 冷却时间 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-[#e5e7eb] mb-2">观看间隔（秒）</label>
              <input
                type="number"
                value={settings.cooldown_seconds}
                onChange={e => setSettings(s => ({ ...s, cooldown_seconds: parseInt(e.target.value) || 30 }))}
                className="w-full px-4 py-2 lg-input rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
                max="3600"
              />
              <p className="text-xs text-[#6b7280] mt-1">两次观看之间的最小间隔时间</p>
            </div>

            {/* 点击操作要求 */}
            <div className="mb-6">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={settings.require_click_action}
                  onChange={e => setSettings(s => ({ ...s, require_click_action: e.target.checked }))}
                  className="w-5 h-5 rounded border-[#2d323c] text-blue-500 focus:ring-blue-500"
                />
                <div>
                  <div className="text-sm font-medium text-[#e5e7eb]">需要点击跳转/详细信息才能领取奖励</div>
                  <div className="text-xs text-[#6b7280]">开启后，用户需要点击视频中的链接才能获得火币</div>
                </div>
              </label>
            </div>

            <button
              onClick={handleSaveSettings}
              disabled={saving}
              className="w-full py-3 bg-blue-500 text-white rounded-lg font-medium disabled:opacity-50"
            >
              {saving ? '保存中...' : '保存设置'}
            </button>
          </div>
        )}

        {/* 创建/编辑视频 */}
        {(viewMode === 'create' || viewMode === 'edit') && (
          <div className="lg-card rounded-xl p-6">
            <h2 className="text-lg font-semibold text-[#e5e7eb] mb-6">
              {viewMode === 'create' ? '添加视频广告' : '编辑视频广告'}
            </h2>

            {/* 视频名称 */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-[#e5e7eb] mb-2">视频名称 *</label>
              <input
                type="text"
                value={formData.name}
                onChange={e => setFormData(f => ({ ...f, name: e.target.value }))}
                className="w-full px-4 py-2 lg-input rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="输入视频名称"
              />
            </div>

            {/* 视频描述 */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-[#e5e7eb] mb-2">视频描述</label>
              <textarea
                value={formData.description}
                onChange={e => setFormData(f => ({ ...f, description: e.target.value }))}
                className="w-full px-4 py-2 lg-input rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={2}
                placeholder="输入视频描述（可选）"
              />
            </div>

            {/* 视频地址 */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-[#e5e7eb] mb-2">视频地址 *</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.video_url}
                  onChange={e => setFormData(f => ({ ...f, video_url: e.target.value }))}
                  className="flex-1 px-4 py-2 border border-[#2d323c] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="输入视频URL或上传视频"
                />
                <label className="px-4 py-2 bg-[#23272f] text-[#9ca3af] rounded-lg cursor-pointer hover:bg-[#2d323c]">
                  {uploading ? '上传中...' : '上传'}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* 奖励设置 */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-2">奖励火币数量</label>
                <input
                  type="number"
                  value={formData.reward_coins}
                  onChange={e => setFormData(f => ({ ...f, reward_coins: parseInt(e.target.value) || 1 }))}
                  className="w-full px-4 py-2 lg-input rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  min="1"
                  max="100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-2">权重</label>
                <input
                  type="number"
                  value={formData.weight}
                  onChange={e => setFormData(f => ({ ...f, weight: parseInt(e.target.value) || 1 }))}
                  className="w-full px-4 py-2 lg-input rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  min="1"
                  max="100"
                />
              </div>
            </div>

            {/* 播放时长要求 */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-[#e5e7eb] mb-2">要求观看时长（秒）</label>
              <input
                type="number"
                value={formData.required_watch_time}
                onChange={e => setFormData(f => ({ ...f, required_watch_time: parseInt(e.target.value) || 0 }))}
                className="w-full px-4 py-2 lg-input rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
              />
              <p className="text-xs text-[#6b7280] mt-1">如果视频时长小于此值，将循环播放直到达到时长</p>
            </div>

            {/* 跳转链接 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-[#e5e7eb] mb-2">跳转链接（可选）</label>
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="text"
                  value={formData.link_url}
                  onChange={e => setFormData(f => ({ ...f, link_url: e.target.value }))}
                  className="w-full px-4 py-2 lg-input rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="链接地址"
                />
                <input
                  type="text"
                  value={formData.link_text}
                  onChange={e => setFormData(f => ({ ...f, link_text: e.target.value }))}
                  className="w-full px-4 py-2 lg-input rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="链接文字（如：了解详情）"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { resetForm(); setViewMode('list'); }}
                className="flex-1 py-3 border border-[#2d323c] text-[#9ca3af] rounded-lg font-medium"
              >
                取消
              </button>
              <button
                onClick={viewMode === 'create' ? handleCreateVideo : handleUpdateVideo}
                disabled={saving}
                className="flex-1 py-3 bg-blue-500 text-white rounded-lg font-medium disabled:opacity-50"
              >
                {saving ? '保存中...' : '保存'}
              </button>
            </div>
          </div>
        )}

        {/* 视频列表 */}
        {viewMode === 'list' && (
          <div className="space-y-4">
            {/* 统计卡片 */}
            <div className="grid grid-cols-3 gap-3">
              <div className="lg-card rounded-xl p-4">
                <div className="text-2xl font-bold text-[#e5e7eb]">{videos.length}</div>
                <div className="text-xs text-[#9ca3af]">视频总数</div>
              </div>
              <div className="lg-card rounded-xl p-4">
                <div className="text-2xl font-bold text-green-400">{videos.filter(v => v.is_active).length}</div>
                <div className="text-xs text-[#9ca3af]">已启用</div>
              </div>
              <div className="lg-card rounded-xl p-4">
                <div className="text-2xl font-bold text-orange-500">{videos.filter(v => !v.is_active).length}</div>
                <div className="text-xs text-[#9ca3af]">已禁用</div>
              </div>
            </div>

            {/* 视频列表 */}
            {videos.length === 0 ? (
              <div className="lg-card rounded-xl p-8 text-center">
                <div className="text-[#6b7280] mb-4">暂无视频广告</div>
                <button
                  onClick={() => { resetForm(); setViewMode('create'); }}
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg"
                >
                  添加第一个视频
                </button>
              </div>
            ) : (
              videos.map(video => (
                <div key={video.id} className="lg-card rounded-xl p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-[#e5e7eb]">{video.name}</h3>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          video.is_active ? 'bg-green-500/15 text-green-300' : 'bg-[#23272f] text-[#9ca3af]'
                        }`}>
                          {video.is_active ? '已启用' : '已禁用'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-4 text-sm text-[#9ca3af]">
                        <span className="flex items-center gap-1">
                          <CoinIcon size={14} /> {video.reward_coins} 火币
                        </span>
                        <span className="flex items-center gap-1">
                          <ClockIcon size={14} /> {video.required_watch_time}秒
                        </span>
                        <span>权重: {video.weight}</span>
                        <span>观看: {video.total_views || 0}</span>
                      </div>
                      {video.link_url && (
                        <div className="flex items-center gap-1 mt-2 text-xs text-blue-500">
                          <LinkIcon size={12} /> {video.link_text || video.link_url}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleVideoStatus(video)}
                        className={`px-3 py-1 rounded-lg text-sm ${
                          video.is_active
                            ? 'bg-orange-500/15 text-orange-400'
                            : 'bg-green-500/15 text-green-400'
                        }`}
                      >
                        {video.is_active ? '禁用' : '启用'}
                      </button>
                      <button
                        onClick={() => startEdit(video)}
                        className="p-2 text-[#6b7280] hover:text-blue-500"
                      >
                        <EditIcon size={18} />
                      </button>
                      <button
                        onClick={() => handleDeleteVideo(video.id)}
                        className="p-2 text-[#6b7280] hover:text-red-500"
                      >
                        <TrashIcon size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <BottomNavigation />
    </div>
  );
}
