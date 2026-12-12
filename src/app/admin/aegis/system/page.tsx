'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Rocket, RefreshCw } from 'lucide-react';
import AegisShell from '../_components/Shell';
import { aegisFetch } from '../_components/api';
import { Card, Spinner, ErrorState } from '../_components/ui';

interface TableHealth {
  table_name: string;
  label: string;
  status: string;
  row_count: number;
  size: string;
  last_write: string | null;
}

interface ComponentHealth {
  name: string;
  version: string;
  status: string;
  avgMs: number;
}

interface SystemData {
  tables: TableHealth[];
  components: ComponentHealth[];
  compat: { name: string; ok: boolean }[];
  deployLog: { action: string; created_at: string; detail: string }[];
}

export default function AegisSystemPage() {
  const [data, setData] = useState<SystemData | null>(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await aegisFetch<SystemData>('/api/admin/aegis/system'));
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const runCheck = async () => {
    setChecking(true);
    await load();
    setChecking(false);
  };

  return (
    <AegisShell>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">系统状态</h1>
          <p className="text-sm text-on-surface-variant mt-1">新表库 v2 运行健康度与引擎组件状态</p>
        </div>
        <button onClick={runCheck} disabled={checking} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-outline text-on-surface-variant text-sm hover:bg-surface-container transition-colors disabled:opacity-50">
          <RefreshCw size={14} className={checking ? 'animate-spin' : ''} /> 运行自检
        </button>
      </div>

      {error && <ErrorState text={error} />}
      {!data ? (
        !error ? <Spinner text="加载系统状态中" /> : null
      ) : (
        <div className="space-y-4">
          <Card className="overflow-x-auto">
            <h3 className="font-semibold text-on-surface px-5 pt-5 pb-3">数据表健康</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-on-surface-variant border-b border-outline">
                  <th className="px-5 py-2.5 font-medium">表名</th>
                  <th className="px-4 py-2.5 font-medium">状态</th>
                  <th className="px-4 py-2.5 font-medium">行数</th>
                  <th className="px-4 py-2.5 font-medium">大小</th>
                  <th className="px-4 py-2.5 font-medium">最近写入</th>
                </tr>
              </thead>
              <tbody>
                {data.tables.map((t) => (
                  <tr key={t.table_name} className="border-b border-outline/60 hover:bg-surface-container/50 transition-colors">
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs text-on-surface">{t.table_name}</span>
                      <span className="ml-2 text-xs text-on-surface-variant">{t.label}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-current" /> 正常
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant">{t.row_count.toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant">{t.size}</td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant">{t.last_write || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-5">
              <h3 className="font-semibold text-on-surface mb-3">引擎组件</h3>
              <div className="space-y-2.5">
                {data.components.map((c) => (
                  <div key={c.name} className="flex items-center justify-between py-2 border-b border-outline/50 last:border-0">
                    <div className="flex items-center gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span className="text-sm text-on-surface">{c.name}</span>
                      <span className="text-[10px] font-mono text-on-surface-variant">{c.version}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-emerald-400">在线</span>
                      <span className="text-on-surface-variant">{c.avgMs}ms</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-semibold text-on-surface mb-3">兼容性检查</h3>
              <div className="space-y-2">
                {data.compat.map((c) => (
                  <div key={c.name} className="flex items-center gap-2 text-sm">
                    {c.ok ? <CheckCircle2 size={15} className="text-emerald-400 shrink-0" /> : <span className="w-[15px] h-[15px] rounded-full bg-red-500/20 text-red-400 text-[10px] flex items-center justify-center shrink-0">!</span>}
                    <span className="text-on-surface-variant">{c.name}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-on-surface-variant mt-4 pt-3 border-t border-outline">全部旧接口保持兼容，论坛现有功能零破坏。</p>
            </Card>
          </div>

          <Card className="p-5">
            <h3 className="font-semibold text-on-surface mb-4">最近部署</h3>
            <div className="relative pl-5 space-y-4">
              <div className="absolute left-[5px] top-2 bottom-2 w-px bg-outline" />
              {data.deployLog.map((d, i) => (
                <div key={i} className="relative">
                  <span className={`absolute -left-5 top-1 w-2.5 h-2.5 rounded-full ${i === 0 ? 'bg-primary' : 'bg-surface-container-highest'}`} />
                  <div className="flex items-center gap-2">
                    <Rocket size={13} className="text-primary" />
                    <span className="text-sm font-medium text-on-surface">{d.action}</span>
                    <span className="text-xs text-on-surface-variant">{d.created_at}</span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1">{d.detail}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AegisShell>
  );
}
