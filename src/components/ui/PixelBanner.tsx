import type { CSSProperties, ReactNode } from 'react';
import type { SubjectCategory } from '../../constants';
import { cn } from '../../lib/utils';

export type PixelBannerVariant = 'ribbon' | 'scroll' | 'ticket' | 'chamfer' | 'banner';
export type PixelBannerSize = 'sm' | 'md';

export const CATEGORY_BANNER_VARIANT: Record<SubjectCategory, PixelBannerVariant> = {
  STEM: 'ribbon',
  Humanities: 'scroll',
  'Social Sciences': 'ticket',
  Creative: 'chamfer',
  Languages: 'banner',
};

export interface PixelBannerProps {
  variant?: PixelBannerVariant;
  size?: PixelBannerSize;
  fill?: string;
  stroke?: string;
  textColor?: string;
  rivet?: string;
  highlight?: string;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/**
 * Crisp 6×12 (sm: 12×24px) or 7×14 (md: 14×28px) stepped pixel end-cap.
 * Always drawn with shapeRendering="crispEdges" and mirrored for the right edge,
 * keeping every pixel corner razor-sharp at any label width.
 */
function EndCap({
  side,
  variant,
  size,
  fill,
  stroke,
  rivet,
  highlight,
}: {
  side: 'left' | 'right';
  variant: PixelBannerVariant;
  size: PixelBannerSize;
  fill: string;
  stroke: string;
  rivet: string;
  highlight: string;
}) {
  const height = size === 'md' ? 28 : 24;
  const width = size === 'md' ? 14 : 12;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 6 12"
      shapeRendering="crispEdges"
      aria-hidden
      className={cn('block shrink-0 select-none', side === 'right' && '-scale-x-100')}
    >
      {variant === 'ribbon' && (
        <>
          {/* Ornate pointed bracket plaque (matches classic RPG pixel banner) */}
          <rect x="3" y="0" width="3" height="1" fill={stroke} />
          <rect x="2" y="1" width="1" height="1" fill={stroke} />
          <rect x="3" y="1" width="3" height="1" fill={fill} />
          <rect x="3" y="1" width="3" height="1" fill={highlight} />
          <rect x="1" y="2" width="1" height="3" fill={stroke} />
          <rect x="2" y="2" width="4" height="3" fill={fill} />
          <rect x="2" y="2" width="1" height="1" fill={rivet} />
          <rect x="0" y="5" width="1" height="2" fill={stroke} />
          <rect x="1" y="5" width="5" height="2" fill={fill} />
          <rect x="1" y="7" width="1" height="3" fill={stroke} />
          <rect x="2" y="7" width="4" height="3" fill={fill} />
          <rect x="2" y="9" width="1" height="1" fill={rivet} />
          <rect x="2" y="10" width="1" height="1" fill={stroke} />
          <rect x="3" y="10" width="3" height="1" fill={fill} />
          <rect x="3" y="11" width="3" height="1" fill={stroke} />
        </>
      )}

      {variant === 'scroll' && (
        <>
          {/* Vintage double-stepped scroll plaque */}
          <rect x="1" y="0" width="5" height="1" fill={stroke} />
          <rect x="0" y="1" width="1" height="10" fill={stroke} />
          <rect x="1" y="1" width="5" height="10" fill={fill} />
          <rect x="1" y="1" width="5" height="1" fill={highlight} />
          <rect x="1" y="1" width="1" height="10" fill={highlight} />
          <rect x="3" y="2" width="1" height="8" fill={rivet} opacity="0.5" />
          <rect x="1" y="2" width="1" height="1" fill={stroke} />
          <rect x="1" y="9" width="1" height="1" fill={stroke} />
          <rect x="1" y="11" width="5" height="1" fill={stroke} />
        </>
      )}

      {variant === 'ticket' && (
        <>
          {/* Concave pixel-notched ticket stub */}
          <rect x="0" y="0" width="6" height="1" fill={stroke} />
          <rect x="0" y="1" width="1" height="3" fill={stroke} />
          <rect x="1" y="1" width="5" height="3" fill={fill} />
          <rect x="1" y="1" width="5" height="1" fill={highlight} />
          <rect x="1" y="3" width="1" height="1" fill={stroke} />
          <rect x="2" y="4" width="1" height="4" fill={stroke} />
          <rect x="3" y="4" width="3" height="4" fill={fill} />
          <rect x="1" y="8" width="1" height="1" fill={stroke} />
          <rect x="0" y="8" width="1" height="3" fill={stroke} />
          <rect x="1" y="8" width="5" height="3" fill={fill} />
          <rect x="0" y="11" width="6" height="1" fill={stroke} />
          {/* Perforation dots */}
          <rect x="4" y="2" width="1" height="1" fill={rivet} opacity="0.7" />
          <rect x="4" y="5" width="1" height="2" fill={rivet} opacity="0.7" />
          <rect x="4" y="9" width="1" height="1" fill={rivet} opacity="0.7" />
        </>
      )}

      {variant === 'chamfer' && (
        <>
          {/* Bold 45° pixel-chamfered RPG placard */}
          <rect x="3" y="0" width="3" height="1" fill={stroke} />
          <rect x="2" y="1" width="1" height="1" fill={stroke} />
          <rect x="3" y="1" width="3" height="1" fill={fill} />
          <rect x="3" y="1" width="3" height="1" fill={highlight} />
          <rect x="1" y="2" width="1" height="1" fill={stroke} />
          <rect x="2" y="2" width="4" height="1" fill={fill} />
          <rect x="0" y="3" width="1" height="6" fill={stroke} />
          <rect x="1" y="3" width="5" height="6" fill={fill} />
          <rect x="2" y="3" width="1" height="1" fill={rivet} />
          <rect x="2" y="8" width="1" height="1" fill={rivet} />
          <rect x="1" y="9" width="1" height="1" fill={stroke} />
          <rect x="2" y="9" width="4" height="1" fill={fill} />
          <rect x="2" y="10" width="1" height="1" fill={stroke} />
          <rect x="3" y="10" width="3" height="1" fill={fill} />
          <rect x="3" y="11" width="3" height="1" fill={stroke} />
        </>
      )}

      {variant === 'banner' && (
        <>
          {/* Swallowtail pixel pennant flag */}
          <rect x="0" y="0" width="6" height="1" fill={stroke} />
          <rect x="0" y="1" width="1" height="1" fill={stroke} />
          <rect x="1" y="1" width="5" height="1" fill={fill} />
          <rect x="1" y="1" width="5" height="1" fill={highlight} />
          <rect x="1" y="2" width="1" height="1" fill={stroke} />
          <rect x="2" y="2" width="4" height="1" fill={fill} />
          <rect x="2" y="3" width="1" height="2" fill={stroke} />
          <rect x="3" y="3" width="3" height="2" fill={fill} />
          <rect x="3" y="5" width="1" height="2" fill={stroke} />
          <rect x="4" y="5" width="2" height="2" fill={fill} />
          <rect x="4" y="5" width="1" height="2" fill={rivet} opacity="0.55" />
          <rect x="2" y="7" width="1" height="2" fill={stroke} />
          <rect x="3" y="7" width="3" height="2" fill={fill} />
          <rect x="1" y="9" width="1" height="1" fill={stroke} />
          <rect x="2" y="9" width="4" height="1" fill={fill} />
          <rect x="0" y="10" width="1" height="1" fill={stroke} />
          <rect x="1" y="10" width="5" height="1" fill={fill} />
          <rect x="0" y="11" width="6" height="1" fill={stroke} />
        </>
      )}
    </svg>
  );
}

export function PixelBanner({
  variant = 'ribbon',
  size = 'sm',
  fill = '#FFF8E1',
  stroke = '#181412',
  textColor = '#181412',
  rivet = '#5B403B',
  highlight = 'rgba(255,255,255,0.45)',
  className,
  bodyClassName,
  children,
}: PixelBannerProps) {
  const height = size === 'md' ? 28 : 24;
  const bodyStyle: CSSProperties = {
    backgroundColor: fill,
    borderTopColor: stroke,
    borderBottomColor: stroke,
    color: textColor,
    height,
    boxShadow: `inset 0 2px 0 0 ${highlight}`,
  };

  return (
    <span
      className={cn(
        'inline-flex max-w-full shrink-0 items-stretch select-none leading-none',
        className,
      )}
      style={{ height }}
    >
      <EndCap
        side="left"
        variant={variant}
        size={size}
        fill={fill}
        stroke={stroke}
        rivet={rivet}
        highlight={highlight}
      />
      <span
        className={cn(
          '-mx-px flex min-w-0 items-center gap-1.5 border-y-[2px] px-1 font-mono font-bold uppercase leading-none tracking-[0.06em]',
          size === 'md' ? 'text-[10px]' : 'text-[9px]',
          bodyClassName,
        )}
        style={bodyStyle}
      >
        {children}
      </span>
      <EndCap
        side="right"
        variant={variant}
        size={size}
        fill={fill}
        stroke={stroke}
        rivet={rivet}
        highlight={highlight}
      />
    </span>
  );
}
