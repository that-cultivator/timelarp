import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import type { StudySession, User } from '../types';
import { branding } from '../config/branding';
import {
  calculateFocusStats,
  getDayRange,
  getMonthRange,
  getWeekRange,
  sessionsInRange,
  shiftMonth,
  summarizeSessions,
} from './stats';
import { colors, fontFamilies } from './tokens';
import { avatarConfigToDataUrl } from './avatarConfig';
import { formatCompactDuration, formatFocusTime, initials, pluralize, slugify } from './utils';

/* ------------------------------------------------------------------ */
/* Public types                                                        */
/* ------------------------------------------------------------------ */

export type ShareCardType = 'session' | 'day' | 'week' | 'month' | 'streak';
export type ShareCardTemplate = 'paper' | 'ink' | 'clay';

export const SHARE_CARD_TYPES: Array<{ id: ShareCardType; label: string; hint: string }> = [
  { id: 'session', label: 'Session', hint: 'One timelapse session' },
  { id: 'day', label: 'Day', hint: 'A single day of focus' },
  { id: 'week', label: 'Week', hint: 'Monday to Sunday' },
  { id: 'month', label: 'Month', hint: 'The whole calendar month' },
  { id: 'streak', label: 'Streak', hint: 'Your run of active days' },
];

export const SHARE_CARD_TEMPLATES: Array<{
  id: ShareCardTemplate;
  label: string;
  description: string;
  swatch: string;
}> = [
  { id: 'paper', label: 'Paper', description: 'Warm editorial cream', swatch: colors.paper },
  { id: 'ink', label: 'Ink', description: 'Dark and cinematic', swatch: colors.ink },
  { id: 'clay', label: 'Vermilion', description: 'Bold signature red', swatch: colors.clay },
];

export interface ShareSubject {
  subject: string;
  seconds: number;
  share: number;
}

export interface ShareBar {
  label: string;
  seconds: number;
  highlight?: boolean;
}

export interface ShareCardData {
  type: ShareCardType;
  template: ShareCardTemplate;
  /** The date the card is stamped with (top-right + filename). */
  cardDate: Date;
  eyebrow: string;
  periodLabel: string;
  headline: string;
  bigValue: string;
  bigLabel: string;
  barTitle: string;
  barNote: string;
  barMode: 'columns' | 'subjects' | 'strip';
  bars: ShareBar[];
  subjects: ShareSubject[];
  meta: Array<{ label: string; value: string }>;
  hasData: boolean;
}

export interface ShareCardInput {
  type: ShareCardType;
  template: ShareCardTemplate;
  user: User;
  sessions: StudySession[];
  now?: Date;
  sessionId?: string;
  /** 0 = current period, -1 = previous, etc. Ignored for session/streak. */
  offset?: number;
}

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

const WEEK_OPTIONS = { weekStartsOn: 1 as const };

function completedFor(sessions: StudySession[], userId: string): StudySession[] {
  return sessions
    .filter((s) => s.userId === userId && s.status === 'completed')
    .sort((a, b) => new Date(b.endTime).getTime() - new Date(a.endTime).getTime());
}

function subjectBreakdown(list: StudySession[], limit = 4): ShareSubject[] {
  const total = list.reduce((sum, s) => sum + s.durationSec, 0);
  const map = new Map<string, number>();
  list.forEach((s) => map.set(s.subject, (map.get(s.subject) ?? 0) + s.durationSec));
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([subject, seconds]) => ({
      subject,
      seconds,
      share: total > 0 ? seconds / total : 0,
    }));
}

function emptyData(
  type: ShareCardType,
  template: ShareCardTemplate,
  cardDate: Date,
  periodLabel: string,
  eyebrow: string,
): ShareCardData {
  return {
    type,
    template,
    cardDate,
    eyebrow,
    periodLabel,
    headline: 'Nothing on the record yet.',
    bigValue: '0m',
    bigLabel: 'of focused study',
    barTitle: 'No data yet',
    barNote: '',
    barMode: type === 'week' || type === 'month' ? 'columns' : 'subjects',
    bars: [],
    subjects: [],
    meta: [
      { label: 'Sessions', value: '0' },
      { label: 'Average', value: '—' },
      { label: 'Top subject', value: '—' },
    ],
    hasData: false,
  };
}

export function buildShareCardData(input: ShareCardInput): ShareCardData {
  const { type, template, user } = input;
  const now = input.now ?? new Date();
  const offset = input.offset ?? 0;
  const userSessions = completedFor(input.sessions, user.id);
  const cardDate = now;

  if (type === 'session') {
    const chosen =
      (input.sessionId ? userSessions.find((s) => s.id === input.sessionId) : undefined) ?? userSessions[0];
    if (!chosen) return emptyData(type, template, cardDate, format(now, 'd MMMM yyyy'), 'SESSION CARD');
    const start = new Date(chosen.startTime);
    const end = new Date(chosen.endTime);
    return {
      type,
      template,
      cardDate,
      eyebrow: 'SESSION CARD',
      periodLabel: format(end, 'EEEE, d MMMM yyyy'),
      headline: chosen.title,
      bigValue: formatFocusTime(chosen.durationSec),
      bigLabel: `${chosen.activity} · ${chosen.subject}`,
      barTitle: 'Where the time went',
      barNote: '1 session',
      barMode: 'subjects',
      bars: [],
      subjects: [{ subject: chosen.subject, seconds: chosen.durationSec, share: 1 }],
      meta: [
        { label: 'Started', value: format(start, 'h:mm a') },
        { label: 'Finished', value: format(end, 'h:mm a') },
        { label: 'Focus', value: formatCompactDuration(chosen.durationSec) },
      ],
      hasData: true,
    };
  }

  if (type === 'day') {
    const base = addDays(startOfDay(now), offset);
    const { start, end } = getDayRange(base);
    const list = sessionsInRange(userSessions, start, end);
    const summary = summarizeSessions(list);
    if (list.length === 0) {
      return emptyData(type, template, cardDate, format(base, 'EEEE, d MMMM yyyy'), 'DAILY FOCUS');
    }
    return {
      type,
      template,
      cardDate,
      eyebrow: 'DAILY FOCUS',
      periodLabel: format(base, 'EEEE, d MMMM yyyy'),
      headline: offset === 0 ? 'Today’s work, on the record.' : 'A day of deep work.',
      bigValue: formatFocusTime(summary.totalSec),
      bigLabel: `across ${pluralize(summary.count, 'session')}`,
      barTitle: 'Where the time went',
      barNote: pluralize(summary.count, 'session'),
      barMode: 'subjects',
      bars: [],
      subjects: subjectBreakdown(list),
      meta: [
        { label: 'Sessions', value: String(summary.count) },
        { label: 'Average session', value: formatCompactDuration(summary.avgSec) },
        { label: 'Top subject', value: summary.topSubject ?? '—' },
      ],
      hasData: true,
    };
  }

  if (type === 'week') {
    const base = addDays(startOfWeek(now, WEEK_OPTIONS), offset * 7);
    const { start, end } = getWeekRange(base);
    const list = sessionsInRange(userSessions, start, end);
    const summary = summarizeSessions(list);
    if (list.length === 0) {
      return emptyData(
        type,
        template,
        cardDate,
        `${format(start, 'd MMM')} – ${format(addDays(start, 6), 'd MMM yyyy')}`,
        'WEEKLY FOCUS',
      );
    }
    const todayKey = format(now, 'yyyy-MM-dd');
    const bars: ShareBar[] = eachDayOfInterval({ start, end: addDays(start, 6) }).map((day) => {
      const key = format(day, 'yyyy-MM-dd');
      const seconds = list
        .filter((s) => format(new Date(s.endTime), 'yyyy-MM-dd') === key)
        .reduce((sum, s) => sum + s.durationSec, 0);
      return {
        label: format(day, 'EEE'),
        seconds,
        highlight: offset === 0 && key === todayKey,
      };
    });
    return {
      type,
      template,
      cardDate,
      eyebrow: 'WEEKLY FOCUS',
      periodLabel: `${format(start, 'd MMM')} – ${format(addDays(start, 6), 'd MMM yyyy')}`,
      headline: offset === 0 ? 'A week of showing up.' : 'That week, in focus.',
      bigValue: formatFocusTime(summary.totalSec),
      bigLabel: `across ${pluralize(summary.count, 'session')}`,
      barTitle: 'Focus by day',
      barNote: 'Mon – Sun',
      barMode: 'columns',
      bars,
      subjects: subjectBreakdown(list),
      meta: [
        { label: 'Sessions', value: String(summary.count) },
        { label: 'Daily average', value: formatCompactDuration(summary.totalSec / 7) },
        { label: 'Top subject', value: summary.topSubject ?? '—' },
      ],
      hasData: true,
    };
  }

  if (type === 'month') {
    const base = shiftMonth(now, offset);
    const { start, end } = getMonthRange(base);
    const list = sessionsInRange(userSessions, start, end);
    const summary = summarizeSessions(list);
    if (list.length === 0) {
      return emptyData(type, template, cardDate, format(base, 'MMMM yyyy'), 'MONTHLY FOCUS');
    }
    const monthStart = startOfMonth(base);
    const monthEnd = endOfMonth(base);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
    const bucketCount = Math.ceil(days.length / 7);
    const bars: ShareBar[] = [];
    for (let index = 0; index < bucketCount; index += 1) {
      const bucketStart = addDays(monthStart, index * 7);
      const bucketEnd = addDays(monthStart, Math.min(days.length - 1, index * 7 + 6));
      const seconds = list
        .filter((s) => {
          const endTime = new Date(s.endTime);
          return endTime >= bucketStart && endTime < addDays(bucketEnd, 1);
        })
        .reduce((sum, s) => sum + s.durationSec, 0);
      const highlight = offset === 0 && now >= bucketStart && now < addDays(bucketEnd, 1);
      bars.push({
        label: `W${index + 1}`,
        seconds,
        highlight,
      });
    }
    return {
      type,
      template,
      cardDate,
      eyebrow: 'MONTHLY FOCUS',
      periodLabel: format(base, 'MMMM yyyy'),
      headline: offset === 0 ? 'A month in the books.' : 'A month worth revisiting.',
      bigValue: formatFocusTime(summary.totalSec),
      bigLabel: `across ${pluralize(summary.count, 'session')}`,
      barTitle: 'Focus by week',
      barNote: `${days.length} days`,
      barMode: 'columns',
      bars,
      subjects: subjectBreakdown(list),
      meta: [
        { label: 'Sessions', value: String(summary.count) },
        { label: 'Daily average', value: formatCompactDuration(summary.totalSec / days.length) },
        { label: 'Top subject', value: summary.topSubject ?? '—' },
      ],
      hasData: true,
    };
  }

  // Streak card
  const stats = calculateFocusStats(input.sessions, user.id, now);
  if (stats.totalSessions === 0) {
    return emptyData(type, template, cardDate, `As of ${format(now, 'd MMMM yyyy')}`, 'STUDY STREAK');
  }
  const today = startOfDay(now);
  const stripStart = addDays(today, -13);
  const stripDays = eachDayOfInterval({ start: stripStart, end: today });
  const bars: ShareBar[] = stripDays.map((day) => {
    const key = format(day, 'yyyy-MM-dd');
    const seconds = userSessions
      .filter((s) => format(new Date(s.endTime), 'yyyy-MM-dd') === key)
      .reduce((sum, s) => sum + s.durationSec, 0);
    return {
      label: format(day, 'EEEEE'),
      seconds,
      highlight: key === format(today, 'yyyy-MM-dd'),
    };
  });
  const topSubjects = stats.subjectDistribution.slice(0, 3).map((slice) => ({
    subject: slice.subject,
    seconds: slice.seconds,
    share: slice.share,
  }));
  const headline =
    stats.currentStreak >= 7
      ? 'The streak is on fire.'
      : stats.currentStreak > 0
        ? 'Showing up, day after day.'
        : 'Every streak starts with one day.';
  return {
    type,
    template,
    cardDate,
    eyebrow: 'STUDY STREAK',
    periodLabel: `As of ${format(now, 'd MMMM yyyy')}`,
    headline,
    bigValue: `${stats.currentStreak} ${stats.currentStreak === 1 ? 'day' : 'days'}`,
    bigLabel: 'current streak',
    barTitle: 'Last 14 days',
    barNote: `${stats.activeDays} active days so far`,
    barMode: 'strip',
    bars,
    subjects: topSubjects,
    meta: [
      { label: 'Longest streak', value: `${stats.longestStreak} ${stats.longestStreak === 1 ? 'day' : 'days'}` },
      { label: 'Active days', value: String(stats.activeDays) },
      { label: 'Total focus', value: formatFocusTime(stats.totalFocusSec) },
    ],
    hasData: true,
  };
}

/* ------------------------------------------------------------------ */
/* Canvas rendering — 1080 × 1350                                      */
/* ------------------------------------------------------------------ */

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;

interface CardPalette {
  id: ShareCardTemplate;
  bg: string;
  texture: string;
  text: string;
  soft: string;
  muted: string;
  line: string;
  eyebrow: string;
  panelBg: string;
  panelLine: string;
  panelText: string;
  panelSoft: string;
  panelMuted: string;
  bar: string;
  barHi: string;
  barTrack: string;
  markBg: string;
  markFg: string;
  accent: string;
  onAccent: string;
  chart: string[];
}

const PALETTES: Record<ShareCardTemplate, CardPalette> = {
  paper: {
    id: 'paper',
    bg: colors.paper,
    texture: 'rgba(24, 20, 18, 0.045)',
    text: colors.ink,
    soft: colors.inkSoft,
    muted: colors.muted,
    line: colors.line,
    eyebrow: colors.clayDark,
    panelBg: colors.surface,
    panelLine: colors.line,
    panelText: colors.ink,
    panelSoft: colors.inkSoft,
    panelMuted: colors.muted,
    bar: colors.moss,
    barHi: colors.clay,
    barTrack: colors.surface2,
    markBg: colors.ink,
    markFg: colors.surface,
    accent: colors.clay,
    onAccent: colors.surface,
    chart: [colors.moss, colors.clay, colors.butter, colors.sky],
  },
  ink: {
    id: 'ink',
    bg: colors.ink,
    texture: 'rgba(255, 251, 245, 0.035)',
    text: colors.paper,
    soft: 'rgba(255, 251, 245, 0.78)',
    muted: 'rgba(255, 251, 245, 0.5)',
    line: 'rgba(255, 251, 245, 0.14)',
    eyebrow: '#E5483B',
    panelBg: '#241E1B',
    panelLine: 'rgba(255, 251, 245, 0.10)',
    panelText: colors.surface,
    panelSoft: 'rgba(255, 251, 245, 0.78)',
    panelMuted: 'rgba(255, 251, 245, 0.46)',
    bar: colors.clay,
    barHi: colors.butter,
    barTrack: 'rgba(255, 251, 245, 0.09)',
    markBg: colors.surface,
    markFg: colors.ink,
    accent: colors.clay,
    onAccent: colors.surface,
    chart: ['#E5483B', '#F5B83D', '#5FD6C8', '#7FB5C8'],
  },
  clay: {
    id: 'clay',
    bg: colors.clay,
    texture: 'rgba(24, 20, 18, 0.06)',
    text: colors.paper,
    soft: 'rgba(255, 251, 245, 0.9)',
    muted: 'rgba(255, 251, 245, 0.68)',
    line: 'rgba(255, 251, 245, 0.28)',
    eyebrow: colors.surface,
    panelBg: colors.surface,
    panelLine: 'rgba(24, 20, 18, 0.10)',
    panelText: colors.ink,
    panelSoft: colors.inkSoft,
    panelMuted: colors.muted,
    bar: colors.moss,
    barHi: colors.clay,
    barTrack: colors.surface2,
    markBg: colors.ink,
    markFg: colors.surface,
    accent: colors.ink,
    onAccent: colors.surface,
    chart: [colors.moss, colors.clay, colors.butter, colors.sky],
  },
};

type SpacedContext = CanvasRenderingContext2D & { letterSpacing?: string };

function setLetterSpacing(ctx: CanvasRenderingContext2D, value: string) {
  (ctx as SpacedContext).letterSpacing = value;
}

function setFont(ctx: CanvasRenderingContext2D, weight: number | string, size: number, family: string) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  if (w <= 0 || h <= 0) return;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function strokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  lineWidth = 2,
) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  let index = 0;
  let overflow = false;
  while (index < words.length) {
    const candidate = current ? `${current} ${words[index]}` : words[index];
    if (!current || ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      index += 1;
      continue;
    }
    // The next word doesn't fit. If this is the final allowed line, stop here.
    if (lines.length + 1 >= maxLines) {
      overflow = true;
      break;
    }
    lines.push(current);
    current = '';
  }
  if (current) {
    if (overflow) {
      const remaining = words.slice(index).join(' ');
      lines.push(truncateText(ctx, `${current} ${remaining}`, maxWidth));
    } else {
      lines.push(current);
    }
  }
  return lines.length > 0 ? lines : [''];
}

function drawTexture(ctx: CanvasRenderingContext2D, palette: CardPalette) {
  const W = SHARE_CARD_WIDTH;
  const H = SHARE_CARD_HEIGHT;
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.texture;

  if (palette.id === 'paper') {
    for (let y = 30; y < H; y += 56) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else if (palette.id === 'ink') {
    for (let x = 30; x < W; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
  } else {
    ctx.lineWidth = 1.5;
    for (let offset = -H; offset < W + H; offset += 68) {
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + H, H);
      ctx.stroke();
    }
  }

  // Editorial ring detail, top right
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(1090, 70, 250, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(1090, 70, 330, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  palette: CardPalette,
) {
  fillRoundRect(ctx, x, y, size, size, size * 0.24, palette.markBg);
  const cx = x + size / 2 - 2;
  const cy = y + size / 2;
  const unit = size / 40;
  ctx.save();
  ctx.strokeStyle = palette.markFg;
  ctx.fillStyle = palette.markFg;
  ctx.lineWidth = 2.4 * unit;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Hourglass-book mark: caps, glass and sand.
  ctx.beginPath();
  ctx.moveTo(cx - 9.5 * unit, cy - 10.5 * unit);
  ctx.lineTo(cx + 7.5 * unit, cy - 10.5 * unit);
  ctx.moveTo(cx - 7.5 * unit, cy + 10.5 * unit);
  ctx.lineTo(cx + 9.5 * unit, cy + 10.5 * unit);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 7.5 * unit, cy - 9.5 * unit);
  ctx.lineTo(cx + 7 * unit, cy + 9.5 * unit);
  ctx.moveTo(cx + 7 * unit, cy - 9.5 * unit);
  ctx.lineTo(cx - 7 * unit, cy + 9.5 * unit);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 4 * unit, cy + 9 * unit);
  ctx.lineTo(cx + 4 * unit, cy + 9 * unit);
  ctx.lineTo(cx, cy + 3 * unit);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.clay;
  ctx.beginPath();
  ctx.arc(x + size - 9 * unit, y + 9 * unit, 3 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function loadImage(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    if (/^https?:/i.test(src)) image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

async function ensureFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  const samples = [
    '600 76px "Unbounded Variable"',
    '800 30px "Unbounded Variable"',
    '500 21px "Recursive Variable"',
    '600 24px "Recursive Variable"',
    '700 30px "Recursive Variable"',
    '800 132px "Recursive Variable"',
    '500 15px "Spline Sans Mono"',
    '600 15px "Spline Sans Mono"',
  ];
  try {
    await Promise.all(samples.map((sample) => document.fonts.load(sample)));
    await document.fonts.ready;
  } catch {
    /* Canvas falls back to system fonts if a face cannot be loaded. */
  }
}

export async function renderShareCard(canvas: HTMLCanvasElement, data: ShareCardData, user: User): Promise<void> {
  const W = SHARE_CARD_WIDTH;
  const H = SHARE_CARD_HEIGHT;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available in this browser.');

  await ensureFonts();
  const avatarSource = user.avatarConfig ? avatarConfigToDataUrl(user.avatarConfig) : user.avatar;
  const avatar = await loadImage(avatarSource);

  const palette = PALETTES[data.template];
  const M = 72;
  const right = W - M;
  const contentW = W - M * 2;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);
  drawTexture(ctx, palette);
  ctx.textBaseline = 'alphabetic';

  /* ------------------------------ Header ------------------------------ */
  drawBrandMark(ctx, M, 78, 44, palette);
  setLetterSpacing(ctx, '-1.6px');
  setFont(ctx, 800, 30, fontFamilies.display);
  ctx.fillStyle = palette.text;
  ctx.textAlign = 'left';
  ctx.fillText(branding.wordmark, M + 58, 112);
  const wordW = ctx.measureText(branding.wordmark).width;
  ctx.fillStyle = palette.eyebrow;
  ctx.beginPath();
  ctx.arc(M + 58 + wordW + 10, 100, 4.2, 0, Math.PI * 2);
  ctx.fill();
  setLetterSpacing(ctx, '0px');
  setFont(ctx, 500, 12, fontFamilies.mono);
  ctx.fillStyle = palette.muted;
  ctx.fillText(branding.tagline.toUpperCase(), M + 58, 132);
  setLetterSpacing(ctx, '1.4px');
  setFont(ctx, 500, 12, fontFamilies.mono);
  ctx.fillStyle = palette.muted;
  ctx.fillText('#TIMELARP', right, 132);
  setLetterSpacing(ctx, '0px');

  setLetterSpacing(ctx, '2.2px');
  setFont(ctx, 600, 15, fontFamilies.mono);
  ctx.fillStyle = palette.muted;
  ctx.textAlign = 'right';
  ctx.fillText(`STUDY CARD · ${format(data.cardDate, 'd MMM yyyy').toUpperCase()}`, right, 102);
  setLetterSpacing(ctx, '0px');

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, 150);
  ctx.lineTo(right, 150);
  ctx.stroke();

  /* ----------------------------- Eyebrow ------------------------------ */
  fillRoundRect(ctx, M, 204, 28, 4, 2, palette.eyebrow);
  setLetterSpacing(ctx, '2.8px');
  setFont(ctx, 700, 17, fontFamilies.mono);
  ctx.fillStyle = palette.eyebrow;
  ctx.textAlign = 'left';
  ctx.fillText(data.eyebrow, M + 42, 218);
  setLetterSpacing(ctx, '0.4px');
  setFont(ctx, 500, 17, fontFamilies.mono);
  ctx.fillStyle = palette.muted;
  ctx.textAlign = 'right';
  ctx.fillText(truncateText(ctx, data.periodLabel.toUpperCase(), 430), right, 218);
  setLetterSpacing(ctx, '0px');

  /* ----------------------------- Headline ----------------------------- */
  setFont(ctx, 600, 64, fontFamilies.display);
  setLetterSpacing(ctx, '-2px');
  ctx.fillStyle = palette.text;
  ctx.textAlign = 'left';
  const headlineLines = wrapText(ctx, data.headline, contentW, 2);
  const headlineStart = 308;
  headlineLines.forEach((line, index) => {
    ctx.fillText(line, M, headlineStart + index * 72);
  });
  setLetterSpacing(ctx, '0px');

  /* --------------------------- Big focus stat -------------------------- */
  const statShift = (headlineLines.length - 1) * 70;
  const bigBaseline = 486 + statShift;
  let bigSize = 132;
  setFont(ctx, 800, bigSize, fontFamilies.sans);
  setLetterSpacing(ctx, '-4px');
  const bigWidth = ctx.measureText(data.bigValue).width;
  if (bigWidth > contentW) {
    bigSize = Math.max(64, Math.floor((bigSize * contentW) / bigWidth));
    setFont(ctx, 800, bigSize, fontFamilies.sans);
  }
  ctx.fillStyle = palette.text;
  ctx.fillText(data.bigValue, M - 4, bigBaseline);
  setLetterSpacing(ctx, '0px');

  // Accent tick beside the caption
  const labelBaseline = bigBaseline + 50;
  setFont(ctx, 600, 25, fontFamilies.sans);
  const labelText = truncateText(ctx, data.bigLabel, contentW - 30);
  ctx.fillStyle = palette.soft;
  ctx.fillText(labelText, M, labelBaseline);
  fillRoundRect(ctx, M, labelBaseline + 16, 46, 4, 2, palette.eyebrow);

  /* ------------------------------ Panel ------------------------------- */
  const panelTop = 604 + statShift;
  const panelH = 296;
  const panelBottom = panelTop + panelH;
  fillRoundRect(ctx, M, panelTop, contentW, panelH, 26, palette.panelBg);
  strokeRoundRect(ctx, M + 1, panelTop + 1, contentW - 2, panelH - 2, 25, palette.panelLine, 2);

  setFont(ctx, 700, 22, fontFamilies.sans);
  setLetterSpacing(ctx, '-0.3px');
  ctx.fillStyle = palette.panelText;
  ctx.textAlign = 'left';
  ctx.fillText(truncateText(ctx, data.barTitle, 520), M + 34, panelTop + 48);
  setLetterSpacing(ctx, '0.8px');
  setFont(ctx, 500, 15, fontFamilies.mono);
  ctx.fillStyle = palette.panelMuted;
  ctx.textAlign = 'right';
  ctx.fillText(truncateText(ctx, data.barNote, 340), right - 34, panelTop + 48);
  setLetterSpacing(ctx, '0px');

  const chartLeft = M + 40;
  const chartRight = right - 40;
  const chartWidth = chartRight - chartLeft;

  if (data.barMode === 'columns' && data.bars.length > 0) {
    const chartTop = panelTop + 100;
    const chartBottom = panelTop + 238;
    const chartHeight = chartBottom - chartTop;
    const slot = chartWidth / data.bars.length;
    const barW = Math.min(64, slot * 0.48);
    const maxSeconds = Math.max(1, ...data.bars.map((bar) => bar.seconds));
    data.bars.forEach((bar, index) => {
      const cx = chartLeft + slot * (index + 0.5);
      fillRoundRect(ctx, cx - barW / 2, chartTop, barW, chartHeight, 12, palette.barTrack);
      if (bar.seconds > 0) {
        const h = Math.max(10, (bar.seconds / maxSeconds) * chartHeight);
        fillRoundRect(
          ctx,
          cx - barW / 2,
          chartBottom - h,
          barW,
          h,
          Math.min(12, barW / 2),
          bar.highlight ? palette.barHi : palette.bar,
        );
        setFont(ctx, 600, 16, fontFamilies.mono);
        ctx.fillStyle = palette.panelSoft;
        ctx.textAlign = 'center';
        ctx.fillText(formatCompactDuration(bar.seconds), cx, Math.max(panelTop + 92, chartBottom - h - 10));
      }
      setFont(ctx, bar.highlight ? 700 : 500, 17, fontFamilies.mono);
      ctx.fillStyle = bar.highlight ? palette.panelText : palette.panelMuted;
      ctx.textAlign = 'center';
      ctx.fillText(bar.label, cx, panelTop + 272);
    });
  } else if (data.barMode === 'strip' && data.bars.length > 0) {
    const chartTop = panelTop + 100;
    const chartBottom = panelTop + 238;
    const chartHeight = chartBottom - chartTop;
    const gap = 12;
    const count = data.bars.length;
    const colW = (chartWidth - gap * (count - 1)) / count;
    const maxSeconds = Math.max(1, ...data.bars.map((bar) => bar.seconds));
    data.bars.forEach((bar, index) => {
      const x = chartLeft + index * (colW + gap);
      const radius = Math.min(14, colW / 2);
      fillRoundRect(ctx, x, chartTop, colW, chartHeight, radius, palette.barTrack);
      if (bar.seconds > 0) {
        const h = Math.max(16, (bar.seconds / maxSeconds) * chartHeight);
        fillRoundRect(
          ctx,
          x,
          chartBottom - h,
          colW,
          h,
          radius,
          bar.highlight ? palette.barHi : palette.bar,
        );
      }
      setFont(ctx, bar.highlight ? 700 : 600, 17, fontFamilies.mono);
      ctx.fillStyle = bar.highlight ? palette.panelText : palette.panelMuted;
      ctx.textAlign = 'center';
      ctx.fillText(bar.label, x + colW / 2, panelTop + 272);
    });
  } else if (data.subjects.length > 0) {
    const rows = data.subjects.slice(0, 4);
    const rowTop = panelTop + 76;
    const rowH = Math.min(52, 202 / rows.length);
    rows.forEach((subject, index) => {
      const y = rowTop + index * rowH;
      const color = palette.chart[index % palette.chart.length];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(M + 42, y + 15, 7, 0, Math.PI * 2);
      ctx.fill();

      setFont(ctx, 700, 23, fontFamilies.sans);
      setLetterSpacing(ctx, '-0.3px');
      ctx.fillStyle = palette.panelText;
      ctx.textAlign = 'left';
      ctx.fillText(truncateText(ctx, subject.subject, chartWidth - 240), M + 60, y + 23);
      setLetterSpacing(ctx, '0px');

      setFont(ctx, 500, 17, fontFamilies.mono);
      ctx.fillStyle = palette.panelSoft;
      ctx.textAlign = 'right';
      ctx.fillText(
        `${formatCompactDuration(subject.seconds)} · ${Math.round(subject.share * 100)}%`,
        chartRight,
        y + 23,
      );

      const trackY = y + 34;
      fillRoundRect(ctx, M + 40, trackY, chartWidth, 8, 4, palette.barTrack);
      const fillW = Math.max(10, chartWidth * Math.min(1, subject.share));
      fillRoundRect(ctx, M + 40, trackY, fillW, 8, 4, color);
    });
  } else {
    setFont(ctx, 600, 24, fontFamilies.sans);
    ctx.fillStyle = palette.panelMuted;
    ctx.textAlign = 'center';
    ctx.fillText('No focus logged in this period yet.', W / 2, panelTop + panelH / 2 + 22);
  }

  /* ------------------------------- Meta ------------------------------- */
  const metaTop = panelBottom + 46;
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, metaTop);
  ctx.lineTo(right, metaTop);
  ctx.stroke();

  const cellW = contentW / 3;
  data.meta.slice(0, 3).forEach((cell, index) => {
    const x = M + index * cellW;
    setLetterSpacing(ctx, '1.8px');
    setFont(ctx, 600, 14, fontFamilies.mono);
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'left';
    ctx.fillText(cell.label.toUpperCase(), x, metaTop + 36);
    setLetterSpacing(ctx, '-0.4px');
    setFont(ctx, 700, 30, fontFamilies.sans);
    ctx.fillStyle = palette.text;
    ctx.fillText(truncateText(ctx, cell.value, cellW - 28), x, metaTop + 76);
    setLetterSpacing(ctx, '0px');
  });

  /* ----------------------------- Profile ------------------------------ */
  const dividerY = metaTop + 86;
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, dividerY);
  ctx.lineTo(right, dividerY);
  ctx.stroke();

  const profileCenterY = dividerY + 70;
  const avatarR = 42;
  const avatarCx = M + avatarR;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, profileCenterY, avatarR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatar) {
    ctx.drawImage(avatar, avatarCx - avatarR, profileCenterY - avatarR, avatarR * 2, avatarR * 2);
  } else {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(avatarCx - avatarR, profileCenterY - avatarR, avatarR * 2, avatarR * 2);
    setFont(ctx, 400, 38, fontFamilies.serif);
    ctx.fillStyle = palette.onAccent;
    ctx.textAlign = 'center';
    ctx.fillText(initials(user.displayName), avatarCx, profileCenterY + 13);
  }
  ctx.restore();
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(avatarCx, profileCenterY, avatarR, 0, Math.PI * 2);
  ctx.stroke();

  const textX = M + avatarR * 2 + 24;
  const brandZoneWidth = 250;
  const profileTextMax = right - brandZoneWidth - textX;
  setFont(ctx, 800, 32, fontFamilies.sans);
  setLetterSpacing(ctx, '-0.6px');
  ctx.fillStyle = palette.text;
  ctx.textAlign = 'left';
  ctx.fillText(truncateText(ctx, user.displayName, profileTextMax), textX, profileCenterY - 3);
  setLetterSpacing(ctx, '0px');
  setFont(ctx, 500, 21, fontFamilies.sans);
  ctx.fillStyle = palette.muted;
  const handle = `@${user.username}${user.school ? ` · ${user.school}` : ''}`;
  ctx.fillText(truncateText(ctx, handle, profileTextMax), textX, profileCenterY + 29);

  // Brand block on the right
  const tagline = branding.tagline;
  setFont(ctx, 600, 17, fontFamilies.sans);
  ctx.fillStyle = palette.muted;
  ctx.textAlign = 'right';
  ctx.fillText(tagline, right, profileCenterY + 32);
  setLetterSpacing(ctx, '-0.8px');
  setFont(ctx, 800, 22, fontFamilies.display);
  ctx.fillStyle = palette.text;
  const brandText = branding.wordmark;
  const brandWidth = ctx.measureText(brandText).width;
  ctx.fillText(brandText, right, profileCenterY + 2);
  setLetterSpacing(ctx, '0px');

  // Small vermilion accent dot next to the wordmark
  const markCx = right - brandWidth - 12;
  const markCy = profileCenterY - 15;
  ctx.fillStyle = colors.clay;
  ctx.beginPath();
  ctx.arc(markCx, markCy, 5, 0, Math.PI * 2);
  ctx.fill();

  /* ------------------------------ Footer ------------------------------ */
  const footerDividerY = dividerY + 136;
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, footerDividerY);
  ctx.lineTo(right, footerDividerY);
  ctx.stroke();

  setLetterSpacing(ctx, '1.8px');
  setFont(ctx, 500, 14, fontFamilies.mono);
  ctx.fillStyle = palette.muted;
  ctx.textAlign = 'left';
  ctx.fillText(`${branding.year} · ${branding.name.toUpperCase()}`, M, footerDividerY + 44);
  ctx.textAlign = 'right';
  ctx.fillText(branding.hashtag.toUpperCase(), right, footerDividerY + 44);
  setLetterSpacing(ctx, '0px');

  ctx.restore();
}

export async function createShareCardBlob(data: ShareCardData, user: User): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await renderShareCard(canvas, data, user);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The browser could not encode the share card as a PNG.');
  return blob;
}

export function shareCardFileName(data: ShareCardData, user: User): string {
  return `${slugify(`${user.username}-${data.type}-${data.periodLabel}`)}.png`;
}

export function shareCardCaption(data: ShareCardData, user: User): string {
  return `${data.headline} ${data.bigValue} of focus — ${user.displayName} on ${branding.name}.`;
}

/** Native file sharing is only offered when the browser truly supports sharing image files. */
export function supportsNativeFileShare(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
  try {
    const probe = new File([new Blob(['probe'], { type: 'image/png' })], 'probe.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}
