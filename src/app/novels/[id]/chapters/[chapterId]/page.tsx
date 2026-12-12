'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  BookOpenIcon,
  LockIcon,
  FlameIcon,
  GiftIcon,
  ListIcon,
  ShareIcon,
  TypeIcon,
  SunIcon,
  MoonIcon,
  LineSpacingIcon,
  SettingsIcon,
  FileTextIcon,
} from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import NovelShareModal from '@/components/novels/NovelShareModal';
import usePretextMeasurement from '@/hooks/use-pretext';
import TextAnimate from '@/components/ui/text-animate';
import Watermark from '@/components/ui/watermark';
import ContentAnimate from '@/components/ui/content-animate';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Chapter {
  id: number;
  chapter_number: number;
  title: string;
  content: string;
  word_count: number;
  is_paid: boolean;
  price?: number;
  is_readable: boolean;
  is_purchased: boolean;
  created_at: string;
}

interface Novel {
  id: number;
  title: string;
  is_paid: boolean;
}

type ReadingTheme = 'light' | 'warm' | 'dark';

export default function ChapterReaderPage() {
  const router = useRouter();
  const params = useParams();
  const novelId = params.id as string;
  const chapterId = params.chapterId as string;
  const [user, setUser] = useState<any>(null);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [novel, setNovel] = useState<Novel | null>(null);
  const [prevChapter, setPrevChapter] = useState<Chapter | null>(null);
  const [nextChapter, setNextChapter] = useState<Chapter | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchaseDialogOpen, setPurchaseDialogOpen] = useState(false);
  const [rewardDialogOpen, setRewardDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [rewardAmount, setRewardAmount] = useState('10');
  const [rewardMessage, setRewardMessage] = useState('');

  // Reading settings
  const [fontSize, setFontSize] = useState(16);
  const [lineHeight, setLineHeight] = useState(1.8);
  const [readingTheme, setReadingTheme] = useState<ReadingTheme>('light');
  const [showSettings, setShowSettings] = useState(false);
  const [readingProgress, setReadingProgress] = useState(0);

  const pretextMeasurement = usePretextMeasurement();
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) setUser(JSON.parse(userStr));
    // Load reading preferences
    const savedFontSize = localStorage.getItem('reading_fontSize');
    const savedLineHeight = localStorage.getItem('reading_lineHeight');
    const savedTheme = localStorage.getItem('reading_theme');
    if (savedFontSize) setFontSize(parseInt(savedFontSize));
    if (savedLineHeight) setLineHeight(parseFloat(savedLineHeight));
    if (savedTheme) setReadingTheme(savedTheme as ReadingTheme);
  }, []);

  useEffect(() => {
    if (novelId && chapterId) fetchChapter();
  }, [novelId, chapterId, user?.id]);

  // Track reading progress
  useEffect(() => {
    const handleScroll = () => {
      if (!contentRef.current) return;
      const rect = contentRef.current.getBoundingClientRect();
      const totalHeight = rect.height;
      const scrolled = Math.max(0, -rect.top);
      const progress = Math.min(100, (scrolled / (totalHeight - window.innerHeight)) * 100);
      setReadingProgress(Math.max(0, progress));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [chapter]);

  // Save reading preferences
  useEffect(() => {
    localStorage.setItem('reading_fontSize', String(fontSize));
  }, [fontSize]);
  useEffect(() => {
    localStorage.setItem('reading_lineHeight', String(lineHeight));
  }, [lineHeight]);
  useEffect(() => {
    localStorage.setItem('reading_theme', readingTheme);
  }, [readingTheme]);

  useEffect(() => {
    if (chapter && chapter.is_readable && pretextMeasurement.enabled && contentRef.current) {
      const containerWidth = contentRef.current.offsetWidth - 32;
      const font = `${fontSize}px Inter, system-ui, sans-serif`;
      const lh = fontSize * lineHeight;
      pretextMeasurement.measureText(chapter.content, font, containerWidth, lh);
    }
  }, [chapter, pretextMeasurement.enabled, fontSize, lineHeight]);

  const fetchChapter = async () => {
    setLoading(true);
    try {
      const url = user?.id
        ? `/api/novels/${novelId}/chapters/${chapterId}?userId=${user.id}`
        : `/api/novels/${novelId}/chapters/${chapterId}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setChapter(data.chapter);
        fetchNovelInfo();
        fetchAdjacentChapters();
      }
    } catch (error) {
      console.error('获取章节内容失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchNovelInfo = async () => {
    try {
      const res = await fetch(`/api/novels/${novelId}`);
      const data = await res.json();
      if (data.success) setNovel(data.novel);
    } catch (error) {
      console.error('获取小说信息失败:', error);
    }
  };

  const fetchAdjacentChapters = async () => {
    try {
      const url = user?.id
        ? `/api/novels/${novelId}/chapters?userId=${user.id}&publishedOnly=false`
        : `/api/novels/${novelId}/chapters`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success && data.chapters) {
        const currentIndex = data.chapters.findIndex((c: Chapter) => c.id === parseInt(chapterId));
        if (currentIndex > 0) setPrevChapter(data.chapters[currentIndex - 1]);
        if (currentIndex < data.chapters.length - 1) setNextChapter(data.chapters[currentIndex + 1]);
      }
    } catch (error) {
      console.error('获取相邻章节失败:', error);
    }
  };

  const handlePurchase = async () => {
    if (!user) { alert('请先登录'); return; }
    try {
      const res = await fetch(`/api/novels/${novelId}/chapters/${chapterId}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id })
      });
      const data = await res.json();
      if (data.success) {
        alert('购买成功！');
        setPurchaseDialogOpen(false);
        fetchChapter();
      } else {
        alert(data.error || '购买失败');
      }
    } catch {
      alert('购买失败');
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
        body: JSON.stringify({ userId: user.id, amount, message: rewardMessage, chapterId: parseInt(chapterId) })
      });
      const data = await res.json();
      if (data.success) {
        alert(`打赏成功！感谢您的 ${amount} 火币`);
        setRewardDialogOpen(false);
        setRewardAmount('10');
        setRewardMessage('');
      } else {
        alert(data.error || '打赏失败');
      }
    } catch {
      alert('打赏失败');
    }
  };

  const formatNumber = (num: number) => {
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return num.toString();
  };

  const themeStyles: Record<ReadingTheme, { bg: string; text: string; card: string; border: string }> = {
    light: { bg: 'bg-[#0f1117]', text: 'text-[#e5e7eb]', card: 'bg-[#181b22]', border: 'border-[#23272f]' },
    warm: { bg: 'bg-amber-500/10/50', text: 'text-amber-200/80', card: 'bg-amber-500/10/30', border: 'border-amber-500/20' },
    dark: { bg: 'bg-gray-900', text: 'text-[#6b7280]', card: 'bg-gray-800', border: 'border-gray-700' },
  };

  const currentTheme = themeStyles[readingTheme];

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

  if (!chapter) {
    return (
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        <div className="max-w-2xl mx-auto px-4 py-12 text-center">
          <div className="w-16 h-16 bg-[#23272f] rounded-xl flex items-center justify-center mx-auto mb-4">
            <FileTextIcon size={28} className="text-[#6b7280]" />
          </div>
          <p className="text-[#9ca3af] mb-4">章节不存在</p>
          <Button variant="outline" onClick={() => router.push(`/novels/${novelId}`)}>
            返回小说详情
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="章节" showRightPanel={false}>
    <div className={`min-h-screen ${currentTheme.bg} pb-20 lg:pb-0 transition-colors duration-300`}>
      {pretextMeasurement.enabled && <Watermark />}

      {/* Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-transparent">
        <div
          className="h-full bg-gray-900/20 transition-all duration-150"
          style={{ width: `${readingProgress}%` }}
        />
      </div>

      {/* Header */}
      <header className={`sticky top-0 z-40 ${readingTheme === 'dark' ? 'lg-topbar' : 'lg-topbar !bg-white/90'} border-b ${currentTheme.border}`}>
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push(`/novels/${novelId}`)}
              className={`p-2 rounded-full transition-colors ${readingTheme === 'dark' ? 'hover:bg-gray-800 text-[#6b7280]' : 'hover:bg-[#23272f]'}`}
            >
              <ChevronLeftIcon size={20} />
            </button>
            <div className="flex-1 min-w-0">
              <p className={`text-xs truncate ${readingTheme === 'dark' ? 'text-[#9ca3af]' : 'text-[#9ca3af]'}`}>{novel?.title || '小说'}</p>
              <p className={`text-sm font-medium truncate ${readingTheme === 'dark' ? 'text-gray-200' : 'text-[#f9fafb]'}`}>
                第{chapter.chapter_number}章 {chapter.title}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowSettings(!showSettings)}
                className={`p-2 rounded-full transition-colors ${showSettings ? 'bg-gray-900 text-white' : readingTheme === 'dark' ? 'hover:bg-gray-800 text-[#6b7280]' : 'hover:bg-[#23272f] text-[#9ca3af]'}`}
              >
                <SettingsIcon size={18} />
              </button>
              <button
                onClick={() => setShareDialogOpen(true)}
                className={`p-2 rounded-full transition-colors ${readingTheme === 'dark' ? 'hover:bg-gray-800 text-[#6b7280]' : 'hover:bg-[#23272f] text-[#9ca3af]'}`}
              >
                <ShareIcon size={18} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Reading Settings Panel */}
      {showSettings && (
        <div className={`sticky top-[57px] z-30 ${readingTheme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-[#181b22] border-[#23272f]'} border-b shadow-sm`}>
          <div className="max-w-2xl mx-auto px-4 py-4">
            <div className="space-y-4">
              {/* Font Size */}
              <div className="flex items-center gap-4">
                <span className={`text-xs w-12 ${readingTheme === 'dark' ? 'text-[#6b7280]' : 'text-[#9ca3af]'}`}>字号</span>
                <div className="flex-1 flex items-center gap-3">
                  <button
                    onClick={() => setFontSize(Math.max(12, fontSize - 1))}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold transition-colors ${
                      readingTheme === 'dark' ? 'bg-gray-700 text-[#6b7280] hover:bg-gray-600' : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                    }`}
                  >
                    A-
                  </button>
                  <div className="flex-1 flex items-center gap-1">
                    {[14, 16, 18, 20, 22].map(size => (
                      <button
                        key={size}
                        onClick={() => setFontSize(size)}
                        className={`flex-1 h-8 rounded-lg text-xs font-medium transition-colors ${
                          fontSize === size
                            ? 'bg-gray-900 text-white'
                            : readingTheme === 'dark' ? 'bg-gray-700 text-[#6b7280]' : 'bg-[#23272f] text-[#9ca3af]'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setFontSize(Math.min(24, fontSize + 1))}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold transition-colors ${
                      readingTheme === 'dark' ? 'bg-gray-700 text-[#6b7280] hover:bg-gray-600' : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                    }`}
                  >
                    A+
                  </button>
                </div>
              </div>

              {/* Line Height */}
              <div className="flex items-center gap-4">
                <span className={`text-xs w-12 ${readingTheme === 'dark' ? 'text-[#6b7280]' : 'text-[#9ca3af]'}`}>行距</span>
                <div className="flex-1 flex gap-2">
                  {[1.5, 1.8, 2.0, 2.5].map(lh => (
                    <button
                      key={lh}
                      onClick={() => setLineHeight(lh)}
                      className={`flex-1 h-8 rounded-lg text-xs font-medium transition-colors ${
                        lineHeight === lh
                          ? 'bg-gray-900 text-white'
                          : readingTheme === 'dark' ? 'bg-gray-700 text-[#6b7280]' : 'bg-[#23272f] text-[#9ca3af]'
                      }`}
                    >
                      {lh === 1.5 ? '紧凑' : lh === 1.8 ? '适中' : lh === 2.0 ? '宽松' : '很大'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme */}
              <div className="flex items-center gap-4">
                <span className={`text-xs w-12 ${readingTheme === 'dark' ? 'text-[#6b7280]' : 'text-[#9ca3af]'}`}>主题</span>
                <div className="flex-1 flex gap-2">
                  {([
                    { key: 'light' as ReadingTheme, label: '白', icon: SunIcon, bg: 'bg-[#181b22]', text: 'text-[#f9fafb]' },
                    { key: 'warm' as ReadingTheme, label: '暖', icon: BookOpenIcon, bg: 'bg-amber-500/15', text: 'text-amber-200' },
                    { key: 'dark' as ReadingTheme, label: '夜', icon: MoonIcon, bg: 'bg-gray-800', text: 'text-gray-200' },
                  ]).map(({ key, label, bg, text }) => (
                    <button
                      key={key}
                      onClick={() => setReadingTheme(key)}
                      className={`flex-1 h-8 rounded-lg text-xs font-medium transition-all ${bg} ${text} ${
                        readingTheme === key ? 'ring-2 ring-gray-900 ring-offset-2' : ''
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Chapter Title */}
        <div className="text-center mb-8">
          {pretextMeasurement.enabled ? (
            <TextAnimate
              text={`第${chapter.chapter_number}章 ${chapter.title}`}
              className={`text-xl font-bold ${readingTheme === 'dark' ? 'text-gray-100' : 'text-[#f9fafb]'}`}
              stagger={20}
            />
          ) : (
            <h1 className={`text-xl font-bold mb-2 ${readingTheme === 'dark' ? 'text-gray-100' : 'text-[#f9fafb]'}`}>
              第{chapter.chapter_number}章 {chapter.title}
            </h1>
          )}
          <div className="flex items-center justify-center gap-3 text-xs">
            <span className={readingTheme === 'dark' ? 'text-[#9ca3af]' : 'text-[#6b7280]'}>
              {formatNumber(chapter.word_count)}字
            </span>
            {chapter.is_paid && !chapter.is_purchased && (
              <span className="px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 text-xs font-medium">
                {chapter.price}币
              </span>
            )}
          </div>
        </div>

        {/* Chapter Content */}
        <Card className={`${currentTheme.card} ${currentTheme.border} shadow-sm`}>
          <CardContent className="p-5 sm:p-6">
            {!chapter.is_readable ? (
              <div className="text-center py-12">
                <div className={`w-16 h-16 mx-auto mb-4 rounded-xl flex items-center justify-center ${readingTheme === 'dark' ? 'bg-gray-700' : 'bg-[#23272f]'}`}>
                  <LockIcon size={28} className={readingTheme === 'dark' ? 'text-[#9ca3af]' : 'text-[#6b7280]'} />
                </div>
                <h3 className={`text-lg font-bold mb-2 ${readingTheme === 'dark' ? 'text-gray-200' : 'text-[#f9fafb]'}`}>付费章节</h3>
                <p className={`text-sm mb-4 ${readingTheme === 'dark' ? 'text-[#6b7280]' : 'text-[#9ca3af]'}`}>
                  本章为付费章节，支付 {chapter.price} 火币后即可阅读
                </p>
                <Dialog open={purchaseDialogOpen} onOpenChange={setPurchaseDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-gray-900 hover:bg-gray-800 text-white">
                      <FlameIcon size={16} className="mr-2" />
                      购买本章 ({chapter.price} 火币)
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-sm">
                    <DialogHeader>
                      <DialogTitle>确认购买</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="lg-soft p-4 rounded-xl">
                        <p className="font-medium text-sm mb-1 text-[#f9fafb]">
                          第{chapter.chapter_number}章 {chapter.title}
                        </p>
                        <p className="text-sm text-[#9ca3af]">价格: {chapter.price} 火币</p>
                      </div>
                      <Button onClick={handlePurchase} className="w-full bg-gray-900 hover:bg-gray-800 text-white h-11 rounded-xl">
                        确认购买
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            ) : (
              <div ref={contentRef}>
                {pretextMeasurement.enabled ? (
                  <ContentAnimate>
                    <div
                      className={`whitespace-pre-wrap ${currentTheme.text} transition-all duration-200`}
                      style={{ fontSize: `${fontSize}px`, lineHeight }}
                    >
                      {chapter.content}
                    </div>
                  </ContentAnimate>
                ) : (
                  <div
                    className={`whitespace-pre-wrap ${currentTheme.text} transition-all duration-200`}
                    style={{ fontSize: `${fontSize}px`, lineHeight }}
                  >
                    {chapter.content}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chapter Navigation */}
        <div className="flex justify-between items-center mt-6 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => prevChapter && router.push(`/novels/${novelId}/chapters/${prevChapter.id}`)}
            disabled={!prevChapter}
            className={`rounded-lg ${readingTheme === 'dark' ? 'border-gray-700 text-[#6b7280] hover:bg-gray-800' : ''}`}
          >
            <ChevronLeftIcon size={14} className="mr-1" />
            上一章
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/novels/${novelId}`)}
            className={`rounded-lg ${readingTheme === 'dark' ? 'border-gray-700 text-[#6b7280] hover:bg-gray-800' : ''}`}
          >
            <ListIcon size={14} className="mr-1" />
            目录
          </Button>
          <button
            onClick={() => setRewardDialogOpen(true)}
            className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              readingTheme === 'dark' ? 'bg-gray-800 text-[#6b7280] hover:bg-gray-700' : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
            }`}
          >
            <GiftIcon size={14} />
            打赏
          </button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => nextChapter && router.push(`/novels/${novelId}/chapters/${nextChapter.id}`)}
            disabled={!nextChapter}
            className={`rounded-lg ${readingTheme === 'dark' ? 'border-gray-700 text-[#6b7280] hover:bg-gray-800' : ''}`}
          >
            下一章
            <ChevronRightIcon size={14} className="ml-1" />
          </Button>
        </div>

        {/* Progress indicator */}
        <div className={`text-center mt-4 text-xs ${readingTheme === 'dark' ? 'text-[#9ca3af]' : 'text-[#6b7280]'}`}>
          {Math.round(readingProgress)}% 已读
        </div>
      </div>

      {/* Reward Dialog */}
      <Dialog open={rewardDialogOpen} onOpenChange={setRewardDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GiftIcon size={18} />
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
                      rewardAmount === amount ? 'bg-gray-900 text-white' : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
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
                placeholder="写一句鼓励的话..."
                rows={2}
              />
            </div>
            <Button onClick={handleReward} className="w-full bg-gray-900 hover:bg-gray-800 text-white h-11 rounded-xl">
              确认打赏 {rewardAmount} 火币
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Share Dialog */}
      {chapter && novel && (
        <NovelShareModal
          open={shareDialogOpen}
          onOpenChange={setShareDialogOpen}
          novelTitle={novel.title}
          chapters={[{
            id: chapter.id,
            chapter_number: chapter.chapter_number,
            title: chapter.title,
            content: chapter.content,
            word_count: chapter.word_count
          }]}
          shareUrl="https://example.com/"
        />
      )}

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
