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

const LOCKUP_HEIGHTS = { sm: 26, md: 34, lg: 44 };
const MARK_SIZES = { sm: 30, md: 36, lg: 46 };

function BrandMark({ size, tone }: { size: number; tone: 'light' | 'dark' }) {
  const src = tone === 'dark' ? branding.logoMarkDarkUrl : branding.logoMarkUrl;
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-[10px] object-cover"
      style={{ width: size, height: size }}
    />
  );
}

export function Brand({ to = '/', tone = 'light', size = 'md', markOnly = false, className, onClick }: BrandProps) {
  const content = markOnly ? (
    <BrandMark size={MARK_SIZES[size]} tone={tone} />
  ) : (
    <img
      src={tone === 'dark' ? branding.logoDarkUrl : branding.logoLightUrl}
      alt={`${branding.name} — ${branding.tagline}`}
      draggable={false}
      className="w-auto select-none"
      style={{ height: LOCKUP_HEIGHTS[size] }}
    />
  );

  if (!to) {
    return <span className={cn('inline-flex items-center gap-2.5', className)}>{content}</span>;
  }

  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={`${branding.name} home`}
      className={cn('inline-flex items-center gap-2.5 rounded-[10px] transition-transform duration-150 active:scale-[0.98]', className)}
    >
      {content}
    </Link>
  );
}
