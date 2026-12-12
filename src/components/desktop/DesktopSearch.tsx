'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  SearchIcon,
  XIcon,
  FlameIcon,
  UserIcon,
  TrendingUpIcon,
  BookOpenIcon,
  ClockIcon,
  UsersIcon,
  HashIcon,
} from '@/components/icons';
import LevelBadge from '@/components/level-badge';
import AdBanner from '@/components/AdBanner';

interface HotKeyword { keyword: string; count: number; }
interface Post { id: number; title: string; author: string; likes: number; comments: number; category: string; content?: string; }
interface MatchedUser { id: number; username: string; avatar?: string | null; experience: number; }
interface HotTopic { id: number; title: string; posts: number; trending: boolean; }
interface KLPBBSPost { tid: string; title: string; link: string; description: string; author: string; category: string; pubDate: string; }

interface DesktopSearchProps {
  user: any;
  searchQuery: string;
  onQueryChange: (q: string) => void;
  onSearch: () => void;
  isSearching: boolean;
  hasSearched: boolean;
  searchHistory: string[];
  onClearHistory: () => void;
  onRemoveHistory: (q: string) => void;
  hotKeywords: HotKeyword[];
  hotPosts: Post[];
  hotTopics: HotTopic[];
  searchResults: Post[];
  matchedUsers: MatchedUser[];
  activeCreators: MatchedUser[];
  onNavigate: (path: string) => void;
  activeFilter?: 'all' | 'posts' | 'users' | 'klpbbs';
  onFilterChange?: (f: 'all' | 'posts' | 'users' | 'klpbbs') => void;
  klpbbsResults?: KLPBBSPost[];
  onKLPBBSPreview?: (tid: string, title: string, author: string, category: string) => void;
}

// 关键词高亮组件
function HighlightText({ text, keyword }: { text: string; keyword: string }) {
  if (!keyword.trim()) return <>{text}</>;
  const parts = text.split(new RegExp(`(${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === keyword.toLowerCase() ? (
          <mark key={i} className="bg-orange-500/15 text-orange-300 rounded px-0.5 font-medium">{part}</mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

export default function DesktopSearch({
  user,
  searchQuery,
  onQueryChange,
  onSearch,
  isSearching,
  hasSearched,
  searchHistory,
  onClearHistory,
  onRemoveHistory,
  hotKeywords,
  hotPosts,
  hotTopics,
  searchResults,
  matchedUsers,
  activeCreators,
  onNavigate,
  activeFilter = 'all',
  onFilterChange,
  klpbbsResults = [],
  onKLPBBSPreview,
}: DesktopSearchProps) {
  const router = useRouter();
  const [isFocused, setIsFocused] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 点击外部关闭建议面板
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleQueryChange = useCallback((q: string) => {
    onQueryChange(q);
    if (q.trim()) {
      setShowSuggestions(true);
    }
  }, [onQueryChange]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      setShowSuggestions(false);
      onSearch();
    }
  };

  const handleSearchFromSuggestion = (q: string) => {
    onQueryChange(q);
    setShowSuggestions(false);
    setTimeout(() => onSearch(), 50);
  };

  // 过滤后的结果
  const filteredPosts = activeFilter === 'users' || activeFilter === 'klpbbs' ? [] : searchResults;
  const filteredUsers = activeFilter === 'posts' || activeFilter === 'klpbbs' ? [] : matchedUsers;
  const filteredKLPBBS = activeFilter === 'posts' || activeFilter === 'users' ? [] : klpbbsResults;

  const totalResults = filteredPosts.length + filteredUsers.length + filteredKLPBBS.length;

  return (
    <div className="max-w-4xl mx-auto" ref={containerRef}>
      {/* 搜索页顶部广告 */}
      <div className="mb-4">
        <AdBanner slotId="search_top" type="banner" className="rounded-xl overflow-hidden" />
      </div>

      {/* 搜索框 - 强化视觉 */}
      <div className="relative mb-6">
        <div
          className={`relative flex items-center bg-[#181b22] rounded-2xl border-2 transition-all duration-200 ${
            isFocused
              ? 'border-gray-900 shadow-lg shadow-gray-900/5'
              : 'border-[#2d323c] shadow-sm hover:border-gray-300'
          }`}
        >
          <SearchIcon size={20} className={`ml-4 transition-colors ${isFocused ? 'text-[#f9fafb]' : 'text-[#6b7280]'}`} />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => handleQueryChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => { setIsFocused(true); setShowSuggestions(true); }}
            onBlur={() => setIsFocused(false)}
            placeholder="搜索帖子、用户、话题..."
            className="flex-1 px-3 py-3.5 bg-transparent text-sm text-[#f9fafb] placeholder-gray-400 focus:outline-none"
            autoFocus
          />
          {searchQuery && (
            <button
              onClick={() => { onQueryChange(''); inputRef.current?.focus(); }}
              className="mr-2 p-1.5 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#23272f] transition-colors"
            >
              <XIcon size={16} />
            </button>
          )}
          <button
            onClick={() => { setShowSuggestions(false); onSearch(); }}
            className="mr-2 px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors"
          >
            搜索
          </button>
        </div>

        {/* 搜索建议下拉面板 */}
        {showSuggestions && !hasSearched && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-[#181b22] rounded-2xl border border-[#23272f] shadow-xl shadow-gray-900/5 overflow-hidden z-50">
            {/* 历史记录 */}
            {searchHistory.length > 0 && (
              <div className="p-4 border-b border-gray-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#6b7280] uppercase tracking-wider">搜索历史</span>
                  <button onClick={onClearHistory} className="text-xs text-[#6b7280] hover:text-[#9ca3af]">清除</button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {searchHistory.slice(0, 6).map((h, i) => (
                    <button
                      key={i}
                      onClick={() => handleSearchFromSuggestion(h)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0f1117] rounded-lg text-sm text-[#9ca3af] hover:bg-[#23272f] transition-colors"
                    >
                      <ClockIcon size={12} className="text-[#6b7280]" />
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {/* 热门搜索 */}
            {hotKeywords.length > 0 && (
              <div className="p-4">
                <span className="text-xs font-semibold text-[#6b7280] uppercase tracking-wider block mb-2">热门搜索</span>
                <div className="flex flex-wrap gap-2">
                  {hotKeywords.slice(0, 8).map((kw, i) => (
                    <button
                      key={i}
                      onClick={() => handleSearchFromSuggestion(kw.keyword)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-500/10 rounded-lg text-sm text-orange-300 hover:bg-orange-500/15 transition-colors"
                    >
                      <FlameIcon size={12} className="text-orange-400" />
                      {kw.keyword}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 搜索结果 */}
      {hasSearched ? (
        <div>
          {/* 结果统计 + 分类过滤 */}
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-[#9ca3af]">
              找到 <span className="font-semibold text-[#f9fafb]">{totalResults}</span> 条结果
              {searchQuery && <> for "<span className="text-[#f9fafb] font-medium">{searchQuery}</span>"</>}
            </p>
            <div className="flex items-center gap-1 bg-[#23272f] rounded-xl p-1">
              {(['all', 'posts', 'users', 'klpbbs'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => onFilterChange?.(filter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    activeFilter === filter
                      ? 'bg-[#181b22] text-[#f9fafb] shadow-sm'
                      : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                  }`}
                >
                  {filter === 'all' ? '全部' : filter === 'posts' ? '帖子' : filter === 'users' ? '用户' : 'KLPBBS'}
                </button>
              ))}
            </div>
          </div>

          {/* 用户结果 */}
          {(activeFilter === 'all' || activeFilter === 'users') && filteredUsers.length > 0 && (
            <div className="mb-6">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f9fafb] mb-3">
                <UsersIcon size={16} className="text-[#6b7280]" />
                用户 ({filteredUsers.length})
              </h3>
              <div className="grid grid-cols-3 gap-3">
                {filteredUsers.slice(0, 6).map((u) => (
                  <button
                    key={u.id}
                    onClick={() => onNavigate(`/users/${u.id}`)}
                    className="flex items-center gap-3 p-3 bg-[#181b22] rounded-xl border border-[#23272f] hover:border-[#2d323c] hover:shadow-sm transition-all text-left"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#23272f] flex items-center justify-center overflow-hidden flex-shrink-0">
                      {u.avatar ? (
                        <img src={u.avatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-sm font-medium text-[#9ca3af]">{u.username?.[0]?.toUpperCase()}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#f9fafb] truncate">{u.username}</p>
                      <LevelBadge points={u.experience} size="small" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 帖子结果 */}
          {(activeFilter === 'all' || activeFilter === 'posts') && filteredPosts.length > 0 && (
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f9fafb] mb-3">
                <FileTextIcon size={16} className="text-[#6b7280]" />
                帖子 ({filteredPosts.length})
              </h3>
              <div className="lg-card rounded-2xl overflow-hidden divide-y divide-gray-50">
                {filteredPosts.map((post) => (
                  <button
                    key={post.id}
                    onClick={() => onNavigate(`/posts/${post.id}`)}
                    className="w-full px-5 py-4 text-left hover:bg-[#0f1117] transition-colors group"
                  >
                    <h4 className="text-sm font-medium text-[#f9fafb] mb-1 group-hover:text-orange-400 transition-colors">
                      <HighlightText text={post.title} keyword={searchQuery} />
                    </h4>
                    {post.content && (
                      <p className="text-xs text-[#6b7280] line-clamp-1 mb-2">
                        <HighlightText text={post.content.substring(0, 80)} keyword={searchQuery} />
                      </p>
                    )}
                    <div className="flex items-center gap-3 text-xs text-[#6b7280]">
                      <span>{post.author}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#23272f] text-[#9ca3af]">{post.category}</span>
                      <span className="flex items-center gap-1">
                        <FlameIcon size={10} />{post.likes}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageCircleIcon size={10} />{post.comments}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* KLPBBS 帖子结果 */}
          {(activeFilter === 'all' || activeFilter === 'klpbbs') && filteredKLPBBS.length > 0 && (
            <div className="mt-6">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f9fafb] mb-3">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-green-500">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
                苦力怕论坛 ({filteredKLPBBS.length})
              </h3>
              <div className="lg-card rounded-2xl overflow-hidden divide-y divide-[#23272f]">
                {filteredKLPBBS.map((post) => (
                  <button
                    key={post.tid}
                    onClick={() => onKLPBBSPreview?.(post.tid, post.title, post.author, post.category)}
                    className="w-full px-5 py-4 text-left hover:bg-[#0f1117] transition-colors group"
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-medium text-[#f9fafb] mb-1 group-hover:text-green-400 transition-colors line-clamp-2">
                          <HighlightText text={post.title} keyword={searchQuery} />
                        </h4>
                        <div className="flex items-center gap-3 text-xs text-[#6b7280]">
                          <span>{post.author}</span>
                          {post.category && (
                            <span className="px-2 py-0.5 rounded-full bg-[#23272f] text-[#9ca3af]">{post.category}</span>
                          )}
                          {post.pubDate && (
                            <span>{new Date(post.pubDate).toLocaleDateString('zh-CN')}</span>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] px-2 py-1 bg-green-500/10 text-green-400 rounded-full">KLPBBS</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {totalResults === 0 && (
            <div className="text-center py-16 bg-[#181b22] rounded-2xl border border-[#23272f]">
              <SearchIcon size={40} className="mx-auto text-gray-200 mb-3" />
              <p className="text-sm font-medium text-[#9ca3af]">未找到相关结果</p>
              <p className="text-xs text-[#6b7280] mt-1">试试其他关键词或检查拼写</p>
            </div>
          )}
        </div>
      ) : (
        /* 发现页 - 未搜索时 */
        <div className="grid grid-cols-3 gap-6">
          {/* 左侧：热搜 + 话题 + 热帖 */}
          <div className="col-span-2 space-y-6">
            {/* 热门搜索 */}
            {hotKeywords.length > 0 && (
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f9fafb] mb-3">
                  <FlameIcon size={16} className="text-orange-400" />
                  热门搜索
                </h3>
                <div className="lg-card rounded-2xl p-4">
                  <div className="flex flex-wrap gap-2">
                    {hotKeywords.map((kw, i) => (
                      <button
                        key={i}
                        onClick={() => handleSearchFromSuggestion(kw.keyword)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0f1117] rounded-lg text-sm text-[#e5e7eb] hover:bg-[#23272f] transition-colors"
                      >
                        <FlameIcon size={12} className="text-orange-400" />
                        {kw.keyword}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 热门话题 */}
            {hotTopics.length > 0 && (
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f9fafb] mb-3">
                  <HashIcon size={16} className="text-blue-400" />
                  热门话题
                </h3>
                <div className="lg-card rounded-2xl overflow-hidden divide-y divide-gray-50">
                  {hotTopics.slice(0, 5).map((topic, i) => (
                    <button
                      key={topic.id}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#0f1117] transition-colors group"
                      onClick={() => handleSearchFromSuggestion(topic.title)}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`text-sm font-bold w-5 text-center ${i < 3 ? 'text-orange-500' : 'text-[#6b7280]'}`}>
                          {i + 1}
                        </span>
                        <span className="text-sm text-[#f9fafb] group-hover:text-orange-400 transition-colors">{topic.title}</span>
                        {topic.trending && <TrendingUpIcon size={14} className="text-orange-400" />}
                      </div>
                      <span className="text-xs text-[#6b7280]">{topic.posts} 帖</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 热门帖子 */}
            {hotPosts.length > 0 && (
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f9fafb] mb-3">
                  <BookOpenIcon size={16} className="text-green-400" />
                  热门帖子
                </h3>
                <div className="lg-card rounded-2xl overflow-hidden divide-y divide-gray-50">
                  {hotPosts.slice(0, 5).map((post) => (
                    <button
                      key={post.id}
                      onClick={() => onNavigate(`/posts/${post.id}`)}
                      className="w-full px-4 py-3 text-left hover:bg-[#0f1117] transition-colors group"
                    >
                      <p className="text-sm font-medium text-[#f9fafb] group-hover:text-orange-400 transition-colors line-clamp-1">{post.title}</p>
                      <div className="flex items-center gap-2 text-xs text-[#6b7280] mt-1">
                        <span>{post.author}</span>
                        <span className="flex items-center gap-1"><FlameIcon size={10} />{post.likes}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 右侧：搜索历史 + 创作者 */}
          <div className="space-y-6">
            {/* 搜索历史 */}
            {searchHistory.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f9fafb]">
                    <ClockIcon size={16} className="text-[#6b7280]" />
                    搜索历史
                  </h3>
                  <button onClick={onClearHistory} className="text-xs text-[#6b7280] hover:text-[#9ca3af]">清除</button>
                </div>
                <div className="lg-card rounded-2xl p-4">
                  <div className="flex flex-wrap gap-2">
                    {searchHistory.map((h, i) => (
                      <span key={i} className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0f1117] rounded-lg text-sm text-[#9ca3af] hover:bg-[#23272f] cursor-pointer transition-colors">
                        <span onClick={() => handleSearchFromSuggestion(h)}>{h}</span>
                        <button onClick={(e) => { e.stopPropagation(); onRemoveHistory(h); }} className="text-gray-300 hover:text-[#9ca3af] ml-0.5">
                          <XIcon size={10} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 活跃创作者 */}
            {activeCreators.length > 0 && (
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f9fafb] mb-3">
                  <UserIcon size={16} className="text-purple-400" />
                  活跃创作者
                </h3>
                <div className="lg-card rounded-2xl overflow-hidden divide-y divide-gray-50">
                  {activeCreators.slice(0, 5).map((u) => (
                    <button
                      key={u.id}
                      onClick={() => onNavigate(`/users/${u.id}`)}
                      className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-[#0f1117] transition-colors"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#23272f] flex items-center justify-center overflow-hidden flex-shrink-0">
                        {u.avatar ? (
                          <img src={u.avatar} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-medium text-[#9ca3af]">{u.username?.[0]?.toUpperCase()}</span>
                        )}
                      </div>
                      <span className="text-sm text-[#f9fafb] truncate">{u.username}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MessageCircleIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
    </svg>
  );
}

function FileTextIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <polyline points="10 9 9 9 8 9"/>
    </svg>
  );
}
