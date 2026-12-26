import { NavLink } from 'react-router-dom';
import { ChevronLeft, Moon, Sun, Video } from 'lucide-react';
import { Brand } from '../brand/Brand';
import { Avatar } from '../ui/Avatar';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore, getUnreadNotifications } from '../../store/useAppStore';
import { calculateFocusStats } from '../../lib/stats';
import { cn, formatCompactDuration } from '../../lib/utils';

type NavKey = 'home' | 'explore' | 'groups' | 'tasks' | 'record' | 'statistics' | 'notifications' | 'profile' | 'settings';

function NavIcon({ name, active, prominent }: { name: NavKey; active: boolean; prominent?: boolean }) {
  if (name === 'record') {
    return (
      <Video
        size={17}
        strokeWidth={2.2}
        fill={active ? 'currentColor' : 'none'}
        className="shrink-0"
        aria-hidden
      />
    );
  }

  if (name === 'home') {
    return active ? (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-current" aria-hidden>
        <path d="M12 2.1L2.5 9.6v11.1c0 .7.5 1.3 1.3 1.3H9v-6.5h6V22h5.2c.7 0 1.3-.6 1.3-1.3V9.6L12 2.1z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-none stroke-current" strokeWidth="1.9" strokeLinejoin="round" aria-hidden>
        <path d="M3 10.2L12 3l9 7.2V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.8z" />
      </svg>
    );
  }

  if (name === 'explore') {
    return active ? (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-current" aria-hidden>
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm3.47 6.53-2.12 5.3a.75.75 0 0 1-.42.42l-5.3 2.12a.5.5 0 0 1-.65-.65l2.12-5.3a.75.75 0 0 1 .42-.42l5.3-2.12a.5.5 0 0 1 .65.65z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-none stroke-current" strokeWidth="1.9" aria-hidden>
        <circle cx="12" cy="12" r="9.25" />
        <polygon points="15.9,8.1 13.7,13.7 8.1,15.9 10.3,10.3" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === 'groups') {
    return active ? (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-current" aria-hidden>
        <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-none stroke-current" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="3.6" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }

  if (name === 'tasks') {
    return active ? (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-current" aria-hidden>
        <path d="M5 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H5zm5.7 12.7a1 1 0 0 1-1.4 0l-2.5-2.5a1 1 0 1 1 1.4-1.4L10 13.58l5.8-5.8a1 1 0 1 1 1.4 1.42l-6.5 6.5z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-none stroke-current" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
        <path d="m8 12.2 2.7 2.7L16.2 9.4" />
      </svg>
    );
  }

  if (name === 'statistics') {
    return active ? (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-current" aria-hidden>
        <rect x="3" y="11" width="4.6" height="10" rx="1.2" />
        <rect x="9.7" y="3" width="4.6" height="18" rx="1.2" />
        <rect x="16.4" y="8" width="4.6" height="13" rx="1.2" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-none stroke-current" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3.5" y="11.5" width="4" height="9" rx="1" />
        <rect x="10" y="3.5" width="4" height="17" rx="1" />
        <rect x="16.5" y="8.5" width="4" height="12" rx="1" />
      </svg>
    );
  }

  if (name === 'notifications') {
    return active ? (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-current" aria-hidden>
        <path d="M12 2.2a6.5 6.5 0 0 0-6.5 6.5v4.1L3.7 15.8c-.4.7.1 1.7 1 1.7h14.6c.9 0 1.4-1 1-1.7l-1.8-3V8.7A6.5 6.5 0 0 0 12 2.2zm0 19.6a2.8 2.8 0 0 0 2.7-2.2H9.3A2.8 2.8 0 0 0 12 21.8z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-none stroke-current" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6.2 8.8a5.8 5.8 0 1 1 11.6 0v3.9l1.8 3.2c.3.5-.1 1.1-.7 1.1H5.1c-.6 0-1-.6-.7-1.1l1.8-3.2V8.8z" />
        <path d="M9.7 19.3a2.4 2.4 0 0 0 4.6 0" />
      </svg>
    );
  }

  if (name === 'profile') {
    return active ? (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-current" aria-hidden>
        <circle cx="12" cy="7.5" r="4.3" />
        <path d="M4.2 20.5c0-4 3.5-6.8 7.8-6.8s7.8 2.8 7.8 6.8c0 .8-.6 1.5-1.5 1.5H5.7c-.9 0-1.5-.7-1.5-1.5z" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-none stroke-current" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="7.8" r="3.9" />
        <path d="M4.8 20.2c.4-3.7 3.4-6 7.2-6s6.8 2.3 7.2 6" />
      </svg>
    );
  }

  // settings
  return active ? (
    <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] shrink-0 fill-current" aria-hidden>
      <path d="M12 2.2c.6 0 1.2.1 1.7.2l.5 2.1c.5.1 1 .3 1.4.6l1.9-1.1c.9.7 1.7 1.5 2.4 2.4l-1.1 1.9c.3.4.5.9.6 1.4l2.1.5c.2 1.1.2 2.3 0 3.4l-2.1.5c-.1.5-.3 1-.6 1.4l1.1 1.9c-.7.9-1.5 1.7-2.4 2.4l-1.9-1.1c-.4.3-.9.5-1.4.6l-.5 2.1c-1.1.2-2.3.2-3.4 0l-.5-2.1c-.5-.1-1-.3-1.4-.6l-1.9 1.1c-.9-.7-1.7-1.5-2.4-2.4l1.1-1.9c-.3-.4-.5-.9-.6-1.4l-2.1-.5a9.8 9.8 0 0 1 0-3.4l2.1-.5c.1-.5.3-1 .6-1.4L4.1 6.4C4.8 5.5 5.6 4.7 6.5 4l1.9 1.1c.4-.3.9-.5 1.4-.6l.5-2.1c.5-.1 1.1-.2 1.7-.2zm0 6.8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
    </svg>
  ) : (
    <svg
      viewBox="0 0 24 24"
      className={cn('h-[19px] w-[19px] shrink-0 fill-none stroke-current', !prominent && '')}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

const NAV_ITEMS: Array<{ to: string; key: NavKey; label: string; end?: boolean; badge?: 'notifications'; soon?: boolean }> = [
  { to: '/', key: 'home', label: 'Home', end: true },
  { to: '/explore', key: 'explore', label: 'Explore' },
  { to: '/groups', key: 'groups', label: 'Groups' },
  { to: '/tasks', key: 'tasks', label: 'Tasks', soon: true },
  { to: '/statistics', key: 'statistics', label: 'Statistics' },
  { to: '/notifications', key: 'notifications', label: 'Notifications', badge: 'notifications' },
  { to: '/profile', key: 'profile', label: 'Profile' },
  { to: '/settings', key: 'settings', label: 'Settings' },
];

const EASE = 'duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  stretchOnFeed?: boolean;
}

export function Sidebar({ collapsed, onToggleCollapse, stretchOnFeed = false }: SidebarProps) {
  const { isDark, toggle: toggleTheme } = useTheme();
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
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-[rgb(var(--tl-sidebar))] transition-[width,background-color] lg:flex',
        EASE,
        collapsed
          ? 'w-[74px]'
          : stretchOnFeed
            ? 'w-[308px] xl:w-[max(308px,calc((100vw-1028px)/2))]'
            : 'w-[308px]',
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

      {/* Inner rail column pinned neatly toward the timeline edge when stretched */}
      <div
        className={cn(
          'flex h-full w-full flex-col',
          !collapsed && stretchOnFeed && 'xl:ml-auto xl:w-[308px]',
        )}
      >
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
          className={cn(
            'flex flex-1 flex-col px-3.5 pb-4',
            collapsed ? 'overflow-visible' : 'overflow-y-auto overflow-x-hidden',
          )}
        >
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.to} className="relative">
                <NavLink
                  to={item.to}
                  end={item.end}
                  aria-label={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex h-[42px] items-center rounded-[11px] pl-3.5 pr-3.5 text-[14px] tracking-[-0.015em] transition-[background-color,color,box-shadow,transform,gap] duration-150 active:scale-[0.98]',
                      collapsed ? 'gap-0' : 'gap-3.5',
                      isActive
                        ? 'font-extrabold text-ink hover:bg-surface/65'
                        : 'font-medium text-ink-soft hover:bg-surface/65 hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={cn(
                          'relative flex shrink-0 items-center justify-center',
                          isActive ? 'text-ink' : 'text-ink-soft group-hover:text-ink',
                        )}
                      >
                        <NavIcon name={item.key} active={isActive} />
                        {item.badge === 'notifications' && unread > 0 && collapsed && (
                          <span
                            aria-hidden
                            className="absolute -right-[3px] -top-[3px] h-[8px] w-[8px] rounded-full border-[1.5px] border-[rgb(var(--tl-sidebar))] bg-clay animate-scale-in"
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

                      {item.soon && (
                        <span
                          className={cn(
                            'inline-flex shrink-0 items-center overflow-hidden rounded-full border border-line bg-surface-2/80 font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.06em] text-muted transition-[max-width,opacity,padding]',
                            EASE,
                            collapsed
                              ? 'max-w-0 border-transparent px-0 py-0 opacity-0 pointer-events-none'
                              : 'max-w-[52px] px-1.5 py-[3px] opacity-100',
                          )}
                        >
                          Soon
                        </span>
                      )}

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
                          {item.soon ? ' (Soon)' : ''}
                          {item.badge === 'notifications' && unread > 0 ? ` (${unread > 9 ? '9+' : unread})` : ''}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Dedicated Record CTA pushed down with generous gap above bottom stats */}
          <div className="mt-auto pt-8">
            <NavLink
              to="/studio"
              aria-label={collapsed ? 'Record' : undefined}
              className={({ isActive }) =>
                cn(
                  'group relative flex h-[46px] items-center overflow-hidden rounded-[14px] border border-white/25 pl-3.5 pr-3.5 text-[14px] tracking-[-0.015em] text-white backdrop-blur-xl backdrop-saturate-150 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]',
                  collapsed ? 'gap-0' : 'gap-3',
                  isActive
                    ? 'bg-gradient-to-b from-[#C80E33] via-[#9E0726] to-[#670217] font-bold shadow-[inset_0_1px_0_rgba(255,228,232,0.45),inset_0_-10px_16px_-8px_rgba(255,56,92,0.38),0_12px_28px_-8px_rgba(165,8,40,0.72),0_4px_10px_-4px_rgba(103,2,23,0.45)]'
                    : 'bg-gradient-to-b from-[#E5163B]/[0.92] via-[#BC0A2D]/[0.92] to-[#73031B]/[0.96] font-semibold shadow-[inset_0_1px_0_rgba(255,232,236,0.5),inset_0_-10px_16px_-8px_rgba(255,64,100,0.42),0_10px_24px_-7px_rgba(190,10,45,0.65),0_4px_10px_-4px_rgba(115,3,27,0.4)] hover:from-[#F01E44]/[0.96] hover:via-[#CC0D33]/[0.94] hover:to-[#690218]/[0.98] hover:shadow-[inset_0_1px_0_rgba(255,240,242,0.6),inset_0_-10px_18px_-7px_rgba(255,78,112,0.5),0_14px_32px_-7px_rgba(204,13,51,0.78),0_5px_12px_-4px_rgba(115,3,27,0.48)]',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {/* Thin crimson-glass top specular edge */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-[1px] top-0 h-[40%] rounded-t-[13px] bg-gradient-to-b from-white/20 via-white/5 to-transparent"
                  />
                  {/* Bottom internal ruby refraction */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-[#FF3B61]/25 to-transparent"
                  />
                  {/* Hover gloss sweep */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-500 ease-out group-hover:translate-x-full"
                  />
                  <span className="relative flex shrink-0 items-center justify-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
                    <NavIcon name="record" active={isActive} prominent />
                  </span>
                  <span
                    className={cn(
                      'relative flex-1 overflow-hidden whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-[max-width,opacity,transform]',
                      EASE,
                      collapsed
                        ? 'max-w-0 -translate-x-2 opacity-0 pointer-events-none'
                        : 'max-w-[160px] translate-x-0 opacity-100',
                    )}
                  >
                    Record
                  </span>
                  {collapsed && (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-[60] -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-ink px-2.5 py-1.5 text-[12px] font-semibold leading-none text-surface opacity-0 shadow-[0_8px_22px_-6px_rgba(24,20,18,0.45)] transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                    >
                      Record
                    </span>
                  )}
                </>
              )}
            </NavLink>
          </div>
        </nav>

        {/* Bottom compact streak stat + profile */}
        <div className="border-t border-line px-3.5 pb-4 pt-2.5">
          {currentUser && stats && (
            <div
              className={cn(
                'grid overflow-hidden transition-[grid-template-rows,opacity,margin]',
                EASE,
                collapsed ? 'mb-0 grid-rows-[0fr] opacity-0 pointer-events-none' : 'mb-1.5 grid-rows-[1fr] opacity-100',
              )}
              aria-hidden={collapsed || undefined}
            >
              <div className="min-h-0">
                <NavLink
                  to="/statistics"
                  tabIndex={collapsed ? -1 : undefined}
                  className={cn(
                    'group block rounded-[10px] px-3.5 py-1.5 transition-[background-color,transform] hover:bg-surface/75',
                    EASE,
                    collapsed ? 'scale-95' : 'scale-100',
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="whitespace-nowrap font-display text-[14.5px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums">
                        {formatCompactDuration(stats.todayFocusSec)}
                      </span>
                      <span className="text-[10px] font-medium leading-none text-muted">today</span>
                    </div>
                    {stats.currentStreak > 0 && (
                      <span className="whitespace-nowrap text-[10.5px] font-semibold leading-none text-clay tabular-nums">
                        {stats.currentStreak}d streak
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex h-[10px] items-end gap-[3px]" aria-hidden>
                    {last7.map((day) => {
                      const pct = day.seconds > 0 ? Math.max(25, Math.round((day.seconds / maxDaySec) * 100)) : 18;
                      return (
                        <span
                          key={day.key}
                          className={cn(
                            'flex-1 rounded-[1.5px] transition-colors',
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
                </NavLink>
              </div>
            </div>
          )}

          {currentUser && (
            <div className={cn('flex items-center', collapsed ? 'flex-col gap-1.5' : 'gap-1')}>
              <NavLink
                to="/profile"
                aria-label={collapsed ? currentUser.displayName : undefined}
                className={cn(
                  'group relative flex min-w-0 flex-1 items-center rounded-[11px] py-2 transition-[background-color,padding,gap] hover:bg-surface/75',
                  EASE,
                  collapsed ? 'w-full justify-center gap-0 px-[4.5px]' : 'gap-3 px-3.5',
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
                    className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-[60] -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-ink px-2.5 py-1.5 text-[12px] font-semibold leading-none text-surface opacity-0 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.5)] transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                  >
                    {currentUser.displayName}
                  </span>
                )}
              </NavLink>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                title={isDark ? 'Light mode' : 'Dark mode'}
                className="group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-transparent text-ink-soft transition-colors hover:border-line hover:bg-surface hover:text-ink"
              >
                {isDark ? <Sun size={17} strokeWidth={1.9} aria-hidden /> : <Moon size={17} strokeWidth={1.9} aria-hidden />}
                {collapsed && (
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-[60] -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-ink px-2.5 py-1.5 text-[12px] font-semibold leading-none text-surface opacity-0 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.5)] transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                  >
                    {isDark ? 'Light mode' : 'Dark mode'}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
