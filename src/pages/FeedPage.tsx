import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, BarChart3, Flame, Plus, Users, Video } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { GreetingPixelArt } from '../components/ui/GreetingPixelArt';
import { LiquidGlass } from '../components/ui/LiquidGlass';
import { getSubjectBannerVariant, PixelBanner } from '../components/ui/PixelBanner';
import { buttonStyles } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { PostCard } from '../components/social/PostCard';
import { PostComposer } from '../components/social/PostComposer';
import { FollowButton } from '../components/social/FollowButton';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import { calculateFocusStats } from '../lib/stats';
import { getSubjectMeta } from '../constants';
import { cn, formatCompactDuration } from '../lib/utils';

type FeedTab = 'for-you' | 'following';

function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function FeedPage() {
  usePageTitle('Home');
  const [tab, setTab] = useState<FeedTab>('for-you');
  const [composerOpen, setComposerOpen] = useState(false);
  const railRef = useRef<HTMLElement>(null);
  const railContentRef = useRef<HTMLDivElement>(null);
  const [railOffset, setRailOffset] = useState(0);

  // Smoothly scroll/center the right rail as soon as the timeline scrolls past the top;
  // glide back to top-aligned only when returning to the top of the timeline.
  useEffect(() => {
    const updatePosition = () => {
      const scrolled = window.scrollY > 12;
      const aside = railRef.current;
      const content = railContentRef.current;
      if (!aside || !content) return;

      if (!scrolled) {
        setRailOffset(0);
        if (aside.scrollTop > 0) {
          aside.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      const contentH = content.getBoundingClientRect().height;
      const availH = window.innerHeight - 40; // py-5 top + bottom
      if (availH > contentH) {
        // Fits in viewport: smoothly center vertically
        const next = Math.round((availH - contentH) / 2);
        setRailOffset((prev) => (prev === next ? prev : next));
      } else {
        // Taller than viewport: smoothly scroll rail down to center/reveal bottom cards
        setRailOffset(0);
        const targetScroll = Math.round((aside.scrollHeight - aside.clientHeight) * 0.55);
        if (Math.abs(aside.scrollTop - targetScroll) > 6) {
          aside.scrollTo({ top: targetScroll, behavior: 'smooth' });
        }
      }
    };
    updatePosition();
    window.addEventListener('scroll', updatePosition, { passive: true });
    window.addEventListener('resize', updatePosition, { passive: true });
    const ro =
      typeof ResizeObserver !== 'undefined' && railContentRef.current
        ? new ResizeObserver(updatePosition)
        : null;
    if (ro && railContentRef.current) ro.observe(railContentRef.current);
    return () => {
      window.removeEventListener('scroll', updatePosition);
      window.removeEventListener('resize', updatePosition);
      ro?.disconnect();
    };
  }, []);

  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const posts = useAppStore((s) => s.posts);
  const follows = useAppStore((s) => s.follows);
  const sessions = useAppStore((s) => s.sessions);

  const currentUser = users.find((u) => u.id === currentUserId);
  const now = useMemo(() => new Date(), []);

  const sortedPosts = useMemo(
    () => [...posts].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [posts],
  );

  const followingIds = useMemo(
    () => new Set(follows.filter((f) => f.followerId === currentUserId).map((f) => f.followingId)),
    [follows, currentUserId],
  );

  const followingPosts = useMemo(
    () =>
      sortedPosts.filter(
        (p) => p.userId === currentUserId || followingIds.has(p.userId),
      ),
    [sortedPosts, followingIds, currentUserId],
  );

  const visiblePosts = tab === 'following' ? followingPosts : sortedPosts;

  const stats = useMemo(
    () => calculateFocusStats(sessions, currentUserId ?? ''),
    [sessions, currentUserId],
  );
  const lastSevenDays = stats.daily.slice(-7);
  const maxDaySec = Math.max(1, ...lastSevenDays.map((d) => d.seconds));

  const suggestedStudents = useMemo(() => {
    return users
      .filter((u) => u.id !== currentUserId)
      .map((u) => ({
        user: u,
        followers:
          u.communityFollowers + follows.filter((f) => f.followingId === u.id).length,
      }))
      .sort((a, b) => {
        const aFollowed = followingIds.has(a.user.id) ? 1 : 0;
        const bFollowed = followingIds.has(b.user.id) ? 1 : 0;
        if (aFollowed !== bFollowed) return aFollowed - bFollowed;
        return b.followers - a.followers;
      })
      .slice(0, 3);
  }, [users, currentUserId, follows, followingIds]);

  const trendingSubjects = useMemo(() => {
    const counts = new Map<string, number>();
    posts.forEach((p) => counts.set(p.subject, (counts.get(p.subject) ?? 0) + 1));
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [posts]);

  const liveFriends = useMemo(
    () => users.filter((u) => u.id !== currentUserId).slice(0, 5),
    [users, currentUserId],
  );

  if (!currentUser) return null;
  const firstName = currentUser.displayName.split(/\s+/)[0] || currentUser.displayName;

  return (
    <>
      <div className="xl:grid xl:grid-cols-[minmax(0,680px)_348px] xl:items-start">
        <div className="min-h-dvh w-full max-w-[680px] px-0 sm:border-x sm:border-line">
          {/* Sticky top X-style feed tabs */}
          <div
            role="tablist"
            aria-label="Feed filter"
            className="sticky top-[56px] z-20 grid grid-cols-2 border-b border-line bg-paper/90 backdrop-blur-md lg:top-0"
          >
            {(
              [
                { id: 'for-you', label: 'For you', count: sortedPosts.length },
                { id: 'following', label: 'Following', count: followingPosts.length },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'relative flex h-[52px] items-center justify-center gap-1.5 text-[14.5px] transition-colors hover:bg-surface-2/60',
                    active ? 'font-bold text-ink' : 'font-medium text-muted hover:text-ink',
                  )}
                >
                  <span>{item.label}</span>
                  <span className={cn('text-[11px] tabular-nums', active ? 'text-clay' : 'text-muted/70')}>
                    {item.count}
                  </span>
                  {active && (
                    <span
                      aria-hidden
                      className="absolute bottom-0 left-1/2 h-[3px] w-16 -translate-x-1/2 rounded-t-full bg-clay"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <PageHeader
            title={
              <>
                {greetingFor(now)}, <em>{firstName}.</em>
              </>
            }
            titleClassName="leading-[1.22]"
            description="See what campus is shipping today."
            actions={
              <div className="flex flex-col items-end gap-2.5">
                <GreetingPixelArt hour={now.getHours()} className="hidden text-ink sm:block" />
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="group relative inline-flex h-[46px] shrink-0 select-none items-center gap-2.5 overflow-hidden rounded-full border border-ink bg-ink pl-1.5 pr-4 text-[13.5px] font-semibold leading-none tracking-[-0.015em] text-surface shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,0_10px_24px_-12px_rgba(0,0,0,0.55)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-ink/90 hover:shadow-[0_1px_0_rgba(255,255,255,0.18)_inset,0_14px_28px_-10px_rgba(181,29,4,0.45)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay active:translate-y-0 active:scale-[0.98]"
                >
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent transition-transform duration-500 ease-out group-hover:translate-x-full"
                  />
                  <span
                    aria-hidden
                    className="relative flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-brand-gradient text-white shadow-[0_0_0_1px_rgba(255,255,255,0.22)_inset,0_3px_10px_rgba(181,29,4,0.5)] transition-transform duration-200 group-hover:rotate-90"
                  >
                    <Plus size={16} strokeWidth={2.5} />
                  </span>
                  <span className="relative">Share a session</span>
                  <ArrowUpRight
                    size={15}
                    strokeWidth={2.2}
                    aria-hidden
                    className="relative text-surface/50 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-surface"
                  />
                </button>
              </div>
            }
            className="mb-0 px-4 pb-3 pt-6 sm:mb-0 sm:px-6"
          />

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line px-4 pb-4 sm:px-6">
            <Link
              to="/groups"
              className="group inline-flex max-w-full items-center gap-2.5 rounded-full border border-line-strong bg-surface/90 py-1.5 pl-2 pr-3.5 text-[12px] font-medium text-ink shadow-[0_1px_2px_rgba(24,20,18,0.04)] transition-all duration-150 hover:-translate-y-px hover:border-clay/45 hover:bg-surface hover:shadow-[0_8px_20px_-12px_rgba(181,29,4,0.35)]"
            >
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="flex -space-x-2" aria-hidden>
                {liveFriends.map((friend) => (
                  <Avatar
                    key={friend.id}
                    src={friend.avatar}
                    config={friend.avatarConfig}
                    name={friend.displayName}
                    size={22}
                    className="ring-2 ring-surface"
                  />
                ))}
              </span>
              <span className="truncate">
                <strong className="font-bold text-ink">5 friends</strong>{' '}
                <span className="text-ink-soft">are studying rn</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-clay transition-transform duration-150 group-hover:translate-x-0.5">
                Join
                <ArrowRight size={12} aria-hidden />
              </span>
            </Link>
          </div>

          {visiblePosts.length === 0 ? (
            <EmptyState
              icon={<Users size={20} />}
              eyebrow="Your following feed"
              title="It’s quiet on this side of campus"
              description="Follow a few students from Explore and their timelapses will show up here."
              action={
                <>
                  <Link to="/explore" className={buttonStyles({ variant: 'dark', size: 'md' })}>
                    Find students
                  </Link>
                  <Link to="/studio" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                    Record a session
                  </Link>
                </>
              }
            />
          ) : (
            <div className="divide-y divide-line border-b border-line">
              {visiblePosts.map((post, index) => (
                <div
                  key={post.id}
                  className="animate-fade-up"
                  style={{ animationDelay: `${Math.min(index, 4) * 55}ms` }}
                >
                  <PostCard post={post} autoPlay={false} />
                </div>
              ))}
            </div>
          )}

        </div>

        {/* Right rail — desktop wide only */}
        <aside
          ref={railRef}
          className="no-scrollbar hidden xl:sticky xl:top-0 xl:flex xl:h-dvh xl:flex-col xl:self-start xl:overflow-y-auto xl:px-6 xl:py-5"
        >
          <div
            ref={railContentRef}
            className="flex flex-col gap-3 transition-transform duration-[480ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateY(${railOffset}px)` }}
          >
            <LiquidGlass className="p-3.5">
              <div className="flex items-center justify-between">
                <p className="eyebrow text-clay">Today</p>
                <BarChart3 size={14} className="text-muted" aria-hidden />
              </div>
              <div className="mt-2.5 flex items-end justify-between gap-3">
                <div>
                  <p className="font-serif text-[30px] leading-none tracking-[-0.01em] text-ink">
                    {formatCompactDuration(stats.todayFocusSec)}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-muted">
                    {stats.todayFocusSec > 0 ? 'focused today' : 'nothing logged yet today'}
                  </p>
                </div>
                <PixelBanner
                  variant="chamfer"
                  size="sm"
                  fill={stats.currentStreak > 0 ? '#F9DDD8' : '#F6ECE8'}
                  stroke={stats.currentStreak > 0 ? '#B51D04' : '#8A7773'}
                  textColor={stats.currentStreak > 0 ? '#8E1703' : '#5B403B'}
                  rivet={stats.currentStreak > 0 ? '#B51D04' : '#8A7773'}
                  highlight="rgba(255,255,255,0.45)"
                >
                  <Flame size={11} aria-hidden />
                  <span>
                    {stats.currentStreak} day{stats.currentStreak === 1 ? '' : 's'}
                  </span>
                </PixelBanner>
              </div>

              <div className="mt-3.5 flex h-[44px] items-end justify-between gap-1.5" aria-hidden>
                {lastSevenDays.map((day, index) => {
                  const height = day.seconds > 0 ? Math.max(6, Math.round((day.seconds / maxDaySec) * 34)) : 3;
                  return (
                    <div key={day.key} className="flex flex-1 flex-col items-center gap-1">
                      <span
                        className={cn(
                          'w-full max-w-[22px] rounded-[4px] transition-all',
                          day.isToday ? 'bg-clay' : day.seconds > 0 ? 'bg-moss/75' : 'bg-line',
                        )}
                        style={{ height }}
                        title={`${day.fullLabel}: ${formatCompactDuration(day.seconds)}`}
                      />
                      <span
                        className={cn(
                          'font-mono text-[8.5px] font-medium uppercase',
                          day.isToday ? 'text-ink' : 'text-muted',
                          index === lastSevenDays.length - 1 && '',
                        )}
                      >
                        {day.label.slice(0, 1)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  to="/statistics"
                  className={buttonStyles({
                    variant: 'secondary',
                    size: 'sm',
                    className: 'h-8 w-full',
                  })}
                >
                  Stats <ArrowRight size={13} aria-hidden />
                </Link>
                <Link
                  to="/studio"
                  className={buttonStyles({ variant: 'dark', size: 'sm', className: 'h-8 w-full' })}
                >
                  <Video size={13} aria-hidden /> Record
                </Link>
              </div>
            </LiquidGlass>

            <LiquidGlass className="p-3.5">
              <div className="mb-0.5 flex items-center justify-between">
                <h2 className="text-[15px] font-bold leading-none tracking-[-0.025em] text-ink">
                  Who to follow
                </h2>
                <Link to="/explore" className="text-[11.5px] font-semibold text-clay hover:underline hover:underline-offset-2">
                  See all
                </Link>
              </div>
              <ul className="mt-1.5 divide-y divide-line">
                {suggestedStudents.map(({ user }) => (
                  <li key={user.id} className="flex items-center gap-2.5 py-2">
                    <Link to={`/profile/${user.id}`} className="shrink-0">
                      <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={32} />
                    </Link>
                    <Link to={`/profile/${user.id}`} className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-bold leading-tight text-ink hover:underline hover:underline-offset-2">
                        {user.displayName}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                        {user.school.split(' · ')[0]}
                      </span>
                    </Link>
                    <FollowButton userId={user.id} size="sm" className="h-7 px-2.5 text-[11px]" />
                  </li>
                ))}
              </ul>
            </LiquidGlass>

            <section className="card p-3.5">
              <p className="eyebrow text-ink-soft">Trending subjects</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {trendingSubjects.map(([subject, count]) => {
                  const meta = getSubjectMeta(subject);
                  return (
                    <Link
                      key={subject}
                      to={`/explore?subject=${encodeURIComponent(subject)}`}
                      className="inline-flex transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
                    >
                      <PixelBanner
                        variant={getSubjectBannerVariant(subject, meta.category)}
                        size="sm"
                        fill={meta.soft}
                        stroke={meta.color}
                        textColor={meta.color}
                        rivet={meta.color}
                        highlight="rgba(255,255,255,0.52)"
                      >
                        <span>{subject}</span>
                        <span className="opacity-55">{count}</span>
                      </PixelBanner>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>
        </aside>
      </div>

      <PostComposer
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onPublished={() => setTab('for-you')}
      />
    </>
  );
}
