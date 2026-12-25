import { format, isSameDay } from 'date-fns';
import type { StudySession, Widget, WidgetRuntime, WidgetStyle, WidgetType } from '../types';
import { branding } from '../config/branding';
import { calculateFocusStats } from './stats';
import { colors, fontFamilies } from './tokens';
import { clamp, formatClock, formatCompactDuration, hexToRgba, uid } from './utils';

export const DESIGN_W = 1280;
export const DESIGN_H = 720;

export const WIDGET_LIBRARY: Array<{
  type: WidgetType;
  label: string;
  description: string;
}> = [
  { type: 'clock', label: 'Digital clock', description: 'Local time, right now' },
  { type: 'timer', label: 'Session timer', description: 'Running HH:MM:SS timer' },
  { type: 'elapsed', label: 'Elapsed duration', description: 'Human-readable time on task' },
  { type: 'focus', label: 'Focus duration', description: "Today's total focus time" },
  { type: 'streak', label: 'Study streak', description: 'Your current run of days' },
  { type: 'subject', label: 'Subject name', description: 'Subject + activity label' },
  { type: 'custom', label: 'Custom text', description: 'Your own rallying cry' },
  { type: 'stats', label: 'Session statistics', description: "Today's sessions and focus" },
  { type: 'date', label: 'Date', description: 'Today’s date' },
];

const DEFAULTS: Record<
  WidgetType,
  { w: number; h: number; fontSize: number; text?: string; preferred: { x: number; y: number } }
> = {
  clock: { w: 292, h: 104, fontSize: 38, preferred: { x: 40, y: 36 } },
  timer: { w: 292, h: 104, fontSize: 38, preferred: { x: 948, y: 36 } },
  elapsed: { w: 292, h: 104, fontSize: 36, preferred: { x: 40, y: 160 } },
  focus: { w: 300, h: 104, fontSize: 36, preferred: { x: 940, y: 160 } },
  streak: { w: 292, h: 104, fontSize: 36, preferred: { x: 948, y: 600 } },
  subject: { w: 360, h: 112, fontSize: 32, preferred: { x: 40, y: 592 } },
  custom: { w: 420, h: 112, fontSize: 54, text: 'LOCK IN.', preferred: { x: 430, y: 304 } },
  stats: { w: 390, h: 104, fontSize: 28, preferred: { x: 850, y: 600 } },
  date: { w: 292, h: 104, fontSize: 34, preferred: { x: 40, y: 456 } },
};

export const WIDGET_STYLE_OPTIONS: Array<{ id: WidgetStyle; label: string; hint: string }> = [
  { id: 'solid', label: 'Solid', hint: 'Dark card, cream type' },
  { id: 'paper', label: 'Paper', hint: 'Cream card, ink type' },
  { id: 'glass', label: 'Liquid glass', hint: 'Frosted translucent sheen' },
  { id: 'accent', label: 'Vermilion', hint: 'Signature vermilion, cream type' },
  { id: 'outline', label: 'Outline', hint: 'Cut-out frame' },
  { id: 'ghost', label: 'Ghost', hint: 'Text only, soft shadow' },
];

export const TEXT_COLOR_PRESETS = ['#FFFBF5', '#181412', '#B51D04', '#F5A524', '#99EFE5', '#F9DDD8'];
export const BG_COLOR_PRESETS = ['#181412', '#FFFBF5', '#B51D04', '#0F766E', '#E0A12A', '#5B403B'];

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createWidget(type: WidgetType, existing: Widget[]): Widget {
  const def = DEFAULTS[type];
  const candidateSlots: Array<{ x: number; y: number }> = [
    def.preferred,
    { x: 40, y: 36 },
    { x: 948, y: 36 },
    { x: 40, y: 160 },
    { x: 940, y: 160 },
    { x: 40, y: 456 },
    { x: 948, y: 600 },
    { x: 40, y: 592 },
    { x: 850, y: 600 },
    { x: 430, y: 304 },
  ];
  const visible = existing.filter((w) => w.visible);
  let placement = def.preferred;
  for (const slot of candidateSlots) {
    const rect = { x: slot.x, y: slot.y, w: def.w, h: def.h };
    if (!visible.some((w) => rectsOverlap(rect, w))) {
      placement = slot;
      break;
    }
  }
  // If every ideal slot is taken, nudge the preferred slot so it stays on screen.
  if (visible.some((w) => rectsOverlap({ ...placement, w: def.w, h: def.h }, w))) {
    placement = {
      x: clamp(def.preferred.x + existing.length * 18, 12, DESIGN_W - def.w - 12),
      y: clamp(def.preferred.y + existing.length * 18, 12, DESIGN_H - def.h - 12),
    };
  }

  return {
    id: uid('w'),
    type,
    x: placement.x,
    y: placement.y,
    w: def.w,
    h: def.h,
    visible: true,
    style: type === 'custom' ? 'ghost' : type === 'subject' ? 'paper' : 'solid',
    opacity: 92,
    textColor: null,
    bgColor: null,
    text: def.text,
    fontSize: def.fontSize,
  };
}

/* ------------------------------------------------------------------ */
/* Runtime                                                             */
/* ------------------------------------------------------------------ */

export interface WidgetRuntimeBase {
  focusOtherTodaySec: number;
  sessionsOtherToday: number;
  streakFromCompleted: number;
  subject: string;
  activity: string;
  date: Date;
}

export function createWidgetRuntimeBase(params: {
  sessions: StudySession[];
  userId: string;
  now?: Date;
  excludeSessionId?: string;
  subject: string;
  activity: string;
  date?: Date;
}): WidgetRuntimeBase {
  const now = params.now ?? new Date();
  const completed = params.sessions.filter(
    (s) =>
      s.userId === params.userId &&
      s.status === 'completed' &&
      s.id !== params.excludeSessionId &&
      isSameDay(new Date(s.endTime), now),
  );
  const stats = calculateFocusStats(params.sessions, params.userId, now);
  return {
    focusOtherTodaySec: completed.reduce((sum, s) => sum + s.durationSec, 0),
    sessionsOtherToday: completed.length,
    streakFromCompleted: stats.currentStreak,
    subject: params.subject,
    activity: params.activity,
    date: params.date ?? now,
  };
}

export function runtimeFromBase(
  base: WidgetRuntimeBase,
  elapsedSec: number,
  now: Date = base.date,
): WidgetRuntime {
  const elapsed = Math.max(0, elapsedSec);
  const hasSession = elapsed > 0;
  return {
    now,
    date: base.date,
    elapsedSec: elapsed,
    focusTodaySec: base.focusOtherTodaySec + elapsed,
    sessionsToday: base.sessionsOtherToday + (hasSession ? 1 : 0),
    streakDays:
      base.streakFromCompleted + (hasSession && base.sessionsOtherToday === 0 ? 1 : 0),
    subject: base.subject,
    activity: base.activity,
  };
}

/* ------------------------------------------------------------------ */
/* Theme + content                                                     */
/* ------------------------------------------------------------------ */

export interface WidgetTheme {
  bg: string;
  text: string;
  border: string | null;
  label: string;
  shadow: boolean;
}

const STYLE_THEMES: Record<WidgetStyle, Omit<WidgetTheme, 'label'>> = {
  solid: { bg: colors.ink, text: colors.cream, border: null, shadow: false },
  paper: { bg: colors.surface, text: colors.ink, border: 'rgba(24,20,18,0.14)', shadow: false },
  glass: { bg: 'rgba(255,255,255,0.14)', text: '#FFFFFF', border: 'rgba(255,255,255,0.34)', shadow: true },
  accent: { bg: colors.clay, text: colors.cream, border: null, shadow: false },
  outline: { bg: 'rgba(24,20,18,0.34)', text: colors.cream, border: 'rgba(255,251,245,0.92)', shadow: false },
  ghost: { bg: 'rgba(24,20,18,0)', text: colors.cream, border: null, shadow: true },
};

export function resolveWidgetTheme(widget: Widget): WidgetTheme {
  const base = STYLE_THEMES[widget.style] ?? STYLE_THEMES.solid;
  const bg = widget.bgColor ?? base.bg;
  const text = widget.textColor ?? base.text;
  let label = widget.style === 'glass' ? 'rgba(255,255,255,0.78)' : hexToRgba(text, 0.68);
  if (!text.startsWith('#') && widget.style !== 'glass') label = text;
  return {
    bg,
    text,
    border: widget.bgColor ? null : base.border,
    label,
    shadow: (widget.style === 'ghost' || widget.style === 'glass') && !widget.bgColor,
  };
}

export function getWidgetContent(widget: Widget, runtime: WidgetRuntime): { label: string | null; value: string } {
  switch (widget.type) {
    case 'clock':
      return { label: 'Local time', value: format(runtime.now, 'h:mm a') };
    case 'timer':
      return { label: 'Focus timer', value: formatClock(runtime.elapsedSec) };
    case 'elapsed':
      return { label: 'Time on task', value: formatCompactDuration(runtime.elapsedSec) };
    case 'focus':
      return { label: 'Focus today', value: formatCompactDuration(runtime.focusTodaySec) };
    case 'streak':
      return {
        label: 'Current streak',
        value: `${runtime.streakDays} ${runtime.streakDays === 1 ? 'day' : 'days'}`,
      };
    case 'subject':
      return { label: runtime.activity, value: runtime.subject };
    case 'custom':
      return { label: null, value: widget.text?.trim() ? widget.text : 'LOCK IN.' };
    case 'stats':
      return {
        label: 'Today so far',
        value: `${runtime.sessionsToday} ${runtime.sessionsToday === 1 ? 'session' : 'sessions'} · ${formatCompactDuration(runtime.focusTodaySec)}`,
      };
    case 'date':
      return { label: 'Today', value: format(runtime.date, 'EEE, d MMM') };
    default:
      return { label: null, value: '' };
  }
}

/* ------------------------------------------------------------------ */
/* Text measuring + wrap (shared by DOM and Canvas so they match)      */
/* ------------------------------------------------------------------ */

let measureContext: CanvasRenderingContext2D | null = null;
function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureContext) measureContext = document.createElement('canvas').getContext('2d');
  return measureContext;
}

export function valueFontCss(widget: Widget, size: number): string {
  if (widget.type === 'custom') {
    return `700 ${size}px ${fontFamilies.display}`;
  }
  return `700 ${size}px ${fontFamilies.sans}`;
}

export function labelFontCss(size: number): string {
  return `600 ${size}px ${fontFamilies.mono}`;
}

function measureTextWidth(text: string, font: string): number {
  const ctx = getMeasureContext();
  if (!ctx) return text.length * 10;
  ctx.font = font;
  return ctx.measureText(text).width;
}

function fitSingleLine(text: string, baseSize: number, maxWidth: number, fontAt: (size: number) => string): number {
  if (maxWidth <= 0) return baseSize;
  const widthAt100 = measureTextWidth(text, fontAt(100));
  if (widthAt100 <= 0) return baseSize;
  const naturalAtBase = (widthAt100 / 100) * baseSize;
  if (naturalAtBase <= maxWidth) return baseSize;
  return Math.max(8, Math.floor((baseSize * maxWidth) / naturalAtBase));
}

function wrapParagraph(text: string, _fontSize: number, maxWidth: number, font: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureTextWidth(candidate, font) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function layoutCustomText(
  text: string,
  baseSize: number,
  maxWidth: number,
  maxHeight: number,
): { lines: string[]; fontSize: number; lineHeight: number } {
  const paragraphs = text.replace(/\r/g, '').split('\n');
  let size = baseSize;
  while (size >= 14) {
    const font = `700 ${size}px ${fontFamilies.display}`;
    const lines = paragraphs.flatMap((p) => wrapParagraph(p, size, maxWidth, font));
    const lineHeight = Math.round(size * 1.08);
    if (lines.length * lineHeight <= maxHeight) {
      return { lines, fontSize: size, lineHeight };
    }
    size -= 2;
  }
  const font = `700 14px ${fontFamilies.display}`;
  const lines = paragraphs.flatMap((p) => wrapParagraph(p, 14, maxWidth, font));
  return { lines, fontSize: 14, lineHeight: 15 };
}

export interface WidgetRenderModel {
  content: { label: string | null; value: string };
  theme: WidgetTheme;
  padX: number;
  padY: number;
  labelSize: number;
  gap: number;
  valueSize: number;
  valueHeight: number;
  custom?: { lines: string[]; fontSize: number; lineHeight: number };
}

export const WIDGET_PAD_X = 20;
export const WIDGET_PAD_Y = 14;
export const WIDGET_LABEL_SIZE = 11;
export const WIDGET_LABEL_GAP = 8;

export function getWidgetRenderModel(widget: Widget, runtime: WidgetRuntime): WidgetRenderModel {
  const content = getWidgetContent(widget, runtime);
  const theme = resolveWidgetTheme(widget);
  const padX = WIDGET_PAD_X;
  const padY = WIDGET_PAD_Y;
  const maxTextWidth = Math.max(20, widget.w - padX * 2);

  if (widget.type === 'custom') {
    const layout = layoutCustomText(content.value, widget.fontSize || 54, maxTextWidth, Math.max(20, widget.h - padY * 2));
    return {
      content,
      theme,
      padX,
      padY,
      labelSize: 0,
      gap: 0,
      valueSize: layout.fontSize,
      valueHeight: layout.lines.length * layout.lineHeight,
      custom: layout,
    };
  }

  const labelText = (content.label ?? '').toUpperCase();
  const labelSize = fitSingleLine(labelText, WIDGET_LABEL_SIZE, maxTextWidth, labelFontCss);
  const valueSize = fitSingleLine(
    content.value,
    widget.fontSize || 34,
    maxTextWidth,
    (size) => valueFontCss(widget, size),
  );
  return {
    content,
    theme,
    padX,
    padY,
    labelSize,
    gap: WIDGET_LABEL_GAP,
    valueSize,
    valueHeight: valueSize * 1.05,
  };
}

/* ------------------------------------------------------------------ */
/* Canvas drawing                                                      */
/* ------------------------------------------------------------------ */

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, value: string) {
  const maybe = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in maybe) {
    try {
      maybe.letterSpacing = value;
    } catch {
      /* older browsers simply ignore tracking */
    }
  }
}

export function drawWidget(
  ctx: CanvasRenderingContext2D,
  widget: Widget,
  runtime: WidgetRuntime,
  scale: number,
) {
  if (!widget.visible) return;
  const model = getWidgetRenderModel(widget, runtime);
  const { theme, content } = model;
  const { w, h } = widget;

  ctx.save();
  ctx.globalAlpha = (widget.opacity / 100) * (ctx.globalAlpha || 1);
  ctx.translate(widget.x * scale, widget.y * scale);
  ctx.scale(scale, scale);

  const isGlass = widget.style === 'glass' && !widget.bgColor;
  const radius = isGlass ? 18 : 10;
  const hasBg = theme.bg !== 'rgba(24,20,18,0)' && theme.bg !== 'transparent';
  if (hasBg || theme.border) {
    roundedRectPath(ctx, 0, 0, w, h, radius);
    if (isGlass) {
      const grad = ctx.createLinearGradient(0, 0, w * 0.4, h);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
      grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.10)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
      ctx.fillStyle = grad;
      ctx.fill();
      // Subtle top specular inner rim
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(radius, 0.75);
      ctx.lineTo(w - radius, 0.75);
      ctx.stroke();
      ctx.restore();
    } else if (hasBg) {
      ctx.fillStyle = theme.bg;
      ctx.fill();
    }
    if (theme.border) {
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Clip text inside the card.
  roundedRectPath(ctx, 0, 0, w, h, radius);
  ctx.clip();

  if (theme.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  if (widget.type === 'custom' && model.custom) {
    const { lines, fontSize, lineHeight } = model.custom;
    const blockHeight = lines.length * lineHeight;
    const top = (h - blockHeight) / 2;
    ctx.fillStyle = theme.text;
    ctx.font = `700 ${fontSize}px ${fontFamilies.display}`;
    setLetterSpacing(ctx, '0px');
    lines.forEach((line, index) => {
      ctx.fillText(line, model.padX, top + index * lineHeight + lineHeight / 2);
    });
    ctx.restore();
    return;
  }

  const labelText = (content.label ?? '').toUpperCase();
  const totalHeight = model.labelSize + model.gap + model.valueHeight;
  const top = (h - totalHeight) / 2;

  ctx.fillStyle = theme.label;
  ctx.font = `600 ${model.labelSize}px ${fontFamilies.mono}`;
  setLetterSpacing(ctx, '0.08em');
  ctx.fillText(labelText, model.padX, top + model.labelSize / 2);

  ctx.fillStyle = theme.text;
  ctx.font = valueFontCss(widget, model.valueSize);
  setLetterSpacing(ctx, widget.type === 'custom' ? '-0.03em' : '-0.01em');
  ctx.fillText(content.value, model.padX, top + model.labelSize + model.gap + model.valueHeight / 2);

  setLetterSpacing(ctx, '0px');
  ctx.restore();
}

export function drawWidgets(
  ctx: CanvasRenderingContext2D,
  widgets: Widget[],
  runtime: WidgetRuntime,
  scale: number,
) {
  widgets.forEach((widget) => drawWidget(ctx, widget, runtime, scale));
}

export const WATERMARK_DESIGN = { x: DESIGN_W - 22 - 190, y: DESIGN_H - 22 - 42, w: 190, h: 42 };

export function drawWatermark(ctx: CanvasRenderingContext2D, scale: number) {
  const { x, y, w, h } = WATERMARK_DESIGN;
  ctx.save();
  ctx.translate(x * scale, y * scale);
  ctx.scale(scale, scale);

  roundedRectPath(ctx, 0, 0, w, h, 10);
  ctx.fillStyle = 'rgba(24, 20, 18, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 251, 245, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hourglass-book mark
  ctx.save();
  ctx.translate(10, 10);
  roundedRectPath(ctx, 0, 0, 22, 22, 6);
  ctx.strokeStyle = 'rgba(255, 251, 245, 0.78)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = colors.cream;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, 5.5);
  ctx.lineTo(16, 5.5);
  ctx.moveTo(6, 16.5);
  ctx.lineTo(16, 16.5);
  ctx.moveTo(6.5, 5.8);
  ctx.lineTo(15.5, 16.2);
  ctx.moveTo(15.5, 5.8);
  ctx.lineTo(6.5, 16.2);
  ctx.stroke();
  ctx.fillStyle = colors.clay;
  ctx.beginPath();
  ctx.arc(17.4, 4.4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Wordmark
  setLetterSpacing(ctx, '-0.04em');
  ctx.fillStyle = colors.cream;
  ctx.font = `800 15px ${fontFamilies.display}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(branding.wordmark, 40, 21.5);

  // HUD label
  setLetterSpacing(ctx, '0.08em');
  ctx.fillStyle = 'rgba(255, 251, 245, 0.55)';
  ctx.font = `500 6.5px ${fontFamilies.mono}`;
  ctx.textAlign = 'right';
  ctx.fillText('TIME-LAPSE', w - 10, 21.5);
  setLetterSpacing(ctx, '0px');
  ctx.restore();
}
