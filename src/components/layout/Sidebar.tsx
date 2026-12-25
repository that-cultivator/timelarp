import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Compass,
  Home,
  Settings,
  UserRound,
  Video,
} from 'lucide-react';
import { Brand } from '../brand/Brand';
import { Avatar } from '../ui/Avatar';
import { useAppStore, getUnreadNotifications } from '../../store/useAppStore';
import { calculateFocusStats } from '../../lib/stats';
import { cn, formatCompactDuration } from '../../lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/studio', label: 'Record', icon: Video, prominent: true },
  { to: '/statistics', label: 'Statistics', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' as const },
  { to: '/profile', label: 'Profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const currentUser = useAppStore((s) => s.users.find((u) => u.id === s.currentUserId));
  const unread = useAppStore((s) => getUnreadNotifications(s.notifications, s.currentUserId));
  const sessions = useAppStore((s) => s.sessions);
  const stats = currentUser ? calculateFocusStats(sessions, currentUser.id) : null;
  const last7 = stats ? stats.daily.slice(-7) : [];
  const maxDaySec = Math.max(1, ...last7.map((d) => d.seconds));

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[256px] flex-col border-r border-line bg-[#FBF2EE] lg:flex">
      <div className="px-7 pb-6 pt-7">
        <Brand to="/" size="md" />
      </div>

      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3.5">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center gap-3 rounded-[11px] px-3.5 py-2.5 text-[13.5px] font-semibold tracking-[-0.01em] transition-all duration-150 active:scale-[0.98]',
                      item.prominent
                        ? isActive
                          ? 'bg-clay-dark text-surface shadow-vermilion'
                          : 'bg-clay text-surface shadow-vermilion hover:bg-clay-dark'
                        : isActive
                          ? 'bg-ink text-surface'
                          : 'text-ink-soft hover:bg-surface/80 hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={17}
                        strokeWidth={item.prominent ? 2.3 : isActive ? 2.3 : 1.9}
                        className={cn('shrink-0', !item.prominent && !isActive && 'text-muted group-hover:text-ink')}
                        aria-hidden
                      />
                      <span className="flex-1">{item.label}</span>
                      {item.badge === 'notifications' && unread > 0 && (
                        <span
                          className={cn(
                            'inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-full px-1.5 font-mono text-[9.5px] font-bold leading-none',
                            isActive ? 'bg-clay text-surface' : 'bg-clay text-surface',
                          )}
                          aria-label={`${unread} unread notifications`}
                        >
                          {unread > 9 ? '9+' : unread}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-line px-3.5 pb-5 pt-3.5">
        {currentUser && stats && (
          <NavLink
            to="/statistics"
            className="group mb-2 block rounded-[11px] px-3.5 py-2.5 transition-colors hover:bg-surface/75"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-[20px] font-bold leading-none tracking-[-0.035em] text-ink tabular-nums">
                {formatCompactDuration(stats.todayFocusSec)}
              </span>
              {stats.currentStreak > 0 && (
                <span className="text-[11px] font-semibold leading-none text-clay tabular-nums">
                  {stats.currentStreak}d streak
                </span>
              )}
            </div>

            <div className="mt-2.5 flex h-[18px] items-end gap-[5px]" aria-hidden>
              {last7.map((day) => {
                const pct = day.seconds > 0 ? Math.max(22, Math.round((day.seconds / maxDaySec) * 100)) : 14;
                return (
                  <span
                    key={day.key}
                    className={cn(
                      'flex-1 rounded-[2px] transition-colors',
                      day.isToday
                        ? 'bg-clay'
                        : day.seconds > 0
                          ? 'bg-ink/20 group-hover:bg-ink/30'
                          : 'bg-ink/[0.08]',
                    )}
                    style={{ height: `${pct}%` }}
                  />
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] font-medium leading-none text-muted tabular-nums">
              <span>Today</span>
              <span>{stats.totalSessions} sessions</span>
            </div>
          </NavLink>
        )}
        {currentUser && (
          <NavLink
            to="/profile"
            className="flex items-center gap-3 rounded-[11px] px-3.5 py-2 transition-colors hover:bg-surface/75"
          >
            <Avatar src={currentUser.avatar} config={currentUser.avatarConfig} name={currentUser.displayName} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold leading-tight text-ink">
                {currentUser.displayName}
              </span>
              <span className="mt-0.5 block truncate font-mono text-[10px] font-medium text-muted">
                @{currentUser.username}
              </span>
            </span>
          </NavLink>
        )}
      </div>
    </aside>
  );
}
