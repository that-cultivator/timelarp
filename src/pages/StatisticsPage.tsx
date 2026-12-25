import { useEffect, useMemo, useState, type ReactNode } from 'react';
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
    <div className="liquid-glass rounded-[14px] px-3 py-2">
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

interface SubjectTooltipEntry {
  payload?: Partial<SubjectSliceDatum>;
}

function SubjectTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<SubjectTooltipEntry> }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point || !point.name) return null;
  return (
    <div className="liquid-glass rounded-[14px] px-3 py-2">
      <p className="flex items-center gap-1.5 text-[12px] font-bold text-ink">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: point.color }} aria-hidden />
        {point.name}
      </p>
      <p className="mt-1 text-[13px] font-extrabold tabular-nums text-ink">
        {formatCompactDuration(point.value ?? 0)}
        <span className="ml-1.5 font-mono text-[10px] font-medium text-muted">
          {Math.round((point.share ?? 0) * 100)}%
        </span>
      </p>
      <p className="text-[11px] text-ink-soft">{pluralize(point.sessions ?? 0, 'session')}</p>
    </div>
  );
}

interface KpiCardProps {
  icon: ReactNode;
  label: string;
  value: string;
  unit?: string;
  hint: string;
}

function KpiCard({ icon, label, value, unit, hint }: KpiCardProps) {
  return (
    <LiquidGlass className="group p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.13em] text-muted">{label}</p>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-white/50 bg-white/40 text-ink-soft shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] transition-transform duration-200 group-hover:scale-110 group-hover:text-clay [[data-theme=dark]_&]:border-white/15 [[data-theme=dark]_&]:bg-white/[0.08] [[data-theme=dark]_&]:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
          {icon}
        </span>
      </div>
      <p className="mt-3 text-[27px] font-extrabold leading-none tracking-[-0.03em] text-ink tabular-nums">
        {value}
        {unit && <span className="ml-1.5 text-[14px] font-bold tracking-normal text-ink-soft">{unit}</span>}
      </p>
      <p className="mt-2 text-[11.5px] leading-relaxed text-muted">{hint}</p>
    </LiquidGlass>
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

  const dailyTotalSec = useMemo(
    () => stats.daily.reduce((sum, day) => sum + day.seconds, 0),
    [stats.daily],
  );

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

      <div className="relative space-y-5">
        {/* Atmospheric refractive aurora behind the liquid glass dashboard */}
        <div
          aria-hidden
          className="glass-aurora animate-glass-drift pointer-events-none absolute -inset-x-6 -inset-y-6 -z-10 rounded-[36px] blur-2xl"
        />

        {/* ------------------------------ Hero + KPIs ------------------------------ */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
          <LiquidGlass variant="obsidian" className="p-5 text-[#F7F2ED] sm:p-6">
            <div className="pointer-events-none absolute inset-0 surface-grid opacity-75" aria-hidden />
            <div
              className="pointer-events-none absolute -right-24 -top-28 h-[280px] w-[280px] rounded-full border border-white/10"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute -right-10 -top-14 h-[170px] w-[170px] rounded-full border border-[#E52D40]/45"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute -bottom-16 left-6 h-[150px] w-[150px] rounded-full bg-[#E52D40]/20 blur-3xl"
              aria-hidden
            />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">
                  All-time focus
                </p>
                <p className="mt-2.5 font-serif text-[54px] leading-[0.92] tracking-[-0.015em] text-[#FFFBF5] sm:text-[66px]">
                  {formatFocusTime(stats.totalFocusSec)}
                </p>
                <p className="mt-3 text-[12.5px] leading-relaxed text-white/65">
                  across {pluralize(stats.totalSessions, 'session')} on {pluralize(stats.activeDays, 'active day')}
                </p>
              </div>
              <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/[0.08] text-[#FF3B5C] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-md sm:flex">
                <Hourglass size={20} strokeWidth={1.8} aria-hidden />
              </span>
            </div>

            <div className="relative mt-6 grid grid-cols-3 gap-2">
              {[
                { label: 'Today', seconds: stats.todayFocusSec },
                { label: 'This week', seconds: stats.weekFocusSec },
                { label: 'This month', seconds: stats.monthFocusSec },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-[14px] border border-white/15 bg-white/[0.07] px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-md transition-colors duration-200 hover:bg-white/[0.12] sm:px-4"
                >
                  <p className="font-mono text-[8.5px] font-semibold uppercase tracking-[0.12em] text-white/50">
                    {item.label}
                  </p>
                  <p className="mt-1.5 text-[15px] font-extrabold leading-none tabular-nums tracking-[-0.02em] text-[#FFFBF5] sm:text-[17px]">
                    {formatFocusTime(item.seconds)}
                  </p>
                </div>
              ))}
            </div>
          </LiquidGlass>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <KpiCard
              icon={<Layers size={15} aria-hidden />}
              label="Sessions"
              value={String(stats.totalSessions)}
              hint={`${pluralize(stats.activeDays, 'active day')} on the record`}
            />
            <KpiCard
              icon={<Clock size={15} aria-hidden />}
              label="Avg session"
              value={formatCompactDuration(stats.avgDurationSec)}
              hint="Per completed session"
            />
            <KpiCard
              icon={<Flame size={15} aria-hidden />}
              label="Current streak"
              value={String(stats.currentStreak)}
              unit={stats.currentStreak === 1 ? 'day' : 'days'}
              hint={`Longest run: ${pluralize(stats.longestStreak, 'day')}`}
            />
            <KpiCard
              icon={<TrendingUp size={15} aria-hidden />}
              label="Longest session"
              value={formatCompactDuration(stats.longestSessionSec)}
              hint="Your biggest single block"
            />
          </div>
        </div>

        {/* --------------------------- Daily + Subjects --------------------------- */}
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <LiquidGlass className="min-w-0 p-4 sm:p-5" aria-label="Daily focus over the last 14 days">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="eyebrow text-clay">Last 14 days</p>
                <h2 className="mt-1 text-[17px] font-bold leading-tight tracking-[-0.02em] text-ink">Daily rhythm</h2>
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
                  <Tooltip content={<FocusTooltip />} cursor={{ stroke: chartColors.cursor, strokeWidth: 1 }} />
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

          <LiquidGlass className="min-w-0 p-4 sm:p-5" aria-label="Subject split">
            <div className="mb-2">
              <p className="eyebrow text-clay">Subject split</p>
              <h2 className="mt-1 text-[17px] font-bold leading-tight tracking-[-0.02em] text-ink">
                Where the time went
              </h2>
            </div>
            <div className="relative mx-auto h-[196px] w-full max-w-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<SubjectTooltip />} />
                  <Pie
                    data={subjectSlices}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={60}
                    outerRadius={88}
                    paddingAngle={2}
                    cornerRadius={5}
                    stroke="none"
                  >
                    {subjectSlices.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[19px] font-extrabold leading-none tabular-nums tracking-[-0.03em] text-ink">
                  {formatFocusTime(stats.totalFocusSec)}
                </span>
                <span className="mt-1.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                  All-time
                </span>
              </div>
            </div>
            <ul className="mt-3 space-y-2">
              {subjectSlices.map((slice) => (
                <li key={slice.name} className="flex items-center gap-2.5 text-[12px]">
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
              ))}
            </ul>
          </LiquidGlass>
        </div>

        {/* --------------------------- Weekly + Recent --------------------------- */}
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <LiquidGlass className="min-w-0 p-4 sm:p-5" aria-label="Weekly focus over the last 8 weeks">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="eyebrow text-clay">Last 8 weeks</p>
                <h2 className="mt-1 text-[17px] font-bold leading-tight tracking-[-0.02em] text-ink">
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
                  <Tooltip content={<FocusTooltip />} cursor={{ fill: chartColors.cursorBar }} />
                  <Bar dataKey="minutes" radius={[7, 7, 0, 0]} maxBarSize={36}>
                    {weeklyData.map((week) => (
                      <Cell key={week.fullLabel} fill={week.isCurrent ? chartColors.accent : chartColors.barMuted} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </LiquidGlass>

          <LiquidGlass className="min-w-0 p-4 sm:p-5" aria-label="Recent activity">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow text-clay">Recent activity</p>
                <h2 className="mt-1 text-[17px] font-bold leading-tight tracking-[-0.02em] text-ink">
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
            <p className="mt-4 border-t border-line pt-3.5 text-[11px] leading-relaxed text-muted">
              Only sessions you log by hand can be deleted here. Recorded sessions stay tied to their
              timelapses.
            </p>
          </LiquidGlass>
        </div>
      </div>

      <LogSessionModal open={logOpen} onClose={() => setLogOpen(false)} />
      <ShareCardStudio open={shareOpen} onClose={closeShare} />
    </>
  );
}
