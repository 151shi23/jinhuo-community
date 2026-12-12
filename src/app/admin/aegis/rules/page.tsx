'use client';

import { useCallback, useEffect, useState } from 'react';
import { Save, TriangleAlert } from 'lucide-react';
import AegisShell from '../_components/Shell';
import { aegisFetch, authHeaders } from '../_components/api';
import { Card, Spinner, ErrorState } from '../_components/ui';

interface AegisRules {
  confidence_threshold: number;
  rate_limits: { post: { count: number; window_minutes: number }; comment: { count: number; window_minutes: number }; like: { count: number; window_minutes: number } };
  decay: { daily: number; contribution_enabled: boolean; contribution_points: number };
  content: { ai_detection: boolean; banned_words_level: string };
  newbie_grace_days: number;
  auto_punish: { low: string; medium: string; high: string; critical: string };
}

const DURATION_OPTIONS: { value: string; label: string }[] = [
  { value: 'warn', label: '警告不限制' },
  { value: '60', label: '1 小时' },
  { value: '360', label: '6 小时' },
  { value: '1440', label: '24 小时' },
  { value: '10080', label: '7 天' },
];

const LEVEL_ROWS: { key: keyof AegisRules['auto_punish']; name: string; dot: string; hint?: string }[] = [
  { key: 'low', name: 'low 低危', dot: 'bg-emerald-400' },
  { key: 'medium', name: 'medium 中危', dot: 'bg-amber-400' },
  { key: 'high', name: 'high 高危', dot: 'bg-orange-400' },
  { key: 'critical', name: 'critical 严重', dot: 'bg-red-500', hint: '自动进入人工复核队列' },
];

const RATE_KEYS = ['post', 'comment', 'like'] as const;
const RATE_NAMES: Record<string, string> = { post: '发帖', comment: '评论', like: '点赞' };

export default function AegisRulesPage() {
  const [rules, setRules] = useState<AegisRules | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedTip, setSavedTip] = useState(false);
  const [autoEnabled, setAutoEnabled] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await aegisFetch<{ rules: AegisRules; autoPunishEnabled: boolean; autoEngineEnabled: boolean }>('/api/admin/aegis/rules');
      setRules(data.rules);
      setAutoEnabled(data.autoPunishEnabled);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!rules) return;
    setSaving(true);
    try {
      await aegisFetch('/api/admin/aegis/rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules, auto_punish_enabled: autoEnabled }),
      });
      setSavedTip(true);
      setTimeout(() => setSavedTip(false), 2000);
    } catch (e) {
      alert(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const patch = (fn: (r: AegisRules) => void) => {
    setRules((prev) => {
      if (!prev) return prev;
      const next = JSON.parse(JSON.stringify(prev)) as AegisRules;
      fn(next);
      return next;
    });
  };

  return (
    <AegisShell>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">规则配置</h1>
          <p className="text-sm text-on-surface-variant mt-1">调整风控引擎阈值与自动处罚策略，保存后即时生效</p>
        </div>
        <button onClick={save} disabled={saving || !rules} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors disabled:opacity-50">
          <Save size={15} /> {saving ? '保存中…' : savedTip ? '已保存 ✓' : '保存全部修改'}
        </button>
      </div>

      {error && <ErrorState text={error} />}
      {!rules ? (
        !error ? <Spinner text="加载规则中" /> : null
      ) : (
        <div className="space-y-4 max-w-4xl">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-on-surface">自动处罚总开关</h3>
                <p className="text-xs text-on-surface-variant mt-1">关闭后引擎仅记录事件，全部处罚由管理员手动执行</p>
              </div>
              <button onClick={() => setAutoEnabled((v) => !v)} className={`relative w-12 h-7 rounded-full transition-colors ${autoEnabled ? 'bg-primary' : 'bg-surface-container-highest'}`} aria-label="自动处罚总开关">
                <span className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${autoEnabled ? 'left-6' : 'left-1'}`} />
              </button>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-semibold text-on-surface mb-4">风险等级自动处罚时长</h3>
            <div className="space-y-3">
              {LEVEL_ROWS.map((row) => (
                <div key={row.key} className="flex items-center gap-3">
                  <span className={`w-2 h-2 rounded-full ${row.dot}`} />
                  <span className="text-sm text-on-surface w-32">{row.name}</span>
                  <select value={rules.auto_punish[row.key]} onChange={(e) => patch((r) => { r.auto_punish[row.key] = e.target.value; })} className="px-3 py-1.5 rounded-lg bg-surface-container border-none text-sm text-on-surface focus:outline-none">
                    {DURATION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  {row.hint && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/10 text-red-400">{row.hint}</span>}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-on-surface">置信度门槛</h3>
              <span className="text-lg font-bold text-primary">{rules.confidence_threshold}%</span>
            </div>
            <input type="range" min={0} max={100} step={5} value={rules.confidence_threshold} onChange={(e) => patch((r) => { r.confidence_threshold = Number(e.target.value); })} className="w-full accent-amber-500" />
            <p className="text-xs text-on-surface-variant mt-2">检测置信度 ≥ {rules.confidence_threshold}% 才自动执行处罚，低于仅记录告警事件</p>
          </Card>

          <Card className="p-5">
            <h3 className="font-semibold text-on-surface mb-4">速率限制默认阈值</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {RATE_KEYS.map((k) => (
                <div key={k} className="p-3 rounded-lg bg-surface-container/60">
                  <p className="text-xs text-on-surface-variant mb-2">{RATE_NAMES[k]}</p>
                  <div className="flex items-center gap-2">
                    <input type="number" min={1} value={rules.rate_limits[k].count} onChange={(e) => patch((r) => { r.rate_limits[k].count = Number(e.target.value) || 1; })} className="w-16 px-2 py-1.5 rounded-md bg-surface-container-highest border-none text-sm text-on-surface focus:outline-none" />
                    <span className="text-xs text-on-surface-variant">次 /</span>
                    <input type="number" min={1} value={rules.rate_limits[k].window_minutes} onChange={(e) => patch((r) => { r.rate_limits[k].window_minutes = Number(e.target.value) || 1; })} className="w-16 px-2 py-1.5 rounded-md bg-surface-container-highest border-none text-sm text-on-surface focus:outline-none" />
                    <span className="text-xs text-on-surface-variant">分钟</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-semibold text-on-surface mb-4">风险分衰减策略</h3>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-on-surface-variant">每日衰减</span>
                <input type="number" min={0} max={20} value={rules.decay.daily} onChange={(e) => patch((r) => { r.decay.daily = Number(e.target.value) || 0; })} className="w-16 px-2 py-1.5 rounded-md bg-surface-container border-none text-sm text-on-surface focus:outline-none" />
                <span className="text-sm text-on-surface-variant">分/天</span>
              </div>
              <label className="flex items-center gap-2 text-sm text-on-surface-variant cursor-pointer">
                <input type="checkbox" checked={rules.decay.contribution_enabled} onChange={(e) => patch((r) => { r.decay.contribution_enabled = e.target.checked; })} className="accent-amber-500" />
                贡献行为加分
              </label>
              <div className="flex items-center gap-2">
                <input type="number" min={0} max={10} value={rules.decay.contribution_points} onChange={(e) => patch((r) => { r.decay.contribution_points = Number(e.target.value) || 0; })} className="w-14 px-2 py-1.5 rounded-md bg-surface-container border-none text-sm text-on-surface focus:outline-none" />
                <span className="text-sm text-on-surface-variant">分/次有效贡献</span>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-semibold text-on-surface mb-4">内容检测</h3>
            <div className="flex flex-wrap items-center gap-6">
              <label className="flex items-center gap-2 text-sm text-on-surface-variant cursor-pointer">
                <input type="checkbox" checked={rules.content.ai_detection} onChange={(e) => patch((r) => { r.content.ai_detection = e.target.checked; })} className="accent-amber-500" />
                AI 生成内容检测
              </label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-on-surface-variant">违规词库强度</span>
                <select value={rules.content.banned_words_level} onChange={(e) => patch((r) => { r.content.banned_words_level = e.target.value; })} className="px-3 py-1.5 rounded-lg bg-surface-container border-none text-sm text-on-surface focus:outline-none">
                  <option value="relaxed">宽松</option>
                  <option value="standard">标准</option>
                  <option value="strict">严格</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-on-surface-variant">新用户观察期</span>
                <input type="number" min={0} max={30} value={rules.newbie_grace_days} onChange={(e) => patch((r) => { r.newbie_grace_days = Number(e.target.value) || 0; })} className="w-16 px-2 py-1.5 rounded-md bg-surface-container border-none text-sm text-on-surface focus:outline-none" />
                <span className="text-sm text-on-surface-variant">天内从轻处理</span>
              </div>
            </div>
          </Card>

          <Card className="p-5 border border-red-500/30">
            <div className="flex items-center gap-2 mb-3">
              <TriangleAlert size={16} className="text-red-400" />
              <h3 className="font-semibold text-red-400">危险操作</h3>
            </div>
            <p className="text-xs text-on-surface-variant mb-3">以下操作不可撤销，请谨慎执行。</p>
            <div className="flex gap-2">
              <button onClick={() => confirm('确认重置全部规则为默认值？') && fetch('/api/admin/aegis/rules', { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ reset: true }) }).then(() => load())} className="px-4 py-2 rounded-lg border border-outline text-on-surface-variant text-sm hover:bg-surface-container transition-colors">重置全部规则为默认值</button>
            </div>
          </Card>
        </div>
      )}
    </AegisShell>
  );
}
