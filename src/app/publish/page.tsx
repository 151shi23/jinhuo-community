'use client';

import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { 
  ChevronLeftIcon, 
  ImageIcon, 
  XIcon, 
  PlusIcon,
  LinkIcon,
  SettingsIcon,
} from '@/components/icons';
import { aegisClient } from '@/lib/aegis-client';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopPublish from '@/components/desktop/DesktopPublish';
import { useIsDesktop } from '@/hooks/use-device';

// 从内容中提取URL的函数
function extractUrls(text: string): string[] {
  const urlPattern = /(https?:\/\/[^\s]+)/g;
  const matches = text.match(urlPattern) || [];
  return [...new Set(matches)];
}

// 从内容中提取@用户
function extractMentions(text: string): string[] {
  const mentionPattern = /@([^\s@]+)/g;
  const matches: string[] = [];
  let match;
  while ((match = mentionPattern.exec(text)) !== null) {
    matches.push(match[1]);
  }
  return [...new Set(matches)];
}

// 从内容中提取话题
function extractTopics(text: string): string[] {
  const topicPattern = /#([^\s#]+)/g;
  const matches: string[] = [];
  let match;
  while ((match = topicPattern.exec(text)) !== null) {
    matches.push(match[1]);
  }
  return [...new Set(matches)];
}

interface LinkSetting {
  url: string;
  enabled: boolean;
}

interface Channel {
  id: number;
  name: string;
  iconUrl?: string;
  isOfficial: boolean;
}

interface User {
  id: number;
  email: string;
  username?: string;
  avatar?: string;
}

interface Topic {
  id: number;
  name: string;
  postCount: number;
  isHot: boolean;
}

interface PollOption {
  id?: number;
  text: string;
  imageKey?: string;
  imageUrl?: string;
}

interface PollData {
  question: string;
  pollType: 'single' | 'multiple';
  maxChoices: number;
  allowCustomOption: boolean;
  isAnonymous: boolean;
  showResultsBeforeVote: boolean;
  endsAt: string;
  options: PollOption[];
}

// SVG图标组件
function SendIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <line x1="22" y1="2" x2="11" y2="13"/>
      <polygon points="22 2 15 22 11 13 2 9 22 2"/>
    </svg>
  );
}

function ImageIcon2({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <circle cx="8.5" cy="8.5" r="1.5"/>
      <polyline points="21 15 16 10 5 21"/>
    </svg>
  );
}

function VideoIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polygon points="23 7 16 12 23 17 23 7"/>
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
    </svg>
  );
}

function PollIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M18 20V10"/>
      <path d="M12 20V4"/>
      <path d="M6 20v-6"/>
    </svg>
  );
}

function AtSignIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <circle cx="12" cy="12" r="4"/>
      <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/>
    </svg>
  );
}

function HashIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <line x1="4" y1="9" x2="20" y2="9"/>
      <line x1="4" y1="15" x2="20" y2="15"/>
      <line x1="10" y1="3" x2="8" y2="21"/>
      <line x1="16" y1="3" x2="14" y2="21"/>
    </svg>
  );
}

function MapPinIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
      <circle cx="12" cy="10" r="3"/>
    </svg>
  );
}

function CheckIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function TrashIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polyline points="3 6 5 6 21 6"/>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
    </svg>
  );
}

function ClockIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <circle cx="12" cy="12" r="10"/>
      <polyline points="12 6 12 12 16 14"/>
    </svg>
  );
}

function UsersIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}

export default function PublishPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [category, setCategory] = useState('1');
  const [channelId, setChannelId] = useState<number | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [isPublishing, setIsPublishing] = useState(false);
  
  // 图片相关
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedImageKeys, setUploadedImageKeys] = useState<string[]>([]);
  
  // 视频相关 - 现在可以和图片同时上传
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [uploadedVideoKey, setUploadedVideoKey] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoWidth, setVideoWidth] = useState(0);
  const [videoHeight, setVideoHeight] = useState(0);
  const [videoFileSize, setVideoFileSize] = useState(0);
  
  // 链接识别
  const [linkSettings, setLinkSettings] = useState<LinkSetting[]>([]);
  
  // 高级设置
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customConfig, setCustomConfig] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  
  // 发布类型 - 简化为post和poll
  const [publishType, setPublishType] = useState<'post' | 'poll'>('post');
  
  // @用户功能
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const [mentionResults, setMentionResults] = useState<User[]>([]);
  const [selectedMentions, setSelectedMentions] = useState<User[]>([]);
  
  // 位置功能
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  
  // 话题功能
  const [showTopicPicker, setShowTopicPicker] = useState(false);
  const [topicSearch, setTopicSearch] = useState('');
  const [topicResults, setTopicResults] = useState<Topic[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<Topic[]>([]);
  const [hotTopics, setHotTopics] = useState<Topic[]>([]);
  
  // 投票功能
  const [poll, setPoll] = useState<PollData>({
    question: '',
    pollType: 'single',
    maxChoices: 1,
    allowCustomOption: false,
    isAnonymous: false,
    showResultsBeforeVote: false,
    endsAt: '',
    options: [
      { text: '' },
      { text: '' },
    ],
  });
  
  // 动画状态
  const [isVisible, setIsVisible] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 板块列表
  const categories = [
    { id: '1', name: '模组交流', icon: '🎮' },
    { id: '2', name: '技术交流', icon: '💻' },
    { id: '3', name: '资源分享', icon: '📦' },
    { id: '4', name: '闲聊', icon: '💬' },
    { id: '5', name: '杂谈', icon: '📝' },
    { id: '6', name: '剪辑交流', icon: '🎬' },
    { id: '7', name: '3D建模', icon: '🎨' },
    { id: '8', name: '建筑交流', icon: '🏗️' },
    { id: '9', name: '指令交流', icon: '⚡' },
    { id: '10', name: '求助', icon: '🆘' },
  ];

  // 从内容中提取URL并更新链接设置
  const detectedUrls = useMemo(() => extractUrls(content), [content]);
  const detectedMentions = useMemo(() => extractMentions(content), [content]);
  const detectedTopics = useMemo(() => extractTopics(content), [content]);

  useEffect(() => {
    setLinkSettings(prev => {
      const existingUrls = new Set(prev.map(s => s.url));
      const newUrls = detectedUrls.filter(url => !existingUrls.has(url));
      const newSettings = newUrls.map(url => ({ url, enabled: true }));
      return [...prev, ...newSettings];
    });
  }, [detectedUrls]);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);

    const params = new URLSearchParams(window.location.search);
    const channelIdParam = params.get('channelId');
    if (channelIdParam) {
      setChannelId(parseInt(channelIdParam));
    }

    loadChannels();
    loadHotTopics();
    
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
  }, [router]);

  useEffect(() => {
    if (user) loadChannels();
  }, [user]);

  // 滚动动态模糊
  const handleScroll = useCallback(() => {
    setIsScrolling(true);
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, 150);
  }, []);

  useEffect(() => {
    const scrollContainer = scrollRef.current;
    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
      return () => scrollContainer.removeEventListener('scroll', handleScroll);
    }
  }, [handleScroll]);

  // Pick up AI-generated images from sessionStorage when returning from AI image page
  useEffect(() => {
    const checkAIImages = () => {
      const stored = sessionStorage.getItem('ai_generated_images');
      if (stored) {
        try {
          const images = JSON.parse(stored) as string[];
          if (images.length > 0) {
            // Append image markdown to content
            const imageMarkdown = images.map((url: string) => `\n![AI生成图片](${url})`).join('');
            setContent(prev => prev + imageMarkdown);
            sessionStorage.removeItem('ai_generated_images');
          }
        } catch {
          sessionStorage.removeItem('ai_generated_images');
        }
      }
    };
    // Check on mount and when page becomes visible
    checkAIImages();
    window.addEventListener('focus', checkAIImages);
    return () => window.removeEventListener('focus', checkAIImages);
  }, []);

  const loadChannels = async () => {
    try {
      const response = await fetch('/api/channels');
      const data = await response.json();
      if (data.success) setChannels(data.channels || []);
    } catch (error) {
      console.error('加载频道列表失败:', error);
    }
  };

  const loadHotTopics = async () => {
    try {
      const response = await fetch('/api/topics?hot=true&limit=10');
      const data = await response.json();
      if (data.success) setHotTopics(data.topics || []);
    } catch (error) {
      console.error('加载热门话题失败:', error);
    }
  };

  const searchUsers = async (query: string) => {
    if (!query.trim()) {
      setMentionResults([]);
      return;
    }
    try {
      const response = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`);
      const data = await response.json();
      if (data.success) setMentionResults(data.users || []);
    } catch (error) {
      console.error('搜索用户失败:', error);
    }
  };

  const searchTopics = async (query: string) => {
    if (!query.trim()) {
      setTopicResults(hotTopics);
      return;
    }
    try {
      const response = await fetch(`/api/topics?search=${encodeURIComponent(query)}`);
      const data = await response.json();
      if (data.success) setTopicResults(data.topics || []);
    } catch (error) {
      console.error('搜索话题失败:', error);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (selectedImages.length + files.length > 9) {
      alert('最多只能上传 9 张图片');
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024;

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        alert(`文件 ${file.name} 格式不支持`);
        return;
      }
      if (file.size > maxSize) {
        alert(`文件 ${file.name} 大小超过 5MB`);
        return;
      }
    }

    setSelectedImages([...selectedImages, ...files]);
    const newPreviews: string[] = [];
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        newPreviews.push(reader.result as string);
        if (newPreviews.length === files.length) {
          setImagePreviews([...imagePreviews, ...newPreviews]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveImage = (index: number) => {
    setSelectedImages(selectedImages.filter((_, i) => i !== index));
    setImagePreviews(imagePreviews.filter((_, i) => i !== index));
    setUploadedImageKeys(uploadedImageKeys.filter((_, i) => i !== index));
  };

  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];
    const maxSize = 100 * 1024 * 1024; // 100MB

    if (!allowedTypes.includes(file.type)) {
      alert('仅支持 MP4、WebM、MOV、AVI 格式的视频');
      return;
    }
    if (file.size > maxSize) {
      alert('视频大小不能超过 100MB');
      return;
    }

    setSelectedVideo(file);
    setVideoFileSize(file.size);

    // 创建视频预览
    const url = URL.createObjectURL(file);
    setVideoPreview(url);

    // 获取视频信息
    const video = document.createElement('video');
    video.src = url;
    video.onloadedmetadata = () => {
      setVideoDuration(video.duration);
      setVideoWidth(video.videoWidth);
      setVideoHeight(video.videoHeight);
    };
  };

  const handleRemoveVideo = () => {
    setSelectedVideo(null);
    setVideoPreview(null);
    setUploadedVideoKey(null);
    setVideoDuration(0);
    setVideoWidth(0);
    setVideoHeight(0);
    setVideoFileSize(0);
  };

  const uploadImages = async (files: File[]): Promise<string[]> => {
    const formData = new FormData();
    formData.append('userId', user.id);
    files.forEach(file => formData.append('files', file));

    try {
      const response = await fetch('/api/posts/images', { method: 'POST', body: formData });
      if (!response.ok) {
        const data = await response.json();
        alert(data.error || '图片上传失败');
        return [];
      }
      const data = await response.json();
      return data.images.map((img: any) => img.imageKey);
    } catch (error) {
      alert('图片上传失败');
      return [];
    }
  };

  const uploadVideo = async (file: File): Promise<string | null> => {
    const formData = new FormData();
    formData.append('userId', user.id);
    formData.append('type', 'video');
    formData.append('file', file);

    try {
      const response = await fetch('/api/posts/videos', { method: 'POST', body: formData });
      if (!response.ok) {
        const data = await response.json();
        alert(data.error || '视频上传失败');
        return null;
      }
      const data = await response.json();
      return data.videoKey;
    } catch (error) {
      alert('视频上传失败');
      return null;
    }
  };

  const toggleLinkSetting = (url: string) => {
    setLinkSettings(prev =>
      prev.map(setting =>
        setting.url === url ? { ...setting, enabled: !setting.enabled } : setting
      )
    );
  };

  const handleMentionSelect = (mentionedUser: User) => {
    if (!selectedMentions.find(m => m.id === mentionedUser.id)) {
      setSelectedMentions([...selectedMentions, mentionedUser]);
    }
    setShowMentionPicker(false);
    setMentionSearch('');
    // 在内容中添加@用户
    const newContent = content.replace(new RegExp(`@${mentionSearch}$`), `@${mentionedUser.username || mentionedUser.email.split('@')[0]} `);
    setContent(newContent);
  };

  const handleTopicSelect = (topic: Topic) => {
    if (!selectedTopics.find(t => t.id === topic.id)) {
      setSelectedTopics([...selectedTopics, topic]);
    }
    setShowTopicPicker(false);
    setTopicSearch('');
    // 在内容中添加话题标签
    setContent(prev => prev + ` #${topic.name}`);
  };

  const handleCreateTopic = async () => {
    if (!topicSearch.trim()) return;
    try {
      const response = await fetch('/api/topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: topicSearch, creatorId: user.id }),
      });
      const data = await response.json();
      if (data.success) {
        setSelectedTopics([...selectedTopics, data.topic]);
        setContent(prev => prev + ` #${data.topic.name}`);
      }
    } catch (error) {
      console.error('创建话题失败:', error);
    }
    setShowTopicPicker(false);
    setTopicSearch('');
  };

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('您的浏览器不支持定位功能');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude: lat, longitude: lng } = position.coords;
        setLatitude(lat);
        setLongitude(lng);
        // 逆地理编码获取地址名称
        try {
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
          const data = await response.json();
          if (data.display_name) {
            const parts = data.display_name.split(',');
            setLocation(parts.slice(0, 3).join(', '));
          }
        } catch (error) {
          setLocation(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        }
        setIsLocating(false);
      },
      (error) => {
        alert('无法获取您的位置');
        setIsLocating(false);
      }
    );
  };

  const handleAddPollOption = () => {
    if (poll.options.length < 10) {
      setPoll({ ...poll, options: [...poll.options, { text: '' }] });
    }
  };

  const handleRemovePollOption = (index: number) => {
    if (poll.options.length > 2) {
      setPoll({ ...poll, options: poll.options.filter((_, i) => i !== index) });
    }
  };

  const handlePollOptionChange = (index: number, text: string) => {
    const newOptions = [...poll.options];
    newOptions[index] = { ...newOptions[index], text };
    setPoll({ ...poll, options: newOptions });
  };

  const handlePublish = async () => {
    if (!title.trim() || !content.trim()) {
      alert('请填写标题和内容');
      return;
    }

    if (publishType === 'poll') {
      if (!poll.question.trim()) {
        alert('请填写投票问题');
        return;
      }
      if (poll.options.filter(o => o.text.trim()).length < 2) {
        alert('请至少填写两个投票选项');
        return;
      }
    }

    let parsedConfig = null;
    if (customConfig.trim()) {
      try {
        parsedConfig = JSON.parse(customConfig.trim());
        setJsonError(null);
        if (!parsedConfig?.components?.length) {
          alert('自定义配置必须包含components数组');
          return;
        }
      } catch (error) {
        setJsonError('JSON格式不正确');
        alert('自定义配置的JSON格式不正确');
        return;
      }
    }

    // AEGIS 系统本地内容预检
    const localCheck = aegisClient.checkContentLocal(content);
    if (!localCheck.allowed) {
      alert(localCheck.reason || '内容不符合发布要求');
      return;
    }

    // AEGIS 系统服务端检查
    const checkResult = await aegisClient.checkOperation(user.id, {
      operationType: 'post_create',
      content: content.trim(),
    });
    if (!checkResult.allowed) {
      alert(checkResult.reason || '操作受限，请稍后再试');
      return;
    }

    setIsPublishing(true);

    // 上传图片
    let allImageKeys = [...uploadedImageKeys];
    if (selectedImages.length > 0) {
      setIsUploading(true);
      try {
        const newKeys = await uploadImages(selectedImages);
        if (newKeys.length === 0) {
          setIsPublishing(false);
          setIsUploading(false);
          return;
        }
        allImageKeys = [...uploadedImageKeys, ...newKeys];
      } finally {
        setIsUploading(false);
      }
    }

    // 上传视频 - 可以和图片同时上传
    let videoKey = uploadedVideoKey;
    if (selectedVideo) {
      setIsUploading(true);
      try {
        videoKey = await uploadVideo(selectedVideo);
        if (!videoKey) {
          setIsPublishing(false);
          setIsUploading(false);
          return;
        }
      } finally {
        setIsUploading(false);
      }
    }

    try {
      const linkSettingsObj: Record<string, boolean> = {};
      linkSettings.forEach(setting => { linkSettingsObj[setting.url] = setting.enabled; });

      const response = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          title: title.trim(),
          content: content.trim(),
          categoryId: parseInt(category),
          channelId,
          imageKeys: allImageKeys,
          linkSettings: linkSettingsObj,
          customConfig: customConfig.trim() || null,
          postType: publishType,
          videoKey,
          videoDuration,
          videoWidth,
          videoHeight,
          videoFileSize,
          location,
          latitude,
          longitude,
          mentions: selectedMentions.map(m => m.id),
          topics: selectedTopics.map(t => t.id),
          poll: publishType === 'poll' ? {
            question: poll.question,
            pollType: poll.pollType,
            maxChoices: poll.maxChoices,
            allowCustomOption: poll.allowCustomOption,
            isAnonymous: poll.isAnonymous,
            showResultsBeforeVote: poll.showResultsBeforeVote,
            endsAt: poll.endsAt || null,
            options: poll.options.filter(o => o.text.trim()).map(o => ({ text: o.text, imageKey: o.imageKey })),
          } : null,
        }),
      });

      if (response.ok) {
        await aegisClient.reportBehavior(user.id, {
          actionType: 'post_create',
          actionDetail: { title: title.trim(), channelId },
        });
        
        alert('发布成功！');
        router.push('/login');
      } else {
        const data = await response.json();
        alert(data.error || '发布失败');
      }
    } catch (error) {
      alert('发布失败，请重试');
    } finally {
      setIsPublishing(false);
    }
  };

  // 简易 Markdown 渲染（与桌面端发布预览一致）
  const renderPreview = (text: string) => {
    if (!text) return '<p class="text-[#6b7280]">暂无内容</p>';
    let html = text
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/```([\s\S]*?)```/g, '<pre class="lg-code p-3 my-2 rounded-lg overflow-x-auto text-sm"><code>$1</code></pre>')
      .replace(/`([^`\n]+)`/g, '<code class="lg-code px-1.5 py-0.5 rounded text-sm">$1</code>')
      .replace(/^### (.*)$/gm, '<h3 class="text-base font-bold text-[#f9fafb] mt-3 mb-1.5">$1</h3>')
      .replace(/^## (.*)$/gm, '<h2 class="text-lg font-bold text-[#f9fafb] mt-3 mb-2">$1</h2>')
      .replace(/^# (.*)$/gm, '<h1 class="text-xl font-bold text-[#f9fafb] mt-3 mb-2">$1</h1>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|\s)\*([^*\n]+)\*(?=$|\s|[.,!?])/g, '$1<em>$2</em>')
      .replace(/~~([^~]+)~~/g, '<del class="opacity-60">$1</del>')
      .replace(/^> (.*)$/gm, '<blockquote class="border-l-2 border-[#f59e0b] pl-3 my-2 text-[#9ca3af]">$1</blockquote>')
      .replace(/^[-*] (.*)$/gm, '<li class="ml-4 list-disc">$1</li>')
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="max-w-full rounded-lg my-2 border border-[#23272f]" />')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-[#f59e0b] hover:underline">$1</a>')
      .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-[#f59e0b] hover:underline break-all">$1</a>')
      .replace(/\n\n/g, '</p><p class="my-2">')
      .replace(/\n/g, '<br />');
    return '<div class="text-[#e5e7eb] leading-relaxed"><p class="my-2">' + html + '</p></div>';
  };

  return (
    <ResponsiveLayout user={user} title="发布帖子" showRightPanel={false}>
    {isDesktop ? (
      <DesktopPublish
        user={user}
        title={title}
        onTitleChange={setTitle}
        content={content}
        onContentChange={setContent}
        category={category}
        onCategoryChange={setCategory}
        categories={categories}
        channels={channels}
        channelId={channelId}
        onChannelChange={setChannelId}
        imagePreviews={imagePreviews}
        onRemoveImage={(i) => {
          setSelectedImages(prev => prev.filter((_, idx) => idx !== i));
          setImagePreviews(prev => prev.filter((_, idx) => idx !== i));
        }}
        onImageUpload={() => document.getElementById('image-input')?.click()}
        isPublishing={isPublishing}
        onPublish={handlePublish}
        videoPreview={videoPreview}
        onRemoveVideo={() => { setSelectedVideo(null); setVideoPreview(null); }}
      />
    ) : (
    <div 
      className="min-h-screen bg-[#181b22] pb-20 lg:pb-0"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateX(0) scale(1)' : 'translateX(40px) scale(0.98)',
        filter: isVisible ? 'blur(0)' : 'blur(8px)',
        transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <button 
            onClick={() => router.back()} 
            className="text-[#9ca3af] hover:text-[#f9fafb] active:scale-90 transition-all duration-150"
          >
            <ChevronLeftIcon size={24} />
          </button>
          <h1 className="text-lg font-semibold text-[#f9fafb]">发布</h1>
          <button
            onClick={handlePublish}
            disabled={isPublishing || !title.trim() || !content.trim()}
            className="px-4 py-1.5 bg-blue-500 text-white text-sm font-medium rounded-full 
              hover:bg-blue-600 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed
              transition-all duration-200"
          >
            {isPublishing ? '发布中...' : '发布'}
          </button>
        </div>
      </header>

      {/* 可滚动内容区域 */}
      <div 
        ref={scrollRef}
        className="overflow-y-auto"
        style={{
          filter: isScrolling ? 'blur(0.5px)' : 'blur(0)',
          transition: 'filter 0.15s ease-out',
        }}
      >
        <div className="max-w-2xl mx-auto">
          {/* 发布类型选择 */}
          <div className="px-4 py-3 border-b border-[#23272f]">
            <div className="flex gap-2">
              {[
                { type: 'post' as const, label: '帖子', icon: <ImageIcon2 size={16} /> },
                { type: 'poll' as const, label: '投票', icon: <PollIcon size={16} /> },
              ].map((item) => (
                <button
                  key={item.type}
                  onClick={() => setPublishType(item.type)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                    publishType === item.type
                      ? 'bg-gray-900 text-white'
                      : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* 板块选择 */}
          <div className="px-4 py-3 border-b border-[#23272f]">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#9ca3af]">发布到</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="text-sm font-medium text-[#f9fafb] bg-transparent focus:outline-none cursor-pointer text-right"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.icon} {cat.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* 频道选择 */}
          {channels.length > 0 && (
            <div className="px-4 py-3 border-b border-[#23272f]">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#9ca3af]">所属频道</span>
                <select
                  value={channelId || ''}
                  onChange={(e) => setChannelId(e.target.value ? parseInt(e.target.value) : null)}
                  className="text-sm font-medium text-[#f9fafb] bg-transparent focus:outline-none cursor-pointer text-right"
                >
                  <option value="">不选择频道</option>
                  {channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.isOfficial ? '🌟 ' : ''}{ch.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* 标题输入 */}
          <div className="px-4 py-4 border-b border-[#23272f]">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onFocus={() => setFocusedField('title')}
              onBlur={() => setFocusedField(null)}
              placeholder="添加标题（必填）"
              className="w-full text-lg font-medium text-[#f9fafb] placeholder:text-[#6b7280] focus:outline-none"
              maxLength={100}
            />
          </div>

          {/* 内容输入 / 预览切换 */}
          <div className="px-4 py-3 border-b border-[#23272f]">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  !showPreview ? 'bg-gray-900 text-white' : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                编辑
              </button>
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  showPreview ? 'bg-gray-900 text-white' : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                预览
              </button>
            </div>
          </div>

          {showPreview ? (
            <div
              className="px-4 py-4 min-h-[200px]"
              dangerouslySetInnerHTML={{ __html: renderPreview(content) }}
            />
          ) : (
            <div className="px-4 py-4">
              <textarea
                ref={contentRef}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onFocus={() => setFocusedField('content')}
                onBlur={() => setFocusedField(null)}
                placeholder="分享你的想法...&#10;&#10;@用户名 提及好友&#10;#话题 参与话题讨论"
                rows={8}
                className="w-full text-base text-[#e5e7eb] placeholder:text-[#6b7280] focus:outline-none resize-none leading-relaxed"
                maxLength={50000}
              />
            </div>
          )}

          {/* 已选择的位置 */}
          {location && (
            <div className="px-4 pb-3">
              <div className="flex items-center gap-2 px-3 py-2 bg-blue-500/10 rounded-lg">
                <MapPinIcon size={16} className="text-blue-500" />
                <span className="text-sm text-blue-300 flex-1 truncate">{location}</span>
                <button onClick={() => { setLocation(''); setLatitude(null); setLongitude(null); }}>
                  <XIcon size={14} className="text-blue-500" />
                </button>
              </div>
            </div>
          )}

          {/* 已选择的话题 */}
          {selectedTopics.length > 0 && (
            <div className="px-4 pb-3">
              <div className="flex flex-wrap gap-2">
                {selectedTopics.map((topic) => (
                  <div key={topic.id} className="flex items-center gap-1 px-3 py-1 bg-purple-500/10 rounded-full">
                    <HashIcon size={12} className="text-purple-500" />
                    <span className="text-sm text-purple-300">{topic.name}</span>
                    <button onClick={() => setSelectedTopics(selectedTopics.filter(t => t.id !== topic.id))}>
                      <XIcon size={12} className="text-purple-500" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 已@的用户 */}
          {selectedMentions.length > 0 && (
            <div className="px-4 pb-3">
              <div className="flex flex-wrap gap-2">
                {selectedMentions.map((mention) => (
                  <div key={mention.id} className="flex items-center gap-1 px-3 py-1 bg-green-500/10 rounded-full">
                    <AtSignIcon size={12} className="text-green-500" />
                    <span className="text-sm text-green-300">{mention.username || mention.email.split('@')[0]}</span>
                    <button onClick={() => setSelectedMentions(selectedMentions.filter(m => m.id !== mention.id))}>
                      <XIcon size={12} className="text-green-500" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 视频上传区域 - 可以和图片同时上传 */}
          {publishType === 'post' && (
            <div className="px-4 pb-4">
              {videoPreview ? (
                <div className="relative rounded-xl overflow-hidden bg-black mb-3">
                  <video 
                    src={videoPreview} 
                    controls 
                    className="w-full max-h-80 object-contain"
                  />
                  <button
                    onClick={handleRemoveVideo}
                    className="absolute top-2 right-2 w-8 h-8 bg-black/50 rounded-full flex items-center justify-center"
                  >
                    <XIcon size={16} className="text-white" />
                  </button>
                  <div className="absolute bottom-2 left-2 px-2 py-1 bg-black/50 rounded text-xs text-white">
                    {Math.floor(videoDuration / 60)}:{String(Math.floor(videoDuration % 60)).padStart(2, '0')}
                  </div>
                </div>
              ) : (
                <label className="block cursor-pointer mb-3">
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/x-msvideo"
                    onChange={handleVideoSelect}
                    className="hidden"
                  />
                  <div className="flex items-center gap-3 p-3 border border-[#2d323c] rounded-xl hover:border-gray-400 hover:bg-[#0f1117] transition-all duration-200">
                    <VideoIcon size={24} className="text-[#6b7280]" />
                    <div className="flex-1">
                      <span className="text-sm text-[#e5e7eb]">添加视频</span>
                      <p className="text-xs text-[#6b7280]">支持 MP4、WebM、MOV、AVI，最大 100MB</p>
                    </div>
                  </div>
                </label>
              )}
            </div>
          )}

          {/* 图片预览 */}
          {publishType === 'post' && imagePreviews.length > 0 && (
            <div className="px-4 pb-4">
              <div className="grid grid-cols-3 gap-2">
                {imagePreviews.map((preview, index) => (
                  <div 
                    key={index} 
                    className="relative aspect-square rounded-xl overflow-hidden bg-[#23272f] group"
                  >
                    <img src={preview} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    <button
                      onClick={() => handleRemoveImage(index)}
                      className="absolute top-1 right-1 w-6 h-6 bg-black/50 rounded-full flex items-center justify-center hover:bg-black/70 active:scale-90 transition-all duration-150"
                    >
                      <XIcon size={14} className="text-white" />
                    </button>
                  </div>
                ))}
                {imagePreviews.length < 9 && (
                  <label className="block cursor-pointer group">
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                      multiple
                      onChange={handleImageSelect}
                      disabled={isUploading}
                      className="hidden"
                    />
                    <div className="aspect-square rounded-xl border-2 border-dashed border-[#2d323c] flex items-center justify-center hover:border-gray-400 hover:bg-[#0f1117] transition-all duration-200">
                      <PlusIcon size={24} className="text-[#6b7280]" />
                    </div>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* 投票设置区域 */}
          {publishType === 'poll' && (
            <div className="px-4 pb-4 space-y-4 max-h-[50vh] overflow-y-auto">
              {/* 投票问题 */}
              <div>
                <input
                  type="text"
                  value={poll.question}
                  onChange={(e) => setPoll({ ...poll, question: e.target.value })}
                  placeholder="输入投票问题"
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              
              {/* 投票选项 */}
              <div className="space-y-2">
                {poll.options.map((option, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <span className="w-6 h-6 flex items-center justify-center bg-[#23272f] rounded-full text-xs text-[#9ca3af]">
                      {index + 1}
                    </span>
                    <input
                      type="text"
                      value={option.text}
                      onChange={(e) => handlePollOptionChange(index, e.target.value)}
                      placeholder={`选项 ${index + 1}`}
                      className="flex-1 px-3 py-2 border border-[#2d323c] rounded-lg text-sm focus:outline-none focus:border-blue-500"
                    />
                    {poll.options.length > 2 && (
                      <button onClick={() => handleRemovePollOption(index)} className="p-2 text-[#6b7280] hover:text-red-500">
                        <TrashIcon size={16} />
                      </button>
                    )}
                  </div>
                ))}
                {poll.options.length < 10 && (
                  <button
                    onClick={handleAddPollOption}
                    className="w-full py-2 border border-dashed border-[#2d323c] rounded-lg text-sm text-[#9ca3af] hover:border-gray-400 hover:text-[#9ca3af] transition-colors"
                  >
                    + 添加选项
                  </button>
                )}
              </div>

              {/* 投票设置 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#9ca3af] mb-1 block">投票类型</label>
                  <select
                    value={poll.pollType}
                    onChange={(e) => setPoll({ ...poll, pollType: e.target.value as 'single' | 'multiple', maxChoices: e.target.value === 'single' ? 1 : poll.maxChoices })}
                    className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-blue-500"
                  >
                    <option value="single">单选</option>
                    <option value="multiple">多选</option>
                  </select>
                </div>
                {poll.pollType === 'multiple' && (
                  <div>
                    <label className="text-xs text-[#9ca3af] mb-1 block">最多选择</label>
                    <select
                      value={poll.maxChoices}
                      onChange={(e) => setPoll({ ...poll, maxChoices: parseInt(e.target.value) })}
                      className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-blue-500"
                    >
                      {poll.options.filter(o => o.text.trim()).length > 0 && 
                        Array.from({ length: poll.options.filter(o => o.text.trim()).length }, (_, i) => (
                          <option key={i + 1} value={i + 1}>{i + 1} 项</option>
                        ))
                      }
                    </select>
                  </div>
                )}
              </div>

              {/* 更多设置 */}
              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={poll.allowCustomOption}
                    onChange={(e) => setPoll({ ...poll, allowCustomOption: e.target.checked })}
                    className="rounded border-[#2d323c]"
                  />
                  <span className="text-sm text-[#e5e7eb]">允许用户添加选项</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={poll.isAnonymous}
                    onChange={(e) => setPoll({ ...poll, isAnonymous: e.target.checked })}
                    className="rounded border-[#2d323c]"
                  />
                  <span className="text-sm text-[#e5e7eb]">匿名投票</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={poll.showResultsBeforeVote}
                    onChange={(e) => setPoll({ ...poll, showResultsBeforeVote: e.target.checked })}
                    className="rounded border-[#2d323c]"
                  />
                  <span className="text-sm text-[#e5e7eb]">投票前显示结果</span>
                </label>
              </div>

              {/* 截止时间 */}
              <div>
                <label className="text-xs text-[#9ca3af] mb-1 block">截止时间（可选）</label>
                <input
                  type="datetime-local"
                  value={poll.endsAt}
                  onChange={(e) => setPoll({ ...poll, endsAt: e.target.value })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          )}

          {/* 链接识别设置 */}
          {linkSettings.length > 0 && (
            <div className="mx-4 mb-4 lg-soft rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <LinkIcon size={16} className="text-[#9ca3af]" />
                <span className="text-sm font-medium text-[#f9fafb]">链接预览</span>
              </div>
              <div className="space-y-2">
                {linkSettings.map((setting, index) => (
                  <div key={index} className="flex items-center justify-between py-2">
                    <span className="text-xs text-[#9ca3af] truncate flex-1 mr-2">{setting.url}</span>
                    <button
                      type="button"
                      onClick={() => toggleLinkSetting(setting.url)}
                      className={`relative w-10 h-6 rounded-full transition-all duration-300 ${
                        setting.enabled ? 'bg-blue-500' : 'bg-[#2d323c]'
                      }`}
                    >
                      <span
                        className={`absolute top-1 w-4 h-4 bg-[#181b22] rounded-full shadow-sm transition-all duration-300 ${
                          setting.enabled ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 底部工具栏 */}
          <div className="sticky bottom-16 bg-[#181b22] border-t border-[#23272f] px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                {/* 图片按钮 */}
                {publishType === 'post' && (
                  <label className="p-2 rounded-full hover:bg-[#23272f] active:scale-90 transition-all cursor-pointer">
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                      multiple
                      onChange={handleImageSelect}
                      disabled={isUploading || imagePreviews.length >= 9}
                      className="hidden"
                    />
                    <ImageIcon2 size={22} className="text-[#9ca3af]" />
                  </label>
                )}
                
                {/* @按钮 */}
                <button 
                  onClick={() => setShowMentionPicker(true)}
                  className="p-2 rounded-full hover:bg-[#23272f] active:scale-90 transition-all"
                >
                  <AtSignIcon size={22} className="text-[#9ca3af]" />
                </button>

                {/* AI 生图按钮 */}
                {publishType === 'post' && (
                  <button
                    onClick={() => router.push('/ai-image')}
                    className="p-2 rounded-full hover:bg-[#23272f] active:scale-90 transition-all"
                    title="AI 生图"
                  >
                    <svg className="w-[22px] h-[22px] text-[#f59e0b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                    </svg>
                  </button>
                )}
                
                {/* #话题按钮 */}
                <button 
                  onClick={() => { setShowTopicPicker(true); setTopicResults(hotTopics); }}
                  className="p-2 rounded-full hover:bg-[#23272f] active:scale-90 transition-all"
                >
                  <HashIcon size={22} className="text-[#9ca3af]" />
                </button>
                
                {/* 位置按钮 */}
                <button 
                  onClick={handleGetCurrentLocation}
                  className="p-2 rounded-full hover:bg-[#23272f] active:scale-90 transition-all"
                >
                  <MapPinIcon size={22} className={location ? 'text-blue-500' : 'text-[#9ca3af]'} />
                </button>
                
                {/* 更多设置 */}
                <button 
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="p-2 rounded-full hover:bg-[#23272f] active:scale-90 transition-all"
                >
                  <SettingsIcon size={22} className="text-[#9ca3af]" />
                </button>
              </div>
              
              <span className="text-xs text-[#6b7280]">{content.length}/50000</span>
            </div>
          </div>

          {/* 高级设置面板 */}
          {showAdvanced && (
            <div className="mx-4 mb-4 lg-soft rounded-xl p-4 space-y-4">
              {/* 自定义配置已移至开发者模式，普通用户不可见 */}
              <p className="text-xs text-[#6b7280] text-center">更多高级功能开发中...</p>
            </div>
          )}

          {/* 提示信息 */}
          <div className="px-4 py-3 bg-[#0f1117]">
            <p className="text-xs text-[#9ca3af] text-center">
              发布内容需遵守社区规范，违规内容将被处理
            </p>
          </div>
        </div>
      </div>

      {/* @用户选择弹窗 */}
      {showMentionPicker && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end" onClick={() => setShowMentionPicker(false)}>
          <div 
            className="w-full bg-[#181b22] rounded-t-2xl max-h-[60vh] overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[#23272f]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold">提及用户</h3>
                <button onClick={() => setShowMentionPicker(false)}>
                  <XIcon size={20} className="text-[#9ca3af]" />
                </button>
              </div>
              <input
                type="text"
                value={mentionSearch}
                onChange={(e) => { setMentionSearch(e.target.value); searchUsers(e.target.value); }}
                placeholder="搜索用户..."
                className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-blue-500"
                autoFocus
              />
            </div>
            <div className="overflow-y-auto max-h-[40vh]">
              {mentionResults.length > 0 ? (
                mentionResults.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => handleMentionSelect(u)}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[#0f1117] transition-colors"
                  >
                    <div className="w-10 h-10 bg-[#2d323c] rounded-full flex items-center justify-center">
                      {u.avatar ? (
                        <img src={u.avatar} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        <span className="text-sm font-medium">{(u.username || u.email)[0].toUpperCase()}</span>
                      )}
                    </div>
                    <div className="text-left">
                      <p className="font-medium text-[#f9fafb]">{u.username || u.email.split('@')[0]}</p>
                      <p className="text-xs text-[#9ca3af]">{u.email}</p>
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-8 text-center text-[#9ca3af]">
                  {mentionSearch ? '未找到用户' : '输入关键词搜索用户'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 话题选择弹窗 */}
      {showTopicPicker && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end" onClick={() => setShowTopicPicker(false)}>
          <div 
            className="w-full bg-[#181b22] rounded-t-2xl max-h-[60vh] overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[#23272f]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold">选择话题</h3>
                <button onClick={() => setShowTopicPicker(false)}>
                  <XIcon size={20} className="text-[#9ca3af]" />
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={topicSearch}
                  onChange={(e) => { setTopicSearch(e.target.value); searchTopics(e.target.value); }}
                  placeholder="搜索或创建话题..."
                  className="flex-1 px-3 py-2 border border-[#2d323c] rounded-lg text-sm focus:outline-none focus:border-blue-500"
                  autoFocus
                />
                {topicSearch && !topicResults.find(t => t.name === topicSearch) && (
                  <button
                    onClick={handleCreateTopic}
                    className="px-4 py-2 bg-blue-500 text-white text-sm rounded-lg"
                  >
                    创建
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-y-auto max-h-[40vh]">
              {!topicSearch && (
                <div className="px-4 py-2 text-xs text-[#9ca3af] bg-[#0f1117]">热门话题</div>
              )}
              {topicResults.length > 0 ? (
                topicResults.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handleTopicSelect(t)}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[#0f1117] transition-colors"
                  >
                    <div className="w-10 h-10 bg-purple-500/15 rounded-lg flex items-center justify-center">
                      <HashIcon size={18} className="text-purple-500" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-medium text-[#f9fafb]">#{t.name}</p>
                      <p className="text-xs text-[#9ca3af]">{t.postCount} 个帖子</p>
                    </div>
                    {t.isHot && (
                      <span className="px-2 py-0.5 bg-red-500/15 text-red-400 text-xs rounded-full">热门</span>
                    )}
                  </button>
                ))
              ) : (
                <div className="p-8 text-center text-[#9ca3af]">
                  {topicSearch ? '未找到话题，点击"创建"新建话题' : '暂无热门话题'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!isDesktop && <BottomNavigation activeTab="publish" />}
    </div>
    )}
    </ResponsiveLayout>
  );
}
