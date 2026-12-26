import { useEffect, useMemo, useState, type PointerEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  CalendarDays,
  Clock,
  Flame,
  History,
  Hourglass,
  Layers,
  Plus,
  Share2,
  Trash2,
  TrendingUp,
  Video,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button, buttonStyles } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { LiquidGlass } from '../components/ui/LiquidGlass';
import { SubjectBadge } from '../components/ui/SubjectBadge';
import { useToast } from '../components/ui/Toast';
import { LogSessionModal } from '../components/productivity/LogSessionModal';
import { ShareCardStudio } from '../components/share/ShareCardStudio';
import { usePageTitle } from '../hooks/usePageTitle';
import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { calculateFocusStats } from '../lib/stats';
import { chartPalette, colors, fontFamilies } from '../lib/tokens';
import {
  cn,
  formatCompactDuration,
  formatFocusTime,
  pluralize,
} from '../lib/utils';

interface DailyDatum {
  short: string;
  fullLabel: string;
  seconds: number;
  minutes: number;
  sessions: number;
  isToday: boolean;
}

interface WeeklyDatum {
  short: string;
  fullLabel: string;
  seconds: number;
  minutes: number;
  sessions: number;
  isCurrent: boolean;
}

interface FocusTooltipEntry {
  payload?: Partial<DailyDatum & WeeklyDatum>;
}

function FocusTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<FocusTooltipEntry> }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  return (
    <div className="rounded-[14px] border border-line-strong bg-surface/95 px-3 py-2 shadow-pop backdrop-blur-md">
      <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">
        {point.fullLabel ?? point.short}
      </p>
      <p className="mt-1 text-[14px] font-extrabold tabular-nums text-ink">
        {formatFocusTime(point.seconds ?? 0)}
      </p>
      <p className="text-[11px] text-ink-soft">{pluralize(point.sessions ?? 0, 'session')}</p>
    </div>
  );
}

interface SubjectSliceDatum {
  name: string;
  value: number;
  sessions: number;
  share: number;
  color: string;
}

function SubjectHoverCard({ slice, side }: { slice: SubjectSliceDatum; side: 'left' | 'right' }) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute top-0 z-30 w-[144px] rounded-[14px] border border-line-strong bg-surface/95 px-3 py-2 shadow-pop backdrop-blur-md transition-opacity duration-150 min-[1440px]:top-1/2 min-[1440px]:-translate-y-1/2',
        side === 'left' ? 'left-0' : 'right-0',
      )}
    >
      <p className="flex items-center gap-1.5 text-[11.5px] font-bold leading-tight text-ink">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} aria-hidden />
        <span className="truncate">{slice.name}</span>
      </p>
      <p className="mt-1 text-[13px] font-extrabold tabular-nums text-ink">
        {formatCompactDuration(slice.value)}
        <span className="ml-1.5 font-mono text-[10px] font-medium text-muted">
          {Math.round(slice.share * 100)}%
        </span>
      </p>
      <p className="text-[10.5px] text-ink-soft">{pluralize(slice.sessions, 'session')}</p>
    </div>
  );
}

interface KpiTileProps {
  icon: ReactNode;
  label: string;
  value: string;
  unit?: string;
  visual: ReactNode;
  tone?: 'mist' | 'warm' | 'dark';
}

function KpiTile({ icon, label, value, unit, visual, tone = 'mist' }: KpiTileProps) {
  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--gx', `${(((event.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
    event.currentTarget.style.setProperty('--gy', `${(((event.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
  };
  return (
    <div
      onPointerMove={handleMove}
      className={cn(
        'glass-tile flex min-h-[146px] flex-col justify-between p-4 sm:p-5',
        tone === 'dark' && 'glass-tile-dark',
        tone === 'warm' && 'glass-tile-warm',
      )}
    >
      <span aria-hidden className="liquid-glass-sheen pointer-events-none absolute inset-0" />
      <div className="relative z-[1] flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/[0.06] text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
          {icon}
        </span>
        <p className="text-[13px] font-medium leading-[1.2] text-white/90">{label}</p>
      </div>
      <div className="relative z-[1] mt-5 flex items-end justify-between gap-2">
        <p className="text-[30px] font-medium leading-none tracking-[-0.03em] text-white tabular-nums sm:text-[33px]">
          {value}
          {unit && <span className="ml-0.5 text-[15px] font-normal text-white/75">{unit}</span>}
        </p>
        <div className="flex shrink-0 items-end pb-0.5">{visual}</div>
      </div>
    </div>
  );
}

function MicroBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-[28px] items-end gap-[3.5px]" aria-hidden>
      {values.map((v, i) => {
        const h = v > 0 ? Math.max(22, Math.round((v / max) * 100)) : 14;
        return (
          <span
            key={i}
            className={cn('w-[2px] rounded-full', v > 0 ? 'bg-white/90' : 'bg-white/25')}
            style={{ height: `${h}%` }}
          />
        );
      })}
    </div>
  );
}

function MicroWave() {
  return (
    <svg width="58" height="26" viewBox="0 0 58 26" fill="none" aria-hidden>
      <path
        d="M2 20 C 10 20, 12 6, 19 6 C 26 6, 28 21, 35 21 C 42 21, 44 8, 50 8 C 53 8, 55 15, 56 17"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <circle cx="50" cy="8" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

function MicroArcs() {
  return (
    <svg width="62" height="20" viewBox="0 0 62 20" fill="none" aria-hidden>
      <circle cx="8" cy="10" r="5" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <circle cx="23" cy="10" r="5" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <circle cx="38" cy="10" r="5" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <circle cx="53" cy="10" r="5" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
    </svg>
  );
}

function MicroDots({ activeCount }: { activeCount: number }) {
  const dots = Array.from({ length: 14 }, (_, i) => i < Math.min(14, Math.max(0, activeCount)));
  return (
    <div className="grid grid-cols-7 gap-[4px]" aria-hidden>
      {dots.map((on, i) => (
        <span
          key={i}
          className={cn(
            'h-[5px] w-[5px] rounded-full',
            on ? 'bg-white shadow-[0_0_6px_rgba(255,255,255,0.6)]' : 'border border-white/35 bg-transparent',
          )}
        />
      ))}
    </div>
  );
}

export function StatisticsPage() {
  usePageTitle('Statistics');
  const { isDark } = useTheme();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const chartColors = useMemo(
    () =>
      isDark
        ? {
            grid: 'rgba(255, 255, 255, 0.08)',
            tick: '#9C8D87',
            cursor: 'rgba(255, 255, 255, 0.16)',
            cursorBar: 'rgba(255, 255, 255, 0.05)',
            accent: '#2DD4BF',
            barMuted: '#3E3634',
            dotStroke: '#131111',
          }
        : {
            grid: colors.line,
            tick: colors.muted,
            cursor: colors.lineStrong,
            cursorBar: 'rgba(27, 26, 23, 0.04)',
            accent: colors.moss,
            barMuted: '#D2C9B8',
            dotStroke: colors.surface,
          },
    [isDark],
  );

  const currentUserId = useAppStore((s) => s.currentUserId);
  const sessions = useAppStore((s) => s.sessions);
  const deleteSession = useAppStore((s) => s.deleteSession);

  const [logOpen, setLogOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(searchParams.get('share') === '1');
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [hoveredSubjectIndex, setHoveredSubjectIndex] = useState<number | null>(null);

  useEffect(() => {
    if (searchParams.get('share') === '1') setShareOpen(true);
  }, [searchParams]);

  const closeShare = () => {
    setShareOpen(false);
    if (searchParams.has('share')) {
      const next = new URLSearchParams(searchParams);
      next.delete('share');
      setSearchParams(next, { replace: true });
    }
  };

  const stats = useMemo(
    () => calculateFocusStats(sessions, currentUserId ?? '', new Date()),
    [sessions, currentUserId],
  );

  const dailyData: DailyDatum[] = useMemo(
    () =>
      stats.daily.map((day) => ({
        short: day.label,
        fullLabel: day.fullLabel,
        seconds: day.seconds,
        minutes: Math.round(day.seconds / 60),
        sessions: day.sessions,
        isToday: day.isToday,
      })),
    [stats.daily],
  );

  const weeklyData: WeeklyDatum[] = useMemo(
    () =>
      stats.weekly.map((week) => ({
        short: week.label,
        fullLabel: week.rangeLabel,
        seconds: week.seconds,
        minutes: Math.round(week.seconds / 60),
        sessions: week.sessions,
        isCurrent: week.isCurrent,
      })),
    [stats.weekly],
  );

  const subjectSlices: SubjectSliceDatum[] = useMemo(() => {
    const top = stats.subjectDistribution.slice(0, 5).map((slice, index) => ({
      name: slice.subject,
      value: slice.seconds,
      sessions: slice.sessions,
      share: slice.share,
      color: chartPalette[index % chartPalette.length],
    }));
    const rest = stats.subjectDistribution.slice(5);
    if (rest.length > 0) {
      top.push({
        name: rest.length === 1 ? `1 more subject` : `${rest.length} more subjects`,
        value: rest.reduce((sum, slice) => sum + slice.seconds, 0),
        sessions: rest.reduce((sum, slice) => sum + slice.sessions, 0),
        share: rest.reduce((sum, slice) => sum + slice.share, 0),
        color: '#B9B1A2',
      });
    }
    return top;
  }, [stats.subjectDistribution]);

  const subjectSides = useMemo<Array<'left' | 'right'>>(() => {
    const total = subjectSlices.reduce((sum, s) => sum + s.value, 0);
    let cursorDeg = 0; // Recharts Pie default: startAngle=0 CCW to 360
    return subjectSlices.map((slice) => {
      const sweep = total > 0 ? (slice.value / total) * 360 : 0;
      const midDeg = cursorDeg + sweep / 2;
      cursorDeg += sweep;
      return Math.cos((midDeg * Math.PI) / 180) < 0 ? 'left' : 'right';
    });
  }, [subjectSlices]);

  const hoveredSlice = hoveredSubjectIndex !== null ? subjectSlices[hoveredSubjectIndex] ?? null : null;
  const hoveredSide: 'left' | 'right' =
    hoveredSubjectIndex !== null ? subjectSides[hoveredSubjectIndex] ?? 'right' : 'right';

  const dailyTotalSec = useMemo(
    () => stats.daily.reduce((sum, day) => sum + day.seconds, 0),
    [stats.daily],
  );

  const lastSevenDays = useMemo(() => stats.daily.slice(-7), [stats.daily]);
  const activeDay = useMemo(() => {
    if (selectedDayKey) {
      const found = lastSevenDays.find((d) => d.key === selectedDayKey);
      if (found) return found;
    }
    const latestWithData = [...lastSevenDays].reverse().find((d) => d.seconds > 0);
    return latestWithData ?? lastSevenDays[lastSevenDays.length - 1] ?? null;
  }, [lastSevenDays, selectedDayKey]);

  const handleDelete = (id: string) => {
    deleteSession(id);
    toast.info('Manual session removed — your stats are updated.');
  };

  const openShare = () => setShareOpen(true);

  const header = (
    <PageHeader
      title={
        <>
          Proof that you <em>showed up.</em>
        </>
      }
      actions={
        <>
          <Button variant="secondary" size="md" icon={<Plus size={15} aria-hidden />} onClick={() => setLogOpen(true)}>
            Log a session
          </Button>
          <Button variant="secondary" size="md" icon={<Share2 size={15} aria-hidden />} onClick={openShare}>
            Share card
          </Button>
          <Link to="/studio" className={buttonStyles({ variant: 'primary', size: 'md' })}>
            <Video size={15} aria-hidden />
            Record a session
          </Link>
        </>
      }
    />
  );

  if (stats.totalSessions === 0) {
    return (
      <>
        {header}
        <EmptyState
          icon={<BarChart3 size={21} />}
          eyebrow="Blank slate"
          title="Your stats start with one session"
          description="Record a timelapse in the studio or log a session by hand. Streaks, charts, subject splits and share cards all grow from there — nothing here is pre-filled."
          action={
            <>
              <Button variant="primary" size="md" icon={<Plus size={16} aria-hidden />} onClick={() => setLogOpen(true)}>
                Log a session
              </Button>
              <Link to="/studio" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                <Video size={15} aria-hidden />
                Open Recording Studio
              </Link>
            </>
          }
        />
        <LogSessionModal open={logOpen} onClose={() => setLogOpen(false)} />
        <ShareCardStudio open={shareOpen} onClose={closeShare} />
      </>
    );
  }

  return (
    <>
      {header}

      <div className="space-y-5">
        {/* ------------- Frosted Liquid Glass Hero + 2×2 Squircle Stage ------------- */}
        <section className="glass-stage p-4 sm:p-6">
          <div className="relative z-[1] grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-center lg:gap-6">
            {/* Left hero summary directly over the misty atmospheric canvas */}
            <div className="flex flex-col justify-between px-1 py-2 text-white sm:px-2">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">
                    All-time focus
                  </p>
                  <p className="mt-2.5 font-serif text-[52px] leading-[0.94] tracking-[-0.02em] text-white sm:text-[62px]">
                    {formatFocusTime(stats.totalFocusSec)}
                  </p>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-white/70">
                    across {pluralize(stats.totalSessions, 'session')} on {pluralize(stats.activeDays, 'active day')}
                  </p>
                </div>
                <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/[0.08] text-white/90 sm:flex">
                  <Hourglass size={18} strokeWidth={1.7} aria-hidden />
                </span>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-2">
                {[
                  { label: 'Today', seconds: stats.todayFocusSec },
                  { label: 'This week', seconds: stats.weekFocusSec },
                  { label: 'This month', seconds: stats.monthFocusSec },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-[18px] border border-white/15 bg-black/25 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] sm:px-3.5"
                  >
                    <p className="font-mono text-[8.5px] font-semibold uppercase tracking-[0.12em] text-white/55">
                      {item.label}
                    </p>
                    <p className="mt-1.5 text-[15px] font-semibold leading-none tabular-nums tracking-[-0.02em] text-white sm:text-[16px]">
                      {formatFocusTime(item.seconds)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 2×2 frosted squircle glass tiles */}
            <div className="grid grid-cols-2 gap-3">
              <KpiTile
                icon={<Layers size={18} strokeWidth={1.6} aria-hidden />}
                label="Total Sessions"
                value={String(stats.totalSessions)}
                tone="warm"
                visual={<MicroBars values={stats.daily.slice(-7).map((d) => d.seconds)} />}
              />
              <KpiTile
                icon={<Clock size={18} strokeWidth={1.6} aria-hidden />}
                label="Avg Session"
                value={formatCompactDuration(stats.avgDurationSec)}
                tone="warm"
                visual={<MicroWave />}
              />
              <KpiTile
                icon={<Flame size={18} strokeWidth={1.6} aria-hidden />}
                label="Current Streak"
                value={String(stats.currentStreak)}
                unit={stats.currentStreak === 1 ? 'd' : 'd'}
                tone="mist"
                visual={<MicroArcs />}
              />
              <KpiTile
                icon={<TrendingUp size={18} strokeWidth={1.6} aria-hidden />}
                label="Longest Block"
                value={formatCompactDuration(stats.longestSessionSec)}
                tone="dark"
                visual={<MicroDots activeCount={Math.min(14, stats.activeDays)} />}
              />
            </div>
          </div>
        </section>

        {/* --------------------------- Daily + Subjects --------------------------- */}
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <LiquidGlass specular={false} interactive={false} className="min-w-0 p-4 sm:p-5" aria-label="Daily focus over the last 14 days">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold leading-tight tracking-[-0.02em] text-ink">Daily rhythm</h2>
              </div>
              <div className="text-right">
                <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                  Total · 14 days
                </p>
                <p className="mt-1 text-[15px] font-extrabold tabular-nums tracking-[-0.02em] text-ink">
                  {formatFocusTime(dailyTotalSec)}
                </p>
              </div>
            </div>
            <div className="h-[240px] w-full sm:h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyData} margin={{ top: 10, right: 6, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tlDailyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={chartColors.accent} stopOpacity={isDark ? 0.34 : 0.28} />
                      <stop offset="100%" stopColor={chartColors.accent} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={chartColors.grid} strokeDasharray="3 6" />
                  <XAxis
                    dataKey="short"
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    tickMargin={8}
                    tick={{ fontSize: 10, fill: chartColors.tick, fontFamily: fontFamilies.mono }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={46}
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: chartColors.tick, fontFamily: fontFamilies.mono }}
                    tickFormatter={(value: number) => `${value}m`}
                  />
                  <Tooltip
                    content={<FocusTooltip />}
                    cursor={{ stroke: chartColors.cursor, strokeWidth: 1 }}
                    wrapperStyle={{ zIndex: 40, pointerEvents: 'none' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="minutes"
                    stroke={chartColors.accent}
                    strokeWidth={2.4}
                    fill="url(#tlDailyFill)"
                    dot={{ r: 2.6, fill: chartColors.accent, strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: chartColors.accent, stroke: chartColors.dotStroke, strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </LiquidGlass>

          <LiquidGlass specular={false} interactive={false} className="min-w-0 p-4 sm:p-5" aria-label="Subject split">
            <div className="mb-2">
              <h2 className="text-[16px] font-bold leading-tight tracking-[-0.02em] text-ink">
                Subject split
              </h2>
            </div>
            <div className="relative flex h-[196px] w-full items-center justify-center">
              {hoveredSlice && <SubjectHoverCard slice={hoveredSlice} side={hoveredSide} />}
              <div className="relative mx-auto h-[196px] w-[196px] shrink-0">
                <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
                  <span className="text-[19px] font-extrabold leading-none tabular-nums tracking-[-0.03em] text-ink">
                    {formatFocusTime(stats.totalFocusSec)}
                  </span>
                  <span className="mt-1.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                    All-time
                  </span>
                </div>
                <div className="relative z-10 h-full w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={subjectSlices}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={60}
                        outerRadius={88}
                        paddingAngle={2}
                        cornerRadius={5}
                        stroke="none"
                        onMouseEnter={(_, index) => setHoveredSubjectIndex(index)}
                        onMouseLeave={() => setHoveredSubjectIndex(null)}
                      >
                        {subjectSlices.map((slice, index) => (
                          <Cell
                            key={slice.name}
                            fill={slice.color}
                            fillOpacity={hoveredSubjectIndex === null || hoveredSubjectIndex === index ? 1 : 0.35}
                            style={{ transition: 'fill-opacity 150ms ease', outline: 'none' }}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
            <ul className="mt-3 space-y-2" onMouseLeave={() => setHoveredSubjectIndex(null)}>
              {subjectSlices.map((slice, index) => {
                const active = hoveredSubjectIndex === index;
                return (
                  <li
                    key={slice.name}
                    onMouseEnter={() => setHoveredSubjectIndex(index)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-[8px] px-1.5 py-0.5 -mx-1.5 text-[12px] transition-colors',
                      active && 'bg-ink/[0.06] [[data-theme=dark]_&]:bg-white/[0.06]',
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 truncate font-semibold text-ink">{slice.name}</span>
                    <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-ink-soft">
                      {formatCompactDuration(slice.value)}
                    </span>
                    <span className="w-9 shrink-0 text-right font-mono text-[10px] font-semibold tabular-nums text-muted">
                      {Math.round(slice.share * 100)}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </LiquidGlass>
        </div>

        {/* --------------------------- Weekly + Recent --------------------------- */}
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <LiquidGlass specular={false} interactive={false} className="min-w-0 p-4 sm:p-5" aria-label="Weekly focus over the last 8 weeks">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold leading-tight tracking-[-0.02em] text-ink">
                  Weekly trend
                </h2>
              </div>
              <div className="text-right">
                <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                  This week
                </p>
                <p className="mt-1 text-[15px] font-extrabold tabular-nums tracking-[-0.02em] text-ink">
                  {formatFocusTime(stats.weekFocusSec)}
                </p>
              </div>
            </div>
            <div className="h-[230px] w-full sm:h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData} margin={{ top: 10, right: 6, left: -16, bottom: 0 }} barCategoryGap="26%">
                  <CartesianGrid vertical={false} stroke={chartColors.grid} strokeDasharray="3 6" />
                  <XAxis
                    dataKey="short"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tick={{ fontSize: 10, fill: chartColors.tick, fontFamily: fontFamilies.mono }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={46}
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: chartColors.tick, fontFamily: fontFamilies.mono }}
                    tickFormatter={(value: number) => `${value}m`}
                  />
                  <Tooltip
                    content={<FocusTooltip />}
                    cursor={{ fill: chartColors.cursorBar }}
                    wrapperStyle={{ zIndex: 40, pointerEvents: 'none' }}
                  />
                  <Bar dataKey="minutes" radius={[7, 7, 0, 0]} maxBarSize={36}>
                    {weeklyData.map((week) => (
                      <Cell key={week.fullLabel} fill={week.isCurrent ? chartColors.accent : chartColors.barMuted} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {lastSevenDays.length > 0 && (
              <div className="mt-5 border-t border-line pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Subjects by day · last 7 days
                    </p>
                  </div>
                  {activeDay && (
                    <p className="font-mono text-[10px] font-semibold tabular-nums text-ink-soft">
                      {activeDay.isToday ? 'Today' : activeDay.fullLabel} ·{' '}
                      <span className="text-ink">{formatCompactDuration(activeDay.seconds)}</span>
                    </p>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-7 gap-1.5" role="tablist" aria-label="Select a day to see subjects studied">
                  {lastSevenDays.map((day) => {
                    const selected = activeDay?.key === day.key;
                    return (
                      <button
                        key={day.key}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setSelectedDayKey(day.key)}
                        className={cn(
                          'flex flex-col items-center gap-1.5 rounded-[11px] border px-1 py-2 text-center transition-all duration-150',
                          selected
                            ? 'border-ink bg-ink/[0.06] text-ink [[data-theme=dark]_&]:border-white/30 [[data-theme=dark]_&]:bg-white/[0.08]'
                            : 'border-line/80 bg-paper/45 text-muted hover:border-line-strong hover:text-ink',
                        )}
                      >
                        <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.06em]">
                          {day.isToday ? 'Today' : day.label}
                        </span>
                        <div className="flex h-[6px] w-full max-w-[44px] overflow-hidden rounded-full bg-line/70">
                          {day.subjects.length > 0 ? (
                            day.subjects.map((sub) => (
                              <span
                                key={sub.subject}
                                style={{
                                  width: `${Math.max(8, sub.share * 100)}%`,
                                  backgroundColor: sub.color,
                                }}
                                title={`${sub.subject}: ${formatCompactDuration(sub.seconds)}`}
                              />
                            ))
                          ) : null}
                        </div>
                        <span className="font-mono text-[9px] font-medium tabular-nums text-ink-soft">
                          {day.seconds > 0 ? formatCompactDuration(day.seconds) : '—'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeDay && (
                  <div className="mt-3.5">
                    {activeDay.subjects.length === 0 ? (
                      <p className="rounded-[11px] border border-dashed border-line px-3.5 py-3 text-[12px] text-muted">
                        No subjects logged on {activeDay.isToday ? 'today' : activeDay.fullLabel}.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {activeDay.subjects.map((sub) => (
                          <li key={sub.subject} className="flex items-center gap-2.5 text-[12px]">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: sub.color }}
                              aria-hidden
                            />
                            <span className="w-[128px] shrink-0 truncate font-semibold text-ink sm:w-[148px]">
                              {sub.subject}
                            </span>
                            <div className="h-[6px] min-w-0 flex-1 overflow-hidden rounded-full bg-line/70">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${Math.max(6, Math.round(sub.share * 100))}%`,
                                  backgroundColor: sub.color,
                                }}
                              />
                            </div>
                            <span className="w-12 shrink-0 text-right font-mono text-[10.5px] font-semibold tabular-nums text-ink">
                              {formatCompactDuration(sub.seconds)}
                            </span>
                            <span className="hidden w-16 shrink-0 text-right font-mono text-[9.5px] text-muted sm:inline">
                              {pluralize(sub.sessions, 'sess')}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
          </LiquidGlass>

          <LiquidGlass specular={false} interactive={false} className="min-w-0 p-4 sm:p-5" aria-label="Recent activity">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold leading-tight tracking-[-0.02em] text-ink">
                  Latest sessions
                </h2>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-paper text-ink-soft">
                <CalendarDays size={15} aria-hidden />
              </span>
            </div>
            {stats.recentSessions.length === 0 ? (
              <p className="rounded-[11px] border border-dashed border-line px-4 py-6 text-center text-[12.5px] text-muted">
                No sessions logged yet.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {stats.recentSessions.map((session) => (
                  <li key={session.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span
                      className={cn(
                        'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]',
                        session.source === 'manual' ? 'bg-paper text-ink-soft' : 'bg-moss-soft text-moss-dark',
                      )}
                    >
                      {session.source === 'manual' ? (
                        <History size={15} aria-hidden />
                      ) : (
                        <Video size={15} aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold leading-snug text-ink">{session.title}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                        <SubjectBadge subject={session.subject} size="sm" />
                        <span className="font-mono text-[9.5px] text-muted">
                          {format(new Date(session.endTime), 'EEE d MMM · h:mm a')}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-ink-soft">
                        {formatCompactDuration(session.durationSec)}
                      </span>
                      {session.source === 'manual' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(session.id)}
                          aria-label={`Delete manual session: ${session.title}`}
                          title="Delete manual session"
                          className="flex h-8 w-8 items-center justify-center rounded-control text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 size={14} aria-hidden />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </LiquidGlass>
        </div>
      </div>

      <LogSessionModal open={logOpen} onClose={() => setLogOpen(false)} />
      <ShareCardStudio open={shareOpen} onClose={closeShare} />
    </>
  );
}
