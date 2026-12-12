'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ChevronLeftIcon,
  BookOpenIcon,
  EyeIcon,
  HeartIcon,
  BookmarkIcon,
  BookmarkFilledIcon,
  GiftIcon,
  FileTextIcon,
  UserIcon,
  ShareIcon,
  ClockIcon,
  FlameIcon,
  PenToolIcon,
  StarIcon,
} from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import NovelShareModal from '@/components/novels/NovelShareModal';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Novel {
  id: number;
  title: string;
  cover: string | null;
  description: string;
  author_name: string;
  author_id: number;
  category_name: string;
  category_icon: string;
  tags: string[];
  novel_status: string;
  is_paid: boolean;
  word_count: number;
  view_count: number;
  like_count: number;
  collection_count: number;
  chapter_count: number;
  total_words: number;
  created_at: string;
  updated_at: string;
}

interface Chapter {
  id: number;
  chapter_number: number;
  title: string;
  word_count: number;
  is_paid: boolean;
  price?: number;
  is_purchased: boolean;
  content: string;
  created_at: string;
}

export default function NovelDetailPage() {
  const router = useRouter();
  const params = useParams();
  const novelId = params.id as string;
  const [user, setUser] = useState<any>(null);
  const [novel, setNovel] = useState<Novel | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [rewardAmount, setRewardAmount] = useState('10');
  const [rewardMessage, setRewardMessage] = useState('');
  const [isRewardDialogOpen, setIsRewardDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [selectedChapterIndices, setSelectedChapterIndices] = useState<number[]>([0]);
  const [isCollected, setIsCollected] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [chapterSort, setChapterSort] = useState<'asc' | 'desc'>('asc');
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
    // Check collection/like status from localStorage
    const collected = localStorage.getItem(`novel_collected_${novelId}`);
    const liked = localStorage.getItem(`novel_liked_${novelId}`);
    if (collected) setIsCollected(true);
    if (liked) setIsLiked(true);
  }, [novelId]);

  useEffect(() => {
    if (novelId) {
      fetchNovelDetail();
      fetchChapters();
    }
  }, [novelId, user?.id]);

  const fetchNovelDetail = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/novels/${novelId}${user?.id ? `?userId=${user.id}` : ''}`);
      const data = await res.json();
      if (data.success) {
        setNovel(data.novel);
      }
    } catch (error) {
      console.error('获取小说详情失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchChapters = async () => {
    try {
      const res = await fetch(`/api/novels/${novelId}/chapters${user?.id ? `?userId=${user.id}` : ''}`);
      const data = await res.json();
      if (data.success) {
        const chaptersList = data.chapters || [];
        const chaptersWithContent = await Promise.all(
          chaptersList.map(async (chapter: Chapter) => {
            try {
              const url = user?.id
                ? `/api/novels/${novelId}/chapters/${chapter.id}?userId=${user.id}`
                : `/api/novels/${novelId}/chapters/${chapter.id}`;
              const chapterRes = await fetch(url);
              const chapterData = await chapterRes.json();
              if (chapterData.success && chapterData.chapter) {
                return { ...chapter, content: chapterData.chapter.content || '' };
              }
              return { ...chapter, content: '' };
            } catch {
              return { ...chapter, content: '' };
            }
          })
        );
        setChapters(chaptersWithContent);
      }
    } catch (error) {
      console.error('获取章节列表失败:', error);
    }
  };

  const handleReward = async () => {
    if (!user) { alert('请先登录'); return; }
    const amount = parseInt(rewardAmount);
    if (!amount || amount <= 0) { alert('请输入有效的打赏金额'); return; }
    try {
      const res = await fetch(`/api/novels/${novelId}/tip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, amount, message: rewardMessage })
      });
      const data = await res.json();
      if (data.success) {
        alert(`打赏成功！感谢您的 ${amount} 火币`);
        setIsRewardDialogOpen(false);
        setRewardAmount('10');
        setRewardMessage('');
        fetchNovelDetail();
      } else {
        alert(data.error || '打赏失败');
      }
    } catch {
      alert('打赏失败');
    }
  };

  const handleToggleCollect = () => {
    if (!user) { alert('请先登录'); return; }
    const newState = !isCollected;
    setIsCollected(newState);
    if (newState) {
      localStorage.setItem(`novel_collected_${novelId}`, '1');
    } else {
      localStorage.removeItem(`novel_collected_${novelId}`);
    }
  };

  const handleToggleLike = () => {
    if (!user) { alert('请先登录'); return; }
    const newState = !isLiked;
    setIsLiked(newState);
    if (newState) {
      localStorage.setItem(`novel_liked_${novelId}`, '1');
    } else {
      localStorage.removeItem(`novel_liked_${novelId}`);
    }
  };

  const handleToggleChapter = (index: number) => {
    setSelectedChapterIndices(prev => {
      if (prev.includes(index)) {
        if (prev.length === 1) return prev;
        return prev.filter(i => i !== index);
      } else {
        return [...prev, index];
      }
    });
  };

  const formatNumber = (num: number) => {
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return num.toString();
  };

  const getStatusText = (status: string) => {
    const map: Record<string, string> = { ongoing: '连载中', completed: '已完结', paused: '暂停' };
    return map[status] || status;
  };

  const getStatusStyle = (status: string) => {
    const map: Record<string, string> = {
      ongoing: 'bg-gray-900 text-white',
      completed: 'bg-[#23272f] text-[#f9fafb] font-semibold',
      paused: 'bg-[#23272f] text-[#9ca3af]'
    };
    return map[status] || 'bg-[#23272f] text-[#9ca3af]';
  };

  const sortedChapters = chapterSort === 'asc' ? chapters : [...chapters].reverse();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
          <span className="text-sm text-[#6b7280]">加载中...</span>
        </div>
      </div>
    );
  }

  if (!novel) {
    return (
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        <div className="max-w-2xl mx-auto px-4 py-12 text-center">
          <div className="w-16 h-16 bg-[#23272f] rounded-xl flex items-center justify-center mx-auto mb-4">
            <BookOpenIcon size={28} className="text-[#6b7280]" />
          </div>
          <p className="text-[#9ca3af] mb-4">小说不存在</p>
          <Button variant="outline" onClick={() => router.push('/novels')}>
            返回书架
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="小说详情" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-2">
            <button onClick={() => router.back()} className="p-2 hover:bg-[#23272f] rounded-full transition-colors">
              <ChevronLeftIcon size={20} />
            </button>
            <h1 className="text-lg font-bold text-[#f9fafb] flex-1 truncate">{novel.title}</h1>
            <button onClick={() => setShareDialogOpen(true)} className="p-2 hover:bg-[#23272f] rounded-full transition-colors">
              <ShareIcon size={18} className="text-[#9ca3af]" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-4">
        {/* Hero Section - Cover + Info */}
        <Card className="border-[#23272f] shadow-sm mb-4 overflow-hidden">
          <CardContent className="p-0">
            <div className="flex">
              {/* Cover */}
              <div className="w-32 sm:w-36 flex-shrink-0 relative">
                <div className="aspect-[3/4] bg-[#23272f]">
                  {novel.cover ? (
                    <img src={novel.cover} alt={novel.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#0f1117]">
                      <BookOpenIcon size={32} className="text-gray-200" />
                      <span className="text-[10px] text-[#6b7280] text-center px-2 line-clamp-2">{novel.title}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Info */}
              <div className="flex-1 p-4 flex flex-col justify-between min-w-0">
                <div>
                  <div className="flex items-start gap-2 mb-2">
                    <h2 className="font-bold text-lg text-[#f9fafb] flex-1 line-clamp-2 leading-tight">{novel.title}</h2>
                  </div>

                  <div className="flex items-center gap-2 mb-3">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${getStatusStyle(novel.novel_status)}`}>
                      {getStatusText(novel.novel_status)}
                    </span>
                    {novel.is_paid && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 font-medium">
                        付费
                      </span>
                    )}
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#23272f] text-[#9ca3af]">
                      {novel.category_name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[#9ca3af] mb-1">
                    <UserIcon size={12} />
                    <span>{novel.author_name}</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#6b7280]">
                    <ClockIcon size={12} />
                    <span>更新于 {new Date(novel.updated_at).toLocaleDateString('zh-CN')}</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Dashboard */}
        <div className="grid grid-cols-4 gap-2 mb-4">
          {[
            { label: '字数', value: formatNumber(novel.total_words || novel.word_count), icon: FileTextIcon },
            { label: '阅读', value: formatNumber(novel.view_count), icon: EyeIcon },
            { label: '点赞', value: formatNumber(novel.like_count), icon: HeartIcon },
            { label: '收藏', value: formatNumber(novel.collection_count), icon: BookmarkIcon },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="lg-soft rounded-xl p-3 text-center">
              <Icon size={16} className="text-[#6b7280] mx-auto mb-1" />
              <div className="text-sm font-bold text-[#f9fafb]">{value}</div>
              <div className="text-[10px] text-[#6b7280]">{label}</div>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 mb-4">
          {chapters.length > 0 && (
            <Button
              className="flex-1 bg-gray-900 hover:bg-gray-800 text-white h-11 rounded-xl"
              onClick={() => router.push(`/novels/${novelId}/chapters/${chapters[0].id}`)}
            >
              <BookOpenIcon size={16} className="mr-2" />
              开始阅读
            </Button>
          )}
          <button
            onClick={handleToggleCollect}
            className={`flex items-center justify-center gap-1.5 px-4 h-11 rounded-xl border transition-colors ${
              isCollected
                ? 'bg-gray-900 text-white border-gray-900'
                : 'bg-[#181b22] text-[#9ca3af] border-[#2d323c] hover:bg-[#0f1117]'
            }`}
          >
            {isCollected ? <BookmarkFilledIcon size={16} /> : <BookmarkIcon size={16} />}
            <span className="text-sm font-medium">{isCollected ? '已收藏' : '收藏'}</span>
          </button>
          <button
            onClick={handleToggleLike}
            className={`flex items-center justify-center w-11 h-11 rounded-xl border transition-colors ${
              isLiked
                ? 'bg-red-500/10 text-red-500 border-red-500/25'
                : 'bg-[#181b22] text-[#6b7280] border-[#2d323c] hover:bg-[#0f1117]'
            }`}
          >
            <HeartIcon size={18} filled={isLiked} />
          </button>
          <button
            onClick={() => setIsRewardDialogOpen(true)}
            className="flex items-center justify-center w-11 h-11 rounded-xl border border-[#2d323c] bg-[#181b22] text-[#9ca3af] hover:bg-[#0f1117] transition-colors"
          >
            <GiftIcon size={18} />
          </button>
        </div>

        {/* Tags */}
        {novel.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {novel.tags.map((tag, index) => (
              <span key={index} className="text-xs px-2.5 py-1 rounded-full bg-[#23272f] text-[#9ca3af]">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Description */}
        <Card className="border-[#23272f] shadow-sm mb-4">
          <CardContent className="p-4">
            <h3 className="font-bold text-sm text-[#f9fafb] mb-2">作品简介</h3>
            <p className={`text-sm text-[#9ca3af] whitespace-pre-line leading-relaxed ${!showFullDesc ? 'line-clamp-4' : ''}`}>
              {novel.description}
            </p>
            {novel.description.length > 200 && (
              <button
                onClick={() => setShowFullDesc(!showFullDesc)}
                className="text-xs text-[#6b7280] hover:text-[#9ca3af] mt-2 transition-colors"
              >
                {showFullDesc ? '收起' : '展开全部'}
              </button>
            )}
          </CardContent>
        </Card>

        {/* Chapter List */}
        <Card className="border-[#23272f] shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm text-[#f9fafb]">
                目录
                <span className="text-[#6b7280] font-normal ml-1.5">({novel.chapter_count}章)</span>
              </h3>
              <div className="lg-soft flex gap-1 rounded-lg p-0.5 border border-[rgba(255,255,255,0.06)]">
                <button
                  onClick={() => setChapterSort('asc')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    chapterSort === 'asc' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af]'
                  }`}
                >
                  正序
                </button>
                <button
                  onClick={() => setChapterSort('desc')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    chapterSort === 'desc' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af]'
                  }`}
                >
                  倒序
                </button>
              </div>
            </div>

            {sortedChapters.length === 0 ? (
              <div className="text-center py-12">
                <FileTextIcon size={24} className="text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-[#6b7280]">暂无章节</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {sortedChapters.map((chapter, idx) => (
                  <button
                    key={chapter.id}
                    onClick={() => router.push(`/novels/${novelId}/chapters/${chapter.id}`)}
                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-[#0f1117] transition-colors text-left group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#23272f] flex items-center justify-center flex-shrink-0 text-xs font-medium text-[#9ca3af] group-hover:bg-gray-900 group-hover:text-white transition-colors">
                      {chapter.chapter_number}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm text-[#f9fafb] truncate font-medium">{chapter.title}</h4>
                      <span className="text-[11px] text-[#6b7280]">{formatNumber(chapter.word_count)}字</span>
                    </div>
                    {chapter.is_paid && !chapter.is_purchased && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 font-medium flex-shrink-0">
                        {chapter.price}币
                      </span>
                    )}
                    {chapter.is_purchased && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#23272f] text-[#9ca3af] flex-shrink-0">
                        已购
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Reward Dialog */}
      <Dialog open={isRewardDialogOpen} onOpenChange={setIsRewardDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GiftIcon size={20} className="text-[#9ca3af]" />
              打赏作者
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <Label className="text-sm text-[#9ca3af]">打赏金额 (火币)</Label>
              <div className="flex gap-2 mt-2">
                {['5', '10', '50', '100'].map(amount => (
                  <button
                    key={amount}
                    onClick={() => setRewardAmount(amount)}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                      rewardAmount === amount
                        ? 'bg-gray-900 text-white'
                        : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                    }`}
                  >
                    {amount}
                  </button>
                ))}
              </div>
              <Input
                type="number"
                value={rewardAmount}
                onChange={(e) => setRewardAmount(e.target.value)}
                className="mt-2"
                placeholder="自定义金额"
              />
            </div>
            <div>
              <Label className="text-sm text-[#9ca3af]">留言 (可选)</Label>
              <Textarea
                value={rewardMessage}
                onChange={(e) => setRewardMessage(e.target.value)}
                className="mt-1"
                placeholder="给作者说点什么..."
                rows={2}
              />
            </div>
            <Button
              onClick={handleReward}
              className="w-full bg-gray-900 hover:bg-gray-800 text-white h-11 rounded-xl"
            >
              确认打赏 {rewardAmount} 火币
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Share Dialog */}
      {novel && chapters.length > 0 && (
        <NovelShareModal
          open={shareDialogOpen}
          onOpenChange={setShareDialogOpen}
          novelTitle={novel.title}
          chapters={chapters}
          selectedChapterIndices={selectedChapterIndices}
          onChapterToggle={handleToggleChapter}
          authorName={novel.author_name}
          shareUrl="https://example.com/"
        />
      )}

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
