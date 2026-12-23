import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface EmptyStateProps {
  icon?: ReactNode;
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({ icon, eyebrow, title, description, action, className, compact = false }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-card border border-dashed border-line-strong bg-surface/60 px-6 text-center',
        compact ? 'py-8' : 'py-12 sm:py-14',
        className,
      )}
    >
      {icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[14px] border border-line bg-surface text-ink-soft shadow-[0_1px_0_rgba(27,26,23,0.04)]">
          {icon}
        </div>
      )}
      {eyebrow && <p className="eyebrow mb-2 text-clay">{eyebrow}</p>}
      <h3 className="max-w-[380px] text-balance font-serif text-[26px] leading-[1.05] tracking-[-0.01em] text-ink">{title}</h3>
      {description && <p className="mt-2.5 max-w-[400px] text-pretty text-[13.5px] leading-relaxed text-ink-soft">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{action}</div>}
    </div>
  );
}
