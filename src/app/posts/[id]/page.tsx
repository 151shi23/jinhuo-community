'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { 
  ChevronLeftIcon,
  HeartIcon,
  MessageCircleIcon,
  ShareIcon,
  StarIcon,
  PinIcon,
  UsersIcon,
  RefreshIcon,
  CopyIcon,
  CheckIcon,
  XIcon,
  EditIcon,
  ArrowRightIcon,
  FlameIcon,
  HashIcon,
  AtSignIcon,
  MapPinIcon,
  VideoIcon,
  BarChartIcon,
} from '@/components/icons';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import LevelBadge from '@/components/level-badge';
import UserAvatar from '@/components/user-avatar';
import DisplayRenderer, { DisplayData } from '@/components/oauth/DisplayRenderer';
import GenericLink from '@/components/generic-link';
import { CloudLinkList } from '@/components/cloud-link-card';
import PostViews from '@/components/PostViews';
import type { GenericLink as GenericLinkType } from '@/lib/link-parser';
import { parseGenericLinks } from '@/lib/link-parser';
import { parseCloudLinksFromText } from '@/lib/cloud-link-parser';
import type { ParsedCloudLink } from '@/lib/cloud-link-parser';
import AdBanner from '@/components/AdBanner';
import TextAnimate from '@/components/ui/text-animate';
import Watermark from '@/components/ui/watermark';
import ContentAnimate from '@/components/ui/content-animate';
import { VideoAccountCard, VideoAccountBadges } from '@/components/video-account-badges';
import usePretextMeasurement from '@/hooks/use-pretext';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopPostDetail from '@/components/desktop/DesktopPostDetail';
import { useIsDesktop } from '@/hooks/use-device';
import AIActionButton from '@/components/ai/AIActionButton';
import AIImageGenButton from '@/components/ai/AIImageGenButton';


const LoadingSpinner = ({ size = 20 }: { size?: number }) => (
  <div 
    className="border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin"
    style={{ width: size, height: size }}
  />
);

// 额外图标已从统一图标库导入

interface Comment {
  id: number;
  userId: number;
  author: string;
  authorUsername?: string;
  authorEmail: string;
  experience: number;
  content: string;
  createdAt: string;
  likes: number;
  isMascot?: boolean;
  isAdmin?: boolean;
  isTechSupport?: boolean;
}

interface Post {
  id: number;
  userId: number;
  title: string;
  content: string;
  author: string;
  authorUsername?: string;
  authorEmail: string;
  experience: number;
  category: string;
  createdAt: string;
  likes: number;
  comments: Comment[];
  image?: string;
  images?: any[];
  isMascot?: boolean;
  isAdmin?: boolean;
  isTechSupport?: boolean;
  isFeatured?: boolean;
  isPinned?: boolean;
  channelId?: number;
  channelName?: string;
  linkRecognition?: boolean;
  customConfig?: string | null;
  aiSummary?: string | null;
  // 新增字段
  location?: string;
  latitude?: number;
  longitude?: number;
  topics?: { id: number; name: string }[];
  video?: { videoKey: string; duration: number; videoUrl?: string } | null;
  poll?: { 
    id: number; 
    question: string; 
    options: { id: number; text: string; votes: number }[];
  } | null;
  mentions?: { id: number; username: string }[];
}

export default function PostDetailPage() {
  const router = useRouter();
  const params = useParams();
  const postId = params.id as string;
  const isDesktop = useIsDesktop();

  const formatTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diff = now.getTime() - date.getTime();
      const minutes = Math.floor(diff / 60000);
      if (minutes < 1) return '刚刚';
      if (minutes < 60) return `${minutes}分钟前`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours}小时前`;
      const days = Math.floor(hours / 24);
      if (days < 30) return `${days}天前`;
      return date.toLocaleDateString('zh-CN');
    } catch {
      return dateStr;
    }
  };
  
  // Pretext Beta 功能
  const pretextMeasurement = usePretextMeasurement();
  
  const [user, setUser] = useState<any>(null);
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [experienceMessage, setExperienceMessage] = useState<string | null>(null);
  const [genericLinks, setGenericLinks] = useState<GenericLinkType[]>([]);
  const [cloudLinks, setCloudLinks] = useState<ParsedCloudLink[]>([]);
  const [showTipModal, setShowTipModal] = useState(false);
  const [tipAmount, setTipAmount] = useState('');
  const [tipMessage, setTipMessage] = useState('');
  const [isTipping, setIsTipping] = useState(false);
  const [showTipList, setShowTipList] = useState(false);
  const [tips, setTips] = useState<any[]>([]);
  const [totalTipAmount, setTotalTipAmount] = useState(0);
  const [showPaywallModal, setShowPaywallModal] = useState(false);
  const [pendingPaywall, setPendingPaywall] = useState<any>(null);
  const [userFireCoins, setUserFireCoins] = useState(0);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isMutual, setIsMutual] = useState(false);
  const [isFollowedByTarget, setIsFollowedByTarget] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);
  const [showAiSummary, setShowAiSummary] = useState(false);
  const [authorOauthApps, setAuthorOauthApps] = useState<Array<{
    appName: string;
    appUrl: string;
    description: string;
    iconUrl?: string;
    displayData?: DisplayData | null;
    boundAt: string;
  }>>([]);

  const [isBookmarked, setIsBookmarked] = useState(false);
  const [adjacentPosts, setAdjacentPosts] = useState<{ prev?: { id: number; title: string }; next?: { id: number; title: string } }>({});

  // 页面入场动画状态
  const [isPageVisible, setIsPageVisible] = useState(false);

  useEffect(() => {
    // 页面入场动画
    requestAnimationFrame(() => {
      setIsPageVisible(true);
    });
  }, []);

  useEffect(() => {
    const loadPost = async () => {
      try {
        const response = await fetch(`/api/posts/${postId}`);
        const data = await response.json();
        if (data.success) {
          setPost(data.post);
          // 加载作者授权应用
          if (data.post.userId) {
            fetch(`/api/user/oauth/apps?userId=${data.post.userId}`)
              .then(res => res.json())
              .then(appData => {
                if (appData.success) setAuthorOauthApps(appData.apps || []);
              })
              .catch(() => {});
          }
          if (data.post.aiSummary) {
            setAiSummary(data.post.aiSummary);
            setShowAiSummary(true);
          }
          const cLinks = parseCloudLinksFromText(data.post.content || '');
          const cloudUrls = cLinks.map(link => link.url);
          const gLinks = parseGenericLinks(data.post.content || '', cloudUrls);
          const linkSettings = data.post.linkSettings || {};
          const filteredCloudLinks = cLinks.filter(link => {
            const setting = linkSettings[link.url];
            return setting === undefined || setting === true;
          });
          const filteredGenericLinks = gLinks.filter(link => {
            const setting = linkSettings[link.url];
            return setting === undefined || setting === true;
          });
          setCloudLinks(filteredCloudLinks);
          setGenericLinks(filteredGenericLinks);
        } else {
          alert(data.error || '加载帖子失败');
        }
      } catch (error) {
        console.error('加载帖子失败:', error);
      } finally {
        setLoading(false);
      }
    };

    const loadAdjacentPosts = async () => {
      try {
        const response = await fetch(`/api/posts/${postId}/adjacent`);
        const data = await response.json();
        if (data.success) setAdjacentPosts(data);
      } catch (e) { /* ignore */ }
    };

    const loadBookmarked = () => {
      const saved = localStorage.getItem('bookmarkedPosts');
      if (saved) {
        const ids = new Set(JSON.parse(saved));
        setIsBookmarked(ids.has(parseInt(postId)));
      }
    };

    const loadLikedPosts = async (userId: number) => {
      try {
        const dbResponse = await fetch('/api/posts/liked', {
          headers: { 'Authorization': `Bearer ${userId}` },
        });
        const dbData = await dbResponse.json();
        if (dbData.success) {
          const likedIds = new Set(dbData.posts.map((p: any) => p.id));
          setIsLiked(likedIds.has(parseInt(postId)));
        }
      } catch (error) {
        console.error('加载已点赞帖子失败:', error);
      }
    };

    // 记录帖子已读
    const recordPostView = async (userId: number) => {
      try {
        await fetch('/api/post-views', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postId, userId })
        });
      } catch (error) {
        console.error('记录已读失败:', error);
      }
    };

    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userData = JSON.parse(userStr);
      setUser(userData);
      fetchDailyExperience(userData);
      setTimeout(() => loadLikedPosts(userData.id), 100);
      setTimeout(() => recordPostView(userData.id), 500);
    }
    loadPost();
    loadAdjacentPosts();
    loadBookmarked();
  }, [postId, router]);

  useEffect(() => {
    if (post && user && post.userId !== user.id) {
      loadFollowInfo();
    }
  }, [post, user]);

  const loadFollowInfo = async () => {
    if (!post || !user) return;
    try {
      const response = await fetch(`/api/users/${post.userId}/follow?currentUserId=${user.id}`);
      const data = await response.json();
      if (data.success) {
        setIsFollowing(data.isFollowing);
        setIsMutual(data.isMutual);
        setIsFollowedByTarget(data.isFollowedByTarget);
      }
    } catch (error) {
      console.error('加载关注信息失败:', error);
    }
  };

  const handleBookmark = () => {
    const saved = localStorage.getItem('bookmarkedPosts');
    let ids: number[] = saved ? JSON.parse(saved) : [];
    const pid = parseInt(postId);
    if (isBookmarked) {
      ids = ids.filter((id) => id !== pid);
      setIsBookmarked(false);
    } else {
      if (!ids.includes(pid)) ids.push(pid);
      setIsBookmarked(true);
    }
    localStorage.setItem('bookmarkedPosts', JSON.stringify(ids));
  };

  const handleReplyToComment = async (commentId: number, content: string) => {
    if (!user) { localStorage.removeItem('guest_mode'); router.push('/login'); return; }
    try {
      const response = await fetch(`/api/posts/${postId}/comments/${commentId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, content }),
      });
      const data = await response.json();
      if (data.success) {
        // 刷新帖子数据以显示新回复
        const postResponse = await fetch(`/api/posts/${postId}`);
        const postData = await postResponse.json();
        if (postData.success) setPost(postData.post);
      }
    } catch (error) {
      console.error('回复失败:', error);
    }
  };

  const handleFollow = async () => {
    if (!user || !post) { if (!user) { localStorage.removeItem('guest_mode'); router.push('/login'); } return; }
    setFollowLoading(true);
    try {
      if (isFollowing) {
        const response = await fetch(`/api/users/${post.userId}/follow?userId=${user.id}`, { method: 'DELETE' });
        const data = await response.json();
        if (data.success) {
          setIsFollowing(false);
          setIsMutual(false);
        } else {
          alert(data.error || '取消关注失败');
        }
      } else {
        const response = await fetch(`/api/users/${post.userId}/follow`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id }),
        });
        const data = await response.json();
        if (data.success) {
          const wasFollowedByTarget = isFollowedByTarget;
          setIsFollowing(true);
          setIsMutual(data.isMutual);
          if (wasFollowedByTarget || data.isMutual) {
            setTimeout(() => alert(`🎉 已与 ${post.authorUsername || post.author?.split('@')[0] || '作者'} 互相关注！`), 100);
          }
        } else {
          alert(data.error || '关注失败');
        }
      }
    } catch (error) {
      console.error('操作失败:', error);
      alert('操作失败');
    } finally {
      setFollowLoading(false);
    }
  };

  const handleAiSummary = async () => {
    if (!user) { alert('请先登录'); return; }
    setAiSummaryLoading(true);
    try {
      const response = await fetch('/api/posts/ai-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: postId, userId: user.id }),
      });
      const data = await response.json();
      if (data.success) {
        setAiSummary(data.summary);
        setShowAiSummary(true);
        setUserFireCoins(data.newBalance);
      } else {
        if (data.required) {
          alert(`🔥币余额不足！\n需要: ${data.required}🔥币\n当前: ${data.current}🔥币`);
        } else {
          alert(data.error || 'AI总结失败');
        }
      }
    } catch (error) {
      console.error('AI总结失败:', error);
      alert('AI总结失败，请稍后重试');
    } finally {
      setAiSummaryLoading(false);
    }
  };

  const fetchDailyExperience = async (userData: any) => {
    if (!userData) return;
    try {
      const response = await fetch('/api/user/sign-in', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${userData.id}` },
      });
      const data = await response.json();
      if (data.success && data.experienceGained) {
        setExperienceMessage(data.message);
        setTimeout(() => setExperienceMessage(null), 5000);
        userData.experience = data.currentExperience;
        setUser({ ...userData });
      }
    } catch (error) {
      console.error('签到失败:', error);
    }
  };

  const findPaywallComponent = (customConfig: any): any => {
    if (!customConfig || !customConfig.components || !Array.isArray(customConfig.components)) return null;
    for (const component of customConfig.components) {
      if (component.type === 'paywall') return component;
      if (component.children && Array.isArray(component.children)) {
        const found = findPaywallComponent({ components: component.children });
        if (found) return found;
      }
    }
    return null;
  };

  const loadUserFireCoins = async () => {
    if (!user) return;
    try {
      const response = await fetch(`/api/admin/users/fire-coins?userId=${user.id}`);
      const coinData = await response.json();
      if (coinData.success) setUserFireCoins(coinData.user?.fireCoins || 0);
    } catch (error) {
      console.error('加载用户🔥币失败:', error);
    }
  };

  const checkPaywallPurchaseStatus = async (paywallId: string) => {
    if (!user) return false;
    try {
      const response = await fetch(`/api/custom/paywall/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, postId: postId, paywallId: paywallId })
      });
      const result = await response.json();
      return result.hasPurchased || false;
    } catch (error) {
      console.error('检查购买状态失败:', error);
      return false;
    }
  };

  const handleViewCustomInterface = async () => {
    if (!post?.customConfig) { router.push(`/custom/${postId}`); return; }
    const paywall = findPaywallComponent(post.customConfig);
    if (!paywall) { router.push(`/custom/${postId}`); return; }
    await loadUserFireCoins();
    const hasPurchased = await checkPaywallPurchaseStatus(paywall.id);
    if (hasPurchased) {
      router.push(`/custom/${postId}`);
    } else {
      setPendingPaywall(paywall);
      setShowPaywallModal(true);
    }
  };

  const handlePurchase = async () => {
    if (!user || !pendingPaywall) return;
    if (userFireCoins < pendingPaywall.data.price) {
      alert(`🔥币不足，需要 ${pendingPaywall.data.price} 个🔥币`);
      return;
    }
    setIsPurchasing(true);
    try {
      const response = await fetch('/api/custom/paywall/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          postId: postId,
          paywallId: pendingPaywall.id,
          price: pendingPaywall.data.price,
          type: pendingPaywall.data.type || 'one-time'
        })
      });
      const result = await response.json();
      if (result.success) {
        setUserFireCoins(userFireCoins - pendingPaywall.data.price);
        const fee = result.fee || Math.floor(pendingPaywall.data.price * 0.15);
        alert(`购买成功！\n\n您已支付 ${pendingPaywall.data.price}🔥币\n作者收到手续费 ${fee}🔥币`);
        setTimeout(() => {
          setShowPaywallModal(false);
          router.push(`/custom/${postId}`);
        }, 500);
      } else {
        alert(result.error || '购买失败');
      }
    } catch (error) {
      console.error('购买失败:', error);
      alert('购买失败，请重试');
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleLike = async () => {
    if (!user) { localStorage.removeItem('guest_mode'); router.push('/login'); return; }
    try {
      const response = await fetch(`/api/posts/${postId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'like', userId: user.id }),
      });
      if (response.ok) {
        setIsLiked(!isLiked);
        if (post) setPost({ ...post, likes: isLiked ? post.likes - 1 : post.likes + 1 });
      }
    } catch (error) {
      console.error('点赞失败:', error);
    }
  };

  const handleTip = async () => {
    const amount = parseFloat(tipAmount);
    if (!user) { localStorage.removeItem('guest_mode'); router.push('/login'); return; }
    if (isNaN(amount) || amount <= 0) { alert('请输入有效的打赏金额'); return; }
    if (amount > 10000) { alert('单次打赏金额不能超过 10000 贡献点'); return; }
    if ((user.contribution_points || 0) < amount) { alert('贡献点不足'); return; }
    setIsTipping(true);
    try {
      const response = await fetch(`/api/posts/${postId}/tips`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, tipperId: user.id, amount, message: tipMessage }),
      });
      if (response.ok) {
        alert(`打赏成功！感谢支持 ${amount} 贡献点`);
        setShowTipModal(false);
        setTipAmount('');
        setTipMessage('');
        setUser({ ...user, contribution_points: (user.contribution_points || 0) - amount });
        loadTips();
      } else {
        const data = await response.json();
        alert(data.error || '打赏失败');
      }
    } catch (error) {
      alert('打赏失败，请重试');
    } finally {
      setIsTipping(false);
    }
  };

  const loadTips = async () => {
    try {
      const response = await fetch(`/api/posts/${postId}/tips?page=1&limit=50`);
      const data = await response.json();
      if (data.success) {
        setTips(data.tips);
        const total = data.tips.reduce((sum: number, tip: any) => sum + Number(tip.amount), 0);
        setTotalTipAmount(total);
      }
    } catch (error) {
      console.error('加载打赏列表失败:', error);
    }
  };

  const handleSubmitComment = async () => {
    if (!user) { localStorage.removeItem('guest_mode'); router.push('/login'); return; }
    if (!commentText.trim()) { alert('请输入评论内容'); return; }
    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, content: commentText }),
      });
      const data = await response.json();
      if (data.success) {
        const postResponse = await fetch(`/api/posts/${postId}`);
        const postData = await postResponse.json();
        if (postData.success) setPost(postData.post);
        setCommentText('');
      } else {
        alert(data.error || '评论失败');
      }
    } catch (error) {
      alert('评论失败，请重试');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 代码块组件
  const CodeBlock = ({ code, language }: { code: string; language: string }) => {
    const [copied, setCopied] = useState(false);
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (error) {
        console.error('复制失败:', error);
      }
    };
    return (
      <div className="my-4 rounded-xl overflow-hidden bg-gray-900">
        <div className="flex items-center justify-between px-4 py-2 bg-gray-800">
          <span className="text-xs text-[#6b7280]">{language || 'code'}</span>
          <button onClick={handleCopy} className="flex items-center gap-1 text-xs text-[#6b7280] hover:text-white">
            {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
            <span>{copied ? '已复制' : '复制'}</span>
          </button>
        </div>
        <pre className="p-4 overflow-x-auto">
          <code className="text-sm text-gray-100 font-mono">{code}</code>
        </pre>
      </div>
    );
  };

  // 行内代码组件
  const InlineCode = ({ code }: { code: string }) => (
    <code className="px-1.5 py-0.5 bg-[#23272f] text-[#e5e7eb] rounded text-sm font-mono">{code}</code>
  );

  // 命令行组件
  const CommandLine = ({ command }: { command: string }) => {
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(command);
        alert('命令已复制');
      } catch (error) {
        console.error('复制失败:', error);
      }
    };
    return (
      <div className="my-3 flex items-center gap-3 bg-gray-900 text-gray-100 px-4 py-3 rounded-xl font-mono text-sm">
        <span className="text-green-400 font-bold">$</span>
        <span className="flex-1">{command}</span>
        <button onClick={handleCopy} className="text-[#6b7280] hover:text-white p-1">
          <CopyIcon size={16} />
        </button>
      </div>
    );
  };

  // 自定义组件渲染器
  const CustomComponentRenderer = ({ component }: { component: any }) => {
    if (!component || !component.type) return null;

    const { type, props = {} } = component;

    switch (type) {
      case 'text':
        return (
          <div className="text-[#e5e7eb] text-sm" style={props.style || {}}>
            {props.content || props.text || ''}
          </div>
        );
      case 'image':
        return (
          <div className="rounded-xl overflow-hidden">
            <img 
              src={props.src || props.url} 
              alt={props.alt || ''} 
              className="w-full h-auto object-contain max-h-96"
            />
            {props.caption && (
              <p className="text-xs text-[#9ca3af] text-center mt-2">{props.caption}</p>
            )}
          </div>
        );
      case 'video':
        return (
          <div className="rounded-xl overflow-hidden bg-black">
            <video 
              src={props.src || props.url} 
              controls 
              className="w-full max-h-80 object-contain"
            />
          </div>
        );
      case 'button':
        return (
          <button
            onClick={() => props.href && window.open(props.href, '_blank')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              props.variant === 'primary' 
                ? 'bg-gray-900 text-white hover:bg-gray-800' 
                : 'bg-[#23272f] text-[#e5e7eb] hover:bg-[#1a1f2b]'
            }`}
          >
            {props.label || props.text || '按钮'}
          </button>
        );
      case 'link':
        return (
          <a 
            href={props.href || props.url} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-blue-400 hover:text-blue-300 underline text-sm"
          >
            {props.label || props.text || props.href || '链接'}
          </a>
        );
      case 'divider':
        return <hr className="border-[#23272f] my-4" />;
      case 'card':
        return (
          <div className="lg-soft rounded-xl p-4">
            {props.title && <h4 className="font-medium text-[#f9fafb] mb-2">{props.title}</h4>}
            {props.content && <p className="text-sm text-[#e5e7eb]">{props.content}</p>}
            {props.children && Array.isArray(props.children) && (
              <div className="mt-3 space-y-2">
                {props.children.map((child: any, i: number) => (
                  <CustomComponentRenderer key={i} component={child} />
                ))}
              </div>
            )}
          </div>
        );
      case 'list':
        return (
          <ul className="list-disc list-inside text-sm text-[#e5e7eb] space-y-1">
            {(props.items || []).map((item: string, i: number) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        );
      case 'quote':
        return (
          <blockquote className="border-l-4 border-gray-900 pl-4 py-2 text-[#9ca3af] italic text-sm">
            {props.content || props.text || ''}
          </blockquote>
        );
      case 'code':
        return (
          <pre className="lg-code rounded-lg p-3 text-xs font-mono">
            <code>{props.code || props.content || ''}</code>
          </pre>
        );
      default:
        // 未知类型，尝试渲染为通用容器
        if (props.children && Array.isArray(props.children)) {
          return (
            <div className="space-y-2">
              {props.children.map((child: any, i: number) => (
                <CustomComponentRenderer key={i} component={child} />
              ))}
            </div>
          );
        }
        return null;
    }
  };

  // 解析内容
  const parseContentWithCode = useCallback((text: string): React.ReactNode[] => {
    const parts: React.ReactNode[] = [];
    let currentIndex = 0;
    const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
    let match;

    while ((match = codeBlockRegex.exec(text)) !== null) {
      const [fullMatch, language, code] = match;
      const matchIndex = match.index;
      const beforeText = text.substring(currentIndex, matchIndex);
      if (beforeText) parts.push(...parseTextWithInlineCode(beforeText));
      parts.push(<CodeBlock key={`code-${currentIndex}`} code={code.trim()} language={language.trim()} />);
      currentIndex = matchIndex + fullMatch.length;
    }
    const remainingText = text.substring(currentIndex);
    if (remainingText) parts.push(...parseTextWithInlineCode(remainingText));
    return parts;
  }, []);

  const parseTextWithInlineCode = (text: string): React.ReactNode[] => {
    const parts: React.ReactNode[] = [];
    const lines = text.split('\n');
    const commandRegex = /^\s*[$>]\s*(.+)$/;

    lines.forEach((line, lineIndex) => {
      const commandMatch = line.match(commandRegex);
      if (commandMatch && commandMatch[1]) {
        parts.push(<CommandLine key={`cmd-${lineIndex}`} command={commandMatch[1].trim()} />);
      } else {
        const inlineCodeRegex = /`([^`]+)`/g;
        let inlineMatch;
        let lastIndex = 0;
        let hasInlineCode = false;

        while ((inlineMatch = inlineCodeRegex.exec(line)) !== null) {
          hasInlineCode = true;
          const [fullMatch, code] = inlineMatch;
          const beforeText = line.substring(lastIndex, inlineMatch.index);
          if (beforeText) parts.push(<span key={`text-${lineIndex}-${lastIndex}`} className="text-[#e5e7eb]">{beforeText}</span>);
          parts.push(<InlineCode key={`inline-${lineIndex}-${inlineMatch.index}`} code={code} />);
          lastIndex = inlineMatch.index + fullMatch.length;
        }
        const remainingText = line.substring(lastIndex);
        if (remainingText) parts.push(<span key={`text-${lineIndex}-${lastIndex}`} className="text-[#e5e7eb]">{remainingText}</span>);
        if (!hasInlineCode && lineIndex < lines.length - 1) parts.push(<br key={`br-${lineIndex}`} />);
      }
    });
    return parts;
  };

  const PostContent = ({ content, genericLinks }: { content: string; genericLinks: GenericLinkType[] }) => {
    if (genericLinks.length === 0) {
      return <div className="text-[#e5e7eb] leading-relaxed text-sm whitespace-pre-wrap">{parseContentWithCode(content)}</div>;
    }

    const parts: React.ReactNode[] = [];
    let currentIndex = 0;

    genericLinks.forEach((link, index) => {
      const linkIndex = content.indexOf(link.url, currentIndex);
      if (linkIndex !== -1) {
        const beforeText = content.substring(currentIndex, linkIndex);
        if (beforeText) parts.push(...parseContentWithCode(beforeText));
        parts.push(<GenericLink key={`link-${index}`} link={link} />);
        currentIndex = linkIndex + link.url.length;
      }
    });

    const remainingText = content.substring(currentIndex);
    if (remainingText) parts.push(...parseContentWithCode(remainingText));
    return <>{parts}</>;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <LoadingSpinner size={32} />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#9ca3af] mb-4">帖子不存在</p>
          <button onClick={() => router.back()} className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm">返回</button>
        </div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title={post?.title || '帖子详情'} showRightPanel={false}>
    {isDesktop ? (
      <DesktopPostDetail
        user={user}
        post={post}
        comments={post?.comments || []}
        commentText={commentText}
        onCommentChange={setCommentText}
        onSubmitComment={handleSubmitComment}
        isSubmitting={isSubmitting}
        isLiked={isLiked}
        onLike={handleLike}
        onNavigate={(path) => router.push(path)}
        formatTime={formatTime}
        getCategoryColor={(category: string) => 'bg-[#23272f] text-[#9ca3af]'}
        onLikeComment={async (commentId: number) => {
          try {
            await fetch(`/api/posts/${postId}/comments/${commentId}/like`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ userId: user?.id }),
            });
          } catch (e) { console.error(e); }
        }}
        onTip={() => setShowTipModal(true)}
        onFollow={handleFollow}
        isFollowing={isFollowing}
        showAiSummary={showAiSummary}
        onToggleAiSummary={() => setShowAiSummary(!showAiSummary)}
        aiSummary={aiSummary}
        aiSummaryLoading={aiSummaryLoading}
        authorOauthApps={authorOauthApps}
        isBookmarked={isBookmarked}
        onBookmark={handleBookmark}
        onReplyToComment={handleReplyToComment}
        adjacentPosts={adjacentPosts}
      />
    ) : (
    <div 
      className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0"
      style={{
        opacity: isPageVisible ? 1 : 0,
        transform: isPageVisible ? 'translateY(0)' : 'translateY(8px)',
        transition: 'all 0.3s cubic-bezier(0.2, 0, 0, 1)',
      }}
    >
      {/* Beta 功能水印 */}
      {pretextMeasurement.enabled && <Watermark />}
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button 
            onClick={() => router.back()} 
            className="text-[#9ca3af] hover:text-[#f9fafb] active:scale-90 transition-transform"
          >
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">帖子详情</h1>
          <div className="w-5" />
        </div>
      </header>

      {/* 经验提示 */}
      {experienceMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50">
          <div className="bg-gray-900 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-lg">
            {experienceMessage}
          </div>
        </div>
      )}

      <div className="max-w-2xl mx-auto px-4 py-4">
        <AdBanner slotId="post_detail_top" type="banner" className="mb-4" />

        {/* 帖子卡片 */}
        <div className="lg-card rounded-2xl overflow-hidden">
          {/* 标签行 */}
          <div className="px-4 pt-4 flex items-center gap-1.5 flex-wrap">
            {post.isPinned && <span className="text-[10px] px-2 py-0.5 bg-gray-900 text-white rounded-full font-medium">置顶</span>}
            {post.isFeatured && <span className="text-[10px] px-2 py-0.5 bg-[#23272f] text-[#f9fafb] rounded-full font-semibold">精选</span>}
            {post.isMascot && <span className="text-[10px] px-2 py-0.5 bg-[#23272f] text-[#9ca3af] rounded-full">吉祥物</span>}
            {post.isTechSupport && <span className="text-[10px] px-2 py-0.5 bg-[#23272f] text-[#9ca3af] rounded-full">技术支持</span>}
            {post.isAdmin && <span className="text-[10px] px-2 py-0.5 bg-gray-900 text-white rounded-full">管理员</span>}
            {post.channelName && (
              <button onClick={() => router.push(`/channel-pro/${post.channelId}`)} className="text-[10px] px-2 py-0.5 bg-[#23272f] text-[#9ca3af] rounded-full hover:bg-[#1a1f2b] transition-colors">
                {post.channelName}
              </button>
            )}
            <span className="text-[10px] px-2 py-0.5 bg-[#23272f] text-[#9ca3af] rounded-full">{post.category}</span>
            <span className="text-[10px] text-[#6b7280]">{formatTime(post.createdAt)}</span>
          </div>

          {/* 标题 */}
          <div className="px-4 py-3">
            {pretextMeasurement.enabled ? (
              <TextAnimate 
                text={post.title} 
                className="text-xl font-bold text-[#f9fafb] leading-snug" 
                stagger={30}
              />
            ) : (
              <h1 className="text-xl font-bold text-[#f9fafb] leading-snug">{post.title}</h1>
            )}
          </div>

          {/* 作者行 */}
          <div className="px-4 pb-3 flex items-center justify-between">
            <button onClick={() => router.push(`/users/${post.userId}`)} className="flex items-center gap-2">
              <UserAvatar userId={post.userId} name={post.authorUsername || post.author} size="small" />
              <div className="flex items-center gap-1.5">
                <LevelBadge points={post.experience || 0} size="small" />
                <span className="text-sm font-medium text-[#f9fafb]">{post.authorUsername || post.author}</span>
              </div>
            </button>
            <div className="flex items-center gap-2">
              {user && post.userId !== user.id && (
                <button onClick={handleFollow} disabled={followLoading} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${isFollowing ? 'bg-[#23272f] text-[#9ca3af]' : 'bg-gray-900 text-white'} disabled:opacity-50`}>
                  {followLoading ? '...' : isFollowing ? (isMutual ? '互关' : '已关注') : '关注'}
                </button>
              )}
              {user && post.userId === user.id && (
                <button onClick={() => router.push(`/posts/${postId}/edit`)} className="px-3 py-1.5 bg-[#23272f] text-[#e5e7eb] rounded-lg text-xs font-medium">
                  编辑
                </button>
              )}
              <button onClick={handleLike} className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium ${isLiked ? 'bg-red-500/10 text-red-400' : 'bg-[#23272f] text-[#9ca3af]'}`}>
                <HeartIcon size={14} filled={isLiked} />
                <span>{post.likes}</span>
              </button>
              <AIActionButton postId={postId} postTitle={post.title} variant="summarize" />
              <AIImageGenButton />
              <button
                onClick={() => {
                  const shareUrl = `${window.location.origin}/share/post/${postId}`;
                  if (navigator.clipboard) {
                    navigator.clipboard.writeText(shareUrl).then(() => {
                      alert('分享链接已复制到剪贴板');
                    }).catch(() => {
                      prompt('复制分享链接:', shareUrl);
                    });
                  } else {
                    prompt('复制分享链接:', shareUrl);
                  }
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#23272f] text-[#9ca3af] hover:text-white transition-colors"
              >
                <ShareIcon size={14} />
                <span>分享</span>
              </button>
            </div>
          </div>

          {/* 作者认证应用 - DisplayRenderer */}
          {authorOauthApps.length > 0 && (
            <div className="px-4 pb-3">
              <DisplayRenderer apps={authorOauthApps} layout="compact" />
            </div>
          )}

          {/* 作者短视频账号 */}
          {post && (
            <div className="px-4 pb-3">
              <VideoAccountCard userId={post.userId} />
            </div>
          )}

          {/* AI总结 */}
          <div className="px-4 pb-3">
            <button onClick={aiSummary ? () => setShowAiSummary(!showAiSummary) : handleAiSummary} disabled={aiSummaryLoading} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-[#23272f] text-[#e5e7eb] hover:bg-[#1a1f2b] disabled:opacity-50 transition-colors">
              {aiSummaryLoading ? <LoadingSpinner size={14} /> : <FlameIcon size={14} />}
              <span>{aiSummaryLoading ? 'AI总结中...' : aiSummary ? (showAiSummary ? '收起AI总结' : '查看AI总结') : 'AI总结 (8FC)'}</span>
            </button>
            {aiSummary && showAiSummary && (
              <div className="mt-2 p-3 bg-[#0f1117] rounded-xl text-sm text-[#e5e7eb] border border-[#23272f]">{aiSummary}</div>
            )}
          </div>

          {/* 作者关注提示 */}
          {user && post.userId !== user.id && isFollowedByTarget && !isFollowing && (
            <div className="mx-4 mb-3 px-3 py-2 bg-[#0f1117] rounded-xl flex items-center justify-between border border-[#23272f]">
              <span className="text-sm text-[#e5e7eb]">{post.authorUsername || post.author?.split('@')[0]} 关注了你</span>
              <button onClick={handleFollow} disabled={followLoading} className="px-3 py-1 bg-gray-900 text-white rounded-lg text-xs font-medium disabled:opacity-50 transition-colors hover:bg-gray-800">
                回关
              </button>
            </div>
          )}

          {/* 正文 */}
          <div className="px-4 py-4 border-t border-[#23272f]">
            {/* 话题标签 */}
            {post.topics && post.topics.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {post.topics.map((topic) => (
                  <span
                    key={topic.id}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-[#23272f] text-[#9ca3af] text-sm font-medium rounded-full"
                  >
                    <HashIcon size={12} />
                    {topic.name}
                  </span>
                ))}
              </div>
            )}

            {/* @提及的用户 */}
            {post.mentions && post.mentions.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {post.mentions.map((mention) => (
                  <button
                    key={mention.id}
                    onClick={() => router.push(`/users/${mention.id}`)}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-[#23272f] text-[#e5e7eb] text-sm font-medium rounded-full hover:bg-[#1a1f2b] transition-colors"
                  >
                    <AtSignIcon size={12} />
                    {mention.username}
                  </button>
                ))}
              </div>
            )}

            {/* 位置信息 */}
            {post.location && (
              <div className="flex items-center gap-2 mb-3 text-sm text-[#9ca3af]">
                <MapPinIcon size={14} />
                <span>{post.location}</span>
              </div>
            )}

            {pretextMeasurement.enabled ? (
              <ContentAnimate>
                <PostContent content={post.content} genericLinks={genericLinks} />
              </ContentAnimate>
            ) : (
              <PostContent content={post.content} genericLinks={genericLinks} />
            )}

            {/* 自定义组件渲染 */}
            {post.customConfig && (() => {
              try {
                const config = typeof post.customConfig === 'string' 
                  ? JSON.parse(post.customConfig) 
                  : post.customConfig;
                if (config?.components && Array.isArray(config.components)) {
                  return (
                    <div className="mt-4 space-y-3">
                      {config.components.map((component: any, index: number) => (
                        <CustomComponentRenderer key={index} component={component} />
                      ))}
                    </div>
                  );
                }
              } catch (e) {
                // JSON 解析失败，静默忽略
                return null;
              }
              return null;
            })()}

            {/* 云盘链接 */}
            {cloudLinks.length > 0 && (
              <div className="mt-4 pt-4 border-t border-[#23272f]">
                <CloudLinkList links={cloudLinks} onCopy={(msg) => alert(msg)} />
              </div>
            )}

            {/* 视频 */}
            {post.video && post.video.videoUrl && (
              <div className="mt-4 -mx-4 bg-black overflow-hidden" style={{ maxHeight: '400px' }}>
                <video 
                  src={post.video.videoUrl} 
                  controls 
                  className="w-full h-auto object-contain"
                  style={{ maxHeight: '400px' }}
                />
                {post.video.duration > 0 && (
                  <div className="mt-1 text-xs text-[#9ca3af] text-center">
                    时长: {Math.floor(post.video.duration / 60)}:{String(Math.floor(post.video.duration % 60)).padStart(2, '0')}
                  </div>
                )}
              </div>
            )}

            {/* 投票 */}
            {post.poll && (
              <div className="mt-4 p-4 bg-[#0f1117] rounded-xl">
                <h4 className="font-medium text-[#f9fafb] mb-3">{post.poll.question}</h4>
                <div className="space-y-2">
                  {post.poll.options.map((option: any) => (
                    <div 
                      key={option.id}
                      className="relative bg-[#181b22] rounded-lg p-3 border border-[#2d323c] cursor-pointer hover:border-[#2d323c] transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-[#e5e7eb]">{option.text}</span>
                        <span className="text-xs text-[#9ca3af]">{option.votes} 票</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 图片 */}
            {post.images && post.images.length > 0 && (
              <div className="mt-4 -mx-4">
                {post.images.length === 1 ? (
                  <div className="overflow-hidden bg-[#0f1117]" style={{ maxHeight: '400px' }}>
                    <img 
                      src={post.images[0].imageUrl} 
                      alt="" 
                      className="w-full h-auto object-contain cursor-pointer" 
                      style={{ maxHeight: '400px' }}
                      loading="lazy" 
                      onClick={() => window.open(post.images?.[0]?.imageUrl, '_blank')}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1 px-4">
                    {post.images.map((img: any, index: number) => (
                      <div key={img.id || index} className="overflow-hidden rounded-lg bg-[#0f1117]" style={{ maxHeight: '200px' }}>
                        <img 
                          src={img.imageUrl} 
                          alt="" 
                          className="w-full h-auto object-contain cursor-pointer" 
                          style={{ maxHeight: '200px' }}
                          loading="lazy" 
                          onClick={() => window.open(img.imageUrl, '_blank')} 
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 自定义界面 - 直接渲染 */}
            {post.customConfig && (() => {
              try {
                const config = typeof post.customConfig === 'string' 
                  ? JSON.parse(post.customConfig) 
                  : post.customConfig;
                if (config?.components && Array.isArray(config.components)) {
                  return (
                    <div className="mt-4 -mx-4 space-y-3">
                      {config.components.map((component: any, index: number) => (
                        <CustomComponentRenderer key={index} component={component} />
                      ))}
                    </div>
                  );
                }
              } catch (e) {
                console.error('解析自定义配置失败:', e);
              }
              return null;
            })()}
          </div>

          {/* 互动统计 */}
          <div className="px-4 py-3 border-t border-[#23272f] flex items-center justify-between">
            <div className="flex items-center gap-4 text-xs text-[#9ca3af]">
              <span className="flex items-center gap-1"><HeartIcon size={14} /> {post.likes}</span>
              <span className="flex items-center gap-1"><MessageCircleIcon size={14} /> {post.comments.length}</span>
              <PostViews postId={postId} />
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const shareUrl = `${window.location.origin}/share/post/${postId}`;
                  if (navigator.clipboard) {
                    navigator.clipboard.writeText(shareUrl).then(() => {
                      alert('分享链接已复制到剪贴板');
                    }).catch(() => {
                      prompt('复制分享链接:', shareUrl);
                    });
                  } else {
                    prompt('复制分享链接:', shareUrl);
                  }
                }}
                className="flex items-center gap-1 px-3 py-1.5 bg-[#23272f] text-[#9ca3af] text-xs font-medium rounded-lg hover:text-white transition-colors"
              >
                <ShareIcon size={14} />
                分享
              </button>
              {user && user.id !== post.userId && (
                <button onClick={() => { setShowTipModal(true); loadTips(); }} className="px-3 py-1.5 bg-gray-900 text-white text-xs font-medium rounded-lg hover:bg-gray-800 transition-colors">
                  打赏
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 打赏列表 */}
        {showTipList && tips.length > 0 && (
          <div className="mt-3 lg-card rounded-2xl p-4">
            <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">打赏记录 ({tips.length})</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {tips.map(tip => (
                <div key={tip.id} className="flex items-center justify-between text-sm">
                  <span className="text-[#e5e7eb]">{tip.tipperUsername || '匿名'}</span>
                  <span className="text-[#f9fafb] font-medium">+{tip.amount}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {tips.length > 0 && (
          <button onClick={() => setShowTipList(!showTipList)} className="mt-2 text-xs text-[#9ca3af] hover:text-[#e5e7eb]">
            {showTipList ? '收起' : '查看'}打赏记录 ({tips.length})
          </button>
        )}

        <AdBanner slotId="post_detail_bottom" type="banner" className="mt-4" />

        {/* 评论区 */}
        <div className="mt-6">
          <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">评论 ({post.comments.length})</h2>

          {/* 评论输入 */}
          {user && (
            <div className="lg-card rounded-2xl p-4 mb-4">
              <div className="flex gap-3">
                <UserAvatar userId={user.id} name={user.username || user.email} size="small" />
                <div className="flex-1">
                  <textarea value={commentText} onChange={e => setCommentText(e.target.value)} placeholder="说点什么..." className="w-full min-h-[60px] p-3 bg-[#0f1117] border border-[#23272f] rounded-xl text-sm resize-none focus:outline-none focus:border-[#2d323c]" disabled={isSubmitting} maxLength={500} />
                  <div className="flex justify-between items-center mt-2">
                    <span className="text-[10px] text-[#6b7280]">{commentText.length}/500</span>
                    <button onClick={handleSubmitComment} disabled={isSubmitting || !commentText.trim()} className="px-4 py-1.5 bg-gray-900 text-white text-xs font-medium rounded-lg disabled:opacity-50">
                      {isSubmitting ? '发送中...' : '发送'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 评论列表 */}
          {post.comments.length === 0 ? (
            <div className="text-center py-8 lg-card rounded-2xl">
              <MessageCircleIcon size={32} className="mx-auto text-gray-200 mb-2" />
              <p className="text-sm text-[#6b7280]">暂无评论</p>
            </div>
          ) : (
            <div className="space-y-2">
              {post.comments.map(comment => (
                <div key={comment.id} className="lg-card rounded-2xl p-4">
                  <div className="flex items-start gap-3">
                    <UserAvatar userId={comment.userId} name={comment.authorUsername || comment.author} size="small" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        <LevelBadge points={comment.experience || 0} size="small" />
                        <button onClick={() => router.push(`/users/${comment.userId}`)} className="text-sm font-medium text-[#f9fafb] hover:underline">
                          {comment.authorUsername || comment.author}
                        </button>
                        {comment.isAdmin && <span className="text-[10px] px-1.5 py-0.5 bg-gray-900 text-white rounded-full">管理</span>}
                        {comment.isTechSupport && <span className="text-[10px] px-1.5 py-0.5 bg-[#23272f] text-[#9ca3af] rounded-full">技术</span>}
                        <VideoAccountBadges userId={comment.userId} size="small" />
                      </div>
                      <p className="text-sm text-[#e5e7eb]">{comment.content}</p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-[#6b7280]">
                        <span>{comment.createdAt}</span>
                        <button className="hover:text-red-500 flex items-center gap-1"><HeartIcon size={12} /> {comment.likes}</button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 打赏弹窗 */}
      {showTipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowTipModal(false)}>
          <div className="lg-modal w-full max-w-sm overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 h-12 border-b border-[#23272f]">
              <h3 className="text-base font-semibold">打赏作者</h3>
              <button onClick={() => setShowTipModal(false)} className="text-[#6b7280] hover:text-[#9ca3af]"><XIcon size={20} /></button>
            </div>
            <div className="p-4 space-y-4">
              <div className="p-3 bg-[#0f1117] rounded-xl">
                <p className="text-xs text-[#9ca3af]">当前贡献点</p>
                <p className="text-xl font-bold text-[#f9fafb]">{user?.contribution_points || 0}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#e5e7eb] mb-1">打赏金额</label>
                <input type="number" value={tipAmount} onChange={e => setTipAmount(e.target.value)} placeholder="1-10000" className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-[#2d323c]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#e5e7eb] mb-1">留言（可选）</label>
                <textarea value={tipMessage} onChange={e => setTipMessage(e.target.value)} placeholder="说点什么..." rows={2} maxLength={100} className="w-full px-3 py-2.5 lg-input rounded-xl text-sm resize-none focus:outline-none focus:border-[#2d323c]" />
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowTipModal(false)} className="flex-1 py-2.5 bg-[#23272f] text-[#e5e7eb] text-sm font-medium rounded-xl hover:bg-[#1a1f2b] transition-colors">取消</button>
                <button onClick={handleTip} disabled={isTipping || !tipAmount} className="flex-1 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl disabled:opacity-50 hover:bg-gray-800 transition-colors">{isTipping ? '打赏中...' : '确认'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 付费墙弹窗 */}
      {showPaywallModal && pendingPaywall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowPaywallModal(false)}>
          <div className="lg-modal w-full max-w-sm overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 h-12 border-b border-[#23272f]">
              <h3 className="text-base font-semibold">{pendingPaywall.data.title || '付费内容'}</h3>
              <button onClick={() => setShowPaywallModal(false)} className="text-[#6b7280] hover:text-[#9ca3af]"><XIcon size={20} /></button>
            </div>
            <div className="p-4 space-y-4">
              <div className="p-3 bg-[#0f1117] rounded-xl border border-[#23272f]">
                <p className="text-xs text-[#9ca3af]">您的火币余额</p>
                <p className="text-xl font-bold text-[#f9fafb]">{userFireCoins} FC</p>
              </div>
              {pendingPaywall.data.description && <p className="text-sm text-[#9ca3af]">{pendingPaywall.data.description}</p>}
              <div className="p-3 bg-[#0f1117] rounded-xl border border-[#23272f]">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-[#9ca3af]">价格</span>
                  <span className="text-xl font-bold text-[#f9fafb]">{pendingPaywall.data.price} FC</span>
                </div>
                <p className="text-xs text-[#6b7280] mt-2">作者收益: +{Math.floor(pendingPaywall.data.price * 0.15)} FC (15%手续费)</p>
              </div>
              {userFireCoins < pendingPaywall.data.price && (
                <div className="p-3 bg-[#0f1117] rounded-xl text-xs text-[#e5e7eb] border border-[#2d323c]">火币不足，还需 {pendingPaywall.data.price - userFireCoins} FC</div>
              )}
              <div className="flex gap-2">
                <button onClick={() => setShowPaywallModal(false)} className="flex-1 py-2.5 bg-[#23272f] text-[#e5e7eb] text-sm font-medium rounded-xl hover:bg-[#1a1f2b] transition-colors">取消</button>
                <button onClick={handlePurchase} disabled={isPurchasing || userFireCoins < pendingPaywall.data.price} className="flex-1 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl disabled:opacity-50 hover:bg-gray-800 transition-colors">{isPurchasing ? '购买中...' : `支付 ${pendingPaywall.data.price} FC`}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {!isDesktop && <BottomNavigation />}
    </div>
    )}
    </ResponsiveLayout>
  );
}
