'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BookOpenIcon, CheckIcon, XIcon, EyeIcon, RefreshIcon, ShieldIcon, UserIcon, CalendarIcon } from '@/components/icons';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

interface Novel {
  id: number;
  title: string;
  description: string;
  author_name: string;
  author_email: string;
  author_experience?: number;
  author_fire_coins?: number;
  author_created_at?: string;
  category_name: string;
  category_icon: string;
  status: string;
  novel_status: string;
  cover: string | null;
  word_count: number;
  chapter_count: number;
  tags: string[];
  created_at: string;
  audit_remark?: string;
}

interface AuthorStats {
  id: number;
  username: string;
  email: string;
  experience: number;
  fire_coins: number;
  created_at: string;
  novel_count: number;
  is_verified: boolean;
}

export default function NovelAuditPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pendingNovels, setPendingNovels] = useState<Novel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedNovel, setSelectedNovel] = useState<Novel | null>(null);
  const [authorStats, setAuthorStats] = useState<AuthorStats | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    const adminCheck = ADMIN_EMAILS.includes(userData.email || '');
    setIsAdmin(adminCheck);
    
    if (!adminCheck) {
      router.push('/home');
      return;
    }
    
    loadPendingNovels();
  }, [router]);

  const loadPendingNovels = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/novels/audit/pending');
      const data = await res.json();
      
      if (data.success) {
        setPendingNovels(data.novels || []);
      }
    } catch (error) {
      console.error('加载待审核小说失败:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadAuthorStats = async (authorId: number) => {
    try {
      const res = await fetch(`/api/users/${authorId}/stats`);
      const data = await res.json();
      
      if (data.success) {
        setAuthorStats(data.stats);
      }
    } catch (error) {
      console.error('加载作者统计失败:', error);
    }
  };

  const handleApprove = async (novelId: number) => {
    if (!confirm('确定通过该小说的审核？')) return;
    
    try {
      const res = await fetch(`/api/novels/${novelId}/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve' }),
      });
      
      const data = await res.json();
      if (data.success) {
        loadPendingNovels();
        setSelectedNovel(null);
        setAuthorStats(null);
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('操作失败');
    }
  };

  const handleReject = async (novelId: number) => {
    const reason = prompt('请输入拒绝理由（可选）：');
    if (reason === null) return;
    
    try {
      const res = await fetch(`/api/novels/${novelId}/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject', reason }),
      });
      
      const data = await res.json();
      if (data.success) {
        loadPendingNovels();
        setSelectedNovel(null);
        setAuthorStats(null);
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('操作失败');
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadPendingNovels();
  };

  const handleViewDetail = (novel: Novel) => {
    setSelectedNovel(novel);
    // 加载作者信息（从novel对象中获取）
    setAuthorStats({
      id: 0, // 临时ID
      username: novel.author_name,
      email: novel.author_email,
      experience: novel.author_experience || 0,
      fire_coins: novel.author_fire_coins || 0,
      created_at: novel.author_created_at || novel.created_at,
      novel_count: 0, // 需要从API获取
      is_verified: false,
    });
  };

  const formatNumber = (num: number) => {
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return num.toString();
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN');
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-center">
          <ShieldIcon size={48} className="mx-auto text-[#6b7280] mb-4" />
          <h2 className="text-lg font-medium text-[#f9fafb]">无权访问</h2>
          <p className="text-sm text-[#9ca3af] mt-2">此页面仅管理员可访问</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1117] pb-20">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => {
                  if (selectedNovel) {
                    setSelectedNovel(null);
                    setAuthorStats(null);
                  } else {
                    router.back();
                  }
                }}
                className="p-2 hover:bg-[#23272f] rounded-full transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <h1 className="text-lg font-bold text-[#f9fafb]">
                {selectedNovel ? '审核详情' : '小说审核'}
              </h1>
            </div>
            
            {!selectedNovel && (
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="p-2 bg-[#23272f] hover:bg-[#2d323c] rounded-full transition-colors"
              >
                <RefreshIcon size={16} className={refreshing ? 'animate-spin' : ''} />
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* 审核详情视图 */}
        {selectedNovel && authorStats ? (
          <div className="space-y-4">
            {/* 作者信息卡片 */}
            <Card className="border-[#23272f]">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
                      <UserIcon size={20} className="text-white" />
                    </div>
                    <div>
                      <h3 className="font-bold text-[#f9fafb]">{authorStats.username}</h3>
                      <p className="text-xs text-[#9ca3af]">{authorStats.email}</p>
                    </div>
                  </div>
                  {authorStats.is_verified && (
                    <Badge className="bg-blue-500/15 text-blue-300">
                      <ShieldIcon size={12} className="mr-1" />
                      已认证作者
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-3 bg-[#0f1117] rounded-lg">
                    <p className="text-lg font-bold text-[#f9fafb]">{formatNumber(authorStats.experience)}</p>
                        <p className="text-xs text-[#9ca3af]">经验值</p>
                  </div>
                  <div className="text-center p-3 bg-[#0f1117] rounded-lg">
                    <p className="text-lg font-bold text-orange-400">{formatNumber(authorStats.fire_coins)}</p>
                    <p className="text-xs text-[#9ca3af]">火币</p>
                  </div>
                  <div className="text-center p-3 bg-[#0f1117] rounded-lg">
                    <p className="text-lg font-bold text-[#f9fafb]">{authorStats.novel_count || 0}</p>
                    <p className="text-xs text-[#9ca3af]">小说数</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-[#9ca3af]">
                  <span>注册时间: {formatDate(authorStats.created_at)}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => alert('认证功能开发中')}
                    className="h-6 text-xs"
                  >
                    <ShieldIcon size={12} className="mr-1" />
                    {authorStats.is_verified ? '管理认证' : '认证作者'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 小说详情卡片 */}
            <Card className="border-[#23272f]">
              <CardHeader>
                <div className="flex gap-4">
                  {/* 封面 */}
                  <div className="w-24 h-32 bg-gradient-to-br from-orange-100 to-amber-100 rounded-lg flex-shrink-0 overflow-hidden">
                    {selectedNovel.cover ? (
                      <img
                        src={selectedNovel.cover}
                        alt={selectedNovel.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full text-3xl">
                        📖
                      </div>
                    )}
                  </div>

                  {/* 基本信息 */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-bold text-base text-[#f9fafb] line-clamp-1">{selectedNovel.title}</h3>
                      <div className="flex gap-1 flex-shrink-0">
                        <Badge className="bg-yellow-500/15 text-yellow-300 text-xs">
                          待审核
                        </Badge>
                        <Badge className="bg-[#23272f] text-[#e5e7eb] text-xs">
                          {selectedNovel.novel_status === 'ongoing' ? '连载中' : 
                           selectedNovel.novel_status === 'completed' ? '已完结' : '暂停'}
                        </Badge>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-sm text-[#9ca3af]">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#e5e7eb]">分类：</span>
                        <span>{selectedNovel.category_icon} {selectedNovel.category_name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#e5e7eb]">字数：</span>
                        <span>{formatNumber(selectedNovel.word_count)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#e5e7eb]">章节：</span>
                        <span>{selectedNovel.chapter_count} 章</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#e5e7eb]">提交时间：</span>
                        <span>{formatDate(selectedNovel.created_at)}</span>
                      </div>
                    </div>

                    {/* 标签 */}
                    {selectedNovel.tags && selectedNovel.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {selectedNovel.tags.map((tag, index) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                {/* 简介 */}
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-[#e5e7eb] mb-2">简介</h4>
                  <div className="p-3 bg-[#0f1117] rounded-lg">
                    <p className="text-sm text-[#9ca3af] whitespace-pre-wrap">{selectedNovel.description}</p>
                  </div>
                </div>

                {/* 操作按钮 */}
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => router.push(`/novels/${selectedNovel.id}`)}
                    variant="outline"
                    className="flex-1"
                  >
                    <EyeIcon size={14} className="mr-2" />
                    查看完整内容
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleApprove(selectedNovel.id)}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    <CheckIcon size={14} className="mr-2" />
                    通过
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleReject(selectedNovel.id)}
                    className="flex-1 bg-red-600 hover:bg-red-700"
                  >
                    <XIcon size={14} className="mr-2" />
                    拒绝
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          /* 列表视图 */
          <>
            {/* 统计卡片 */}
            <div className="mb-6">
              <Card className="border-[#23272f]">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center">
                      <BookOpenIcon size={24} className="text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-sm font-medium text-[#f9fafb]">待审核小说</h3>
                      <p className="text-2xl font-bold text-[#f9fafb] mt-1">{pendingNovels.length}</p>
                    </div>
                    <Badge className="bg-orange-500/15 text-orange-300">
                      待处理
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* 小说列表 */}
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto"></div>
                <p className="mt-4 text-sm text-[#9ca3af]">加载中...</p>
              </div>
            ) : pendingNovels.length === 0 ? (
              <Card className="border-[#23272f]">
                <CardContent className="py-12">
                  <div className="text-center">
                    <div className="w-16 h-16 bg-[#23272f] rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckIcon size={32} className="text-[#6b7280]" />
                    </div>
                    <h3 className="text-sm font-medium mb-2 text-[#f9fafb]">暂无待审核小说</h3>
                    <p className="text-xs text-[#9ca3af]">所有小说已处理完毕</p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {pendingNovels.map((novel) => (
                  <Card key={novel.id} className="border-[#23272f] hover:shadow-md transition-shadow cursor-pointer" onClick={() => handleViewDetail(novel)}>
                    <CardHeader className="pb-3">
                      <div className="flex gap-4">
                        {/* 封面 */}
                        <div className="w-20 h-28 bg-gradient-to-br from-orange-100 to-amber-100 rounded-lg flex-shrink-0 overflow-hidden">
                          {novel.cover ? (
                            <img
                              src={novel.cover}
                              alt={novel.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="flex items-center justify-center h-full text-2xl">
                              📖
                            </div>
                          )}
                        </div>

                        {/* 信息 */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <h3 className="font-bold text-sm text-[#f9fafb] line-clamp-1">{novel.title}</h3>
                            <div className="flex gap-1 flex-shrink-0">
                              <Badge className="bg-yellow-500/15 text-yellow-300 text-[10px]">
                                待审核
                              </Badge>
                            </div>
                          </div>

                          <div className="space-y-1 text-xs text-[#9ca3af]">
                            <div className="flex items-center gap-1">
                              <UserIcon size={12} className="text-[#6b7280]" />
                              <span>{novel.author_name}</span>
                              {novel.author_experience && novel.author_experience > 1000 && (
                                <Badge className="bg-blue-500/15 text-blue-300 text-[10px]">老作者</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              <BookOpenIcon size={12} className="text-[#6b7280]" />
                              <span>{novel.category_icon} {novel.category_name}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span>{formatNumber(novel.word_count)}字</span>
                              <span>{novel.chapter_count}章</span>
                              <span className="text-[#6b7280]">{formatDate(novel.created_at)}</span>
                            </div>
                          </div>

                          {/* 简介预览 */}
                          <p className="text-xs text-[#6b7280] line-clamp-2 mt-2">{novel.description}</p>
                        </div>

                        {/* 箭头 */}
                        <div className="flex items-center">
                          <svg className="w-5 h-5 text-[#6b7280]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
