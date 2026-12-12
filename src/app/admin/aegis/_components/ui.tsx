'use client';

/**
 * AEGIS 工作台共享展示组件（样式与原型一致：深色 + 琥珀）
 */
import { isValidElement } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export function StatCard({
  icon,
  label,
  value,
  sub,
  hint,
  accent,
  iconClass,
  dot,
  danger,
}: {
  icon: ReactNode | ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  hint?: ReactNode;
  accent?: string;
  iconClass?: string;
  dot?: boolean;
  danger?: boolean;
}) {
  // Lucide 图标是 ForwardRefExoticComponent（typeof 为 'object'），必须用 isValidElement 区分元素与组件
  const IconEl: ReactNode = isValidElement(icon)
    ? icon
    : (() => { const I = icon as ComponentType<{ size?: number; className?: string }>; return <I size={18} />; })();
  return (
    <div className="bg-surface rounded-xl shadow-card border border-outline-variant p-4">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center relative ${iconClass || accent || 'bg-primary/15 text-primary'}`}>
          {IconEl}
          {dot && <span className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ${danger ? 'bg-error' : 'bg-success'}`} />}
        </div>
        <div className="min-w-0">
          <p className="text-xs text-on-surface-variant truncate">{label}</p>
          <p className="text-xl font-bold text-on-surface leading-tight">{value}</p>
        </div>
      </div>
      {sub || hint ? <div className="mt-2 text-xs text-on-surface-variant">{sub ?? hint}</div> : null}
    </div>
  );
}

const RISK_STYLES: Record<string, string> = {
  low: 'bg-emerald-500/10 text-emerald-400',
  medium: 'bg-amber-500/10 text-amber-400',
  high: 'bg-orange-500/10 text-orange-400',
  critical: 'bg-red-500/10 text-red-400',
};
const RISK_NAMES: Record<string, string> = { low: '低危', medium: '中危', high: '高危', critical: '严重' };

export function RiskLevelBadge({ level }: { level: string }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${RISK_STYLES[level] || RISK_STYLES.low}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {RISK_NAMES[level] || level}
    </span>
  );
}

export function riskLevelText(level: string): string {
  return RISK_NAMES[level] ?? '低危';
}

export function riskLevelKey(score: number): string {
  if (score >= 80) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 35) return 'medium';
  return 'low';
}

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-400',
  expired: 'bg-surface-container-highest text-on-surface-variant',
  revoked: 'bg-surface-container-highest text-on-surface-variant line-through',
};
const STATUS_NAMES: Record<string, string> = { active: '生效中', expired: '已过期', revoked: '已解除' };

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${STATUS_STYLES[status] || STATUS_STYLES.expired}`}>
      {status === 'active' && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      {STATUS_NAMES[status] || status}
    </span>
  );
}

const TYPE_STYLES: Record<string, string> = {
  restrict: 'bg-amber-500/10 text-amber-400',
  ban: 'bg-red-500/10 text-red-400',
  warn: 'bg-surface-container-highest text-on-surface-variant',
};
const TYPE_NAMES: Record<string, string> = { restrict: '限制功能', ban: '封禁账号', warn: '警告' };

export function PunishTypeBadge({ type }: { type: string }) {
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs ${TYPE_STYLES[type] || TYPE_STYLES.warn}`}>
      {TYPE_NAMES[type] || type}
    </span>
  );
}

export function SourceBadge({ source }: { source: string }) {
  const isAuto = source === 'auto';
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs ${isAuto ? 'bg-blue-500/10 text-blue-300' : 'bg-surface-container-highest text-on-surface-variant'}`}>
      {isAuto ? '自动判罚' : '手动'}
    </span>
  );
}

export function RiskScoreRing({ score }: { score: number }) {
  const size = 64;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const color = score >= 80 ? '#ef4444' : score >= 60 ? '#f97316' : score >= 35 ? '#f59e0b' : '#22c55e';
  return (
    <svg width={size} height={size} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#23272f" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fill="#f9fafb" fontSize="16" fontWeight="700">
        {score}
      </text>
    </svg>
  );
}

export function Spinner({ text = '加载中' }: { text?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-on-surface-variant text-sm">
      <Loader2 className="w-4 h-4 animate-spin" />
      {text}
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <div className="py-12 text-center text-sm text-on-surface-variant">{text}</div>;
}

export function ErrorState({ text }: { text: string }) {
  return (
    <div className="py-10 text-center text-sm text-red-400 bg-red-500/5 rounded-lg border border-red-500/20">
      {text}
    </div>
  );
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: (e: React.MouseEvent<HTMLDivElement>) => void }) {
  return (
    <div className={`bg-surface rounded-xl shadow-card border border-outline-variant ${className}`} onClick={onClick}>{children}</div>
  );
}
