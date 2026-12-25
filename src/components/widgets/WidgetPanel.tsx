import {
  BarChart3,
  CalendarDays,
  Check,
  ChevronLeft,
  Clock3,
  Eye,
  EyeOff,
  Flame,
  Focus,
  Hourglass,
  BookOpen,
  Move,
  Palette,
  Timer,
  Trash2,
  Type,
  type LucideIcon,
} from 'lucide-react';
import type { Widget, WidgetRuntime, WidgetStyle, WidgetType } from '../../types';
import {
  BG_COLOR_PRESETS,
  TEXT_COLOR_PRESETS,
  WIDGET_LIBRARY,
  WIDGET_STYLE_OPTIONS,
  createWidget,
  getWidgetContent,
  resolveWidgetTheme,
} from '../../lib/widgets';
import { cn } from '../../lib/utils';
import { PixelBanner } from '../ui/PixelBanner';

export const WIDGET_ICONS: Record<WidgetType, LucideIcon> = {
  clock: Clock3,
  timer: Timer,
  elapsed: Hourglass,
  focus: Focus,
  streak: Flame,
  subject: BookOpen,
  custom: Type,
  stats: BarChart3,
  date: CalendarDays,
};

const STYLE_SWATCH: Record<
  WidgetStyle,
  { bg: string; border: string; label: string; value: string }
> = {
  solid: { bg: '#181412', border: 'transparent', label: 'rgba(255,251,245,0.55)', value: '#FFFBF5' },
  paper: { bg: '#FFFDFA', border: '#E4BEB6', label: 'rgba(24,20,18,0.45)', value: '#181412' },
  glass: { bg: 'linear-gradient(145deg, rgba(160,175,185,0.55), rgba(45,42,48,0.6))', border: 'rgba(255,255,255,0.65)', label: 'rgba(255,255,255,0.78)', value: '#FFFFFF' },
  accent: { bg: '#B51D04', border: 'transparent', label: 'rgba(255,251,245,0.65)', value: '#FFFBF5' },
  outline: { bg: '#3B322E', border: '#FFFBF5', label: 'rgba(255,251,245,0.65)', value: '#FFFBF5' },
  ghost: { bg: '#241E1B', border: 'transparent', label: 'rgba(255,251,245,0.5)', value: '#FFFBF5' },
};

interface WidgetPanelProps {
  widgets: Widget[];
  runtime: WidgetRuntime;
  onChange: (widgets: Widget[]) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  disabled?: boolean;
  showTitle?: boolean;
  className?: string;
}

function isHex(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function ColorControl({
  label,
  value,
  autoValue,
  presets,
  onChange,
  onAuto,
  disabled,
}: {
  label: string;
  value: string | null;
  autoValue: string;
  presets: string[];
  onChange: (value: string) => void;
  onAuto: () => void;
  disabled?: boolean;
}) {
  const effective = (value ?? autoValue).toLowerCase();
  const pickerValue = isHex(effective) ? effective : autoValue;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-semibold text-ink-soft">{label}</span>
        <button
          type="button"
          onClick={onAuto}
          disabled={disabled || value === null}
          className={cn(
            'rounded-[6px] px-1.5 py-0.5 text-[10px] font-semibold leading-none transition-colors disabled:cursor-default',
            value === null ? 'bg-surface-2 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
          )}
          title="Follow the selected style"
        >
          Auto
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-[7px]">
        {presets.map((preset) => {
          const active = effective === preset.toLowerCase();
          return (
            <button
              key={preset}
              type="button"
              disabled={disabled}
              onClick={() => onChange(preset)}
              aria-label={`${label}: ${preset}`}
              aria-pressed={active}
              className={cn(
                'flex h-[26px] w-[26px] items-center justify-center rounded-full border transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-45',
                active ? 'border-ink ring-2 ring-ink ring-offset-1 ring-offset-surface' : 'border-ink/15',
              )}
              style={{ backgroundColor: preset }}
            >
              {active && (
                <Check
                  size={12}
                  strokeWidth={3}
                  className={preset.toLowerCase() === '#fffbf5' || preset.toLowerCase() === '#e0a12a' || preset.toLowerCase() === '#f5a524' || preset.toLowerCase() === '#99efe5' || preset.toLowerCase() === '#f9ddd8' ? 'text-ink' : 'text-surface'}
                />
              )}
            </button>
          );
        })}
        <label
          className={cn(
            'relative flex h-[26px] w-[26px] cursor-pointer items-center justify-center overflow-hidden rounded-full border border-line-strong bg-surface text-ink-soft transition-colors hover:border-ink hover:text-ink',
            disabled && 'pointer-events-none opacity-45',
          )}
          title="Pick a custom colour"
        >
          <Palette size={12} aria-hidden />
          <input
            type="color"
            aria-label={`Custom ${label.toLowerCase()}`}
            value={pickerValue}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value.toUpperCase())}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}

export function WidgetPanel({
  widgets,
  runtime,
  onChange,
  selectedId,
  onSelect,
  disabled = false,
  showTitle = true,
  className,
}: WidgetPanelProps) {
  const selected = widgets.find((w) => w.id === selectedId) ?? null;
  const visibleCount = widgets.filter((w) => w.visible).length;

  const addWidget = (type: WidgetType) => {
    if (disabled) return;
    const widget = createWidget(type, widgets);
    onChange([...widgets, widget]);
    onSelect(widget.id);
  };

  const updateSelected = (patch: Partial<Widget>) => {
    if (disabled || !selected) return;
    onChange(widgets.map((w) => (w.id === selected.id ? { ...w, ...patch } : w)));
  };

  const removeSelected = () => {
    if (disabled || !selected) return;
    onChange(widgets.filter((w) => w.id !== selected.id));
    onSelect(null);
  };

  if (selected) {
    const meta = WIDGET_LIBRARY.find((item) => item.type === selected.type);
    const Icon = WIDGET_ICONS[selected.type];
    const theme = resolveWidgetTheme(selected);
    const value = (getWidgetContent(selected, runtime).value || '').trim();
    const previewText = value.length > 26 ? `${value.slice(0, 26)}…` : value;

    return (
      <div className={cn('flex flex-col', className)}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelect(null)}
            disabled={disabled}
            className="-ml-1.5 inline-flex h-8 items-center gap-0.5 rounded-control px-1.5 text-[11.5px] font-semibold text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-45"
          >
            <ChevronLeft size={15} aria-hidden />
            All overlays
          </button>
          <PixelBanner
            variant="ticket"
            size="sm"
            fill={selected.visible ? '#D2F2EE' : '#F6ECE8'}
            stroke={selected.visible ? '#0F766E' : '#8A7773'}
            textColor={selected.visible ? '#006A63' : '#5B403B'}
            rivet={selected.visible ? '#0F766E' : '#8A7773'}
            className="ml-auto"
          >
            {selected.visible ? 'Visible' : 'Hidden'}
          </PixelBanner>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] border border-line bg-paper text-ink">
            <Icon size={18} strokeWidth={1.9} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold leading-tight tracking-[-0.015em] text-ink">
              {meta?.label ?? 'Overlay'}
            </p>
            <p className="mt-0.5 truncate text-[11.5px] text-muted">{previewText || meta?.description}</p>
          </div>
          <button
            type="button"
            onClick={() => updateSelected({ visible: !selected.visible })}
            disabled={disabled}
            aria-label={selected.visible ? 'Hide overlay' : 'Show overlay'}
            title={selected.visible ? 'Hide overlay' : 'Show overlay'}
            className="flex h-8 w-8 items-center justify-center rounded-control border border-line bg-surface text-ink-soft transition-colors hover:border-ink hover:text-ink disabled:opacity-45"
          >
            {selected.visible ? <Eye size={15} /> : <EyeOff size={15} />}
          </button>
          <button
            type="button"
            onClick={removeSelected}
            disabled={disabled}
            aria-label="Delete overlay"
            title="Delete overlay"
            className="flex h-8 w-8 items-center justify-center rounded-control border border-line bg-surface text-ink-soft transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger disabled:opacity-45"
          >
            <Trash2 size={15} />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {selected.type === 'custom' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="widget-custom-text" className="text-[11.5px] font-semibold text-ink-soft">
                  Your text
                </label>
                <span className="font-mono text-[9.5px] text-muted">{(selected.text ?? '').length}/90</span>
              </div>
              <textarea
                id="widget-custom-text"
                rows={2}
                maxLength={90}
                disabled={disabled}
                value={selected.text ?? ''}
                onChange={(event) => updateSelected({ text: event.target.value })}
                placeholder="LOCK IN."
                className="field-textarea min-h-[68px] text-[13px]"
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Line breaks are kept. Long lines shrink automatically to fit the card.
              </p>
            </div>
          )}

          <div>
            <p className="mb-2 text-[11.5px] font-semibold text-ink-soft">Card style</p>
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Card style">
              {WIDGET_STYLE_OPTIONS.map((option) => {
                const active = selected.style === option.id;
                const swatch = STYLE_SWATCH[option.id];
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={disabled}
                    title={option.hint}
                    aria-pressed={active}
                    onClick={() => updateSelected({ style: option.id, textColor: null, bgColor: null })}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-[9px] border px-1 pb-1.5 pt-1 transition-colors disabled:opacity-45',
                      active ? 'border-ink bg-surface-2' : 'border-transparent hover:bg-surface-2',
                    )}
                  >
                    <span
                      className="flex h-7 w-full flex-col items-center justify-center gap-[3px] rounded-[5px] border"
                      style={{ background: swatch.bg, borderColor: swatch.border }}
                      aria-hidden
                    >
                      <span className="h-[2px] w-4 rounded-full" style={{ backgroundColor: swatch.label }} />
                      <span className="h-[4px] w-6 rounded-full" style={{ backgroundColor: swatch.value }} />
                    </span>
                    <span className={cn('text-[10px] font-semibold leading-none', active ? 'text-ink' : 'text-ink-soft')}>
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <ColorControl
              label="Text colour"
              value={selected.textColor}
              autoValue={theme.text}
              presets={TEXT_COLOR_PRESETS}
              onChange={(value) => updateSelected({ textColor: value })}
              onAuto={() => updateSelected({ textColor: null })}
              disabled={disabled}
            />
            <ColorControl
              label="Background"
              value={selected.bgColor}
              autoValue={isHex(theme.bg) ? theme.bg : '#181412'}
              presets={BG_COLOR_PRESETS}
              onChange={(value) => updateSelected({ bgColor: value })}
              onAuto={() => updateSelected({ bgColor: null })}
              disabled={disabled}
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="widget-size" className="text-[11.5px] font-semibold text-ink-soft">
                Text size
              </label>
              <span className="font-mono text-[10px] font-medium text-muted">{selected.fontSize}</span>
            </div>
            <input
              id="widget-size"
              type="range"
              min={20}
              max={selected.type === 'custom' ? 76 : 62}
              step={1}
              disabled={disabled}
              value={selected.fontSize}
              onChange={(event) => updateSelected({ fontSize: Number(event.target.value) })}
              className="range"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="widget-opacity" className="text-[11.5px] font-semibold text-ink-soft">
                Opacity
              </label>
              <span className="font-mono text-[10px] font-medium text-muted">{selected.opacity}%</span>
            </div>
            <input
              id="widget-opacity"
              type="range"
              min={20}
              max={100}
              step={1}
              disabled={disabled}
              value={selected.opacity}
              onChange={(event) => updateSelected({ opacity: Number(event.target.value) })}
              className="range"
            />
          </div>
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-[10px] border border-line bg-paper px-3 py-2.5">
          <Move size={14} className="mt-0.5 shrink-0 text-clay" aria-hidden />
          <p className="text-[11px] leading-relaxed text-ink-soft">
            Drag the widget on the preview to move it. Pull the clay corner handle to resize. The exported
            video is rendered at full resolution.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col', className)}>
      {showTitle && (
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-1.5 text-clay">On-screen widgets</p>
            <h3 className="text-[18px] font-bold leading-none tracking-[-0.025em] text-ink">Overlays</h3>
          </div>
          <PixelBanner
            variant="scroll"
            size="sm"
            fill="#FFF8E8"
            stroke="#5B403B"
            textColor="#5B403B"
            rivet="#8A7773"
          >
            {visibleCount} on frame
          </PixelBanner>
        </div>
      )}

      {disabled && (
        <div className="mb-3 rounded-[9px] border border-butter/50 bg-butter-soft px-3 py-2 text-[11.5px] font-medium leading-relaxed text-ink-soft">
          Overlays are locked while recording. Stop the take to make changes.
        </div>
      )}

      <div>
        <p className="mb-2 text-[11.5px] font-semibold text-ink-soft">Add a widget</p>
        <div className="grid grid-cols-2 gap-2">
          {WIDGET_LIBRARY.map((item) => {
            const Icon = WIDGET_ICONS[item.type];
            return (
              <button
                key={item.type}
                type="button"
                disabled={disabled}
                onClick={() => addWidget(item.type)}
                title={item.description}
                className="group flex min-h-[46px] items-center gap-2.5 rounded-[10px] border border-line bg-surface px-2.5 py-2 text-left transition-all hover:border-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-paper text-ink-soft transition-colors group-hover:bg-ink group-hover:text-surface">
                  <Icon size={14.5} strokeWidth={1.9} aria-hidden />
                </span>
                <span className="text-[11.5px] font-semibold leading-[1.2] tracking-[-0.005em] text-ink">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11.5px] font-semibold text-ink-soft">On this frame</p>
          {widgets.length > 0 && (
            <span className="font-mono text-[9.5px] text-muted">
              {widgets.length} {widgets.length === 1 ? 'widget' : 'widgets'}
            </span>
          )}
        </div>
        {widgets.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-line-strong px-3 py-4 text-center">
            <p className="text-[11.5px] leading-relaxed text-muted">
              Nothing yet. Add a clock, streak or your own rallying cry to make the timelapse yours.
            </p>
          </div>
        ) : (
          <ul className="space-y-1">
            {widgets.map((widget) => {
              const meta = WIDGET_LIBRARY.find((item) => item.type === widget.type);
              const Icon = WIDGET_ICONS[widget.type];
              const summary = widget.visible
                ? (getWidgetContent(widget, runtime).value || '').replace(/\s+/g, ' ').slice(0, 34)
                : 'Hidden on frame';
              return (
                <li
                  key={widget.id}
                  className={cn(
                    'flex items-center gap-1 rounded-[9px] border px-1.5 py-1 transition-colors',
                    selectedId === widget.id ? 'border-ink bg-surface-2' : 'border-transparent hover:bg-surface-2',
                    !widget.visible && 'opacity-60',
                  )}
                >
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelect(widget.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-[7px] px-1 py-1 text-left disabled:cursor-default"
                  >
                    <Icon size={14} className="shrink-0 text-ink-soft" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold leading-tight text-ink">
                        {meta?.label ?? widget.type}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] leading-tight text-muted">{summary}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onChange(widgets.map((w) => (w.id === widget.id ? { ...w, visible: !w.visible } : w)))
                    }
                    aria-label={widget.visible ? `Hide ${meta?.label}` : `Show ${meta?.label}`}
                    title={widget.visible ? 'Hide overlay' : 'Show overlay'}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] text-ink-soft transition-colors hover:bg-surface hover:text-ink disabled:opacity-45"
                  >
                    {widget.visible ? <Eye size={13.5} /> : <EyeOff size={13.5} />}
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onChange(widgets.filter((w) => w.id !== widget.id));
                      if (selectedId === widget.id) onSelect(null);
                    }}
                    aria-label={`Delete ${meta?.label}`}
                    title="Delete overlay"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] text-ink-soft transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-45"
                  >
                    <Trash2 size={13.5} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
