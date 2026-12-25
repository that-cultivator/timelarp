import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface PageHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  titleClassName?: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  align?: 'between' | 'start';
}

export function PageHeader({ eyebrow, title, titleClassName, description, actions, className, align = 'between' }: PageHeaderProps) {
  return (
    <header
      className={cn(
        'mb-6 flex flex-col gap-4 sm:mb-8',
        align === 'between' && actions ? 'sm:flex-row sm:items-end sm:justify-between' : 'sm:gap-5',
        className,
      )}
    >
      <div className="min-w-0 max-w-[720px]">
        {eyebrow && (
          <div className="mb-2.5 flex items-center gap-2.5">
            <span className="h-[2px] w-5 rounded-full bg-clay" aria-hidden />
            <p className="eyebrow text-ink-soft">{eyebrow}</p>
          </div>
        )}
        <h1 className={cn('display-title text-balance', titleClassName)}>{title}</h1>
        {description && (
          <p className="mt-3 max-w-[560px] text-pretty text-[14px] leading-relaxed text-ink-soft sm:text-[14.5px]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}
