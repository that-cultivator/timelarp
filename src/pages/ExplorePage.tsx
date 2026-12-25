import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Bookmark, Clock3, Heart, MessageCircle, Search, SearchX, Sparkles, Timer, X } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import { SubjectBadge } from '../components/ui/SubjectBadge';
import { CATEGORY_BANNER_VARIANT, PixelBanner } from '../components/ui/PixelBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { LiquidGlass } from '../components/ui/LiquidGlass';
import { Select } from '../components/ui/Select';
import { FollowButton } from '../components/social/FollowButton';
import { FeedVideo } from '../components/video/FeedVideo';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import {
  CATEGORY_FILTERS,
  SUBJECTS,
  SUBJECT_NAMES,
  getSubjectMeta,
  type SubjectCategory,
} from '../constants';
import { calculateFocusStats } from '../lib/stats';
import type { Post, User } from '../types';
import {
  cn,
  formatCompactDuration,
  formatFocusTime,
  formatPostDate,
  pluralize,
} from '../lib/utils';

type FilterCategory = 'All' | SubjectCategory;

function matchesQuery(post: Post, author: User | undefined, query: string): boolean {
  if (!query) return true;
  const haystack = [
    post.title,
    post.caption,
    post.subject,
    post.activity,
    author?.displayName ?? '',
    author?.username ?? '',
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
}

function matchesStudent(user: User, query: string): boolean {
  if (!query) return true;
  return [user.displayName, user.username, user.school, user.bio, ...user.interests]
    .join(' ')
    .toLowerCase()
    .includes(query);
}

export function ExplorePage() {
  usePageTitle('Explore');
  const [searchParams] = useSearchParams();
  const initialSubject = searchParams.get('subject') ?? '';
  const initialCategory = CATEGORY_FILTERS.find((c) => c === initialSubject) as FilterCategory | undefined;

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FilterCategory>(initialCategory ?? 'All');
  const [subject, setSubject] = useState<string>(
    !initialCategory && SUBJECT_NAMES.includes(initialSubject) ? initialSubject : 'All',
  );

  const users = useAppStore((s) => s.users);
  const posts = useAppStore((s) => s.posts);
  const likes = useAppStore((s) => s.likes);
  const saves = useAppStore((s) => s.saves);
  const comments = useAppStore((s) => s.comments);
  const sessions = useAppStore((s) => s.sessions);
  const follows = useAppStore((s) => s.follows);
  const currentUserId = useAppStore((s) => s.currentUserId);

  const normalizedQuery = query.trim().toLowerCase();
  const filtersActive = normalizedQuery.length > 0 || category !== 'All' || subject !== 'All';

  const userById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const metricsByPost = useMemo(() => {
    const map = new Map<string, { likes: number; comments: number; saves: number; score: number }>();
    for (const post of posts) {
      const postLikes = post.guestLikes + likes.filter((l) => l.postId === post.id).length;
      const postComments = comments.filter((c) => c.postId === post.id).length;
      const postSaves = post.guestSaves + saves.filter((s) => s.postId === post.id).length;
      const ageDays = Math.max(0, (Date.now() - new Date(post.createdAt).getTime()) / 86_400_000);
      const score = postLikes + postSaves * 2 + postComments * 5 - ageDays * 4;
      map.set(post.id, { likes: postLikes, comments: postComments, saves: postSaves, score });
    }
    return map;
  }, [posts, likes, comments, saves]);

  const sortedByNew = useMemo(
    () => [...posts].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [posts],
  );

  const filteredPosts = useMemo(() => {
    return sortedByNew.filter((post) => {
      if (subject !== 'All' && post.subject !== subject) return false;
      if (category !== 'All' && getSubjectMeta(post.subject).category !== category) return false;
      return matchesQuery(post, userById.get(post.userId), normalizedQuery);
    });
  }, [sortedByNew, subject, category, normalizedQuery, userById]);

  const trending = useMemo(
    () =>
      [...posts]
        .sort((a, b) => (metricsByPost.get(b.id)?.score ?? 0) - (metricsByPost.get(a.id)?.score ?? 0))
        .slice(0, 3),
    [posts, metricsByPost],
  );

  const freshPosts = sortedByNew.slice(0, 6);
  const longHaul = useMemo(
    () => [...posts].sort((a, b) => b.focusDurationSec - a.focusDurationSec).slice(0, 3),
    [posts],
  );

  const subjectStats = useMemo(() => {
    return SUBJECTS.map((meta) => {
      const subjectPosts = sortedByNew.filter((p) => p.subject === meta.name);
      return { meta, count: subjectPosts.length, top: subjectPosts[0] };
    })
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [sortedByNew]);

  const students = useMemo(() => {
    const scored = users
      .filter((u) => u.id !== currentUserId)
      .map((user) => {
        const stats = calculateFocusStats(sessions, user.id);
        const followers = user.communityFollowers + follows.filter((f) => f.followingId === user.id).length;
        return { user, stats, followers, postCount: posts.filter((p) => p.userId === user.id).length };
      })
      .sort((a, b) => b.followers - a.followers);
    if (!normalizedQuery) return scored.slice(0, 6);
    return scored.filter((item) => matchesStudent(item.user, normalizedQuery)).slice(0, 6);
  }, [users, currentUserId, sessions, follows, posts, normalizedQuery]);

  const clearFilters = () => {
    setQuery('');
    setCategory('All');
    setSubject('All');
  };

  const pickSubject = (name: string) => {
    setSubject(name);
    setCategory('All');
    setQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeFilterLabel = [
    subject !== 'All' ? subject : null,
    category !== 'All' ? category : null,
    normalizedQuery ? `“${query.trim()}”` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const renderPostCard = (post: Post) => {
    const author = userById.get(post.userId);
    const metrics = metricsByPost.get(post.id);
    const isOwn = post.userId === currentUserId;
    if (!author) return null;
    return (
      <article
        key={post.id}
        data-own-post={isOwn ? 'true' : undefined}
        className={cn(
          'card group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift',
          isOwn && 'border-clay/60 ring-2 ring-clay/30 shadow-lift hover:border-clay hover:ring-clay/50',
        )}
      >
        <div className="relative">
          <FeedVideo recordingId={post.recordingId} autoPlay={false} alt={`${post.title} by ${author.displayName}`} />
          {isOwn && (
            <span className="pointer-events-none absolute left-3 top-3 z-10 inline-flex drop-shadow-[2px_2px_0_rgba(24,20,18,0.85)]">
              <PixelBanner
                variant="banner"
                size="sm"
                fill="#B51D04"
                stroke="#181412"
                textColor="#FFFBF5"
                rivet="#F9DDD8"
                highlight="rgba(255,255,255,0.22)"
              >
                Your post
              </PixelBanner>
            </span>
          )}
          <span className="pointer-events-none absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-[2px] border border-white/25 bg-black/75 px-2 py-1 font-mono text-[9.5px] font-bold uppercase leading-none tracking-[0.07em] text-white backdrop-blur-sm">
            <Timer size={11} aria-hidden />
            {formatCompactDuration(post.focusDurationSec)}
          </span>
        </div>
        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-center justify-between gap-2">
            <SubjectBadge subject={post.subject} activity={post.activity} size="sm" />
            <span className="shrink-0 text-[10.5px] font-medium text-muted">{formatPostDate(post.createdAt)}</span>
          </div>
          <h3 className="mt-2.5 text-balance font-feed text-[18px] font-bold leading-snug tracking-[-0.015em] text-ink">
            <Link to={`/post/${post.id}`} className="transition-colors hover:text-clay-dark">
              {post.title}
            </Link>
          </h3>
          <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-ink-soft">{post.caption}</p>
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
            <Link to={`/profile/${author.id}`} className="flex min-w-0 items-center gap-2">
              <Avatar src={author.avatar} config={author.avatarConfig} name={author.displayName} size={26} />
              <span className="min-w-0">
                <span className="block truncate text-[11.5px] font-bold leading-tight text-ink hover:underline hover:underline-offset-2">
                  {author.displayName}
                </span>
                <span className="block truncate text-[10px] leading-tight text-muted">@{author.username}</span>
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-2.5 font-mono text-[10px] font-medium text-muted">
              <span className="inline-flex items-center gap-1">
                <Heart size={11} aria-hidden /> {metrics?.likes ?? 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageCircle size={11} aria-hidden /> {metrics?.comments ?? 0}
              </span>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-[1240px]">
      <PageHeader
        title={
          <>
            Find your people. <em>Steal their focus.</em>
          </>
        }
      />

      <LiquidGlass interactive={false} className="mb-8 min-w-0 max-w-full p-3 sm:p-3.5">
        <div className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <label htmlFor="explore-search" className="sr-only">
                Search sessions, subjects or students
              </label>
              <input
                id="explore-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search sessions, subjects or students…"
                className="field-input h-11 bg-surface/70 pl-10 pr-10 text-[13.5px] backdrop-blur-md"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <div className="sm:w-[215px]">
              <label htmlFor="explore-subject" className="sr-only">
                Filter by subject
              </label>
              <Select
                id="explore-subject"
                ariaLabel="Filter by subject"
                value={subject}
                size="md"
                onChange={(next) => {
                  setSubject(next);
                  if (next !== 'All') setCategory('All');
                }}
                options={[
                  { value: 'All', label: 'All subjects' },
                  ...SUBJECT_NAMES.map((name) => ({ value: name, label: name })),
                ]}
              />
            </div>
          </div>

          <div className="flex min-w-0 items-center gap-3">
            <div className="no-scrollbar -mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 py-0.5" role="group" aria-label="Filter by category">
              {CATEGORY_FILTERS.map((item) => {
                const active = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCategory(item);
                      if (item !== 'All') setSubject('All');
                    }}
                    className={cn(
                      'shrink-0 rounded-full border px-3 py-1.5 font-mono text-[10px] font-bold uppercase leading-none tracking-[0.06em] backdrop-blur-md transition-all duration-200 hover:-translate-y-px active:scale-[0.97]',
                      active
                        ? 'border-ink/90 bg-ink text-surface shadow-[0_6px_16px_-6px_rgba(0,0,0,0.45)]'
                        : 'border-white/55 bg-white/45 text-ink-soft shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] hover:border-white/80 hover:bg-white/70 hover:text-ink [[data-theme=dark]_&]:border-white/15 [[data-theme=dark]_&]:bg-white/[0.06] [[data-theme=dark]_&]:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] [[data-theme=dark]_&]:hover:border-white/25 [[data-theme=dark]_&]:hover:bg-white/[0.12]',
                    )}
                  >
                    {item === 'All' ? 'All categories' : item}
                  </button>
                );
              })}
            </div>
            {filtersActive && (
              <button
                type="button"
                onClick={clearFilters}
                className="hidden shrink-0 text-[11.5px] font-semibold text-clay hover:underline hover:underline-offset-2 sm:inline"
              >
                Clear filters
              </button>
            )}
          </div>
          {filtersActive && (
            <div className="flex items-center justify-between gap-3 sm:hidden">
              <p className="text-[11.5px] font-medium text-muted">
                {activeFilterLabel} · {pluralize(filteredPosts.length, 'session')}
              </p>
              <button type="button" onClick={clearFilters} className="text-[11.5px] font-semibold text-clay">
                Clear
              </button>
            </div>
          )}
        </div>
      </LiquidGlass>

      {filtersActive ? (
        <section aria-live="polite">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow mb-1.5 text-clay">Search results</p>
              <h2 className="font-serif text-[28px] leading-none tracking-[-0.01em] text-ink">
                {filteredPosts.length > 0
                  ? `Found ${pluralize(filteredPosts.length, 'session')}${activeFilterLabel ? ` for ${activeFilterLabel}` : ''}`
                  : `No sessions for ${activeFilterLabel || 'those filters'}`}
              </h2>
            </div>
            {normalizedQuery && students.length > 0 && (
              <p className="text-[12px] text-muted">
                {pluralize(students.length, 'student')} matching your search
              </p>
            )}
          </div>

          {students.length > 0 && normalizedQuery && (
            <div className="mb-8">
              <h3 className="section-title mb-3">Students</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {students.slice(0, 3).map(({ user, followers, stats }) => (
                  <div key={user.id} className="card flex items-center gap-3 p-3.5">
                    <Link to={`/profile/${user.id}`} className="shrink-0">
                      <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={44} />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/profile/${user.id}`}
                        className="block truncate text-[13px] font-bold text-ink hover:underline hover:underline-offset-2"
                      >
                        {user.displayName}
                      </Link>
                      <p className="truncate text-[11px] text-muted">
                        @{user.username} · {followers.toLocaleString()} followers
                      </p>
                      <p className="mt-0.5 truncate text-[10.5px] text-muted">
                        {stats.totalSessions} sessions · {formatFocusTime(stats.totalFocusSec)}
                      </p>
                    </div>
                    <FollowButton userId={user.id} size="sm" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredPosts.length > 0 ? (
            <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPosts.map(renderPostCard)}
            </div>
          ) : (
            <EmptyState
              icon={<SearchX size={21} />}
              eyebrow="Nothing here yet"
              title="Try a broader search"
              description="We couldn’t find a session matching those filters. Clear them and browse the whole campus instead."
              action={
                <Button variant="dark" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          )}
        </section>
      ) : (
        <div className="space-y-11">
          {/* Trending */}
          <section aria-labelledby="trending-heading">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow mb-1.5 text-clay">Most loved this week</p>
                <h2 id="trending-heading" className="font-serif text-[30px] leading-none tracking-[-0.01em] text-ink">
                  Trending timelapses
                </h2>
              </div>
              <span className="hidden items-center gap-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted sm:inline-flex">
                <Sparkles size={12} aria-hidden /> Ranked by the community
              </span>
            </div>

            {trending[0] && (
              <div className="grid min-w-0 gap-4 lg:grid-cols-[1.12fr_1fr]">
                {(() => {
                  const post = trending[0];
                  const author = userById.get(post.userId);
                  const metrics = metricsByPost.get(post.id);
                  if (!author) return null;
                  return (
                    <article
                      data-own-post={post.userId === currentUserId ? 'true' : undefined}
                      className={cn(
                        'liquid-glass liquid-glass-obsidian liquid-glass-interactive flex min-w-0 flex-col overflow-hidden text-[#F7F2ED]',
                        post.userId === currentUserId && 'ring-2 ring-clay ring-offset-2 ring-offset-paper',
                      )}
                    >
                      <div className="relative">
                        <FeedVideo recordingId={post.recordingId} autoPlay={false} alt={`${post.title} by ${author.displayName}`} />
                        <span className="pointer-events-none absolute left-3 top-3 z-10 inline-flex drop-shadow-[2px_2px_0_rgba(24,20,18,0.85)]">
                          <PixelBanner
                            variant="chamfer"
                            size="sm"
                            fill="#B51D04"
                            stroke="#181412"
                            textColor="#FFFBF5"
                            rivet="#F5A524"
                            highlight="rgba(255,255,255,0.22)"
                          >
                            {post.userId === currentUserId ? 'Your post / #1 Trending' : '#1 Trending'}
                          </PixelBanner>
                        </span>
                      </div>
                      <div className="relative flex flex-1 flex-col bg-gradient-to-b from-white/[0.04] to-transparent p-5 backdrop-blur-xl sm:p-6">
                        <div className="flex flex-wrap items-center gap-2">
                          <SubjectBadge subject={post.subject} activity={post.activity} size="sm" />
                          <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.08em] text-[#F7F2ED]/55">
                            {formatCompactDuration(post.focusDurationSec)} focus · {formatPostDate(post.createdAt)}
                          </span>
                        </div>
                        <h3 className="mt-3 text-balance font-feed text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-[#F7F2ED] sm:text-[28px]">
                          <Link to={`/post/${post.id}`} className="transition-colors hover:text-clay">
                            {post.title}
                          </Link>
                        </h3>
                        <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-[#F7F2ED]/65">{post.caption}</p>
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                          <Link to={`/profile/${author.id}`} className="flex min-w-0 items-center gap-2.5">
                            <Avatar src={author.avatar} config={author.avatarConfig} name={author.displayName} size={32} ring />
                            <span className="min-w-0">
                              <span className="block truncate text-[12.5px] font-bold leading-tight text-[#F7F2ED]">
                                {author.displayName}
                              </span>
                              <span className="mt-0.5 block truncate text-[10.5px] text-[#F7F2ED]/50">@{author.username}</span>
                            </span>
                          </Link>
                          <div className="flex items-center gap-3.5 font-mono text-[10.5px] font-medium text-[#F7F2ED]/65">
                            <span className="inline-flex items-center gap-1.5">
                              <Heart size={13} aria-hidden /> {metrics?.likes.toLocaleString()}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <MessageCircle size={13} aria-hidden /> {metrics?.comments}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Bookmark size={13} aria-hidden /> {metrics?.saves}
                            </span>
                          </div>
                        </div>
                        <Link
                          to={`/post/${post.id}`}
                          className="mt-4 inline-flex items-center gap-1.5 self-start text-[12.5px] font-semibold text-[#F7F2ED] transition-colors hover:text-clay"
                        >
                          Open session <ArrowUpRight size={14} aria-hidden />
                        </Link>
                      </div>
                    </article>
                  );
                })()}

                <div className="flex min-w-0 flex-col gap-4">
                  {trending.slice(1).map((post, index) => {
                    const author = userById.get(post.userId);
                    const metrics = metricsByPost.get(post.id);
                    if (!author) return null;
                    return (
                      <article
                        key={post.id}
                        data-own-post={post.userId === currentUserId ? 'true' : undefined}
                        className={cn(
                          'card flex min-h-[168px] min-w-0 flex-1 overflow-hidden transition-all duration-200 hover:border-line-strong hover:shadow-lift',
                          post.userId === currentUserId && 'border-clay/60 ring-2 ring-clay/30 shadow-lift',
                        )}
                      >
                        <div className="w-[38%] shrink-0 self-stretch bg-[#121010] sm:w-[44%]">
                          <FeedVideo
                            recordingId={post.recordingId}
                            autoPlay={false}
                            alt={`${post.title} by ${author.displayName}`}
                            className="h-full min-h-[168px]"
                          />
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col p-3.5 sm:p-5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-clay">0{index + 2}</span>
                            <span className="h-px w-3 bg-line-strong" aria-hidden />
                            <span className="font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-muted">
                              Trending
                            </span>
                          </div>
                          <h3 className="mt-2 line-clamp-2 text-balance font-feed text-[17px] font-bold leading-snug tracking-[-0.015em] text-ink">
                            <Link to={`/post/${post.id}`} className="transition-colors hover:text-clay-dark">
                              {post.title}
                            </Link>
                          </h3>
                          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-muted">
                            <span className="font-semibold text-ink-soft">@{author.username}</span>
                            <span className="opacity-50">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Timer size={11} aria-hidden /> {formatCompactDuration(post.focusDurationSec)}
                            </span>
                          </div>
                          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                            <SubjectBadge subject={post.subject} size="sm" />
                            <div className="flex shrink-0 items-center gap-2.5 font-mono text-[10px] font-medium text-muted">
                              <span className="inline-flex items-center gap-1">
                                <Heart size={11} aria-hidden /> {metrics?.likes}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MessageCircle size={11} aria-hidden /> {metrics?.comments}
                              </span>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Browse by subject */}
          <section aria-labelledby="subjects-heading">
            <div className="mb-4">
              <p className="eyebrow mb-1.5 text-clay">Pick your lane</p>
              <h2 id="subjects-heading" className="font-serif text-[30px] leading-none tracking-[-0.01em] text-ink">
                Browse by subject
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {subjectStats.map(({ meta, count, top }) => (
                <button
                  key={meta.name}
                  type="button"
                  onClick={() => pickSubject(meta.name)}
                  className="group flex flex-col rounded-card border border-line bg-surface p-4 text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-lift"
                >
                  <div className="flex items-center justify-between gap-2">
                    <PixelBanner
                      variant={CATEGORY_BANNER_VARIANT[meta.category]}
                      size="sm"
                      fill={meta.soft}
                      stroke={meta.color}
                      textColor={meta.color}
                      rivet={meta.color}
                      highlight="rgba(255,255,255,0.52)"
                    >
                      {meta.category}
                    </PixelBanner>
                    <span className="font-mono text-[10px] font-semibold text-muted">
                      {count} {count === 1 ? 'session' : 'sessions'}
                    </span>
                  </div>
                  <h3 className="mt-3 text-[17px] font-bold leading-tight tracking-[-0.02em] text-ink group-hover:text-clay-dark">
                    {meta.name}
                  </h3>
                  {top && (
                    <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-muted">
                      Top: “{top.title}” by @{userById.get(top.userId)?.username ?? 'student'}
                    </p>
                  )}
                  <span className="mt-3 inline-flex items-center gap-1 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-soft group-hover:text-clay-dark">
                    Explore subject <ArrowRight size={11} aria-hidden />
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Fresh uploads */}
          <section aria-labelledby="fresh-heading">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow mb-1.5 text-clay">Recently uploaded</p>
                <h2 id="fresh-heading" className="font-serif text-[30px] leading-none tracking-[-0.01em] text-ink">
                  Fresh off the desk
                </h2>
              </div>
              <span className="hidden items-center gap-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted sm:inline-flex">
                <Clock3 size={12} aria-hidden /> Newest first
              </span>
            </div>
            <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{freshPosts.map(renderPostCard)}</div>
          </section>

          {/* Long-haul club */}
          <section aria-labelledby="longhaul-heading">
            <div className="mb-4">
              <p className="eyebrow mb-1.5 text-clay">For the slow-and-steady crowd</p>
              <h2 id="longhaul-heading" className="font-serif text-[30px] leading-none tracking-[-0.01em] text-ink">
                The long-haul club
              </h2>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {longHaul.map((post, index) => {
                const author = userById.get(post.userId);
                if (!author) return null;
                return (
                  <Link
                    key={post.id}
                    to={`/post/${post.id}`}
                    data-own-post={post.userId === currentUserId ? 'true' : undefined}
                    className={cn(
                      'group flex items-center gap-4 rounded-card border border-line bg-surface p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-lift',
                      post.userId === currentUserId && 'border-clay/60 ring-2 ring-clay/30 shadow-lift',
                    )}
                  >
                    <span className="font-serif text-[44px] leading-none tracking-[-0.03em] text-clay">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                        {formatCompactDuration(post.focusDurationSec)} focus
                      </span>
                      <span className="mt-1 block truncate text-[13.5px] font-bold leading-tight tracking-[-0.01em] text-ink group-hover:text-clay-dark">
                        {post.title}
                      </span>
                      <span className="mt-1 flex items-center gap-1.5 text-[10.5px] text-muted">
                        <Avatar src={author.avatar} config={author.avatarConfig} name={author.displayName} size={16} />
                        {author.displayName} · {post.subject}
                      </span>
                    </span>
                    <ArrowUpRight
                      size={16}
                      className="shrink-0 text-muted transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink"
                      aria-hidden
                    />
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Students */}
          <section aria-labelledby="students-heading">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow mb-1.5 text-clay">Popular students</p>
                <h2 id="students-heading" className="font-serif text-[30px] leading-none tracking-[-0.01em] text-ink">
                  People worth following
                </h2>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {students.map(({ user, stats, followers, postCount }) => (
                <article key={user.id} className="card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <Link to={`/profile/${user.id}`} className="shrink-0">
                      <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={52} />
                    </Link>
                    <FollowButton userId={user.id} size="sm" />
                  </div>
                  <Link to={`/profile/${user.id}`} className="mt-3 block">
                    <h3 className="text-[15px] font-bold leading-tight tracking-[-0.02em] text-ink hover:underline hover:underline-offset-2">
                      {user.displayName}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-muted">
                      @{user.username} · {followers.toLocaleString()} followers
                    </p>
                  </Link>
                  <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-ink-soft">{user.bio}</p>
                  <p className="mt-2 truncate text-[10.5px] font-medium text-muted">{user.school}</p>
                  <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
                    <div>
                      <dt className="font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-muted">Focus</dt>
                      <dd className="mt-1 text-[12.5px] font-bold leading-none text-ink">
                        {formatFocusTime(stats.totalFocusSec)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-muted">Sessions</dt>
                      <dd className="mt-1 text-[12.5px] font-bold leading-none text-ink">{stats.totalSessions}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-muted">Posts</dt>
                      <dd className="mt-1 text-[12.5px] font-bold leading-none text-ink">{postCount}</dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
