import { cn } from '../../lib/utils';

interface PixelArrowProps {
  size?: number;
  lightColor?: string;
  darkColor?: string;
  outlineColor?: string;
  className?: string;
}

/**
 * Two-tone notched pixel arrow pointing right — matches the classic stepped
 * RPG pointer silhouette with crisp pixel edges and theme-red shading.
 */
export function PixelArrow({
  size = 13,
  lightColor = '#E0422B',
  darkColor = '#B51D04',
  outlineColor = '#181412',
  className,
}: PixelArrowProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 13 13"
      shapeRendering="crispEdges"
      aria-hidden
      className={cn('block shrink-0 select-none rotate-90', className)}
    >
      {/* Top outline tip */}
      <rect x="6" y="0" width="1" height="1" fill={outlineColor} />

      {/* Upper half fills (left = lightColor, right = darkColor) */}
      <rect x="5" y="1" width="1" height="1" fill={outlineColor} />
      <rect x="6" y="1" width="1" height="1" fill={darkColor} />
      <rect x="7" y="1" width="1" height="1" fill={outlineColor} />

      <rect x="4" y="2" width="1" height="1" fill={outlineColor} />
      <rect x="5" y="2" width="1" height="1" fill={lightColor} />
      <rect x="6" y="2" width="2" height="1" fill={darkColor} />
      <rect x="8" y="2" width="1" height="1" fill={outlineColor} />

      <rect x="3" y="3" width="1" height="1" fill={outlineColor} />
      <rect x="4" y="3" width="2" height="1" fill={lightColor} />
      <rect x="6" y="3" width="3" height="1" fill={darkColor} />
      <rect x="9" y="3" width="1" height="1" fill={outlineColor} />

      <rect x="2" y="4" width="1" height="1" fill={outlineColor} />
      <rect x="3" y="4" width="3" height="1" fill={lightColor} />
      <rect x="6" y="4" width="4" height="1" fill={darkColor} />
      <rect x="10" y="4" width="1" height="1" fill={outlineColor} />

      <rect x="1" y="5" width="1" height="1" fill={outlineColor} />
      <rect x="2" y="5" width="4" height="1" fill={lightColor} />
      <rect x="6" y="5" width="5" height="1" fill={darkColor} />
      <rect x="11" y="5" width="1" height="1" fill={outlineColor} />

      {/* Widest crossbar row */}
      <rect x="0" y="6" width="1" height="1" fill={outlineColor} />
      <rect x="1" y="6" width="5" height="1" fill={lightColor} />
      <rect x="6" y="6" width="6" height="1" fill={darkColor} />
      <rect x="12" y="6" width="1" height="1" fill={outlineColor} />

      {/* Bottom edge of arrowhead */}
      <rect x="0" y="7" width="4" height="1" fill={outlineColor} />
      <rect x="4" y="7" width="2" height="1" fill={lightColor} />
      <rect x="6" y="7" width="3" height="1" fill={darkColor} />
      <rect x="9" y="7" width="4" height="1" fill={outlineColor} />

      {/* Stem with swallowtail notch */}
      <rect x="3" y="8" width="1" height="1" fill={outlineColor} />
      <rect x="4" y="8" width="2" height="1" fill={lightColor} />
      <rect x="6" y="8" width="3" height="1" fill={darkColor} />
      <rect x="9" y="8" width="1" height="1" fill={outlineColor} />

      <rect x="3" y="9" width="1" height="1" fill={outlineColor} />
      <rect x="4" y="9" width="2" height="1" fill={lightColor} />
      <rect x="6" y="9" width="1" height="1" fill={outlineColor} />
      <rect x="7" y="9" width="2" height="1" fill={darkColor} />
      <rect x="9" y="9" width="1" height="1" fill={outlineColor} />

      <rect x="3" y="10" width="1" height="1" fill={outlineColor} />
      <rect x="4" y="10" width="1" height="1" fill={lightColor} />
      <rect x="5" y="10" width="1" height="1" fill={outlineColor} />
      <rect x="7" y="10" width="1" height="1" fill={outlineColor} />
      <rect x="8" y="10" width="1" height="1" fill={darkColor} />
      <rect x="9" y="10" width="1" height="1" fill={outlineColor} />

      <rect x="3" y="11" width="2" height="1" fill={outlineColor} />
      <rect x="8" y="11" width="2" height="1" fill={outlineColor} />
    </svg>
  );
}
