'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { getAuthToken, getAuthUser, clearAuthAndRedirect } from '@/lib/auth-fetch';
import { categoryLabel } from '@/lib/games/constants';
import GameCover from '@/components/games/GameCover';
import GameLeaderboardPanel from '@/components/games/GameLeaderboardPanel';

interface GameDetail {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  cover_url: string;
  game_type: string;
  version: string;
  status: string;
  developer_id: number;
  developer_name: string;
  price_coins: number;
  play_count: number;
  like_count: number;
  published_at: string;
  created_at: string;
}

interface Review {
  id: number;
  content: string;
  rating: number;
  created_at: string;
  user_id: number;
  username: string;
}

interface SimilarGame {
  id: number;
  slug: string;
  name: string;
  cover_url: string;
  category: string;
  play_count: number;
}

function Stars({ rating, size = 'w-3.5 h-3.5' }: { rating: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} className={`${size} ${i <= rating ? 'text-[#f59e0b]' : 'text-[#2d323c]'}`} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ))}
    </span>
  );
}

export default function GameDetailPage() {
  const router = useRouter();
  const { slug } = useParams<{ slug: string }>();
  const [game, setGame] = useState<GameDetail | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewStats, setReviewStats] = useState({ total: 0, avgRating: 0 });
  const [similar, setSimilar] = useState<SimilarGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'intro' | 'reviews' | 'leaderboard'>('intro');
  const [reviewContent, setReviewContent] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      const token = getAuthToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`/api/games/${slug}`, { headers });
      const json = await res.json();
      if (json.success) {
        setGame(json.data.game);
        setReviews(json.data.reviews || []);
        setReviewStats(json.data.reviewStats || { total: 0, avgRating: 0 });
        if (json.data.game?.category) {
          fetchSimilar(json.data.game.category, json.data.game.id);
        }
      } else {
        setError(json.error || '游戏不存在');
      }
    } catch (e) {
      console.error('加载游戏详情失败', e);
      setError('加载失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  const fetchSimilar = async (category: string, excludeId: number) => {
    try {
      const res = await fetch(`/api/games?category=${category}&pageSize=6&sort=hot`);
      const json = await res.json();
      if (json.success) {
        setSimilar((json.data?.list || []).filter((g: SimilarGame) => g.id !== excludeId).slice(0, 3));
      }
    } catch {
      // 静默
    }
  };

  useEffect(() => {
    load();
  }, [load]);

  const submitReview = async () => {
    if (!getAuthToken()) {
      clearAuthAndRedirect('请先登录后评价');
      return;
    }
    const content = reviewContent.trim();
    if (!content) {
      showToast('请填写评价内容');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/games/${slug}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({ content, rating: reviewRating }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.data?.message || '评价成功');
        setReviewContent('');
        setReviewRating(5);
        load();
      } else {
        showToast(json.error || '评价失败');
      }
    } catch {
      showToast('网络错误，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <ResponsiveLayout title="游戏详情">
        <div className="min-h-screen bg-[#0f1117] text-[#6b7280] flex items-center justify-center">加载中...</div>
      </ResponsiveLayout>
    );
  }

  if (error || !game) {
    return (
      <ResponsiveLayout title="游戏详情">
        <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] flex flex-col items-center justify-center gap-4">
          <p className="text-[#6b7280]">{error || '游戏不存在'}</p>
          <button onClick={() => router.push('/games')} className="px-4 py-2 rounded-lg bg-[#181b22] border border-[#23272f] text-sm hover:border-[#f59e0b]/40 transition-colors">
            返回游戏中心
          </button>
        </div>
      </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout title={game.name}>
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] pb-20 lg:pb-0">
        {/* Banner */}
        <div className="relative aspect-[16/6] overflow-hidden">
          <GameCover src={game.cover_url} name={game.name} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0f1117] via-transparent to-transparent" />
          <button
            onClick={() => router.back()}
            className="absolute left-4 top-4 w-9 h-9 rounded-full bg-black/50 backdrop-blur flex items-center justify-center text-white hover:bg-black/70 transition-colors"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
          </button>
        </div>

        <div className="max-w-5xl mx-auto px-4">
          {/* 标题区 */}
          <div className="-mt-10 relative z-10">
            <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-5 shadow-lg shadow-black/20">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl font-bold text-[#f9fafb]">{game.name}</h1>
                    <span className="px-2 py-0.5 rounded text-xs text-[#9ca3af] bg-[#1a1f2b] border border-[#23272f]">{categoryLabel(game.category)}</span>
                    <span className="px-2 py-0.5 rounded text-xs text-[#6b7280] bg-[#1a1f2b]">v{game.version}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3 flex-wrap text-xs text-[#9ca3af]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-[#f59e0b]/15 text-[#f59e0b] flex items-center justify-center text-[10px] font-bold">
                        {(game.developer_name || '匿').slice(0, 1)}
                      </span>
                      {game.developer_name || '匿名创作者'}
                    </span>
                    <span className="flex items-center gap-1">
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="6 3 20 12 6 21 6 3" /></svg>
                      {game.play_count} 次游玩
                    </span>
                    <span className="flex items-center gap-1">
                      <Stars rating={Math.round(reviewStats.avgRating)} />
                      {reviewStats.total > 0 ? `${reviewStats.avgRating} 分` : '暂无评分'}
                    </span>
                  </div>
                </div>
                {/* 开始游戏 → 运行时页（未登录时 play 页会引导登录） */}
                <button
                  onClick={() => router.push(`/games/${game.slug}/play`)}
                  className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#f59e0b] text-[#0f1117] text-sm font-semibold hover:bg-[#fbbf24] active:scale-95 transition-all"
                  title="开始游戏"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="6 3 20 12 6 21 6 3" /></svg>
                  开始游戏
                </button>
              </div>
            </div>
          </div>

          {/* Tab */}
          <div className="mt-5 flex gap-1 p-1 bg-[#181b22] border border-[#23272f] rounded-lg w-fit">
            {([['intro', '简介'], ['reviews', `评价 ${reviewStats.total > 0 ? reviewStats.total : ''}`], ['leaderboard', '排行榜']] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === key ? 'bg-[#f59e0b]/15 text-[#f59e0b]' : 'text-[#9ca3af] hover:text-[#e5e7eb]'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* 主列 */}
            <div className="lg:col-span-2">
              {tab === 'intro' ? (
                <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-5">
                  <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">游戏简介</h2>
                  <p className="text-sm text-[#9ca3af] whitespace-pre-wrap leading-relaxed">
                    {game.description || '创作者还没有填写简介。'}
                  </p>
                </div>
              ) : tab === 'leaderboard' ? (
                <GameLeaderboardPanel slug={slug} />
              ) : (
                <div className="space-y-4">
                  {/* 发表评价 */}
                  <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-[#f9fafb]">写下你的评价</span>
                      <span className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <button key={i} onClick={() => setReviewRating(i)}>
                            <svg className={`w-4 h-4 ${i <= reviewRating ? 'text-[#f59e0b]' : 'text-[#2d323c]'}`} viewBox="0 0 24 24" fill="currentColor">
                              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                            </svg>
                          </button>
                        ))}
                      </span>
                    </div>
                    <textarea
                      value={reviewContent}
                      onChange={(e) => setReviewContent(e.target.value.slice(0, 500))}
                      placeholder="说说你的体验（1-500 字，重复提交会更新之前的评价）"
                      rows={3}
                      className="w-full px-3 py-2 bg-[#0f1117] border border-[#23272f] rounded-lg text-sm text-[#e5e7eb] placeholder:text-[#6b7280]/60 focus:outline-none focus:border-[#f59e0b]/40 resize-none transition-colors"
                    />
                    <div className="mt-2 flex justify-end">
                      <button
                        onClick={submitReview}
                        disabled={submitting}
                        className="px-4 py-2 rounded-lg bg-[#f59e0b] text-[#0f1117] text-sm font-medium hover:bg-[#fbbf24] active:scale-95 disabled:opacity-50 transition-all"
                      >
                        {submitting ? '提交中...' : '发布评价'}
                      </button>
                    </div>
                  </div>

                  {/* 评价列表 */}
                  {reviews.length === 0 ? (
                    <div className="text-center py-10 text-[#6b7280] text-sm">还没有评价，来抢沙发吧</div>
                  ) : (
                    reviews.map((r) => (
                      <div key={r.id} className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-full bg-[#f59e0b]/15 text-[#f59e0b] flex items-center justify-center text-xs font-bold">
                            {(r.username || '匿').slice(0, 1)}
                          </span>
                          <span className="text-sm text-[#e5e7eb]">{r.username}</span>
                          <Stars rating={r.rating} />
                          <span className="ml-auto text-xs text-[#6b7280]">{new Date(r.created_at).toLocaleDateString('zh-CN')}</span>
                        </div>
                        <p className="mt-2 text-sm text-[#9ca3af] whitespace-pre-wrap">{r.content}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* 侧栏 */}
            <div className="space-y-4">
              <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
                <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">游戏信息</h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between"><dt className="text-[#6b7280]">分类</dt><dd className="text-[#e5e7eb]">{categoryLabel(game.category)}</dd></div>
                  <div className="flex justify-between"><dt className="text-[#6b7280]">定价</dt><dd className="text-[#e5e7eb]">{game.price_coins > 0 ? `${game.price_coins} 火花币` : '免费'}</dd></div>
                  <div className="flex justify-between"><dt className="text-[#6b7280]">引擎</dt><dd className="text-[#e5e7eb]">HTML5</dd></div>
                  <div className="flex justify-between"><dt className="text-[#6b7280]">上架时间</dt><dd className="text-[#e5e7eb]">{game.published_at ? new Date(game.published_at).toLocaleDateString('zh-CN') : '待审核'}</dd></div>
                </dl>
              </div>

              {similar.length > 0 && (
                <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
                  <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">相似游戏</h3>
                  <div className="space-y-3">
                    {similar.map((g) => (
                      <div
                        key={g.id}
                        onClick={() => router.push(`/games/${g.slug}`)}
                        className="flex items-center gap-3 cursor-pointer group"
                      >
                        <div className="w-14 h-10 rounded-md overflow-hidden shrink-0 bg-[#1a1f2b]">
                          <GameCover src={g.cover_url} name={g.name} className="!text-base" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm text-[#e5e7eb] truncate group-hover:text-[#f59e0b] transition-colors">{g.name}</p>
                          <p className="text-xs text-[#6b7280]">{categoryLabel(g.category)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 bg-[#181b22] border border-[#f59e0b]/40 text-[#e5e7eb] px-4 py-2 rounded-lg shadow-lg z-[9999] text-sm">
            {toast}
          </div>
        )}
      </div>
    </ResponsiveLayout>
  );
}
