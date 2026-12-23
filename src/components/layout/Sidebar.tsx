import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Compass,
  Home,
  Settings,
  UserRound,
  Video,
  Flame,
} from 'lucide-react';
import { Brand } from '../brand/Brand';
import { Avatar } from '../ui/Avatar';
import { branding } from '../../config/branding';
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

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[256px] flex-col border-r border-line bg-[#F1ECE2] lg:flex">
      <div className="px-6 pb-6 pt-7">
        <Brand to="/" size="md" />
        <p className="mt-4 font-mono text-[9px] font-medium uppercase leading-[1.7] tracking-[0.19em] text-muted">
          Study in public.
          <br />
          Show your work.
        </p>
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
                      'group relative flex items-center gap-3 rounded-[11px] px-3.5 py-2.5 text-[13.5px] font-semibold tracking-[-0.01em] transition-all duration-150',
                      item.prominent
                        ? isActive
                          ? 'bg-clay-dark text-surface shadow-[0_8px_20px_-10px_rgba(196,72,41,0.75)]'
                          : 'bg-clay text-surface shadow-[0_8px_22px_-12px_rgba(224,90,56,0.8)] hover:bg-clay-dark'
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

      <div className="px-4 pb-5 pt-4">
        {currentUser && stats && (
          <div className="mb-3 rounded-[13px] border border-line bg-surface/70 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="eyebrow text-[9px]">Today’s focus</span>
              <Flame size={13} className="text-clay" aria-hidden />
            </div>
            <p className="mt-1.5 text-[19px] font-bold leading-none tracking-[-0.03em] text-ink">
              {formatCompactDuration(stats.todayFocusSec)}
            </p>
            <p className="mt-1.5 text-[11px] font-medium text-muted">
              {stats.currentStreak > 0 ? `${stats.currentStreak}-day streak · ` : ''}
              {stats.totalSessions} sessions logged
            </p>
          </div>
        )}
        {currentUser && (
          <NavLink
            to="/profile"
            className="flex items-center gap-3 rounded-[12px] px-2 py-2 transition-colors hover:bg-surface/80"
          >
            <Avatar src={currentUser.avatar} name={currentUser.displayName} size={36} />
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
        <p className="mt-3 px-2 font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted/80">
          {branding.name} · Local prototype
        </p>
      </div>
    </aside>
  );
}
