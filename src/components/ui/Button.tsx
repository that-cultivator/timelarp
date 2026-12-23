import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export type ButtonVariant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'soft' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-clay text-surface hover:bg-clay-dark shadow-[0_1px_0_rgba(255,255,255,0.18)_inset,0_6px_16px_-8px_rgba(224,90,56,0.7)]',
  dark: 'bg-ink text-surface hover:bg-ink/90',
  secondary: 'border border-line-strong bg-surface text-ink hover:border-ink hover:bg-surface',
  ghost: 'text-ink-soft hover:bg-surface-2 hover:text-ink',
  soft: 'bg-surface-2 text-ink hover:bg-line',
  danger: 'border border-danger/20 bg-danger-soft text-danger hover:bg-danger/15',
  success: 'bg-moss text-surface hover:bg-moss-dark',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-[12.5px]',
  md: 'h-10 gap-2 px-4 text-[13.5px]',
  lg: 'h-12 gap-2.5 px-5 text-[14.5px]',
  icon: 'h-10 w-10',
  'icon-sm': 'h-8 w-8',
};

export function buttonStyles({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(
    'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-control font-semibold leading-none tracking-[-0.01em] transition-all duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-45',
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', className, loading = false, fullWidth, icon, children, disabled, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles({ variant, size, className: cn(fullWidth && 'w-full', className) })}
      {...props}
    >
      {loading ? <Loader2 size={size === 'sm' || size === 'icon-sm' ? 14 : 16} className="animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});
