'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { GAME_CATEGORIES, categoryLabel } from '@/lib/games/constants';
import GameCover from '@/components/games/GameCover';

interface Game {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  cover_url: string;
  developer_name: string;
  price_coins: number;
  play_count: number;
  like_count: number;
  version: string;
  published_at: string;
}

function formatCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export default function GamesPage() {
  const router = useRouter();
  const [games, setGames] = useState<Game[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sort, setSort] = useState<'latest' | 'hot'>('latest');
  const reqSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++reqSeq.current;
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams({ sort, pageSize: '36' });
      if (category) params.set('category', category);
      if (search) params.set('search', search);
      const res = await fetch(`/api/games?${params.toString()}`);
      const json = await res.json();
      if (seq !== reqSeq.current) return; // 竞态守卫：丢弃过期响应
      if (json.success) {
        setGames(json.data?.list || []);
        setTotal(json.data?.total || 0);
      } else {
        setLoadError(true);
      }
    } catch (e) {
      console.error('加载游戏列表失败', e);
      if (seq === reqSeq.current) setLoadError(true);
    } finally {
      if (seq === reqSeq.current) setLoading(false);
    }
  }, [category, search, sort]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ResponsiveLayout title="游戏中心">
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] pb-20 lg:pb-0">
        {/* Header */}
        <div className="border-b border-[#23272f]">
          <div className="max-w-5xl mx-auto px-4 py-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-[#f9fafb] mb-1">游戏中心</h1>
                <p className="text-sm text-[#6b7280]">发现社区创作者的精彩作品</p>
              </div>
              <button
                onClick={() => router.push('/workshop')}
                className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#f59e0b] text-[#0f1117] text-sm font-medium hover:bg-[#fbbf24] active:scale-95 transition-all"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                我要创作
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 py-5">
          {/* 欢迎横幅 */}
          <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#f59e0b]/15 via-[#181b22] to-[#181b22] border border-[#f59e0b]/20 p-5 mb-5">
            <div className="relative z-10">
              <h2 className="text-lg font-bold text-[#f9fafb]">零代码，也能做游戏</h2>
              <p className="mt-1 text-sm text-[#9ca3af]">用 GDevelop 拖拽创作，导出 zip 一键上架，全社区一起玩</p>
              <div className="mt-3 flex items-center gap-4 text-xs text-[#9ca3af]">
                <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />全部游戏 <b className="text-[#f59e0b]">{total}</b></span>
                <button onClick={() => router.push('/workshop/upload')} className="text-[#f59e0b] hover:underline">提交我的作品 &rarr;</button>
              </div>
            </div>
            <svg className="absolute right-4 top-1/2 -translate-y-1/2 w-20 h-20 text-[#f59e0b]/15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><line x1="6" x2="10" y1="11" y2="11" /><line x1="8" x2="8" y1="9" y2="13" /><line x1="15" x2="15.01" y1="12" y2="12" /><line x1="18" x2="18.01" y1="10" y2="10" /><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" /></svg>
          </div>

          {/* 工具行 */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-nowrap items-center gap-1 p-1 bg-[#181b22] border border-[#23272f] rounded-lg overflow-x-auto max-w-full">
              <button
                onClick={() => setCategory('')}
                className={`px-3.5 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${category === '' ? 'bg-[#f59e0b]/15 text-[#f59e0b]' : 'text-[#9ca3af] hover:bg-[#1a1f2b]'}`}
              >
                全部
              </button>
              {GAME_CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCategory(category === c.key ? '' : c.key)}
                  className={`px-3.5 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${category === c.key ? 'bg-[#f59e0b]/15 text-[#f59e0b]' : 'text-[#9ca3af] hover:bg-[#1a1f2b]'}`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap ml-auto">
              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b7280] pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                <input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') setSearch(searchInput.trim()); }}
                  placeholder="搜索游戏或作者"
                  className="w-44 sm:w-56 pl-9 pr-3 py-2 bg-[#181b22] border border-[#23272f] rounded-md text-sm text-[#e5e7eb] placeholder:text-[#6b7280]/60 focus:outline-none focus:border-[#f59e0b]/40 transition-colors"
                />
              </div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as 'latest' | 'hot')}
                className="appearance-none pl-3 pr-8 py-2 bg-[#181b22] border border-[#23272f] rounded-md text-sm text-[#e5e7eb] focus:outline-none focus:border-[#f59e0b]/40 cursor-pointer"
              >
                <option value="latest">最新</option>
                <option value="hot">最热</option>
              </select>
            </div>
          </div>

          {/* 游戏网格 */}
          {loading ? (
            <div className="text-center py-20 text-[#6b7280]">加载中...</div>
          ) : loadError ? (
            <div className="text-center py-20">
              <p className="text-[#f9fafb] mb-2">加载失败</p>
              <p className="text-sm text-[#6b7280] mb-4">网络开小差了，请稍后重试</p>
              <button
                onClick={() => load()}
                className="px-4 py-2 rounded-lg bg-[#f59e0b] text-[#0f1117] text-sm font-medium hover:bg-[#fbbf24] active:scale-95 transition-all"
              >
                重新加载
              </button>
            </div>
          ) : games.length === 0 ? (
            <div className="text-center py-20">
              <svg className="w-16 h-16 mx-auto text-[#2d323c] mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><line x1="6" x2="10" y1="11" y2="11" /><line x1="8" x2="8" y1="9" y2="13" /><line x1="15" x2="15.01" y1="12" y2="12" /><line x1="18" x2="18.01" y1="10" y2="10" /><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" /></svg>
              <p className="text-[#6b7280] mb-1">{search || category ? '没有找到符合条件的游戏' : '还没有上架的游戏'}</p>
              <p className="text-sm text-[#4b5563] mb-4">成为第一个创作者吧！用 GDevelop 做游戏，zip 一键上架</p>
              <button
                onClick={() => router.push('/workshop/upload')}
                className="px-4 py-2 rounded-lg bg-[#f59e0b] text-[#0f1117] text-sm font-medium hover:bg-[#fbbf24] active:scale-95 transition-all"
              >
                去提交作品
              </button>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {games.map((game) => (
                <article
                  key={game.id}
                  onClick={() => router.push(`/games/${game.slug}`)}
                  className="bg-[#181b22] border border-[#23272f] rounded-lg overflow-hidden cursor-pointer transition-all hover:-translate-y-1 hover:border-[#f59e0b]/30 hover:shadow-lg hover:shadow-black/30"
                >
                  <div className="aspect-video overflow-hidden">
                    <GameCover src={game.cover_url} name={game.name} />
                  </div>                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-[#f9fafb] truncate">{game.name}</h3>
                      <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-500/15 text-emerald-400">
                        {game.price_coins > 0 ? `${game.price_coins} 火花` : '免费'}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#f59e0b]/15 text-[#f59e0b] flex items-center justify-center text-[11px] font-bold shrink-0">
                        {(game.developer_name || '匿').slice(0, 1)}
                      </span>
                      <span className="text-xs text-[#9ca3af] truncate">{game.developer_name || '匿名创作者'}</span>
                      <span className="ml-auto inline-flex items-center gap-1 text-xs text-[#6b7280] shrink-0">
                        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="6 3 20 12 6 21 6 3" /></svg>
                        {formatCount(game.play_count)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs text-[#9ca3af] bg-[#1a1f2b] border border-[#23272f]">
                        {categoryLabel(game.category)}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs text-[#6b7280] bg-[#1a1f2b]">
                        v{game.version}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
      <BottomNavigation />
    </ResponsiveLayout>
  );
}
