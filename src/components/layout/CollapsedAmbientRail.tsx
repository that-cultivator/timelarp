import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { PanelLeftOpen } from 'lucide-react';
import { cn } from '../../lib/utils';

interface CollapsedAmbientRailProps {
  visible: boolean;
  onExpand: () => void;
}

export function CollapsedAmbientRail({ visible, onExpand }: CollapsedAmbientRailProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!visible) return;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, [visible]);

  return (
    <div
      aria-hidden={!visible}
      className={cn(
        'pointer-events-none fixed inset-y-0 left-[74px] z-20 hidden flex-col items-center justify-between overflow-hidden px-4 py-9 transition-[opacity,transform] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex lg:w-[234px] xl:w-[calc(max(308px,calc((100vw-1028px)/2))-74px)]',
        visible ? 'translate-x-0 opacity-100' : '-translate-x-3 opacity-0',
      )}
    >
      {/* Subtle architectural dot-grid + soft radial crimson ambiance */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60 [[data-theme=dark]_&]:opacity-100"
        style={{
          backgroundImage:
            'radial-gradient(rgb(var(--tl-ink) / 0.085) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 75% at 50% 48%, black 20%, transparent 92%)',
          maskImage:
            'radial-gradient(ellipse 85% 75% at 50% 48%, black 20%, transparent 92%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[34%] h-[260px] w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-clay/[0.06] blur-3xl [[data-theme=dark]_&]:bg-clay/[0.11]"
      />

      {/* Top quiet date micro-label */}
      <p className="relative font-mono text-[9.5px] font-semibold uppercase tracking-[0.18em] text-muted/75">
        {format(now, 'EEE · MMM d')}
      </p>

      {/* Center calm ambient desk clock */}
      <div className="relative flex flex-col items-center text-center">
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-[36px] font-bold leading-none tracking-[-0.04em] text-ink/25 tabular-nums xl:text-[42px] [[data-theme=dark]_&]:text-ink/30">
            {format(now, 'h:mm')}
          </span>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-clay/65">
            {format(now, 'a')}
          </span>
        </div>
        <span className="mt-3 h-px w-8 bg-line-strong/80" aria-hidden />
        <p className="mt-3 font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-muted/65">
          Focus mode
        </p>
      </div>

      {/* Bottom subtle expand affordance */}
      <button
        type="button"
        onClick={onExpand}
        tabIndex={visible ? 0 : -1}
        className={cn(
          'relative inline-flex items-center gap-2 rounded-full border border-line bg-surface/65 px-3 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted backdrop-blur-md transition-all duration-150 hover:border-line-strong hover:text-ink',
          visible ? 'pointer-events-auto' : 'pointer-events-none',
        )}
      >
        <PanelLeftOpen size={12} aria-hidden />
        Expand
      </button>
    </div>
  );
}
