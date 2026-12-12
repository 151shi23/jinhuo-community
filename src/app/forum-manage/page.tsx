'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { LoadingIcon, TrashIcon, EditIcon } from '@/components/ui-icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Post {
  id: number;
  title: string;
  content: string;
  author: string;
  category: string;
  createdAt: string;
  likes: number;
  comments: any[];
}

export default function ForumManagePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    // 检查管理员权限
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }

    const userData = JSON.parse(userStr);
    const adminEmails = [
      'admin1@example.com',
      'admin2@example.com',
      'superadmin@example.com'
    ];

    if (!adminEmails.includes(userData.email)) {
      router.push('/login');
      return;
    }

    setUser(userData);
    loadPosts();
  }, [router]);

  const loadPosts = async () => {
    try {
      const response = await fetch('/api/posts/list?limit=100');
      const data = await response.json();

      if (data.success) {
        setPosts(data.posts || []);
      }
    } catch (error) {
      console.error('加载帖子失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePost = async (postId: number) => {
    if (!confirm('确定要删除这条帖子吗？')) {
      return;
    }

    setDeletingId(postId);

    try {
      const params = new URLSearchParams();
      if (user?.id) params.append('userId', user.id.toString());
      if (user?.email) params.append('userEmail', user.email);
      
      const response = await fetch(`/api/posts/${postId}?${params.toString()}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (data.success) {
        setPosts(posts.filter(post => post.id !== postId));
        alert('删除成功');
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除帖子失败:', error);
      alert('删除失败，请重试');
    } finally {
      setDeletingId(null);
    }
  };

  const handleViewPost = (postId: number) => {
    router.push(`/posts/${postId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <LoadingIcon className="w-12 h-12 text-blue-500 animate-spin" />
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="论坛管理" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部标题栏 */}
      <div className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between h-14">
            <button
              onClick={() => router.back()}
              className="p-2 -ml-2 hover:bg-[#23272f] rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-lg font-semibold text-[#f9fafb]">论坛管理</h1>
            <div className="w-9"></div>
          </div>
        </div>
      </div>

      {/* 内容区域 */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* 统计卡片 */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="lg-card rounded-xl p-4">
            <div className="text-2xl font-bold text-blue-400">{posts.length}</div>
            <div className="text-sm text-[#9ca3af]">总帖子数</div>
          </div>
          <div className="lg-card rounded-xl p-4">
            <div className="text-2xl font-bold text-green-400">
              {posts.reduce((sum, post) => sum + post.comments.length, 0)}
            </div>
            <div className="text-sm text-[#9ca3af]">总评论数</div>
          </div>
        </div>

        {/* 帖子列表 */}
        <div className="lg-card rounded-xl overflow-hidden">
          {posts.length === 0 ? (
            <div className="p-8 text-center text-[#9ca3af]">
              <svg className="w-16 h-16 mx-auto mb-4 text-[#6b7280]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
              </svg>
              <p>暂无帖子</p>
            </div>
          ) : (
            posts.map((post, index) => (
              <div
                key={post.id}
                className={`p-4 hover:bg-[#0f1117] transition-colors ${
                  index !== posts.length - 1 ? 'border-b border-[#23272f]' : ''
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h3 className="font-medium text-[#f9fafb] mb-1">{post.title}</h3>
                    <div className="flex items-center space-x-2 text-xs text-[#9ca3af]">
                      <span>{post.author}</span>
                      <span>•</span>
                      <span>{post.category}</span>
                      <span>•</span>
                      <span>{post.createdAt}</span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleViewPost(post.id)}
                      className="p-2 text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors"
                      title="查看详情"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDeletePost(post.id)}
                      disabled={deletingId === post.id}
                      className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50"
                      title="删除帖子"
                    >
                      {deletingId === post.id ? (
                        <LoadingIcon className="w-4 h-4 animate-spin" />
                      ) : (
                        <TrashIcon className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <p className="text-sm text-[#9ca3af] line-clamp-2 mb-2">{post.content}</p>
                <div className="flex items-center space-x-4 text-xs text-[#9ca3af]">
                  <span className="flex items-center">
                    <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                    {post.likes}
                  </span>
                  <span className="flex items-center">
                    <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    {post.comments.length}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 底部导航栏 */}
      <BottomNavigation activeTab="profile" />
    </div>
    </ResponsiveLayout>
  );
}
