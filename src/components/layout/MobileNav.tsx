import { NavLink } from 'react-router-dom';
import { BarChart3, Compass, Home, UserRound, Video } from 'lucide-react';
import { cn } from '../../lib/utils';

const ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/studio', label: 'Record', icon: Video, center: true },
  { to: '/statistics', label: 'Stats', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

export function MobileNav() {
  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-safe lg:hidden"
    >
      <ul className="mx-auto grid h-[62px] max-w-lg grid-cols-5 items-stretch px-2">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to} className="flex">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'relative flex flex-1 flex-col items-center justify-center gap-1 rounded-[10px] text-[10px] font-semibold leading-none transition-colors',
                    item.center
                      ? 'text-ink'
                      : isActive
                        ? 'text-ink'
                        : 'text-muted hover:text-ink',
                  )
                }
              >
                {({ isActive }) =>
                  item.center ? (
                    <>
                      <span
                        className={cn(
                          '-mt-6 flex h-[48px] w-[52px] items-center justify-center rounded-[16px] border-[3px] border-surface text-surface shadow-[0_10px_22px_-8px_rgba(224,90,56,0.75)] transition-colors',
                          isActive ? 'bg-ink' : 'bg-clay',
                        )}
                      >
                        <Icon size={21} strokeWidth={2.3} />
                      </span>
                      <span className={cn('mt-0.5 text-[10px] font-bold', isActive ? 'text-ink' : 'text-ink-soft')}>
                        {item.label}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="relative flex h-7 w-10 items-center justify-center">
                        {isActive && <span className="absolute inset-x-1.5 inset-y-0.5 rounded-full bg-ink" aria-hidden />}
                        <Icon
                          size={19}
                          strokeWidth={isActive ? 2.2 : 1.85}
                          className={cn('relative', isActive ? 'text-surface' : 'text-current')}
                        />
                      </span>
                      <span className={isActive ? 'font-bold text-ink' : ''}>{item.label}</span>
                    </>
                  )
                }
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
