import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ChevronLeft,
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

const EASE = 'duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const currentUser = useAppStore((s) => s.users.find((u) => u.id === s.currentUserId));
  const unread = useAppStore((s) => getUnreadNotifications(s.notifications, s.currentUserId));
  const sessions = useAppStore((s) => s.sessions);
  const stats = currentUser ? calculateFocusStats(sessions, currentUser.id) : null;
  const last7 = stats ? stats.daily.slice(-7) : [];
  const maxDaySec = Math.max(1, ...last7.map((d) => d.seconds));

  return (
    <aside
      data-collapsed={collapsed ? 'true' : 'false'}
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-[#FBF2EE] transition-[width] lg:flex',
        EASE,
        collapsed ? 'w-[74px]' : 'w-[256px]',
      )}
    >
      {/* Floating collapse / expand toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
        title={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
        className="group/toggle absolute -right-[13px] top-[31px] z-50 flex h-[26px] w-[26px] items-center justify-center rounded-full border border-line bg-surface text-ink-soft shadow-[0_2px_8px_rgba(24,20,18,0.09)] transition-all duration-200 hover:scale-110 hover:border-clay/45 hover:text-clay hover:shadow-[0_4px_14px_rgba(181,29,4,0.22)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay active:scale-95"
      >
        <ChevronLeft
          size={14}
          strokeWidth={2.4}
          aria-hidden
          className={cn(
            'transition-transform',
            EASE,
            collapsed ? 'rotate-180 translate-x-[0.5px]' : 'rotate-0 -translate-x-[0.5px]',
          )}
        />
      </button>

      {/* Brand */}
      <div
        className={cn(
          'flex items-center pb-6 pt-7 transition-[padding]',
          EASE,
          collapsed ? 'pl-[21px] pr-2' : 'pl-7 pr-6',
        )}
      >
        <Brand to="/" size="md" collapsed={collapsed} />
      </div>

      {/* Primary navigation */}
      <nav
        aria-label="Primary"
        className={cn('flex-1 px-3.5', collapsed ? 'overflow-visible' : 'overflow-y-auto overflow-x-hidden')}
      >
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to} className="relative">
                <NavLink
                  to={item.to}
                  end={item.end}
                  aria-label={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex h-[41px] items-center rounded-[11px] pl-3.5 pr-3.5 text-[13.5px] font-semibold tracking-[-0.01em] transition-[background-color,color,box-shadow,transform,gap] duration-150 active:scale-[0.98]',
                      collapsed ? 'gap-0' : 'gap-3',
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
                      <span className="relative flex shrink-0 items-center justify-center">
                        <Icon
                          size={17}
                          strokeWidth={item.prominent ? 2.3 : isActive ? 2.3 : 1.9}
                          className={cn('shrink-0', !item.prominent && !isActive && 'text-muted group-hover:text-ink')}
                          aria-hidden
                        />
                        {item.badge === 'notifications' && unread > 0 && collapsed && (
                          <span
                            aria-hidden
                            className="absolute -right-[3px] -top-[3px] h-[8px] w-[8px] rounded-full border-[1.5px] border-[#FBF2EE] bg-clay animate-scale-in"
                          />
                        )}
                      </span>

                      <span
                        className={cn(
                          'flex-1 overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform]',
                          EASE,
                          collapsed
                            ? 'max-w-0 -translate-x-2 opacity-0 pointer-events-none'
                            : 'max-w-[160px] translate-x-0 opacity-100',
                        )}
                      >
                        {item.label}
                      </span>

                      {item.badge === 'notifications' && unread > 0 && (
                        <span
                          className={cn(
                            'inline-flex h-[19px] min-w-[19px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-clay font-mono text-[9.5px] font-bold leading-none text-surface transition-[max-width,opacity,transform,padding]',
                            EASE,
                            collapsed
                              ? 'max-w-0 scale-75 px-0 opacity-0 pointer-events-none'
                              : 'max-w-[40px] scale-100 px-1.5 opacity-100',
                          )}
                          aria-label={`${unread} unread notifications`}
                        >
                          {unread > 9 ? '9+' : unread}
                        </span>
                      )}

                      {/* Floating tooltip when collapsed */}
                      {collapsed && (
                        <span
                          role="tooltip"
                          className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-[60] -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-ink px-2.5 py-1.5 text-[12px] font-semibold leading-none text-surface opacity-0 shadow-[0_8px_22px_-6px_rgba(24,20,18,0.45)] transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                        >
                          {item.label}
                          {item.badge === 'notifications' && unread > 0 ? ` (${unread > 9 ? '9+' : unread})` : ''}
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

      {/* Bottom focus summary + profile */}
      <div className="border-t border-line px-3.5 pb-5 pt-3.5">
        {currentUser && stats && (
          <div
            className={cn(
              'grid transition-[grid-template-rows,opacity,margin] overflow-hidden',
              EASE,
              collapsed ? 'mb-0 grid-rows-[0fr] opacity-0 pointer-events-none' : 'mb-2 grid-rows-[1fr] opacity-100',
            )}
            aria-hidden={collapsed || undefined}
          >
            <div className="min-h-0">
              <NavLink
                to="/statistics"
                tabIndex={collapsed ? -1 : undefined}
                className={cn(
                  'group block rounded-[11px] px-3.5 py-2.5 transition-[background-color,transform] hover:bg-surface/75',
                  EASE,
                  collapsed ? 'scale-95' : 'scale-100',
                )}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="whitespace-nowrap font-display text-[20px] font-bold leading-none tracking-[-0.035em] text-ink tabular-nums">
                    {formatCompactDuration(stats.todayFocusSec)}
                  </span>
                  {stats.currentStreak > 0 && (
                    <span className="whitespace-nowrap text-[11px] font-semibold leading-none text-clay tabular-nums">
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

                <div className="mt-2 flex items-center justify-between whitespace-nowrap text-[11px] font-medium leading-none text-muted tabular-nums">
                  <span>Today</span>
                  <span>{stats.totalSessions} sessions</span>
                </div>
              </NavLink>
            </div>
          </div>
        )}

        {currentUser && (
          <NavLink
            to="/profile"
            aria-label={collapsed ? currentUser.displayName : undefined}
            className={cn(
              'group relative flex items-center rounded-[11px] py-2 transition-[background-color,padding,gap] hover:bg-surface/75',
              EASE,
              collapsed ? 'gap-0 px-[4.5px]' : 'gap-3 px-3.5',
            )}
          >
            <Avatar src={currentUser.avatar} config={currentUser.avatarConfig} name={currentUser.displayName} size={36} />
            <span
              className={cn(
                'min-w-0 flex-1 overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform]',
                EASE,
                collapsed
                  ? 'max-w-0 -translate-x-2 opacity-0 pointer-events-none'
                  : 'max-w-[160px] translate-x-0 opacity-100',
              )}
            >
              <span className="block truncate text-[13px] font-bold leading-tight text-ink">
                {currentUser.displayName}
              </span>
              <span className="mt-0.5 block truncate font-mono text-[10px] font-medium text-muted">
                @{currentUser.username}
              </span>
            </span>

            {collapsed && (
              <span
                role="tooltip"
                className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-[60] -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-ink px-2.5 py-1.5 text-[12px] font-semibold leading-none text-surface opacity-0 shadow-[0_8px_22px_-6px_rgba(24,20,18,0.45)] transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
              >
                {currentUser.displayName}
              </span>
            )}
          </NavLink>
        )}
      </div>
    </aside>
  );
}
