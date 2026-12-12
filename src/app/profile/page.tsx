'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { 
  ChevronRightIcon, 
  EditIcon, 
  MessageCircleIcon, 
  HeartIcon, 
  GavelIcon,
  BellIcon,
  SettingsIcon,
  ShoppingBagIcon,
  FlameIcon,
  AwardIcon,
  ShieldIcon,
  AdIcon,
  StarIcon,
  ChannelIcon,
  PaletteIcon,
  CoinIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  UsersIcon,
  UserIcon,
  FileTextIcon,
  TrashIcon,
  XIcon,
  CheckIcon,
  PlusIcon,
  ArrowRightIcon,
  PlayIcon,
  BookOpenIcon,
  GiftIcon,
  MegaphoneIcon,
  SendIcon,
  ShareIcon,
  MailIcon,
  FolderIcon,
} from '@/components/icons';
import LevelBadge from '@/components/level-badge';
import AdBanner from '@/components/AdBanner';
import DisplayRenderer from '@/components/oauth/DisplayRenderer';
import { getLevelProgress, getExperienceToNextLevel, getLevelByExperience } from '@/lib/level-system';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { Puzzle } from 'lucide-react';
import { GamepadIcon } from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopProfile from '@/components/desktop/DesktopProfile';
import { useIsDesktop } from '@/hooks/use-device';

// ============== 类型定义 ==============
interface Post {
  id: number;
  title: string;
  content: string;
  category: string;
  createdAt: string;
  likes: number;
  comments: number;
}

interface Comment {
  id: number;
  post_id: number;
  post_title: string;
  content: string;
  createdAt: string;
}

interface Notification {
  id: number;
  type: 'like' | 'comment' | 'moderation' | 'tip';
  content: string;
  post_id: number;
  createdAt: string;
  isRead: boolean;
}

type ViewType = 'menu' | 'posts' | 'comments' | 'notifications';

// 菜单分组配置
interface MenuItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ReactNode;
  path?: string;
  onClick?: () => void;
  badge?: string | number;
  rightContent?: React.ReactNode;
  highlight?: boolean;
}

interface MenuGroup {
  id: string;
  title: string;
  items: MenuItem[];
  collapsible?: boolean;
  defaultCollapsed?: boolean;
}

// ============== 主组件 ==============
export default function ProfilePage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState<ViewType>('menu');
  
  // 数据
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isModerator, setIsModerator] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  
  // 签到
  const [hasSignedInToday, setHasSignedInToday] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [signInMessage, setSignInMessage] = useState<string | null>(null);
  
  // 编辑
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [newBio, setNewBio] = useState('');
  
  // 头像
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showAvatarUpload, setShowAvatarUpload] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // 火币
  const [fireCoins, setFireCoins] = useState<number>(0);
  
  // 已授权应用
  const [oauthApps, setOauthApps] = useState<Array<{
    appName: string;
    appUrl: string;
    description: string;
    iconUrl?: string;
    displayData?: import('@/components/oauth/DisplayRenderer').DisplayData | null;
    boundAt: string;
  }>>([]);

  // 用户统计
  const [stats, setStats] = useState({
    posts: 0,
    comments: 0,
    likes: 0,
    daysActive: 0,
  });
  
  // 动画状态
  const [isVisible, setIsVisible] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // 折叠状态
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set(['admin']));

  // ============== 初始化 ==============
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    
    if (!userData.role) {
      const adminCheck = ADMIN_EMAILS.includes(userData.email || '');
      userData.role = adminCheck ? 'admin' : 'user';
      localStorage.setItem('user', JSON.stringify(userData));
    }
    
    setUser(userData);
    setIsAdmin(ADMIN_EMAILS.includes(userData.email || ''));
    checkModerator(userData.email);
    checkSignInStatus(userData.id);
    setLoading(false);
    
    // 页面进入动画
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
  }, [router]);
  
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

  useEffect(() => {
    if (user?.id) {
      loadUserInfo();
      loadData();
      loadAvatar();
      loadFireCoins();
      loadUserStats();
    }
  }, [user]);

  // ============== 数据加载 ==============
  const loadUserInfo = async () => {
    if (!user?.id) return;
    try {
      const response = await fetch('/api/user/info', {
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await response.json();
      if (data.id) {
        // 更新本地用户信息
        const updatedUser = {
          ...user,
          username: data.username || data.nickname || user.username,
          nickname: data.nickname || data.username || user.nickname,
          bio: data.bio || '',
          avatar: data.avatar || null,
          experience: data.experience || user.experience || 0,
          fire_coins: data.fire_coins || user.fire_coins || 0,
          is_moderator: data.is_moderator || false,
          moderator_level: data.moderator_level || 0,
          moderator_permissions: data.moderator_permissions || [],
          moderator_badge: data.moderator_badge || null,
        };
        setUser(updatedUser);
        localStorage.setItem('user', JSON.stringify(updatedUser));
        
        // 如果有头像 URL，直接设置
        if (data.avatar) {
          setAvatarUrl(data.avatar);
        }
      }
    } catch (error) {
      console.error('加载用户信息失败:', error);
    }
  };

  const loadData = async () => {
    await Promise.all([
      loadUserPosts(),
      loadUserComments(),
      loadNotifications(),
      loadOauthApps(),
    ]);
  };

  const loadFireCoins = async () => {
    if (!user?.id) return;
    try {
      const response = await fetch('/api/user/fire-coins', {
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await response.json();
      if (data.success) setFireCoins(data.fireCoins || 0);
    } catch (error) {
      console.error('加载火币失败:', error);
    }
  };

  const loadOauthApps = async () => {
    if (!user?.id) return;
    try {
      const response = await fetch(`/api/user/oauth/apps?userId=${user.id}`);
      const data = await response.json();
      if (data.success) setOauthApps(data.apps || []);
    } catch (error) {
      console.error('加载授权应用失败:', error);
    }
  };

  const loadUserStats = async () => {
    if (!user?.id) return;
    try {
      // 计算活跃天数（从注册时间开始）
      const createdAt = user?.created_at ? new Date(user.created_at) : new Date();
      const now = new Date();
      const daysActive = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      
      setStats(prev => ({
        ...prev,
        daysActive: Math.max(1, daysActive),
      }));
    } catch (error) {
      console.error('加载用户统计失败:', error);
    }
  };

  const checkModerator = async (email: string) => {
    try {
      const response = await fetch(`/api/admin/check-moderator/${encodeURIComponent(email)}`);
      const data = await response.json();
      if (data.success) setIsModerator(data.isModerator);
    } catch (error) {
      console.error('检查审核员状态失败:', error);
    }
  };

  const checkSignInStatus = async (userId: number) => {
    try {
      const response = await fetch('/api/user/sign-in', {
        headers: { 'Authorization': `Bearer ${userId}` },
      });
      if (!response.ok) return;
      const data = await response.json();
      if (data.success) setHasSignedInToday(data.hasSignedInToday);
    } catch (error) {
      console.error('检查签到状态失败:', error);
    }
  };

  const loadUserPosts = async () => {
    if (!user?.id) return;
    try {
      const response = await fetch(`/api/user/posts/${user.id}`);
      const data = await response.json();
      if (data.success) {
        setPosts(data.posts || []);
        setStats(prev => ({ ...prev, posts: data.posts?.length || 0 }));
      }
    } catch (error) {
      console.error('加载帖子失败:', error);
    }
  };

  const loadUserComments = async () => {
    if (!user?.id) return;
    try {
      const response = await fetch(`/api/user/comments/${user.id}`);
      const data = await response.json();
      if (data.success) {
        setComments(data.comments || []);
        setStats(prev => ({ ...prev, comments: data.comments?.length || 0 }));
      }
    } catch (error) {
      console.error('加载评论失败:', error);
    }
  };

  const loadNotifications = async () => {
    if (!user?.id) return;
    try {
      const response = await fetch(`/api/user/notifications/${user.id}`);
      const data = await response.json();
      if (data.success) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.notifications?.filter((n: Notification) => !n.isRead).length || 0);
      }
    } catch (error) {
      console.error('加载通知失败:', error);
    }
  };

  const loadAvatar = async () => {
    if (!user?.id) return;
    try {
      const response = await fetch(`/api/user/avatar/${user.id}`);
      const data = await response.json();
      if (data.success && data.avatarUrl) {
        setAvatarUrl(data.avatarUrl);
      } else if (data.avatarUrl) {
        setAvatarUrl(data.avatarUrl);
      }
    } catch (error) {
      console.error('加载头像失败:', error);
    }
  };

  // ============== 操作函数 ==============
  const handleSignIn = async () => {
    if (signingIn || hasSignedInToday || !user) return;
    setSigningIn(true);
    try {
      const response = await fetch('/api/user/sign-in', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await response.json();
      if (data.success && data.experienceGained) {
        setSignInMessage(data.message);
        setHasSignedInToday(true);
        user.experience = data.currentExperience;
        setUser({ ...user });
        localStorage.setItem('user', JSON.stringify(user));
      } else {
        setSignInMessage(data.error || '今天已经签到过了');
      }
      setTimeout(() => setSignInMessage(null), 3000);
    } catch (error) {
      setSignInMessage('签到失败');
      setTimeout(() => setSignInMessage(null), 3000);
    } finally {
      setSigningIn(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      alert('只支持 JPG、PNG、GIF、WEBP 格式');
      return;
    }

    setUploadingAvatar(true);
    try {
      // 先上传文件到 /api/upload
      const formData = new FormData();
      formData.append('file', file);

      const uploadResponse = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const uploadData = await uploadResponse.json();

      if (uploadData.fileKey) {
        // 调用头像 API 保存 fileKey
        const avatarResponse = await fetch('/api/user/avatar', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${user.id}`,
          },
          body: JSON.stringify({ fileKey: uploadData.fileKey }),
        });
        const avatarData = await avatarResponse.json();
        if (avatarData.success && avatarData.avatarUrl) {
          setAvatarUrl(avatarData.avatarUrl);
          setShowAvatarUpload(false);
          // 更新本地用户信息
          const updatedUser = { ...user, avatar: avatarData.avatarKey };
          setUser(updatedUser);
          localStorage.setItem('user', JSON.stringify(updatedUser));
        } else {
          alert(avatarData.error || '保存头像失败');
        }
      } else {
        alert(uploadData.error || '上传失败');
      }
    } catch (error) {
      console.error('上传头像失败:', error);
      alert('上传失败');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const saveUsername = async () => {
    if (!newUsername.trim() || !user) return;
    if (newUsername.length < 2 || newUsername.length > 20) {
      setUsernameError('昵称长度应在2-20个字符之间');
      return;
    }
    try {
      const response = await fetch('/api/user/username', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.id}`,
        },
        body: JSON.stringify({ username: newUsername.trim() }),
      });
      const data = await response.json();
      if (data.success) {
        user.username = data.username;
        setUser({ ...user });
        localStorage.setItem('user', JSON.stringify(user));
        setIsEditingUsername(false);
        setNewUsername('');
        setUsernameError(null);
      } else {
        setUsernameError(data.error || '修改失败');
      }
    } catch (error) {
      setUsernameError('修改失败');
    }
  };

  const saveBio = async () => {
    if (!user) return;
    if (newBio.length > 200) {
      alert('个性签名不能超过200个字符');
      return;
    }
    try {
      const response = await fetch('/api/user/bio', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.id}`,
        },
        body: JSON.stringify({ bio: newBio }),
      });
      const data = await response.json();
      if (data.success) {
        user.bio = newBio;
        setUser({ ...user });
        localStorage.setItem('user', JSON.stringify(user));
        setIsEditingBio(false);
      } else {
        alert(data.error || '修改失败');
      }
    } catch (error) {
      alert('修改失败');
    }
  };

  const deletePost = async (postId: number) => {
    if (!user || !confirm('确定要删除这篇帖子吗？')) return;
    setDeletingId(postId);
    try {
      const params = new URLSearchParams();
      if (user?.id) params.append('userId', user.id.toString());
      if (user?.email) params.append('userEmail', user.email);
      
      const response = await fetch(`/api/posts/${postId}?${params.toString()}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await response.json();
      if (data.success) {
        setPosts(posts.filter(p => p.id !== postId));
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      alert('删除失败');
    } finally {
      setDeletingId(null);
    }
  };

  const markAllRead = async () => {
    if (!user) return;
    try {
      await fetch(`/api/user/notifications/${user.id}/read`, { method: 'POST' });
      setNotifications(notifications.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('标记已读失败:', error);
    }
  };

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupId)) {
        newSet.delete(groupId);
      } else {
        newSet.add(groupId);
      }
      return newSet;
    });
  };

  // 获取等级信息
  const levelInfo = getLevelByExperience(user?.experience || 0);
  const levelProgress = getLevelProgress(user?.experience || 0);
  const expToNext = getExperienceToNextLevel(user?.experience || 0);

  // ============== 菜单配置 ==============
  const getMenuGroups = (): MenuGroup[] => {
    const groups: MenuGroup[] = [
      // 内容管理
      {
        id: 'content',
        title: '内容管理',
        items: [
          {
            id: 'posts',
            label: '我的帖子',
            icon: <FileTextIcon size={20} />,
            badge: posts.length,
            onClick: () => setCurrentView('posts'),
          },
          {
            id: 'comments',
            label: '我的评论',
            icon: <MessageCircleIcon size={20} />,
            badge: comments.length,
            onClick: () => setCurrentView('comments'),
          },
          {
            id: 'notifications',
            label: '消息通知',
            icon: <BellIcon size={20} />,
            badge: unreadCount > 0 ? unreadCount : undefined,
            onClick: () => {
              setCurrentView('notifications');
              markAllRead();
            },
          },
        ],
      },
      // 资产中心
      {
        id: 'assets',
        title: '资产中心',
        items: [
          {
            id: 'firecoins',
            label: '火币',
            description: `余额: ${fireCoins}`,
            icon: <CoinIcon size={20} />,
            path: '/fire-coins',
          },
          {
            id: 'redeem-code',
            label: '兑换码',
            description: '兑换火币、主题等',
            icon: <GiftIcon size={20} />,
            path: '/redeem',
            highlight: true,
          },
          {
            id: 'watch-ad',
            label: '看广告领火币',
            icon: <PlayIcon size={20} />,
            path: '/watch-ad',
            highlight: true,
          },
          {
            id: 'share-codes',
            label: '分享口令',
            description: '收付款、分享帖子/公告',
            icon: <ShareIcon size={20} />,
            path: '/share-codes',
          },
          {
            id: 'my-mail',
            label: '我的邮件',
            description: '查看系统邮件和奖励',
            icon: <MailIcon size={20} />,
            path: '/mail',
          },
        ],
      },
      // 更多服务
      {
        id: 'services',
        title: '更多服务',
        items: [
          {
            id: 'creation-center',
            label: '创作中心',
            description: '小说、插件等创作工具',
            icon: <FileTextIcon size={20} />,
            path: '/creation-center',
            highlight: true,
          },
          {
            id: 'entertainment-center',
            label: '娱乐中心',
            description: '排行榜、商店、赚取火币',
            icon: <FlameIcon size={20} />,
            path: '/entertainment-center',
          },
          {
            id: 'mc-tasks',
            label: 'MC 联动任务',
            description: '绑定游戏账号、完成MC任务',
            icon: <GamepadIcon size={20} />,
            path: '/mc-tasks',
            highlight: true,
          },
          {
            id: 'video-accounts',
            label: '短视频账号绑定',
            description: '绑定B站、抖音等短视频平台',
            icon: <PlayIcon size={20} />,
            path: '/video-accounts',
            highlight: true,
          },
          {
            id: 'aegis-punishments',
            label: '处罚状态',
            description: '查看功能限制与到期倒计时',
            icon: <GavelIcon size={20} />,
            path: '/my-punishments',
            highlight: false,
          },
          {
            id: 'minecraft',
            label: 'MC 网页版',
            description: '网页版 Minecraft，支持多人联机',
            icon: <GamepadIcon size={20} />,
            path: '/minecraft',
            highlight: true,
          },
          {
            id: 'checkin-codes',
            label: '签到激活码',
            description: '每日签到领取激活码，解锁 App 功能',
            icon: <GiftIcon size={20} />,
            path: '/checkin-codes',
            highlight: true,
          },
          {
            id: 'share-codes',
            label: '分享口令',
            description: '收付款、分享帖子和公告',
            icon: <ShareIcon size={20} />,
            path: '/share-codes',
            highlight: true,
          },
          {
            id: 'mail-inbox',
            label: '我的邮件',
            description: '查看系统邮件和奖励',
            icon: <MailIcon size={20} />,
            path: '/mail',
            highlight: true,
          },
        ],
      },
    ];

    // 管理功能（仅管理员可见）
    if (isAdmin) {
      groups.push({
        id: 'admin',
        title: '管理功能',
        collapsible: true,
        defaultCollapsed: true,
        items: [
          {
            id: 'aegis-admin',
            label: 'AEGIS · 安全系统管理',
            description: '风险监控与防护',
            icon: <ShieldIcon size={20} />,
            path: '/admin/aegis',
          },
          {
            id: 'channel-pro-admin',
            label: '频道PRO管理',
            description: '认证、封禁、月费管理',
            icon: <ShieldIcon size={20} />,
            path: '/admin/channel-pro',
          },
          {
            id: 'novel-audit',
            label: '小说审核',
            description: '审核待上架小说',
            icon: <BookOpenIcon size={20} />,
            path: '/admin/novels/audit',
          },
          {
            id: 'plugin-review',
            label: '插件审核',
            description: '审核待上架插件',
            icon: <Puzzle size={20} />,
            path: '/admin/plugins/review',
          },
          {
            id: 'forum-manage',
            label: '论坛管理',
            icon: <ShieldIcon size={20} />,
            path: '/admin/forum',
          },
          {
            id: 'moderators',
            label: '审核员管理',
            icon: <UsersIcon size={20} />,
            path: '/admin/moderators',
          },
          {
            id: 'banners',
            label: '横幅管理',
            icon: <StarIcon size={20} />,
            path: '/admin/banners',
          },
          {
            id: 'ads',
            label: '广告管理',
            icon: <AdIcon size={20} />,
            path: '/admin/ads',
          },
          {
            id: 'video-ads',
            label: '视频广告配置',
            icon: <PlayIcon size={20} />,
            path: '/admin/video-ads',
          },
          {
            id: 'announcements',
            label: '公告管理',
            description: '创建和管理社区公告',
            icon: <MegaphoneIcon size={20} />,
            path: '/admin/announcements/new',
          },
          {
            id: 'mail-system',
            label: '邮件系统',
            description: '群发邮件、奖励发放',
            icon: <SendIcon size={20} />,
            path: '/admin/mail',
          },
          {
            id: 'guide-pages',
            label: '引导页管理',
            description: '创建免登录分享页面，新人引导',
            icon: <FileTextIcon size={20} />,
            path: '/admin/guide-pages',
          },
          {
            id: 'redeem-codes',
            label: '兑换码管理',
            description: '创建和管理兑换码',
            icon: <GiftIcon size={20} />,
            path: '/admin/redeem-codes',
          },
          {
            id: 'sw-resources',
            label: '软件资源管理',
            description: '字体/贴纸/转场分发',
            icon: <FolderIcon size={20} />,
            path: '/admin/sw-resources',
          },
        ],
      });
    }

    // 审核功能（审核员和管理员可见）
    if (isModerator || isAdmin) {
      groups.push({
        id: 'moderator',
        title: '审核功能',
        items: [
          {
            id: 'moderate-posts',
            label: '审核帖子',
            icon: <ShieldIcon size={20} />,
            path: '/moderate/posts',
          },
        ],
      });
    }

    // 设置入口
    groups.push({
      id: 'settings',
      title: '系统',
      items: [
        {
          id: 'settings-page',
          label: '设置',
          description: '账号安全、偏好设置等',
          icon: <SettingsIcon size={20} />,
          path: '/settings',
        },
      ],
    });

    return groups;
  };

  // ============== 渲染函数 ==============
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  // 主菜单视图 - iQOO社区风格
  const renderMenu = () => (
    <div 
      ref={pageRef}
      className="min-h-screen bg-[#0f1117] pb-20 lg:pb-6"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateX(0) scale(1)' : 'translateX(30px) scale(0.98)',
        filter: isVisible ? 'blur(0)' : 'blur(8px)',
        transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* 用户信息头部 - iQOO社区风格 */}
      <div 
        className="lg-soft border-b border-[rgba(255,255,255,0.05)]"
        style={{
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(-20px)',
          filter: isVisible ? 'blur(0)' : 'blur(4px)',
          transition: 'all 0.45s cubic-bezier(0.16, 1, 0.3, 1) 0.1s',
        }}
      >
        {/* 顶部工具栏 */}
        <div className="flex items-center justify-between px-4 py-2">
          <button
            onClick={() => router.push('/settings')}
            className="p-2 text-[#6b7280] hover:text-[#9ca3af] active:scale-90 transition-all"
          >
            <SettingsIcon size={20} />
          </button>
          <span className="text-xs text-[#6b7280]">UID: {user?.id}</span>
        </div>

        {/* 用户信息卡片 */}
        <div className="px-5 pb-5">
          {/* 头像和基本信息 */}
          <div className="flex items-start gap-4">
            {/* 头像 */}
            <div className="relative">
              <button
                onClick={() => setShowAvatarUpload(true)}
                className="w-16 h-16 rounded-2xl bg-[#23272f] overflow-hidden flex items-center justify-center group ring-2 ring-gray-100"
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="头像" className="w-full h-full object-cover" />
                ) : (
                  <UserIcon size={28} className="text-[#6b7280]" />
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <EditIcon size={18} className="text-white" />
                </div>
              </button>
            </div>

            {/* 用户名和等级 */}
            <div className="flex-1 min-w-0">
              {isEditingUsername ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => {
                      setNewUsername(e.target.value);
                      setUsernameError(null);
                    }}
                    className="flex-1 px-3 py-1.5 lg-input rounded-lg text-sm focus:outline-none focus:border-gray-400"
                    maxLength={20}
                    autoFocus
                  />
                  <button onClick={saveUsername} className="p-1.5 bg-gray-900 text-white rounded-lg">
                    <CheckIcon size={16} />
                  </button>
                  <button onClick={() => { setIsEditingUsername(false); setUsernameError(null); }} className="p-1.5 bg-[#23272f] text-[#9ca3af] rounded-lg">
                    <XIcon size={16} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-semibold text-[#f9fafb]">
                    {user?.username || user?.email?.split('@')[0] || '用户'}
                  </h1>
                  <button
                    onClick={() => {
                      setNewUsername(user?.username || user?.email?.split('@')[0] || '');
                      setIsEditingUsername(true);
                    }}
                    className="p-1 text-[#6b7280] hover:text-[#9ca3af]"
                  >
                    <EditIcon size={14} />
                  </button>
                </div>
              )}
              {usernameError && <p className="text-xs text-red-500 mt-1">{usernameError}</p>}
              
              <div className="flex items-center gap-2 mt-1">
                <LevelBadge points={user?.experience || 0} size="small" />
              </div>

              {/* 个性签名 */}
              {isEditingBio ? (
                <div className="mt-2">
                  <textarea
                    value={newBio}
                    onChange={(e) => setNewBio(e.target.value)}
                    className="w-full px-3 py-2 lg-input rounded-lg text-sm resize-none focus:outline-none focus:border-gray-400"
                    rows={2}
                    maxLength={200}
                    placeholder="写点什么介绍自己吧..."
                    autoFocus
                  />
                  <div className="flex justify-end gap-2 mt-2">
                    <button
                      onClick={() => setIsEditingBio(false)}
                      className="px-3 py-1 text-xs text-[#9ca3af] hover:text-[#e5e7eb]"
                    >
                      取消
                    </button>
                    <button
                      onClick={saveBio}
                      className="px-3 py-1 text-xs bg-gray-900 text-white rounded-md"
                    >
                      保存
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2 mt-2">
                  <p className="text-sm text-[#9ca3af] flex-1">
                    {user?.bio || '点击编辑个性签名'}
                  </p>
                  <button
                    onClick={() => {
                      setNewBio(user?.bio || '');
                      setIsEditingBio(true);
                    }}
                    className="p-1 text-[#6b7280] hover:text-[#9ca3af] flex-shrink-0"
                  >
                    <EditIcon size={12} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 成长空间 - 深色主题风格 */}
          <div className="mt-5 p-4 lg-card rounded-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center">
                  <AwardIcon size={16} className="text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#f9fafb]">成长空间</h3>
                  <p className="text-xs text-[#6b7280]">已在社区玩耍 {stats.daysActive} 天</p>
                </div>
              </div>
              <button 
                onClick={() => router.push('/rank')}
                className="text-xs text-[#6b7280] hover:text-[#9ca3af] flex items-center gap-0.5"
              >
                更多 <ChevronRightIcon size={14} />
              </button>
            </div>
            
            {/* 等级进度条 */}
            <div className="mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-[#9ca3af]">当前等级</span>
                  <span className="px-2 py-0.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-bold rounded-full">
                    LV.{levelInfo.level}
                  </span>
                </div>
                <span className="text-xs text-[#6b7280]">
                  {user?.experience || 0} / {levelInfo.maxExperience} 经验
                </span>
              </div>
              
              {/* 进度条 */}
              <div className="relative h-2 bg-[#2d323c] rounded-full overflow-hidden">
                <div 
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-orange-400 to-amber-400 rounded-full transition-all duration-500"
                  style={{ width: `${levelProgress}%` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
                </div>
              </div>
              
              <div className="flex items-center justify-between mt-1">
                <span className="text-[10px] text-[#6b7280]">距离下一级还需 {expToNext} 经验</span>
                <span className="text-[10px] text-orange-500 font-medium">LV.{levelInfo.level + 1}</span>
              </div>
            </div>
            
            {/* 签到按钮 */}
            <button
              onClick={handleSignIn}
              disabled={signingIn || hasSignedInToday}
              className={`
                w-full py-2.5 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2
                ${hasSignedInToday
                  ? 'bg-[#23272f] text-[#6b7280] cursor-not-allowed'
                  : 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:from-orange-600 hover:to-amber-600 active:scale-[0.98] shadow-sm'
                }
              `}
            >
              {signingIn ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  签到中...
                </>
              ) : hasSignedInToday ? (
                <>
                  <CheckIcon size={16} />
                  今日已签到
                </>
              ) : (
                <>
                  <CalendarIcon size={16} />
                  每日签到 +5经验
                </>
              )}
            </button>

            {signInMessage && (
              <p className="text-xs text-center text-green-500 mt-2 animate-pulse">{signInMessage}</p>
            )}
          </div>
        </div>

        {/* 统计数据 - iQOO社区风格 */}
        <div className="flex border-t border-[#23272f]">
          {[
            { label: '帖子', value: posts.length },
            { label: '评论', value: comments.length },
            { label: '经验', value: user?.experience || 0 },
            { label: '火币', value: fireCoins },
          ].map((stat, index) => (
            <button
              key={stat.label}
              className={`flex-1 py-3.5 text-center hover:bg-[#0f1117] active:bg-[#23272f] transition-colors ${index > 0 ? 'border-l border-[#23272f]' : ''}`}
              onClick={() => {
                if (stat.label === '火币') router.push('/fire-coins');
              }}
            >
              <div className="text-lg font-bold text-[#f9fafb]">{stat.value}</div>
              <div className="text-xs text-[#6b7280] mt-0.5">{stat.label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 广告位 */}
      <div className="px-4 py-3">
        <AdBanner slotId="profile_top" type="banner" className="rounded-xl overflow-hidden" />
      </div>

      {/* 已授权应用 */}
      {oauthApps.length > 0 && (
        <div className="px-4 pb-2">
          <DisplayRenderer apps={oauthApps} layout="full" />
        </div>
      )}

      {/* 菜单列表 */}
      <div 
        ref={scrollRef}
        className="px-4 py-4 space-y-3"
        style={{
          filter: isScrolling ? 'blur(0.5px)' : 'blur(0)',
          transition: 'filter 0.15s ease-out',
        }}
      >
        {getMenuGroups().map((group, groupIndex) => {
          const isCollapsed = collapsedGroups.has(group.id);
          
          return (
            <div 
              key={group.id} 
              className="lg-card rounded-2xl overflow-hidden"
              style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
                filter: isVisible ? 'blur(0)' : 'blur(4px)',
                transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                transitionDelay: `${0.2 + groupIndex * 0.08}s`,
              }}
            >
              {/* 分组标题 */}
              {group.title && (
                <button
                  onClick={() => group.collapsible && toggleGroup(group.id)}
                  className={`
                    w-full px-4 py-3 flex items-center justify-between
                    ${group.collapsible ? 'hover:bg-[#0f1117] active:scale-[0.99]' : ''}
                    transition-all duration-200
                  `}
                >
                  <span className="text-xs font-medium text-[#6b7280] uppercase tracking-wider">
                    {group.title}
                  </span>
                  <ChevronDownIcon 
                    size={16} 
                    className={`text-[#6b7280] transition-transform duration-300 ${isCollapsed ? '' : 'rotate-180'}`}
                  />
                </button>
              )}

              {/* 菜单项 */}
              {(!group.collapsible || !isCollapsed) && (
                <div className="divide-y divide-[#23272f]">
                  {group.items.map((item, itemIndex) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (item.onClick) item.onClick();
                        else if (item.path) router.push(item.path);
                      }}
                      className={`
                        w-full px-4 py-3.5 flex items-center justify-between
                        hover:bg-[#0f1117] active:scale-[0.99] transition-all duration-200
                        ${item.highlight ? 'bg-orange-500/10 hover:bg-orange-500/15' : ''}
                      `}
                      style={{
                        opacity: isVisible ? 1 : 0,
                        transform: isVisible ? 'translateX(0)' : 'translateX(-10px)',
                        transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                        transitionDelay: `${0.25 + groupIndex * 0.08 + itemIndex * 0.03}s`,
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform duration-200 hover:scale-105
                          ${item.highlight ? 'bg-orange-500 text-white' : 'bg-[#23272f] text-[#9ca3af]'}`}
                        >
                          {item.icon}
                        </div>
                        <div className="text-left">
                          <div className="text-sm font-medium text-[#f9fafb]">{item.label}</div>
                          {item.description && (
                            <div className="text-xs text-[#6b7280] mt-0.5">{item.description}</div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.badge !== undefined && item.badge !== 0 && (
                          <span className="px-2 py-0.5 bg-gray-900 text-white text-xs rounded-full min-w-[20px] text-center">
                            {item.badge}
                          </span>
                        )}
                        <ChevronRightIcon size={16} className="text-[#6b7280]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 头像上传弹窗 */}
      {showAvatarUpload && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" 
          onClick={() => setShowAvatarUpload(false)}
          style={{ animation: 'fadeIn 0.2s ease-out' }}
        >
          <div 
            className="lg-modal w-80 mx-4 overflow-hidden" 
            onClick={e => e.stopPropagation()}
            style={{ animation: 'modalZoomIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}
          >
            <div className="p-4 border-b border-[#23272f]">
              <h3 className="text-base font-semibold text-center">更换头像</h3>
            </div>
            <div className="p-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="w-full py-3 bg-gray-900 text-white rounded-xl font-medium disabled:opacity-50
                  hover:bg-gray-800 active:scale-[0.98] transition-all duration-200"
              >
                {uploadingAvatar ? '上传中...' : '选择图片'}
              </button>
              <button
                onClick={() => setShowAvatarUpload(false)}
                className="w-full py-3 mt-2 text-[#9ca3af] text-sm hover:text-[#e5e7eb] transition-colors"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // 帖子列表视图
  const renderPostsView = () => (
    <div 
      className="min-h-screen bg-[#0f1117] pb-20 lg:pb-6"
      style={{ animation: 'slideInFromRight 0.4s cubic-bezier(0.16, 1, 0.3, 1)' }}
    >
      <div className="sticky top-0 z-10 lg-topbar">
        <div className="flex items-center px-4 h-12">
          <button 
            onClick={() => setCurrentView('menu')} 
            className="p-2 -ml-2 text-[#9ca3af] hover:text-[#f9fafb] active:scale-90 transition-all duration-150"
          >
            <ChevronRightIcon size={20} className="rotate-180" />
          </button>
          <h1 className="ml-2 text-base font-semibold">我的帖子</h1>
        </div>
      </div>
      <div className="p-4 space-y-3">
        {posts.length === 0 ? (
          <div 
            className="text-center py-12 lg-card rounded-2xl"
            style={{ animation: 'scaleIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) 0.1s forwards', opacity: 0 }}
          >
            <FileTextIcon size={40} className="mx-auto text-gray-200 mb-3" />
            <p className="text-[#9ca3af]">还没有发布帖子</p>
            <button
              onClick={() => router.push('/publish')}
              className="mt-3 px-4 py-2 bg-gray-900 text-white text-sm rounded-lg
                hover:bg-gray-800 active:scale-95 transition-all duration-200"
            >
              发布第一篇
            </button>
          </div>
        ) : (
          posts.map((post, index) => (
            <div 
              key={post.id} 
              className="lg-card lg-hover rounded-xl p-4"
              style={{
                opacity: 0,
                animation: `listItemEnter 0.4s cubic-bezier(0.16, 1, 0.3, 1) ${0.1 + index * 0.05}s forwards`,
              }}
            >
              <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0 cursor-pointer" onClick={() => router.push(`/posts/${post.id}`)}>
                  <p className="text-xs text-[#6b7280] mb-1">{post.category}</p>
                  <h3 className="text-sm font-medium text-[#f9fafb] truncate">{post.title}</h3>
                  <p className="text-xs text-[#6b7280] mt-1">{formatTime(post.createdAt)}</p>
                </div>
                <button
                  onClick={() => deletePost(post.id)}
                  disabled={deletingId === post.id}
                  className="p-2 text-[#6b7280] hover:text-red-500 active:scale-90 transition-all duration-150"
                >
                  {deletingId === post.id ? (
                    <div className="w-4 h-4 border-2 border-[#2d323c] border-t-red-500 rounded-full animate-spin" />
                  ) : (
                    <TrashIcon size={16} />
                  )}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  // 评论列表视图
  const renderCommentsView = () => (
    <div 
      className="min-h-screen bg-[#0f1117] pb-20 lg:pb-6"
      style={{ animation: 'slideInFromRight 0.4s cubic-bezier(0.16, 1, 0.3, 1)' }}
    >
      <div className="sticky top-0 z-10 lg-topbar">
        <div className="flex items-center px-4 h-12">
          <button 
            onClick={() => setCurrentView('menu')} 
            className="p-2 -ml-2 text-[#9ca3af] hover:text-[#f9fafb] active:scale-90 transition-all duration-150"
          >
            <ChevronRightIcon size={20} className="rotate-180" />
          </button>
          <h1 className="ml-2 text-base font-semibold">我的评论</h1>
        </div>
      </div>
      <div className="p-4 space-y-3">
        {comments.length === 0 ? (
          <div 
            className="text-center py-12 lg-card rounded-2xl"
            style={{ animation: 'scaleIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) 0.1s forwards', opacity: 0 }}
          >
            <MessageCircleIcon size={40} className="mx-auto text-gray-200 mb-3" />
            <p className="text-[#9ca3af]">还没有发表评论</p>
          </div>
        ) : (
          comments.map((comment, index) => (
            <div
              key={comment.id}
              onClick={() => router.push(`/posts/${comment.post_id}`)}
              className="lg-card lg-hover rounded-xl p-4 cursor-pointer"
              style={{
                opacity: 0,
                animation: `listItemEnter 0.4s cubic-bezier(0.16, 1, 0.3, 1) ${0.1 + index * 0.05}s forwards`,
              }}
            >
              <p className="text-xs text-[#6b7280] mb-1">回复: {comment.post_title}</p>
              <p className="text-sm text-[#e5e7eb] line-clamp-2">{comment.content}</p>
              <p className="text-xs text-[#6b7280] mt-2">{formatTime(comment.createdAt)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );

  // 通知列表视图
  const renderNotificationsView = () => (
    <div 
      className="min-h-screen bg-[#0f1117] pb-20 lg:pb-6"
      style={{ animation: 'slideInFromRight 0.4s cubic-bezier(0.16, 1, 0.3, 1)' }}
    >
      <div className="sticky top-0 z-10 lg-topbar">
        <div className="flex items-center px-4 h-12">
          <button 
            onClick={() => setCurrentView('menu')} 
            className="p-2 -ml-2 text-[#9ca3af] hover:text-[#f9fafb] active:scale-90 transition-all duration-150"
          >
            <ChevronRightIcon size={20} className="rotate-180" />
          </button>
          <h1 className="ml-2 text-base font-semibold">消息通知</h1>
        </div>
      </div>
      <div className="p-4 space-y-3">
        {notifications.length === 0 ? (
          <div 
            className="text-center py-12 lg-card rounded-2xl"
            style={{ animation: 'scaleIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) 0.1s forwards', opacity: 0 }}
          >
            <BellIcon size={40} className="mx-auto text-gray-200 mb-3" />
            <p className="text-[#9ca3af]">暂无消息</p>
          </div>
        ) : (
          notifications.map((notification, index) => (
            <div
              key={notification.id}
              onClick={() => router.push(`/posts/${notification.post_id}`)}
              className={`lg-card rounded-xl border border-[rgba(255,255,255,0.07)] p-4 cursor-pointer hover:border-[#2d323c] hover:shadow-md transition-all duration-300 ${
                notification.isRead ? 'border-[#23272f]' : 'border-orange-500/25 bg-orange-500/10/50'
              }`}
              style={{
                opacity: 0,
                animation: `listItemEnter 0.4s cubic-bezier(0.16, 1, 0.3, 1) ${0.1 + index * 0.05}s forwards`,
              }}
            >
              <p className="text-sm text-[#e5e7eb]">{notification.content}</p>
              <p className="text-xs text-[#6b7280] mt-2">{formatTime(notification.createdAt)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );

  // ============== 主渲染 ==============
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="个人中心" showRightPanel={false}>
      {isDesktop && currentView === 'menu' ? (
        <DesktopProfile
          user={user}
          stats={stats}
          fireCoins={fireCoins}
          hasSignedInToday={hasSignedInToday}
          onSignIn={handleSignIn}
          onNavigate={(path) => {
            if (path.includes('?view=')) {
              const view = path.split('?view=')[1] as ViewType;
              setCurrentView(view);
            } else {
              router.push(path);
            }
          }}
          onLogout={() => {
            if (confirm('确定要退出登录吗？')) {
              localStorage.removeItem('user');
              router.push('/home');
            }
          }}
          isModerator={isModerator}
          isAdmin={isAdmin}
          oauthApps={oauthApps}
        />
      ) : (
        <>
          {currentView === 'menu' && renderMenu()}
          {currentView === 'posts' && renderPostsView()}
          {currentView === 'comments' && renderCommentsView()}
          {currentView === 'notifications' && renderNotificationsView()}
        </>
      )}
      {!isDesktop && <BottomNavigation activeTab="profile" />}
    </ResponsiveLayout>
  );
}
