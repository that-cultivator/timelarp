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

const MAJOR_MARKS = new Set([4, 20, 40, 60, 80, 100]);

export function SpeedDial({
  value,
  min = 4,
  max = 100,
  step = 4,
  disabled = false,
  onChange,
  className,
}: SpeedDialProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const ticks: number[] = [];
  for (let v = min; v <= max; v += step) {
    ticks.push(v);
  }

  const clampAndSnap = useCallback(
    (raw: number) => {
      const snapped = Math.round((raw - min) / step) * step + min;
      return Math.max(min, Math.min(max, snapped));
    },
    [min, max, step],
  );

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const next = clampAndSnap(min + ratio * (max - min));
      if (next !== value) onChange(next);
    },
    [min, max, clampAndSnap, value, onChange],
  );

  const pct = ((value - min) / Math.max(1, max - min)) * 100;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging || disabled) return;
    updateFromClientX(event.clientX);
  };

  const handlePointerUp = () => {
    setDragging(false);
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
      title={`Drag, click, or scroll to adjust timelapse speed (${min}×–${max}×)`}
      onWheel={handleWheel}
      className={cn(
        'group flex h-[34px] w-[166px] sm:w-[186px] select-none items-center gap-2.5 rounded-full border border-white/[0.14] bg-black/30 pl-3 pr-2.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.45),0_1px_0_rgba(255,255,255,0.12)] transition-[border-color,background-color] duration-200',
        disabled ? 'opacity-45' : 'hover:border-white/[0.26] hover:bg-black/35',
        className,
      )}
    >
      {/* Inline crisp speed readout */}
      <span className="w-[34px] shrink-0 font-mono text-[11px] font-bold leading-none tracking-[-0.02em] text-white tabular-nums">
        {value}×
      </span>

      {/* Full-width precision tick track */}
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
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        style={{ touchAction: 'none' }}
        className={cn(
          'relative flex h-full flex-1 items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70',
          disabled ? 'cursor-not-allowed' : dragging ? 'cursor-grabbing' : 'cursor-pointer',
        )}
      >
        {/* Subtle tick marks spanning edge-to-edge */}
        <div className="pointer-events-none absolute inset-x-0 flex items-center justify-between" aria-hidden>
          {ticks.map((tick) => {
            const passed = tick <= value;
            const major = MAJOR_MARKS.has(tick);
            return (
              <span
                key={tick}
                className={cn(
                  'w-[1.5px] rounded-full transition-colors duration-150',
                  major ? 'h-[10px]' : 'h-[5px]',
                  passed
                    ? 'bg-gradient-to-t from-[#FF3B5C]/90 to-white/95'
                    : major
                      ? 'bg-white/40'
                      : 'bg-white/20',
                )}
              />
            );
          })}
        </div>

        {/* Active crimson energy bar beneath ticks */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-0 h-[2px] rounded-full bg-gradient-to-r from-[#E52D40] to-[#FF5B73] shadow-[0_0_8px_rgba(255,59,92,0.65)]"
          style={{ width: `${pct}%` }}
        />

        {/* Tactile frosted crystal thumb */}
        <span
          aria-hidden
          style={{ left: `${pct}%` }}
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/90 bg-white shadow-[0_0_0_2px_rgba(229,45,64,0.45),0_2px_8px_rgba(0,0,0,0.55)] transition-[transform,width,height,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]',
            dragging
              ? 'h-[16px] w-[16px] scale-105 shadow-[0_0_0_4px_rgba(255,59,92,0.28),0_2px_10px_rgba(0,0,0,0.65)]'
              : 'h-[13px] w-[13px] group-hover:scale-110',
          )}
        />
      </div>
    </div>
  );
}
