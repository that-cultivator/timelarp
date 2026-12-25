import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { cn } from '../../lib/utils';

interface SpeedDialProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onChange: (next: number) => void;
  className?: string;
}

const MAJOR_MARKS = new Set([10, 25, 50, 75, 100]);
const TICK_GAP_PX = 14;

export function SpeedDial({
  value,
  min = 10,
  max = 100,
  step = 5,
  disabled = false,
  onChange,
  className,
}: SpeedDialProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startValue: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);

  const ticks: number[] = [];
  for (let v = min; v <= max; v += step) {
    ticks.push(v);
  }

  const clampAndSnap = useCallback(
    (raw: number) => {
      const snapped = Math.round(raw / step) * step;
      return Math.max(min, Math.min(max, snapped));
    },
    [min, max, step],
  );

  const currentIndex = (value - min) / step;
  const trackOffsetPx = -currentIndex * TICK_GAP_PX;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startValue: value, moved: false };
    setDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || disabled) return;
    const dx = event.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 3) dragRef.current.moved = true;
    const deltaSteps = -dx / TICK_GAP_PX;
    const next = clampAndSnap(dragRef.current.startValue + deltaSteps * step);
    if (next !== value) onChange(next);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (drag && !drag.moved && !disabled && trackRef.current) {
      const rect = trackRef.current.getBoundingClientRect();
      const offsetFromCenter = event.clientX - (rect.left + rect.width / 2);
      const deltaSteps = Math.round(offsetFromCenter / TICK_GAP_PX);
      if (deltaSteps !== 0) {
        onChange(clampAndSnap(value + deltaSteps * step));
      }
    }
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (delta === 0) return;
    const dir = delta > 0 ? 1 : -1;
    const next = clampAndSnap(value + dir * step);
    if (next !== value) onChange(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      onChange(clampAndSnap(value + step));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      onChange(clampAndSnap(value - step));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onChange(min);
    } else if (event.key === 'End') {
      event.preventDefault();
      onChange(max);
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Timelapse speed"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value}× speed`}
      aria-disabled={disabled}
      title="Drag or scroll to adjust timelapse speed (10×–100×)"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      onKeyDown={handleKeyDown}
      className={cn(
        'group relative flex h-[40px] w-[144px] sm:w-[174px] select-none items-center justify-center overflow-hidden rounded-full border border-white/25 bg-white/[0.10] backdrop-blur-2xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-1px_0_rgba(255,255,255,0.08),0_8px_20px_-8px_rgba(0,0,0,0.45)] transition-[border-color,box-shadow] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70',
        disabled ? 'cursor-not-allowed opacity-45' : dragging ? 'cursor-grabbing border-white/40' : 'cursor-grab hover:border-white/35',
        className,
      )}
      style={{ touchAction: 'none' }}
    >
      {/* Top liquid-glass specular sheen */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-[2px] top-0 h-[44%] rounded-t-full bg-gradient-to-b from-white/[0.20] to-transparent"
      />

      {/* Side frosted vignette mask for smooth tick emergence */}
      <div
        aria-hidden
        className="pointer-events-none relative h-full w-full"
        style={{
          WebkitMaskImage:
            'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.85) 20%, black 38%, black 62%, rgba(0,0,0,0.85) 80%, transparent 100%)',
          maskImage:
            'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.85) 20%, black 38%, black 62%, rgba(0,0,0,0.85) 80%, transparent 100%)',
        }}
      >
        <div
          className={cn(
            'absolute left-1/2 top-0 flex h-full items-end pb-[6px]',
            dragging ? 'transition-none' : 'transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
          )}
          style={{ transform: `translateX(${trackOffsetPx}px)` }}
        >
          {ticks.map((tick, index) => {
            const isActive = tick === value;
            const isMajor = MAJOR_MARKS.has(tick);
            return (
              <span
                key={tick}
                className="absolute bottom-[5px] flex -translate-x-1/2 flex-col items-center gap-[2px]"
                style={{ left: `${index * TICK_GAP_PX}px` }}
              >
                {isMajor && !isActive && (
                  <span className="font-mono text-[7px] font-bold leading-none text-white/45 tabular-nums">
                    {tick}
                  </span>
                )}
                <span
                  className={cn(
                    'w-[1.5px] rounded-full transition-all duration-150',
                    isActive
                      ? 'h-[12px] opacity-0'
                      : isMajor
                        ? 'h-[10px] bg-white/75'
                        : 'h-[6px] bg-white/35',
                  )}
                />
              </span>
            );
          })}
        </div>
      </div>

      {/* Center glowing active speed badge + crimson needle */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-1/2 flex -translate-x-1/2 flex-col items-center justify-between py-[4px]"
      >
        <span className="rounded-full bg-white/95 px-2 py-[2px] font-mono text-[10px] font-bold leading-none tracking-[-0.02em] text-[#181412] shadow-[0_2px_8px_rgba(0,0,0,0.35)] tabular-nums">
          {value}×
        </span>
        <span className="h-[11px] w-[2px] rounded-full bg-[#FF3355] shadow-[0_0_8px_rgba(255,51,85,0.95)]" />
      </div>
    </div>
  );
}
