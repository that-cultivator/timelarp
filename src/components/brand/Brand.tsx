import { Link } from 'react-router-dom';
import { branding } from '../../config/branding';
import { cn } from '../../lib/utils';

interface BrandProps {
  to?: string;
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  markOnly?: boolean;
  className?: string;
  onClick?: () => void;
}

const MARK_SIZES = { sm: 30, md: 38, lg: 48 };

function BrandMark({ size, tone }: { size: number; tone: 'light' | 'dark' }) {
  if (branding.logoMarkUrl) {
    return (
      <img
        src={branding.logoMarkUrl}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-[10px] object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const dark = tone === 'light';
  return (
    <span
      aria-hidden
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-[10px]',
        dark ? 'bg-ink text-surface' : 'bg-surface text-ink',
      )}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 40 40" width={size} height={size} fill="none">
        <circle cx="20" cy="20" r="10.25" stroke="currentColor" strokeWidth="2.5" />
        <path d="M20 13.6v6.9l4.4 2.8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20" cy="20" r="2" fill="#E05A38" />
      </svg>
    </span>
  );
}

export function Brand({ to = '/', tone = 'light', size = 'md', markOnly = false, className, onClick }: BrandProps) {
  const markSize = MARK_SIZES[size];
  const content = branding.logoUrl && !markOnly ? (
    <img
      src={branding.logoUrl}
      alt={`${branding.name} — ${branding.tagline}`}
      className={cn(size === 'lg' ? 'h-12' : size === 'sm' ? 'h-7' : 'h-9', 'w-auto')}
    />
  ) : markOnly ? (
    <BrandMark size={markSize} tone={tone} />
  ) : (
    <>
      <BrandMark size={markSize} tone={tone} />
      <span className="flex min-w-0 flex-col items-start justify-center gap-[3px]">
        <span
          className={cn(
            'font-mono font-semibold uppercase leading-none tracking-[0.3em]',
            tone === 'light' ? 'text-ink-soft' : 'text-surface/60',
            size === 'sm' ? 'text-[7.5px]' : size === 'lg' ? 'text-[10px]' : 'text-[8.5px]',
          )}
        >
          {branding.wordmarkTop}
        </span>
        <span
          className={cn(
            'font-sans font-extrabold uppercase leading-none tracking-[-0.035em]',
            tone === 'light' ? 'text-ink' : 'text-surface',
            size === 'sm' ? 'text-[14px]' : size === 'lg' ? 'text-[21px]' : 'text-[17.5px]',
          )}
        >
          {branding.wordmarkBottom}
        </span>
      </span>
    </>
  );

  if (!to) {
    return <span className={cn('inline-flex items-center gap-2.5', className)}>{content}</span>;
  }

  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={`${branding.name} home`}
      className={cn('inline-flex items-center gap-2.5 rounded-[10px]', className)}
    >
      {content}
    </Link>
  );
}
