import {
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  isSameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns';
import type { StudySession } from '../types';
import { getSubjectMeta } from '../constants';
import { chartPalette, colors } from './tokens';

export interface SubjectSlice {
  subject: string;
  seconds: number;
  sessions: number;
  color: string;
  share: number;
}

export interface DaySubjectEntry {
  subject: string;
  seconds: number;
  sessions: number;
  color: string;
  share: number;
}

export interface DailyPoint {
  key: string;
  label: string;
  fullLabel: string;
  seconds: number;
  sessions: number;
  isToday: boolean;
  subjects: DaySubjectEntry[];
}

export interface WeeklyPoint {
  key: string;
  label: string;
  rangeLabel: string;
  seconds: number;
  sessions: number;
  isCurrent: boolean;
}

export interface FocusStats {
  totalFocusSec: number;
  totalSessions: number;
  avgDurationSec: number;
  todayFocusSec: number;
  weekFocusSec: number;
  monthFocusSec: number;
  currentStreak: number;
  longestStreak: number;
  subjectDistribution: SubjectSlice[];
  daily: DailyPoint[];
  weekly: WeeklyPoint[];
  recentSessions: StudySession[];
  activeDays: number;
  longestSessionSec: number;
}

const WEEK_OPTIONS = { weekStartsOn: 1 as const };

export function getCompletedSessionsForUser(sessions: StudySession[], userId: string): StudySession[] {
  return sessions
    .filter((s) => s.userId === userId && s.status === 'completed')
    .sort((a, b) => new Date(b.endTime).getTime() - new Date(a.endTime).getTime());
}

function getDayKey(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

function computeStreaks(sessions: StudySession[], now: Date): { current: number; longest: number } {
  if (sessions.length === 0) return { current: 0, longest: 0 };
  const activeDays = new Set<number>();
  sessions.forEach((s) => activeDays.add(startOfDay(new Date(s.endTime)).getTime()));

  const today = startOfDay(now);
  let cursor = today;
  if (!activeDays.has(cursor.getTime())) {
    cursor = subDays(today, 1);
  }
  let current = 0;
  while (activeDays.has(cursor.getTime())) {
    current += 1;
    cursor = subDays(cursor, 1);
  }

  const sortedDays = Array.from(activeDays).sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  let previous: number | null = null;
  for (const day of sortedDays) {
    if (previous !== null && differenceInCalendarDays(new Date(day), new Date(previous)) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
    previous = day;
  }
  return { current, longest };
}

export function calculateFocusStats(
  allSessions: StudySession[],
  userId: string,
  now: Date = new Date(),
): FocusStats {
  const sessions = getCompletedSessionsForUser(allSessions, userId);
  const totalFocusSec = sessions.reduce((sum, s) => sum + s.durationSec, 0);
  const totalSessions = sessions.length;
  const avgDurationSec = totalSessions > 0 ? totalFocusSec / totalSessions : 0;

  const todayStart = startOfDay(now);
  const weekStart = startOfWeek(now, WEEK_OPTIONS);
  const monthStart = startOfMonth(now);

  let todayFocusSec = 0;
  let weekFocusSec = 0;
  let monthFocusSec = 0;
  let longestSessionSec = 0;

  for (const session of sessions) {
    const end = new Date(session.endTime);
    if (end >= todayStart) todayFocusSec += session.durationSec;
    if (end >= weekStart) weekFocusSec += session.durationSec;
    if (end >= monthStart) monthFocusSec += session.durationSec;
    longestSessionSec = Math.max(longestSessionSec, session.durationSec);
  }

  const { current, longest } = computeStreaks(sessions, now);

  // Daily activity: last 14 days (including per-day subject breakdown)
  const dailyStart = subDays(todayStart, 13);
  const dayMap = new Map<
    string,
    { seconds: number; sessions: number; bySubject: Map<string, { seconds: number; sessions: number }> }
  >();
  sessions.forEach((session) => {
    const key = getDayKey(new Date(session.endTime));
    const currentEntry = dayMap.get(key) ?? {
      seconds: 0,
      sessions: 0,
      bySubject: new Map<string, { seconds: number; sessions: number }>(),
    };
    currentEntry.seconds += session.durationSec;
    currentEntry.sessions += 1;
    const subEntry = currentEntry.bySubject.get(session.subject) ?? { seconds: 0, sessions: 0 };
    subEntry.seconds += session.durationSec;
    subEntry.sessions += 1;
    currentEntry.bySubject.set(session.subject, subEntry);
    dayMap.set(key, currentEntry);
  });

  // Subject distribution (computed first so daily breakdown shares the same rank colors)
  const subjectMap = new Map<string, { seconds: number; sessions: number }>();
  sessions.forEach((session) => {
    const entry = subjectMap.get(session.subject) ?? { seconds: 0, sessions: 0 };
    entry.seconds += session.durationSec;
    entry.sessions += 1;
    subjectMap.set(session.subject, entry);
  });
  const subjectDistribution: SubjectSlice[] = Array.from(subjectMap.entries())
    .map(([subject, entry], index) => ({
      subject,
      seconds: entry.seconds,
      sessions: entry.sessions,
      color:
        index < 5
          ? chartPalette[index % chartPalette.length]
          : getSubjectMeta(subject).color ?? colors.muted,
      share: totalFocusSec > 0 ? entry.seconds / totalFocusSec : 0,
    }))
    .sort((a, b) => b.seconds - a.seconds);

  // Re-map palette colors by rank for consistent legend colors
  const subjectColorMap = new Map<string, string>();
  subjectDistribution.forEach((slice, index) => {
    if (index < chartPalette.length) slice.color = chartPalette[index];
    subjectColorMap.set(slice.subject, slice.color);
  });

  const daily: DailyPoint[] = eachDayOfInterval({ start: dailyStart, end: todayStart }).map((day) => {
    const key = getDayKey(day);
    const entry = dayMap.get(key);
    const totalSec = entry?.seconds ?? 0;
    const subjects: DaySubjectEntry[] = entry
      ? Array.from(entry.bySubject.entries())
          .map(([subject, sub]) => ({
            subject,
            seconds: sub.seconds,
            sessions: sub.sessions,
            color: subjectColorMap.get(subject) ?? getSubjectMeta(subject).color ?? colors.muted,
            share: totalSec > 0 ? sub.seconds / totalSec : 0,
          }))
          .sort((a, b) => b.seconds - a.seconds)
      : [];
    return {
      key,
      label: format(day, 'EEE'),
      fullLabel: format(day, 'EEE d MMM'),
      seconds: totalSec,
      sessions: entry?.sessions ?? 0,
      isToday: isSameDay(day, todayStart),
      subjects,
    };
  });

  // Weekly activity: last 8 weeks including this week
  const thisWeekStart = startOfWeek(now, WEEK_OPTIONS);
  const weekly: WeeklyPoint[] = [];
  for (let i = 7; i >= 0; i -= 1) {
    const start = subWeeks(thisWeekStart, i);
    const end = subDays(start, -7);
    let seconds = 0;
    let count = 0;
    for (const session of sessions) {
      const endDate = new Date(session.endTime);
      if (endDate >= start && endDate < end) {
        seconds += session.durationSec;
        count += 1;
      }
    }
    weekly.push({
      key: format(start, 'yyyy-MM-dd'),
      label: i === 0 ? 'This wk' : format(start, 'd MMM'),
      rangeLabel: `${format(start, 'd MMM')} – ${format(subDays(end, 1), 'd MMM')}`,
      seconds,
      sessions: count,
      isCurrent: i === 0,
    });
  }

  return {
    totalFocusSec,
    totalSessions,
    avgDurationSec,
    todayFocusSec,
    weekFocusSec,
    monthFocusSec,
    currentStreak: current,
    longestStreak: longest,
    subjectDistribution,
    daily,
    weekly,
    recentSessions: sessions.slice(0, 6),
    activeDays: new Set(sessions.map((s) => getDayKey(new Date(s.endTime)))).size,
    longestSessionSec,
  };
}

export function sessionsInRange(
  sessions: StudySession[],
  start: Date,
  end: Date,
): StudySession[] {
  return sessions.filter((s) => {
    const d = new Date(s.endTime);
    return s.status === 'completed' && d >= start && d <= end;
  });
}

export function summarizeSessions(sessions: StudySession[]) {
  const totalSec = sessions.reduce((sum, s) => sum + s.durationSec, 0);
  const count = sessions.length;
  const avgSec = count > 0 ? totalSec / count : 0;
  const subjectTotals = new Map<string, number>();
  sessions.forEach((s) => subjectTotals.set(s.subject, (subjectTotals.get(s.subject) ?? 0) + s.durationSec));
  const topSubject =
    Array.from(subjectTotals.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { totalSec, count, avgSec, topSubject };
}

export function getDayRange(date: Date): { start: Date; end: Date } {
  const start = startOfDay(date);
  return { start, end: new Date(start.getTime() + 86_400_000 - 1) };
}

export function getWeekRange(date: Date): { start: Date; end: Date; label: string } {
  const start = startOfWeek(date, WEEK_OPTIONS);
  const end = new Date(start.getTime() + 7 * 86_400_000 - 1);
  return {
    start,
    end,
    label: `${format(start, 'd MMM')} – ${format(new Date(end.getTime()), 'd MMM')}`,
  };
}

export function getMonthRange(date: Date): { start: Date; end: Date; label: string } {
  const start = startOfMonth(date);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999);
  return { start, end, label: format(start, 'MMMM yyyy') };
}

export function shiftMonth(date: Date, amount: number): Date {
  return subMonths(startOfMonth(date), -amount);
}
