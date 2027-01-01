import React from 'react';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
  serif = true,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  serif?: boolean;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-1">
      <div className="space-y-1.5 min-w-0">
        {eyebrow && (
          <p className="text-[11px] uppercase tracking-[0.22em] text-accent-sandalwood font-medium">
            {eyebrow}
          </p>
        )}
        <h1
          className={`${
            serif ? 'font-display text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl tracking-tight'
          } font-semibold text-text-primary leading-tight`}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-text-secondary max-w-2xl leading-relaxed">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
    </header>
  );
}

export function StatusBadge({
  tone = 'neutral',
  children,
}: {
  tone?: 'success' | 'warning' | 'error' | 'info' | 'gold' | 'neutral';
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    success: 'bg-emerald-700/15 text-emerald-700 dark:text-emerald-300 border-emerald-700/30',
    warning: 'bg-amber-600/15 text-amber-800 dark:text-amber-300 border-amber-600/30',
    error: 'bg-red-700/15 text-red-700 dark:text-red-300 border-red-700/30',
    info: 'bg-sky-700/15 text-sky-800 dark:text-sky-300 border-sky-700/30',
    gold: 'bg-accent-gold/15 text-accent-sandalwood dark:text-accent-gold border-accent-gold/35',
    neutral: 'bg-bg-surface text-text-secondary border-border-subtle',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border-strong bg-bg-surface/40 px-6 py-12 text-center space-y-3">
      {icon && (
        <div className="w-11 h-11 rounded-full border border-border-subtle bg-bg-elevated mx-auto flex items-center justify-center text-accent-sandalwood">
          {icon}
        </div>
      )}
      <p className="font-display text-xl font-semibold text-text-primary">{title}</p>
      {description && <p className="text-xs text-text-muted max-w-sm mx-auto leading-relaxed">{description}</p>}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-16 rounded-xl border border-border-subtle bg-bg-surface/70 animate-pulse"
        />
      ))}
    </div>
  );
}
