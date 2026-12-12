'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMusic } from '@/components/music/MusicContext';
import AdBanner from '@/components/AdBanner';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

// ============ 图标组件 ============
const Icons = {
  Play: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M8 5v14l11-7z"/>
    </svg>
  ),
  Pause: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>
    </svg>
  ),
  SkipNext: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
    </svg>
  ),
  SkipPrevious: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
    </svg>
  ),
  Music: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M9 18V5l12-2v13"/>
      <circle cx="6" cy="18" r="3"/>
      <circle cx="18" cy="16" r="3"/>
    </svg>
  ),
  Heart: ({ size = 24, filled = false, className = '' }: { size?: number; filled?: boolean; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  ),
  Upload: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17,8 12,3 7,8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  ),
  Trash: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M3 6h18"/>
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
    </svg>
  ),
  Search: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <circle cx="11" cy="11" r="8"/>
      <line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  ),
  ArrowLeft: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M19 12H5M12 19l-7-7 7-7"/>
    </svg>
  ),
  Volume: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polygon points="11,5 6,9 2,9 2,15 6,15 11,19"/>
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
    </svg>
  ),
  Close: ({ size = 24, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  ),
};

// ============ 主组件 ============
export default function MusicPage() {
  const router = useRouter();
  const {
    currentTrack,
    isPlaying,
    progress,
    duration,
    volume,
    tracks,
    isLoading,
    agreed,
    showDisclaimer,
    userId,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    loadTracks,
    toggleFavorite,
    handleAgree,
    handleDelete,
  } = useMusic();

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'favorites'>('all');
  const [deleteTrackId, setDeleteTrackId] = useState<number | null>(null);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);
  
  // 上传相关状态
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 加载音乐列表
  useEffect(() => {
    if (agreed) {
      loadTracks(search, activeTab === 'favorites');
    }
  }, [agreed, search, activeTab, loadTracks]);

  // 工具函数
  const formatTime = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressRef.current || !duration) return;
    const rect = progressRef.current.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    seek(percent * duration);
  };

  // 拖拽处理
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (!userId) {
      setShowLoginPrompt(true);
      return;
    }
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      openUploadDialog(e.dataTransfer.files[0]);
    }
  };

  // 打开上传对话框
  const openUploadDialog = (file: File) => {
    if (!userId) {
      setShowLoginPrompt(true);
      return;
    }
    // 验证文件大小
    if (file.size > 9 * 1024 * 1024) {
      setUploadError('文件大小不能超过 9MB');
      return;
    }
    
    // 验证文件类型
    const allowedTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/flac', 'audio/mp3', 'audio/aac', 'audio/m4a'];
    const isAllowed = allowedTypes.includes(file.type) || file.name.match(/\.(mp3|wav|ogg|flac|aac|m4a)$/i);
    if (!isAllowed) {
      setUploadError('只支持 MP3、WAV、OGG、FLAC、AAC、M4A 格式');
      return;
    }
    
    // 默认标题为文件名（去掉扩展名）
    setUploadTitle(file.name.replace(/\.[^/.]+$/, ''));
    setPendingFile(file);
    setShowUploadDialog(true);
    setUploadError(null);
  };

  // 执行上传
  const doUpload = async () => {
    if (!pendingFile || !uploadTitle.trim()) {
      setUploadError('请输入音乐标题');
      return;
    }
    
    if (!userId) {
      setUploadError('请先登录');
      setShowLoginPrompt(true);
      return;
    }
    
    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);
    
    try {
      // 使用 XMLHttpRequest 来跟踪进度
      await new Promise<void>((resolve, reject) => {
        const formData = new FormData();
        formData.append('file', pendingFile);
        formData.append('title', uploadTitle.trim());
        formData.append('userId', userId.toString());
        
        const xhr = new XMLHttpRequest();
        
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setUploadProgress(Math.round((e.loaded / e.total) * 100));
          }
        };
        
        xhr.onload = () => {
          if (xhr.status === 200) {
            const data = JSON.parse(xhr.responseText);
            if (data.success) {
              resolve();
            } else {
              reject(new Error(data.error || '上传失败'));
            }
          } else {
            reject(new Error('上传失败'));
          }
        };
        
        xhr.onerror = () => reject(new Error('网络错误'));
        
        xhr.open('POST', '/api/music/upload');
        xhr.send(formData);
      });
      
      // 上传成功，刷新列表
      await loadTracks(search, activeTab === 'favorites');
      setShowUploadDialog(false);
      setPendingFile(null);
      setUploadTitle('');
    } catch (error) {
      setUploadError((error as Error).message);
    } finally {
      setUploading(false);
    }
  };

  // 删除确认
  const confirmDelete = async () => {
    if (!deleteTrackId) return;
    await handleDelete(deleteTrackId);
    setDeleteTrackId(null);
  };

  return (
    <ResponsiveLayout title="在线音乐" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] text-[#f9fafb]">
      <div className="max-w-2xl mx-auto px-4 py-6 pb-32">
        {/* 顶部导航 */}
        <header className="flex items-center gap-4 mb-6">
          <button
            onClick={() => router.back()}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-[#181b22] border border-[#2d323c] hover:bg-[#0f1117] transition-colors shadow-sm"
          >
            <Icons.ArrowLeft size={20} className="text-[#9ca3af]" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-[#f9fafb]">音乐</h1>
            <p className="text-sm text-[#9ca3af]">发现好音乐</p>
          </div>
        </header>

        {/* 广告位 */}
        <AdBanner slotId="music_top" type="banner" className="rounded-xl overflow-hidden mb-6" />

        {/* 当前播放卡片 */}
        {currentTrack && (
          <div className="lg-card rounded-2xl p-5 mb-6">
            <div className="flex items-center gap-4">
              {/* 专辑封面 */}
              <div className="w-16 h-16 bg-gray-800 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md">
                <Icons.Music size={28} className="text-white" />
              </div>
              
              {/* 歌曲信息 */}
              <div className="flex-1 min-w-0">
                <h2 className="font-semibold truncate text-[#f9fafb]">{currentTrack.title}</h2>
                <p className="text-sm text-[#9ca3af] truncate">{currentTrack.artist}</p>
                
                {/* 进度条 */}
                <div className="mt-2">
                  <div 
                    ref={progressRef}
                    className="h-1.5 bg-[#2d323c] rounded-full cursor-pointer overflow-hidden"
                    onClick={handleProgressClick}
                  >
                    <div 
                      className="h-full bg-gray-800 rounded-full transition-all"
                      style={{ width: `${duration ? (progress / duration) * 100 : 0}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-[#6b7280] mt-1">
                    <span>{formatTime(progress)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* 控制按钮 */}
            <div className="flex items-center justify-center gap-6 mt-4">
              <button 
                onClick={prevTrack}
                className="w-10 h-10 flex items-center justify-center text-[#6b7280] hover:text-[#9ca3af] transition-colors"
              >
                <Icons.SkipPrevious size={24} />
              </button>
              <button 
                onClick={togglePlay}
                className="w-14 h-14 bg-gray-800 rounded-full flex items-center justify-center text-white hover:bg-gray-700 transition-all hover:scale-105"
              >
                {isPlaying ? <Icons.Pause size={24} /> : <Icons.Play size={24} />}
              </button>
              <button 
                onClick={nextTrack}
                className="w-10 h-10 flex items-center justify-center text-[#6b7280] hover:text-[#9ca3af] transition-colors"
              >
                <Icons.SkipNext size={24} />
              </button>
            </div>
            
            {/* 音量控制 */}
            <div className="flex items-center gap-3 mt-4 px-4">
              <Icons.Volume size={18} className="text-[#6b7280]" />
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="flex-1 h-1.5 bg-[#2d323c] rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-gray-800 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-sm"
              />
            </div>
          </div>
        )}

        {/* 搜索栏 */}
        <div className="relative mb-4">
          <Icons.Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6b7280]" />
          <input
            placeholder="搜索音乐..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-[#181b22] border border-[#2d323c] rounded-xl focus:border-gray-400 focus:ring-2 focus:ring-gray-100 focus:outline-none text-[#f9fafb] placeholder-[#6b7280] shadow-sm"
          />
        </div>

        {/* 标签切换 */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'all' 
                ? 'bg-gray-800 text-white shadow-md' 
                : 'bg-[#181b22] text-[#9ca3af] hover:lg-input'
            }`}
          >
            全部
          </button>
          <button
            onClick={() => {
              if (!userId) {
                setShowLoginPrompt(true);
                return;
              }
              setActiveTab('favorites');
            }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'favorites' 
                ? 'bg-gray-800 text-white shadow-md' 
                : 'bg-[#181b22] text-[#9ca3af] hover:lg-input'
            }`}
          >
            我的收藏
          </button>
        </div>

        {/* 上传区域 */}
        <div
          className={`border-2 border-dashed rounded-xl p-6 text-center mb-6 transition-all lg-soft ${
            dragActive ? 'border-gray-400 bg-[#0f1117]' : 'border-[#2d323c] hover:border-[#2d323c] hover:bg-[#0f1117]'
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <Icons.Upload size={32} className="mx-auto mb-3 text-[#6b7280]" />
          <p className="text-sm text-[#9ca3af] mb-2">
            拖拽音乐文件到这里，或
          </p>
          <button
            onClick={() => {
              if (!userId) {
                setShowLoginPrompt(true);
                return;
              }
              fileInputRef.current?.click();
            }}
            className="px-4 py-2 bg-gray-800 text-white rounded-lg text-sm hover:bg-gray-700 transition-all"
          >
            选择文件
          </button>
          <p className="text-xs text-[#6b7280] mt-2">
            支持 MP3、WAV、OGG、FLAC，最大 9MB
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && openUploadDialog(e.target.files[0])}
          />
        </div>

        {/* 音乐列表 */}
        <div className="space-y-2">
          {isLoading ? (
            [...Array(5)].map((_, i) => (
              <div key={i} className="animate-pulse flex items-center gap-3 p-3 lg-soft rounded-xl">
                <div className="w-12 h-12 bg-[#2d323c] rounded-lg" />
                <div className="flex-1">
                  <div className="h-4 bg-[#2d323c] rounded w-1/2 mb-2" />
                  <div className="h-3 bg-[#2d323c] rounded w-1/3" />
                </div>
              </div>
            ))
          ) : tracks.length === 0 ? (
            <div className="text-center py-12 text-[#6b7280]">
              <Icons.Music size={48} className="mx-auto mb-3 opacity-30" />
              <p>暂无音乐</p>
              <p className="text-sm mt-1">上传第一首歌曲开始吧</p>
            </div>
          ) : (
            tracks.map((track) => (
              <div
                key={track.id}
                className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all bg-[#181b22] border ${
                  currentTrack?.id === track.id
                    ? 'border-gray-400 shadow-md bg-[#0f1117]'
                    : 'border-[#2d323c] hover:border-[#2d323c] hover:shadow-sm'
                }`}
                onClick={() => playTrack(track)}
              >
                {/* 播放状态 */}
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  currentTrack?.id === track.id 
                    ? 'bg-gray-800' 
                    : 'bg-[#23272f]'
                }`}>
                  {currentTrack?.id === track.id && isPlaying ? (
                    <Icons.Pause size={20} className="text-white" />
                  ) : (
                    <Icons.Play size={20} className={currentTrack?.id === track.id ? 'text-white' : 'text-[#6b7280]'} />
                  )}
                </div>

                {/* 歌曲信息 */}
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate text-[#f9fafb]">{track.title}</p>
                  <div className="flex items-center gap-2 text-xs text-[#6b7280]">
                    <span className="truncate">{track.artist}</span>
                    <span>·</span>
                    <span>{track.play_count} 次播放</span>
                  </div>
                </div>

                {/* 操作按钮 */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!userId) {
                        setShowLoginPrompt(true);
                        return;
                      }
                      toggleFavorite(track.id);
                    }}
                    className={`w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#23272f] transition-colors ${
                      track.is_favorited ? 'text-red-500' : 'text-[#6b7280] hover:text-red-500'
                    }`}
                  >
                    <Icons.Heart size={18} filled={track.is_favorited} />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTrackId(track.id);
                    }}
                    className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#23272f] text-[#6b7280] hover:text-red-500 transition-colors"
                  >
                    <Icons.Trash size={18} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 上传对话框 */}
      {showUploadDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="lg-modal max-w-sm w-full">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#f9fafb]">上传音乐</h3>
              <button
                onClick={() => {
                  setShowUploadDialog(false);
                  setPendingFile(null);
                }}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#23272f] text-[#6b7280]"
              >
                <Icons.Close size={18} />
              </button>
            </div>
            
            {/* 文件名 */}
            <div className="lg-soft rounded-lg p-3 mb-4">
              <p className="text-xs text-[#6b7280]">文件</p>
              <p className="text-sm font-medium truncate text-[#e5e7eb]">{pendingFile?.name}</p>
            </div>
            
            {/* 标题输入 */}
            <div className="mb-4">
              <label className="block text-sm text-[#9ca3af] mb-2">音乐标题 *</label>
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="请输入音乐标题"
                className="w-full px-4 py-3 lg-input rounded-xl focus:border-gray-400 focus:ring-2 focus:ring-gray-100 focus:outline-none text-[#f9fafb] placeholder-[#6b7280]"
                autoFocus
              />
            </div>
            
            {/* 错误提示 */}
            {uploadError && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/25 rounded-lg text-sm text-red-500">
                {uploadError}
              </div>
            )}
            
            {/* 上传进度 */}
            {uploading && (
              <div className="mb-4">
                <div className="flex justify-between text-sm text-[#9ca3af] mb-1">
                  <span>上传中...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 bg-[#2d323c] rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gray-800 transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
            
            {/* 按钮 */}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowUploadDialog(false);
                  setPendingFile(null);
                }}
                disabled={uploading}
                className="flex-1 px-4 py-2.5 bg-[#23272f] text-[#e5e7eb] rounded-xl hover:bg-[#2d323c] transition-colors font-medium disabled:opacity-50"
              >
                取消
              </button>
              <button
                onClick={doUpload}
                disabled={uploading || !uploadTitle.trim()}
                className="flex-1 px-4 py-2.5 bg-gray-800 text-white rounded-xl hover:bg-gray-700 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? '上传中...' : '上传'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 删除确认弹窗 */}
      {deleteTrackId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="lg-modal max-w-sm w-full mx-4">
            <h3 className="text-lg font-semibold mb-2 text-[#f9fafb]">确认删除</h3>
            <p className="text-[#9ca3af] text-sm mb-4">
              确定要删除这首歌曲吗？此操作无法撤销。
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteTrackId(null)}
                className="flex-1 px-4 py-2.5 bg-[#23272f] text-[#e5e7eb] rounded-xl hover:bg-[#2d323c] transition-colors font-medium"
              >
                取消
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 px-4 py-2.5 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors font-medium"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 免责声明弹窗 */}
      {showDisclaimer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="lg-modal max-w-md w-full max-h-[80vh] overflow-y-auto">
            <h3 className="text-xl font-semibold mb-4 text-[#f9fafb]">音乐播放器免责声明</h3>
            <div className="text-sm text-[#9ca3af] space-y-3 mb-6">
              <p className="font-medium text-[#f9fafb]">在使用音乐播放器之前，请您仔细阅读并同意以下条款：</p>
              
              <div className="space-y-3 text-[#9ca3af]">
                <div>
                  <p className="font-medium text-[#e5e7eb]">1. 用户责任</p>
                  <p className="pl-4 mt-1">
                    用户上传的音乐文件必须确保拥有合法权利，不得上传侵犯他人版权的内容。
                  </p>
                </div>
                
                <div>
                  <p className="font-medium text-[#e5e7eb]">2. 版权声明</p>
                  <p className="pl-4 mt-1">
                    本平台提供的音乐播放功能仅用于个人学习和娱乐目的。未经授权，不得将音乐用于商业用途。
                  </p>
                </div>
                
                <div>
                  <p className="font-medium text-[#e5e7eb]">3. 免责条款</p>
                  <p className="pl-4 mt-1">
                    平台不对用户上传的音乐内容的版权合法性负责。如有侵权行为，由上传者承担全部法律责任。
                  </p>
                </div>
                
                <div>
                  <p className="font-medium text-[#e5e7eb]">4. 使用限制</p>
                  <p className="pl-4 mt-1">
                    单个文件大小限制：9MB<br/>
                    支持格式：MP3、WAV、OGG、FLAC<br/>
                    禁止上传违法、有害内容
                  </p>
                </div>
              </div>
            </div>
            
            <button
              onClick={handleAgree}
              className="w-full py-3 bg-gray-800 text-white rounded-xl font-medium hover:bg-gray-700 transition-all"
            >
              我已阅读并同意
            </button>
            <p className="text-xs text-center text-[#6b7280] mt-3">
              点击即表示您完全理解并接受以上条款
            </p>
          </div>
        </div>
      )}

      {/* 登录提示弹窗 */}
      {showLoginPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="lg-modal max-w-sm w-full">
            <h3 className="text-lg font-semibold mb-2 text-[#f9fafb]">需要登录</h3>
            <p className="text-[#9ca3af] text-sm mb-4">
              请先登录后再使用此功能
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLoginPrompt(false)}
                className="flex-1 px-4 py-2.5 bg-[#23272f] text-[#e5e7eb] rounded-xl hover:bg-[#2d323c] transition-colors font-medium"
              >
                取消
              </button>
              <button
                onClick={() => router.push('/home')}
                className="flex-1 px-4 py-2.5 bg-gray-800 text-white rounded-xl hover:bg-gray-700 transition-all font-medium"
              >
                去登录
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </ResponsiveLayout>
  );
}
