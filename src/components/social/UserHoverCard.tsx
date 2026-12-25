import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { calculateFocusStats } from '../../lib/stats';
import { Avatar } from '../ui/Avatar';
import { FollowButton } from './FollowButton';

interface UserHoverCardProps {
  userId: string;
  children: ReactNode;
  className?: string;
}

interface CardCoords {
  top: number;
  left: number;
  placeAbove: boolean;
}

const CARD_WIDTH = 296;
const OPEN_DELAY_MS = 220;
const CLOSE_DELAY_MS = 170;

export function UserHoverCard({ userId, children, className }: UserHoverCardProps) {
  const user = useAppStore((s) => s.users.find((u) => u.id === userId));
  const currentUserId = useAppStore((s) => s.currentUserId);
  const follows = useAppStore((s) => s.follows);
  const sessions = useAppStore((s) => s.sessions);

  const triggerRef = useRef<HTMLSpanElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);

  const [open, setOpen] = useState(false);
  const [holdOpen, setHoldOpen] = useState(false);
  const [coords, setCoords] = useState<CardCoords>({ top: 0, left: 0, placeAbove: false });

  const clearTimers = () => {
    if (openTimer.current !== null) {
      window.clearTimeout(openTimer.current);
      openTimer.current = null;
    }
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const measure = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estimatedHeight = 235;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const rawLeft = rect.left;
    const left = Math.max(12, Math.min(rawLeft, window.innerWidth - CARD_WIDTH - 12));
    const top = placeAbove ? rect.top - 8 : rect.bottom + 8;
    setCoords({ top, left, placeAbove });
  }, []);

  const scheduleOpen = () => {
    clearTimers();
    openTimer.current = window.setTimeout(() => {
      measure();
      setOpen(true);
    }, OPEN_DELAY_MS);
  };

  const scheduleClose = () => {
    clearTimers();
    if (holdOpen) return;
    closeTimer.current = window.setTimeout(() => {
      setOpen(false);
    }, CLOSE_DELAY_MS);
  };

  useEffect(() => {
    if (!open || holdOpen) return;
    const handleScroll = () => setOpen(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, holdOpen]);

  useEffect(() => () => clearTimers(), []);

  if (!user) return <>{children}</>;

  const isOwn = user.id === currentUserId;
  const followers = user.communityFollowers + follows.filter((f) => f.followingId === user.id).length;
  const stats = open ? calculateFocusStats(sessions, user.id) : null;

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={scheduleOpen}
        onMouseLeave={scheduleClose}
        className={className ?? 'inline-flex min-w-0 items-center'}
      >
        {children}
      </span>

      {open &&
        createPortal(
          <div
            onMouseEnter={() => {
              clearTimers();
            }}
            onMouseLeave={scheduleClose}
            onClick={(event) => event.stopPropagation()}
            style={{
              top: coords.top,
              left: coords.left,
              width: CARD_WIDTH,
              transform: coords.placeAbove ? 'translateY(-100%)' : undefined,
            }}
            className={
              holdOpen
                ? 'pointer-events-none fixed z-[90] opacity-0'
                : 'fixed z-[90] rounded-[16px] border border-line bg-surface p-4 text-left shadow-pop animate-pop'
            }
            role="region"
            aria-label={`${user.displayName} profile preview`}
          >
            <div className="flex items-start justify-between gap-3">
              <Link
                to={`/profile/${user.id}`}
                onClick={() => setOpen(false)}
                className="shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay"
              >
                <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={58} />
              </Link>
              {!isOwn && (
                <FollowButton
                  userId={user.id}
                  size="sm"
                  stopPropagation
                  onConfirmOpenChange={(isOpen) => {
                    setHoldOpen(isOpen);
                    if (!isOpen) setOpen(false);
                  }}
                />
              )}
            </div>

            <div className="mt-3 min-w-0">
              <Link
                to={`/profile/${user.id}`}
                onClick={() => setOpen(false)}
                className="block truncate text-[15.5px] font-bold leading-tight tracking-[-0.015em] text-ink hover:underline hover:underline-offset-2"
              >
                {user.displayName}
              </Link>
              <p className="mt-0.5 truncate text-[13px] leading-snug text-muted">@{user.username}</p>
            </div>

            {user.bio && (
              <p className="mt-2.5 line-clamp-3 text-pretty text-[13px] leading-snug text-ink-soft">
                {user.bio}
              </p>
            )}

            {user.school && (
              <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
                <GraduationCap size={13} className="shrink-0" aria-hidden />
                <span className="truncate">{user.school.split(' · ')[0]}</span>
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] leading-none">
              <span>
                <strong className="font-bold text-ink tabular-nums">{followers.toLocaleString()}</strong>{' '}
                <span className="text-muted">Followers</span>
              </span>
              {stats && (
                <>
                  <span>
                    <strong className="font-bold text-ink tabular-nums">{stats.totalSessions}</strong>{' '}
                    <span className="text-muted">Sessions</span>
                  </span>
                  {stats.currentStreak > 0 && (
                    <span>
                      <strong className="font-bold text-clay tabular-nums">{stats.currentStreak}d</strong>{' '}
                      <span className="text-muted">Streak</span>
                    </span>
                  )}
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
