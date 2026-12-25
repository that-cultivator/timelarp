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

const SIZES = {
  sm: { mark: 26, wordmark: 17, gap: 'gap-2' },
  md: { mark: 32, wordmark: 21, gap: 'gap-2.5' },
  lg: { mark: 42, wordmark: 28, gap: 'gap-3' },
};

function BrandMark({ size, tone }: { size: number; tone: 'light' | 'dark' }) {
  const src = tone === 'dark' ? branding.logoMarkDarkUrl : branding.logoMarkUrl;
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className="shrink-0 select-none object-contain"
      style={{ width: size, height: size }}
    />
  );
}

export function Brand({ to = '/', tone = 'light', size = 'md', markOnly = false, className, onClick }: BrandProps) {
  const metrics = SIZES[size];
  const wordmarkSrc = tone === 'dark' ? branding.wordmarkDarkUrl : branding.wordmarkUrl;

  const content = markOnly ? (
    <BrandMark size={metrics.mark} tone={tone} />
  ) : (
    <>
      <BrandMark size={metrics.mark} tone={tone} />
      <img
        src={wordmarkSrc}
        alt={branding.name}
        draggable={false}
        className="w-auto shrink-0 translate-y-[0.5px] select-none object-contain"
        style={{ height: metrics.wordmark }}
      />
    </>
  );

  const classes = cn('inline-flex items-center leading-none', metrics.gap, className);

  if (!to) {
    return <span className={classes}>{content}</span>;
  }

  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={`${branding.name} home`}
      className={cn(classes, 'rounded-[6px] transition-transform duration-150 active:scale-[0.98]')}
    >
      {content}
    </Link>
  );
}
