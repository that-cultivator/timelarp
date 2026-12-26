import { NavLink } from 'react-router-dom';
import { Bell, MessageSquare, Moon, Settings, Sun } from 'lucide-react';
import { Brand } from '../brand/Brand';
import { useTheme } from '../../hooks/useTheme';
import { getUnreadNotifications, useAppStore } from '../../store/useAppStore';
import { cn } from '../../lib/utils';

export function MobileTopBar() {
  const { isDark, toggle: toggleTheme } = useTheme();
  const unread = useAppStore((s) => getUnreadNotifications(s.notifications, s.currentUserId));
  return (
    <header className="sticky top-0 z-30 flex h-[56px] items-center justify-between border-b border-line bg-paper px-4 lg:hidden">
      <Brand to="/" size="sm" />
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex h-10 w-10 items-center justify-center rounded-control text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
        >
          {isDark ? <Sun size={19} strokeWidth={1.9} /> : <Moon size={19} strokeWidth={1.9} />}
        </button>
        <NavLink
          to="/groups"
          aria-label="Groups"
          className={({ isActive }) =>
            cn(
              'flex h-10 w-10 items-center justify-center rounded-control transition-colors',
              isActive ? 'bg-ink text-surface' : 'text-ink-soft hover:bg-surface-2 hover:text-ink',
            )
          }
        >
          <MessageSquare size={19} strokeWidth={1.9} />
        </NavLink>
        <NavLink
          to="/notifications"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
          className={({ isActive }) =>
            cn(
              'relative flex h-10 w-10 items-center justify-center rounded-control transition-colors',
              isActive ? 'bg-ink text-surface' : 'text-ink-soft hover:bg-surface-2 hover:text-ink',
            )
          }
        >
          <Bell size={19} strokeWidth={1.9} />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full border-2 border-paper bg-clay px-0.5 font-mono text-[8px] font-bold leading-none text-surface">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </NavLink>
        <NavLink
          to="/settings"
          aria-label="Settings"
          className={({ isActive }) =>
            cn(
              'flex h-10 w-10 items-center justify-center rounded-control transition-colors',
              isActive ? 'bg-ink text-surface' : 'text-ink-soft hover:bg-surface-2 hover:text-ink',
            )
          }
        >
          <Settings size={19} strokeWidth={1.9} />
        </NavLink>
      </div>
    </header>
  );
}
