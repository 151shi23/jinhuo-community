'use client';

import { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';

// 类型定义
interface Track {
  id: number;
  title: string;
  artist: string;
  url: string;
  file_key: string;
  uploader_id: number;
  uploader_name: string;
  play_count: number;
  is_favorited: boolean;
  created_at: string;
}

interface MusicContextType {
  // 状态
  currentTrack: Track | null;
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  tracks: Track[];
  isLoading: boolean;
  agreed: boolean;
  showDisclaimer: boolean;
  userId: number | undefined;
  
  // 方法
  playTrack: (track: Track) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  loadTracks: (search?: string, favoritesOnly?: boolean) => Promise<void>;
  toggleFavorite: (trackId: number) => Promise<void>;
  handleAgree: () => void;
  handleUpload: (file: File, title: string) => Promise<boolean>;
  handleDelete: (trackId: number) => Promise<boolean>;
}

const MusicContext = createContext<MusicContextType | null>(null);

export function useMusic() {
  const context = useContext(MusicContext);
  if (!context) {
    throw new Error('useMusic must be used within MusicProvider');
  }
  return context;
}

export function MusicProvider({ children, userId }: { children: ReactNode; userId?: number }) {
  // 播放状态
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(() => {
    if (typeof window !== 'undefined') {
      return parseFloat(localStorage.getItem('musicVolume') || '0.7');
    }
    return 0.7;
  });
  
  // 音乐列表
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  // 免责声明
  const [agreed, setAgreed] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  
  // 音频引用
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  // 初始化音频
  useEffect(() => {
    if (typeof window !== 'undefined') {
      audioRef.current = new Audio();
      audioRef.current.volume = volume;
      
      audioRef.current.addEventListener('timeupdate', () => {
        if (audioRef.current) {
          setProgress(audioRef.current.currentTime);
          setDuration(audioRef.current.duration || 0);
        }
      });
      
      audioRef.current.addEventListener('ended', () => {
        // 自动播放下一首
        setCurrentTrack(prev => {
          const currentIndex = tracks.findIndex(t => t.id === prev?.id);
          if (currentIndex >= 0 && currentIndex < tracks.length - 1) {
            const nextTrack = tracks[currentIndex + 1];
            if (audioRef.current && nextTrack.url) {
              audioRef.current.src = nextTrack.url;
              audioRef.current.play().catch(() => {});
            }
            return nextTrack;
          }
          setIsPlaying(false);
          return prev;
        });
      });
      
      audioRef.current.addEventListener('error', () => {
        console.error('音频加载失败');
      });
      
      return () => {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.src = '';
          audioRef.current = null;
        }
      };
    }
  }, []);
  
  // 更新播放列表后重新计算下一首
  useEffect(() => {
    if (audioRef.current && currentTrack && !audioRef.current.src) {
      audioRef.current.src = currentTrack.url;
    }
  }, [tracks, currentTrack]);
  
  // 检查免责声明
  useEffect(() => {
    if (!userId) return;
    
    const checkDisclaimer = async () => {
      try {
        const res = await fetch(`/api/music/disclaimer?userId=${userId}`);
        const data = await res.json();
        if (data.success) {
          setAgreed(data.agreed);
          if (!data.agreed) {
            setShowDisclaimer(true);
          }
        }
      } catch (error) {
        console.error('检查免责声明失败:', error);
      }
    };
    
    checkDisclaimer();
  }, [userId]);
  
  // 加载音乐列表
  const loadTracks = useCallback(async (search?: string, favoritesOnly?: boolean) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('limit', '100');
      if (userId) params.append('userId', userId.toString());
      if (search) params.append('search', search);
      if (favoritesOnly && userId) params.append('favorites', 'true');
      
      const res = await fetch(`/api/music?${params.toString()}`);
      const data = await res.json();
      
      if (data.success) {
        setTracks(data.tracks || []);
      }
    } catch (error) {
      console.error('加载音乐列表失败:', error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);
  
  // 播放指定音乐
  const playTrack = useCallback((track: Track) => {
    if (!audioRef.current) return;
    
    // 停止当前播放
    audioRef.current.pause();
    
    // 设置新音乐
    audioRef.current.src = track.url;
    audioRef.current.play()
      .then(() => {
        setCurrentTrack(track);
        setIsPlaying(true);
        setProgress(0);
      })
      .catch((error) => {
        console.error('播放失败:', error);
        // 可能需要用户交互才能播放
      });
  }, []);
  
  // 切换播放/暂停
  const togglePlay = useCallback(() => {
    if (!audioRef.current || !currentTrack) return;
    
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play()
        .then(() => setIsPlaying(true))
        .catch((error) => {
          console.error('播放失败:', error);
        });
    }
  }, [isPlaying, currentTrack]);
  
  // 下一首
  const nextTrack = useCallback(() => {
    const currentIndex = tracks.findIndex(t => t.id === currentTrack?.id);
    if (currentIndex >= 0 && currentIndex < tracks.length - 1) {
      playTrack(tracks[currentIndex + 1]);
    }
  }, [tracks, currentTrack, playTrack]);
  
  // 上一首
  const prevTrack = useCallback(() => {
    const currentIndex = tracks.findIndex(t => t.id === currentTrack?.id);
    if (currentIndex > 0) {
      playTrack(tracks[currentIndex - 1]);
    } else if (currentIndex === 0) {
      // 从头开始播放当前歌曲
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
    }
  }, [tracks, currentTrack, playTrack]);
  
  // 跳转
  const seek = useCallback((time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setProgress(time);
    }
  }, []);
  
  // 设置音量
  const setVolume = useCallback((vol: number) => {
    if (audioRef.current) {
      audioRef.current.volume = vol;
    }
    setVolumeState(vol);
    localStorage.setItem('musicVolume', vol.toString());
  }, []);
  
  // 收藏/取消收藏
  const toggleFavorite = useCallback(async (trackId: number) => {
    if (!userId) return;
    
    const track = tracks.find(t => t.id === trackId);
    if (!track) return;
    
    try {
      await fetch('/api/music/favorite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          trackId,
          action: track.is_favorited ? 'remove' : 'add',
        }),
      });
      
      setTracks(prev => prev.map(t => 
        t.id === trackId ? { ...t, is_favorited: !t.is_favorited } : t
      ));
    } catch (error) {
      console.error('收藏操作失败:', error);
    }
  }, [userId, tracks]);
  
  // 同意免责声明
  const handleAgree = useCallback(async () => {
    if (!userId) return;
    
    try {
      await fetch('/api/music/disclaimer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      setAgreed(true);
      setShowDisclaimer(false);
    } catch (error) {
      console.error('同意免责声明失败:', error);
    }
  }, [userId]);
  
  // 上传音乐
  const handleUpload = useCallback(async (file: File, title: string): Promise<boolean> => {
    if (!userId) return false;
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title || file.name.replace(/\.[^/.]+$/, ''));
    formData.append('userId', userId.toString());
    
    try {
      const res = await fetch('/api/music/upload', {
        method: 'POST',
        body: formData,
      });
      
      const data = await res.json();
      
      if (data.success) {
        // 刷新列表
        await loadTracks();
        return true;
      } else {
        throw new Error(data.error || '上传失败');
      }
    } catch (error) {
      console.error('上传失败:', error);
      throw error;
    }
  }, [userId, loadTracks]);
  
  // 删除音乐
  const handleDelete = useCallback(async (trackId: number): Promise<boolean> => {
    if (!userId) return false;
    
    try {
      const res = await fetch(`/api/music?id=${trackId}&userId=${userId}`, {
        method: 'DELETE',
      });
      
      const data = await res.json();
      
      if (data.success) {
        // 如果删除的是当前播放的音乐，停止播放
        if (currentTrack?.id === trackId) {
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.src = '';
          }
          setCurrentTrack(null);
          setIsPlaying(false);
        }
        // 刷新列表
        await loadTracks();
        return true;
      }
      return false;
    } catch (error) {
      console.error('删除失败:', error);
      return false;
    }
  }, [userId, currentTrack, loadTracks]);
  
  return (
    <MusicContext.Provider
      value={{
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
        handleUpload,
        handleDelete,
      }}
    >
      {children}
    </MusicContext.Provider>
  );
}
