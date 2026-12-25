import { useRef, type HTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type LiquidGlassVariant = 'surface' | 'obsidian' | 'pill' | 'accent';

interface LiquidGlassProps extends HTMLAttributes<HTMLDivElement> {
  variant?: LiquidGlassVariant;
  interactive?: boolean;
  specular?: boolean;
  children: ReactNode;
}

export function LiquidGlass({
  variant = 'surface',
  interactive = true,
  specular = true,
  className,
  onPointerMove,
  onPointerLeave,
  children,
  ...props
}: LiquidGlassProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (specular && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      ref.current.style.setProperty('--gx', `${x.toFixed(1)}%`);
      ref.current.style.setProperty('--gy', `${y.toFixed(1)}%`);
    }
    onPointerMove?.(event);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (specular && ref.current) {
      ref.current.style.removeProperty('--gx');
      ref.current.style.removeProperty('--gy');
    }
    onPointerLeave?.(event);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-glass={variant}
      className={cn(
        'liquid-glass relative overflow-hidden',
        variant === 'obsidian' && 'liquid-glass-obsidian',
        variant === 'accent' && 'liquid-glass-accent',
        variant === 'pill' && 'liquid-glass-pill',
        interactive && 'liquid-glass-interactive',
        className,
      )}
      {...props}
    >
      {/* Top crisp specular edge */}
      <span aria-hidden className="liquid-glass-rim pointer-events-none absolute inset-x-0 top-0 h-px" />
      {/* Cursor-reactive refractive sheen */}
      {specular && <span aria-hidden className="liquid-glass-sheen pointer-events-none absolute inset-0" />}
      <div className="relative z-[1] min-w-0">{children}</div>
    </div>
  );
}
