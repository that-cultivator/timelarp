import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
  hint?: string;
}

interface SelectProps<T extends string | number> {
  /** Preserved on a hidden native select so labels and existing automations keep working. */
  id?: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  ariaLabel?: string;
  placeholder?: string;
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md';
  menuClassName?: string;
  /** Optional inline leading element inside the trigger. */
  leading?: ReactNode;
}

interface MenuPosition {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
  maxHeight: number;
}

export function Select<T extends string | number>({
  id,
  value,
  options,
  onChange,
  disabled = false,
  className,
  buttonClassName,
  ariaLabel,
  placeholder = 'Select…',
  tone = 'light',
  size = 'md',
  menuClassName,
  leading,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pos, setPos] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const generatedId = useId();
  const listboxId = `${generatedId}-listbox`;
  const optionId = (index: number) => `${generatedId}-option-${index}`;

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const margin = 8;
    const width = Math.min(Math.max(rect.width, 180), window.innerWidth - margin * 2);
    const left = Math.min(Math.max(margin, rect.left), window.innerWidth - width - margin);
    const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(150, Math.min(330, openUp ? spaceAbove : spaceBelow));
    if (openUp) {
      setPos({ left, bottom: window.innerHeight - rect.top + gap, width, maxHeight });
    } else {
      setPos({ left, top: rect.bottom + gap, width, maxHeight });
    }
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    updatePosition();
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }, [disabled, selectedIndex, updatePosition]);

  const closeMenu = useCallback((refocus = false) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const choose = useCallback(
    (option: SelectOption<T>) => {
      onChange(option.value);
      closeMenu(true);
    },
    [onChange, closeMenu],
  );

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const onScroll = () => updatePosition();
    const onResize = () => updatePosition();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      closeMenu();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [open, closeMenu]);

  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(optionId(activeIndex));
    el?.scrollIntoView({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeIndex]);

  const move = (delta: number) => {
    if (options.length === 0) return;
    setActiveIndex((current) => (current + delta + options.length) % options.length);
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!open) openMenu();
        else move(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (!open) openMenu();
        else move(-1);
        break;
      case 'Home':
        if (open) {
          event.preventDefault();
          setActiveIndex(0);
        }
        break;
      case 'End':
        if (open) {
          event.preventDefault();
          setActiveIndex(options.length - 1);
        }
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (!open) {
          openMenu();
        } else if (options[activeIndex]) {
          choose(options[activeIndex]);
        }
        break;
      case 'Escape':
        if (open) {
          event.preventDefault();
          closeMenu(true);
        }
        break;
      case 'Tab':
        if (open) closeMenu();
        break;
      default:
        break;
    }
  };

  const dark = tone === 'dark';

  return (
    <div className={cn('relative', className)}>
      {id && (
        <>
          <select
            id={id}
            value={value}
            disabled={disabled}
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const next = options.find((option) => String(option.value) === event.target.value);
              if (next) onChange(next.value);
            }}
            className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0"
          >
            {options.map((option) => (
              <option key={String(option.value)} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </>
      )}
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open && options[activeIndex] ? optionId(activeIndex) : undefined}
        disabled={disabled}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          'group flex w-full items-center justify-between gap-2 rounded-control border text-left font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
          size === 'sm' ? 'h-9 px-3 text-[12px]' : 'h-11 px-3.5 text-[13.5px]',
          dark
            ? 'border-white/15 bg-white/10 text-white hover:border-white/30 focus-visible:ring-white/30'
            : 'border-line bg-surface text-ink shadow-[0_1px_0_rgba(24,20,18,0.03)] hover:border-line-strong focus-visible:border-ink focus-visible:ring-clay/20',
          open && (dark ? 'border-white/40 bg-white/15' : 'border-ink ring-2 ring-clay/15'),
          buttonClassName,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {leading && <span className="shrink-0 text-current opacity-70">{leading}</span>}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          size={15}
          strokeWidth={2.2}
          aria-hidden
          className={cn(
            'shrink-0 transition-transform duration-200',
            open && 'rotate-180',
            dark ? 'text-white/60' : 'text-muted group-hover:text-ink',
          )}
        />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className={cn(
              'fixed z-[160] overflow-y-auto overscroll-contain rounded-[14px] border p-1.5 shadow-pop',
              dark
                ? 'border-white/10 bg-[#1F1A17] text-white/90'
                : 'border-line bg-surface text-ink',
              pos.bottom !== undefined ? 'animate-pop-up' : 'animate-pop',
              menuClassName,
            )}
            style={
              {
                left: pos.left,
                top: pos.top,
                bottom: pos.bottom,
                width: pos.width,
                maxHeight: pos.maxHeight,
                transformOrigin: pos.bottom !== undefined ? 'bottom center' : 'top center',
              } as CSSProperties
            }
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              const isActive = index === activeIndex;
              return (
                <button
                  key={String(option.value)}
                  id={optionId(index)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={-1}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(option)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-[12.5px] font-semibold leading-tight transition-colors duration-100',
                    dark
                      ? isActive
                        ? 'bg-white/10 text-white'
                        : 'text-white/75'
                      : isActive
                        ? 'bg-surface-2 text-ink'
                        : 'text-ink-soft',
                    isSelected && (dark ? 'text-white' : 'text-ink'),
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{option.label}</span>
                    {option.hint && (
                      <span
                        className={cn(
                          'mt-0.5 block text-[10.5px] font-normal leading-snug',
                          dark ? 'text-white/45' : 'text-muted',
                        )}
                      >
                        {option.hint}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-all duration-150',
                      isSelected
                        ? 'bg-clay text-white scale-100'
                        : 'scale-75 opacity-0',
                    )}
                    aria-hidden
                  >
                    <Check size={12} strokeWidth={3} />
                  </span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
