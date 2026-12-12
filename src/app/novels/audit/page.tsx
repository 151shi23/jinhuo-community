'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ChevronLeft,
  CheckCircle,
  XCircle,
  FileText,
  User,
  Clock,
  Book,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Novel {
  id: number;
  title: string;
  description: string;
  author_name: string;
  author_id: number;
  category_name: string;
  tags: string[];
  status: string;
  is_paid: boolean;
  word_count: number;
  audit_status: string;
  created_at: string;
}

export default function AuditPage() {
  const router = useRouter();
  const [novels, setNovels] = useState<Novel[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNovel, setSelectedNovel] = useState<Novel | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [userId, setUserId] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    // 检查用户权限
    const storedUserId = localStorage.getItem('userId');
    const storedRole = localStorage.getItem('userRole');

    if (storedUserId) {
      setUserId(parseInt(storedUserId));
      if (storedRole === 'admin') {
        setIsAdmin(true);
        fetchPendingNovels();
      } else {
        toast.error('您没有权限访问此页面');
        router.push('/login');
      }
    } else {
      toast.error('请先登录');
      router.push('/login');
    }
  }, []);

  const fetchPendingNovels = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/novels/audit/pending');
      const data = await res.json();

      if (data.success) {
        setNovels(data.novels);
      }
    } catch (error) {
      console.error('获取待审核列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedNovel || !userId) return;

    try {
      const res = await fetch(`/api/novels/audit/${selectedNovel.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminId: userId })
      });

      const data = await res.json();

      if (data.success) {
        toast.success('审核通过');
        setApproveDialogOpen(false);
        setSelectedNovel(null);
        fetchPendingNovels();
      } else {
        toast.error(data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核通过失败:', error);
      toast.error('服务器错误');
    }
  };

  const handleReject = async () => {
    if (!selectedNovel || !userId) return;

    if (!rejectReason.trim()) {
      toast.error('请填写拒绝原因');
      return;
    }

    try {
      const res = await fetch(`/api/novels/audit/${selectedNovel.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminId: userId,
          reason: rejectReason
        })
      });

      const data = await res.json();

      if (data.success) {
        toast.success('已拒绝');
        setRejectDialogOpen(false);
        setSelectedNovel(null);
        setRejectReason('');
        fetchPendingNovels();
      } else {
        toast.error(data.error || '拒绝失败');
      }
    } catch (error) {
      console.error('拒绝失败:', error);
      toast.error('服务器错误');
    }
  };

  const getStatusText = (status: string) => {
    const statusMap: Record<string, string> = {
      ongoing: '连载中',
      completed: '已完结',
      paused: '暂停'
    };
    return statusMap[status] || status;
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-500">您没有权限访问此页面</p>
      </div>
    );
  }

  return (
    <ResponsiveLayout title="小说审核" showRightPanel={false}>
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* 顶部导航 */}
      <div className="lg-soft">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push('/home')}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                返回首页
              </Button>
              <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
                小说审核管理
              </h1>
            </div>
            <Badge variant="secondary">
              待审核: {novels.length}
            </Badge>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-slate-500">加载中...</p>
          </div>
        ) : novels.length === 0 ? (
          <Card>
            <CardContent className="py-12">
              <div className="text-center">
                <FileText className="w-16 h-16 mx-auto text-slate-300 mb-4" />
                <h3 className="text-lg font-medium mb-2">没有待审核的小说</h3>
                <p className="text-slate-500">所有小说都已审核完成</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {novels.map((novel) => (
              <Card key={novel.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-bold text-xl mb-2">{novel.title}</h3>
                      <div className="flex items-center space-x-4 text-sm text-slate-500 mb-2">
                        <div className="flex items-center">
                          <User className="w-4 h-4 mr-1" />
                          <span>{novel.author_name}</span>
                        </div>
                        <div className="flex items-center">
                          <Book className="w-4 h-4 mr-1" />
                          <span>{novel.category_name}</span>
                        </div>
                        <Badge>{getStatusText(novel.status)}</Badge>
                        {novel.is_paid && (
                          <Badge className="bg-amber-500">🔥 付费</Badge>
                        )}
                      </div>
                      <div className="flex items-center space-x-2 text-sm text-slate-400">
                        <Clock className="w-3 h-3" />
                        <span>提交于 {new Date(novel.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <h4 className="font-medium mb-2 text-sm text-slate-600 dark:text-slate-400">作品简介</h4>
                    <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
                      {novel.description}
                    </p>
                  </div>

                  {novel.tags && novel.tags.length > 0 && (
                    <div className="mb-4">
                      <h4 className="font-medium mb-2 text-sm text-slate-600 dark:text-slate-400">标签</h4>
                      <div className="flex flex-wrap gap-2">
                        {novel.tags.map((tag, index) => (
                          <Badge key={index} variant="secondary">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end space-x-2 pt-4 border-t">
                    <Button
                      variant="outline"
                      onClick={() => router.push(`/novels/${novel.id}`)}
                    >
                      预览
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSelectedNovel(novel);
                        setRejectDialogOpen(true);
                      }}
                      className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                    >
                      <XCircle className="w-4 h-4 mr-2" />
                      拒绝
                    </Button>
                    <Button
                      onClick={() => {
                        setSelectedNovel(novel);
                        setApproveDialogOpen(true);
                      }}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      通过
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* 审核通过对话框 */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认通过</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-slate-600 dark:text-slate-400">
              确定要通过这本小说的审核吗？
            </p>
            <p className="font-medium">{selectedNovel?.title}</p>
            <Button onClick={handleApprove} className="w-full bg-green-600 hover:bg-green-700">
              确认通过
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 审核拒绝对话框 */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>拒绝原因</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-slate-600 dark:text-slate-400">
              请填写拒绝原因，作者将收到通知。
            </p>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="请输入拒绝原因..."
              rows={4}
            />
            <Button onClick={handleReject} className="w-full bg-red-600 hover:bg-red-700">
              确认拒绝
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </ResponsiveLayout>
  );
}
