'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeftIcon, SendIcon, SearchIcon, CheckIcon, UsersIcon, FileTextIcon, MegaphoneIcon, GiftIcon } from '@/components/icons';

interface User {
  id: number;
  username: string;
  email: string;
  avatar: string;
}

interface Post {
  id: number;
  title: string;
  author_username: string;
}

interface Announcement {
  id: number;
  title: string;
  type: string;
}

export default function AdminMailPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // 表单状态
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mailType, setMailType] = useState('normal');
  const [fireCoinsReward, setFireCoinsReward] = useState(0);
  const [contributionPointsReward, setContributionPointsReward] = useState(0);
  const [claimCondition, setClaimCondition] = useState('none');
  const [conditionTargetType, setConditionTargetType] = useState('');
  const [conditionTargetId, setConditionTargetId] = useState('');

  // 目标用户
  const [targetType, setTargetType] = useState<'all' | 'selected'>('all');
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  // 引用内容
  const [referencedPosts, setReferencedPosts] = useState<Post[]>([]);
  const [referencedAnnouncements, setReferencedAnnouncements] = useState<Announcement[]>([]);
  const [referencedUsers, setReferencedUsers] = useState<User[]>([]);
  const [postSearch, setPostSearch] = useState('');
  const [postResults, setPostResults] = useState<Post[]>([]);
  const [announcementResults, setAnnouncementResults] = useState<Announcement[]>([]);
  const [showPostSearch, setShowPostSearch] = useState(false);
  const [showAnnouncementSearch, setShowAnnouncementSearch] = useState(false);

  useEffect(() => {
    checkAdmin();
  }, []);

  const checkAdmin = async () => {
    try {
      setLoading(true);
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        router.push('/login');
        return;
      }
      const userData = JSON.parse(userStr);
      if (userData.role !== 'admin') {
        router.push('/home');
        return;
      }
    } catch (err) {
      router.push('/login');
    } finally {
      setLoading(false);
    }
  };

  // 搜索用户
  const searchUsers = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    setSearchingUsers(true);
    try {
      const userStr = localStorage.getItem('user');
      const userData = userStr ? JSON.parse(userStr) : null;
      const token = userData?.id?.toString() || localStorage.getItem('token');
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(query)}&limit=10`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setSearchResults(data.users.filter((u: User) => !selectedUsers.find(su => su.id === u.id)));
      }
    } catch (err) {
      console.error('搜索用户失败:', err);
    } finally {
      setSearchingUsers(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (userSearch) searchUsers(userSearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [userSearch]);

  // 搜索帖子
  const searchPosts = async (query: string) => {
    if (!query.trim()) {
      setPostResults([]);
      return;
    }
    try {
      const res = await fetch(`/api/posts/list?search=${encodeURIComponent(query)}&limit=10`);
      const data = await res.json();
      if (data.success) {
        setPostResults(data.posts.filter((p: Post) => !referencedPosts.find(rp => rp.id === p.id)));
      }
    } catch (err) {
      console.error('搜索帖子失败:', err);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (postSearch) searchPosts(postSearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [postSearch]);

  // 加载公告列表
  const loadAnnouncements = async () => {
    try {
      const res = await fetch('/api/announcements?limit=20');
      const data = await res.json();
      if (data.success) {
        setAnnouncementResults(data.notices.filter((a: Announcement) => !referencedAnnouncements.find(ra => ra.id === a.id)));
      }
    } catch (err) {
      console.error('加载公告失败:', err);
    }
  };

  const addSelectedUser = (user: User) => {
    if (!selectedUsers.find(u => u.id === user.id)) {
      setSelectedUsers([...selectedUsers, user]);
    }
    setSearchResults([]);
    setUserSearch('');
  };

  const removeSelectedUser = (userId: number) => {
    setSelectedUsers(selectedUsers.filter(u => u.id !== userId));
  };

  const addReferencedPost = (post: Post) => {
    if (!referencedPosts.find(p => p.id === post.id)) {
      setReferencedPosts([...referencedPosts, post]);
    }
    setPostResults([]);
    setPostSearch('');
    setShowPostSearch(false);
  };

  const removeReferencedPost = (postId: number) => {
    setReferencedPosts(referencedPosts.filter(p => p.id !== postId));
  };

  const addReferencedAnnouncement = (announcement: Announcement) => {
    if (!referencedAnnouncements.find(a => a.id === announcement.id)) {
      setReferencedAnnouncements([...referencedAnnouncements, announcement]);
    }
    setShowAnnouncementSearch(false);
  };

  const removeReferencedAnnouncement = (announcementId: number) => {
    setReferencedAnnouncements(referencedAnnouncements.filter(a => a.id !== announcementId));
  };

  const addReferencedUser = (user: User) => {
    if (!referencedUsers.find(u => u.id === user.id)) {
      setReferencedUsers([...referencedUsers, user]);
    }
  };

  const removeReferencedUser = (userId: number) => {
    setReferencedUsers(referencedUsers.filter(u => u.id !== userId));
  };

  const handleSend = async () => {
    if (!title.trim()) {
      setError('请输入邮件标题');
      return;
    }
    if (!content.trim()) {
      setError('请输入邮件内容');
      return;
    }
    if (targetType === 'selected' && selectedUsers.length === 0) {
      setError('请选择至少一个收件用户');
      return;
    }

    setSending(true);
    setError('');

    try {
      const userStr = localStorage.getItem('user');
      const userData = userStr ? JSON.parse(userStr) : null;
      const token = userData?.id?.toString() || localStorage.getItem('token');
      const res = await fetch('/api/admin/mail', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          content,
          mailType,
          fireCoinsReward,
          contributionPointsReward,
          claimCondition,
          conditionTargetType: claimCondition !== 'none' ? conditionTargetType : '',
          conditionTargetId: claimCondition !== 'none' ? conditionTargetId : '',
          referencedPostIds: referencedPosts.map(p => p.id),
          referencedAnnouncementIds: referencedAnnouncements.map(a => a.id),
          referencedUserIds: referencedUsers.map(u => u.id),
          targetType,
          targetUserIds: targetType === 'selected' ? selectedUsers.map(u => u.id) : [],
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccess(data.message);
        setTimeout(() => {
          setSuccess('');
          setTitle('');
          setContent('');
          setFireCoinsReward(0);
          setContributionPointsReward(0);
          setSelectedUsers([]);
          setSearchResults([]);
        }, 2000);
      } else {
        setError(data.error || '发送失败');
      }
    } catch (err) {
      setError('发送失败，请重试');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#f59e0b]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1117]">
      {/* 顶部导航 */}
      <div className="sticky top-0 z-10 lg-topbar">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-2 text-[#9ca3af] hover:text-white transition-colors"
          >
            <ChevronLeftIcon className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-white">发送系统邮件</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400 text-sm">
            {error}
          </div>
        )}
        {success && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4 text-green-400 text-sm">
            {success}
          </div>
        )}

        {/* 基本信息 */}
        <div className="lg-card rounded-xl p-5 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <SendIcon className="w-5 h-5 text-[#f59e0b]" />
            邮件内容
          </h2>

          <div>
            <label className="block text-sm text-[#9ca3af] mb-2">邮件类型</label>
            <div className="flex gap-2 flex-wrap">
              {[
                { value: 'normal', label: '普通邮件' },
                { value: 'reward', label: '奖励邮件' },
                { value: 'notice', label: '通知邮件' },
                { value: 'event', label: '活动邮件' },
              ].map(type => (
                <button
                  key={type.value}
                  onClick={() => setMailType(type.value)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    mailType === type.value
                      ? 'bg-[#f59e0b] text-[#0f1117]'
                      : 'bg-[#23272f] text-[#9ca3af] hover:text-white'
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm text-[#9ca3af] mb-2">标题</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="输入邮件标题"
              maxLength={200}
              className="w-full lg-input rounded-lg px-4 py-3 text-white placeholder-[#6b7280] focus:outline-none focus:border-[#f59e0b] transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm text-[#9ca3af] mb-2">内容</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="输入邮件内容，支持多行文本..."
              rows={6}
              className="w-full lg-input rounded-lg px-4 py-3 text-white placeholder-[#6b7280] focus:outline-none focus:border-[#f59e0b] transition-colors resize-none"
            />
          </div>
        </div>

        {/* 奖励设置 */}
        <div className="lg-card rounded-xl p-5 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <GiftIcon className="w-5 h-5 text-[#f59e0b]" />
            奖励设置
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-[#9ca3af] mb-2">火币奖励</label>
              <input
                type="number"
                value={fireCoinsReward}
                onChange={(e) => setFireCoinsReward(Math.max(0, parseInt(e.target.value) || 0))}
                min={0}
                className="w-full lg-input rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#f59e0b] transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm text-[#9ca3af] mb-2">贡献点奖励</label>
              <input
                type="number"
                value={contributionPointsReward}
                onChange={(e) => setContributionPointsReward(Math.max(0, parseInt(e.target.value) || 0))}
                min={0}
                className="w-full lg-input rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#f59e0b] transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-[#9ca3af] mb-2">领取条件</label>
            <select
              value={claimCondition}
              onChange={(e) => setClaimCondition(e.target.value)}
              className="w-full lg-input rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#f59e0b] transition-colors"
            >
              <option value="none">无条件领取</option>
              <option value="viewed">查看邮件后可领取</option>
              <option value="viewed_announcement">查看指定公告后可领取</option>
              <option value="viewed_post">查看指定帖子后可领取</option>
            </select>
          </div>

          {claimCondition === 'viewed_announcement' && (
            <div>
              <label className="block text-sm text-[#9ca3af] mb-2">指定公告ID</label>
              <input
                type="number"
                value={conditionTargetId}
                onChange={(e) => setConditionTargetId(e.target.value)}
                placeholder="输入公告ID"
                className="w-full lg-input rounded-lg px-4 py-3 text-white placeholder-[#6b7280] focus:outline-none focus:border-[#f59e0b] transition-colors"
              />
            </div>
          )}

          {claimCondition === 'viewed_post' && (
            <div>
              <label className="block text-sm text-[#9ca3af] mb-2">指定帖子ID</label>
              <input
                type="number"
                value={conditionTargetId}
                onChange={(e) => setConditionTargetId(e.target.value)}
                placeholder="输入帖子ID"
                className="w-full lg-input rounded-lg px-4 py-3 text-white placeholder-[#6b7280] focus:outline-none focus:border-[#f59e0b] transition-colors"
              />
            </div>
          )}
        </div>

        {/* 收件人设置 */}
        <div className="lg-card rounded-xl p-5 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <UsersIcon className="w-5 h-5 text-[#f59e0b]" />
            收件人
          </h2>

          <div className="flex gap-2">
            <button
              onClick={() => setTargetType('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                targetType === 'all'
                  ? 'bg-[#f59e0b] text-[#0f1117]'
                  : 'bg-[#23272f] text-[#9ca3af] hover:text-white'
              }`}
            >
              所有用户
            </button>
            <button
              onClick={() => setTargetType('selected')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                targetType === 'selected'
                  ? 'bg-[#f59e0b] text-[#0f1117]'
                  : 'bg-[#23272f] text-[#9ca3af] hover:text-white'
              }`}
            >
              选择用户
            </button>
          </div>

          {targetType === 'selected' && (
            <div className="space-y-3">
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="搜索用户名或邮箱..."
                  className="w-full lg-input rounded-lg pl-10 pr-4 py-3 text-white placeholder-[#6b7280] focus:outline-none focus:border-[#f59e0b] transition-colors"
                />
                {searchResults.length > 0 && (
                  <div className="lg-modal absolute top-full left-0 right-0 mt-1 rounded-lg max-h-48 overflow-y-auto z-10">
                    {searchResults.map(user => (
                      <button
                        key={user.id}
                        onClick={() => addSelectedUser(user)}
                        className="w-full px-4 py-3 flex items-center gap-3 hover:bg-[#1a1f2b] transition-colors text-left"
                      >
                        <img src={user.avatar} alt="" className="w-8 h-8 rounded-full" />
                        <div>
                          <div className="text-white text-sm">{user.username}</div>
                          <div className="text-[#6b7280] text-xs">{user.email}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedUsers.map(user => (
                    <span
                      key={user.id}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-[#23272f] rounded-full text-sm text-white"
                    >
                      {user.username}
                      <button
                        onClick={() => removeSelectedUser(user.id)}
                        className="text-[#6b7280] hover:text-red-400 ml-1"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 引用内容 */}
        <div className="lg-card rounded-xl p-5 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <FileTextIcon className="w-5 h-5 text-[#f59e0b]" />
            引用内容（可选）
          </h2>

          {/* 引用帖子 */}
          <div>
            <label className="block text-sm text-[#9ca3af] mb-2">引用帖子</label>
            <button
              onClick={() => setShowPostSearch(!showPostSearch)}
              className="px-4 py-2 bg-[#23272f] rounded-lg text-sm text-[#9ca3af] hover:text-white transition-colors"
            >
              + 添加帖子引用
            </button>
            {showPostSearch && (
              <div className="mt-2 relative">
                <input
                  type="text"
                  value={postSearch}
                  onChange={(e) => setPostSearch(e.target.value)}
                  placeholder="搜索帖子标题..."
                  className="w-full lg-input rounded-lg px-4 py-2 text-white placeholder-[#6b7280] focus:outline-none focus:border-[#f59e0b] transition-colors"
                />
                {postResults.length > 0 && (
                  <div className="lg-modal absolute top-full left-0 right-0 mt-1 rounded-lg max-h-48 overflow-y-auto z-10">
                    {postResults.map(post => (
                      <button
                        key={post.id}
                        onClick={() => addReferencedPost(post)}
                        className="w-full px-4 py-3 text-left hover:bg-[#1a1f2b] transition-colors"
                      >
                        <div className="text-white text-sm">{post.title}</div>
                        <div className="text-[#6b7280] text-xs">by {post.author_username}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {referencedPosts.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {referencedPosts.map(post => (
                  <span
                    key={post.id}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-[#23272f] rounded-full text-sm text-white"
                  >
                    {post.title.slice(0, 20)}...
                    <button
                      onClick={() => removeReferencedPost(post.id)}
                      className="text-[#6b7280] hover:text-red-400 ml-1"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 引用公告 */}
          <div>
            <label className="block text-sm text-[#9ca3af] mb-2">引用公告</label>
            <button
              onClick={() => {
                setShowAnnouncementSearch(!showAnnouncementSearch);
                if (!showAnnouncementSearch) loadAnnouncements();
              }}
              className="px-4 py-2 bg-[#23272f] rounded-lg text-sm text-[#9ca3af] hover:text-white transition-colors"
            >
              + 添加公告引用
            </button>
            {showAnnouncementSearch && announcementResults.length > 0 && (
              <div className="mt-2 lg-input rounded-lg max-h-48 overflow-y-auto">
                {announcementResults.map(announcement => (
                  <button
                    key={announcement.id}
                    onClick={() => addReferencedAnnouncement(announcement)}
                    className="w-full px-4 py-3 text-left hover:bg-[#1a1f2b] transition-colors"
                  >
                    <div className="text-white text-sm">{announcement.title}</div>
                    <div className="text-[#6b7280] text-xs">{announcement.type}</div>
                  </button>
                ))}
              </div>
            )}
            {referencedAnnouncements.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {referencedAnnouncements.map(announcement => (
                  <span
                    key={announcement.id}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-[#23272f] rounded-full text-sm text-white"
                  >
                    {announcement.title.slice(0, 20)}...
                    <button
                      onClick={() => removeReferencedAnnouncement(announcement.id)}
                      className="text-[#6b7280] hover:text-red-400 ml-1"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 引用用户 */}
          <div>
            <label className="block text-sm text-[#9ca3af] mb-2">引用用户</label>
            <div className="relative">
              <input
                type="text"
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  searchUsers(e.target.value);
                }}
                placeholder="搜索用户..."
                className="w-full lg-input rounded-lg px-4 py-2 text-white placeholder-[#6b7280] focus:outline-none focus:border-[#f59e0b] transition-colors"
              />
              {searchResults.length > 0 && (
                <div className="lg-modal absolute top-full left-0 right-0 mt-1 rounded-lg max-h-48 overflow-y-auto z-10">
                  {searchResults.map(user => (
                    <button
                      key={user.id}
                      onClick={() => addReferencedUser(user)}
                      className="w-full px-4 py-3 flex items-center gap-3 hover:bg-[#1a1f2b] transition-colors text-left"
                    >
                      <img src={user.avatar} alt="" className="w-8 h-8 rounded-full" />
                      <div className="text-white text-sm">{user.username}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {referencedUsers.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {referencedUsers.map(user => (
                  <span
                    key={user.id}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-[#23272f] rounded-full text-sm text-white"
                  >
                    {user.username}
                    <button
                      onClick={() => removeReferencedUser(user.id)}
                      className="text-[#6b7280] hover:text-red-400 ml-1"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 发送按钮 */}
        <button
          onClick={handleSend}
          disabled={sending}
          className="w-full bg-[#f59e0b] hover:bg-[#d97706] text-[#0f1117] font-semibold py-4 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {sending ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-[#0f1117]" />
              发送中...
            </>
          ) : (
            <>
              <SendIcon className="w-5 h-5" />
              发送邮件
            </>
          )}
        </button>
      </div>
    </div>
  );
}
