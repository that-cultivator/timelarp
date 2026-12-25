import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { format, isValid, parseISO } from 'date-fns';
import {
  ArrowLeft,
  Award,
  Bookmark,
  Cake,
  CalendarDays,
  Clapperboard,
  Flame,
  GraduationCap,
  Heart,
  Hourglass,
  Layers,
  Link2,
  Lock,
  MapPin,
  MessageCircle,
  Palette,
  Send,
  Share2,
  Timer,
  UserRound,
  Video,
} from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { AvatarBuilder } from '../components/avatar/AvatarBuilder';
import { Button, buttonStyles } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { SubjectBadge } from '../components/ui/SubjectBadge';
import { PixelBanner } from '../components/ui/PixelBanner';
import { FeedVideo } from '../components/video/FeedVideo';
import { FollowButton } from '../components/social/FollowButton';
import { PostCard } from '../components/social/PostCard';
import { EditProfileModal } from '../components/profile/EditProfileModal';
import { ShareCardStudio } from '../components/share/ShareCardStudio';
import { useToast } from '../components/ui/Toast';
import { makeAvatarConfig } from '../lib/avatarConfig';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import { MILESTONES } from '../constants';
import { calculateFocusStats } from '../lib/stats';
import {
  cn,
  formatCompactDuration,
  formatFocusTime,
  formatPostDate,
  pluralize,
} from '../lib/utils';
import type { AvatarConfig, Post, User } from '../types';

type ProfileTab = 'posts' | 'media' | 'saved' | 'achievements';

function formatCount(value: number): string {
  if (value >= 100_000) return `${Math.round(value / 1000)}k`;
  if (value >= 10_000) return `${(value / 1000).toFixed(1)}k`;
  return value.toLocaleString('en-US');
}

function ProfilePostTile({ post }: { post: Post }) {
  const users = useAppStore((s) => s.users);
  const likes = useAppStore((s) => s.likes);
  const comments = useAppStore((s) => s.comments);
  const author = users.find((u) => u.id === post.userId);
  const likeCount = post.guestLikes + likes.filter((l) => l.postId === post.id).length;
  const commentCount = comments.filter((c) => c.postId === post.id).length;

  return (
    <article className="card overflow-hidden">
      <div className="relative bg-[#121010]">
        <FeedVideo recordingId={post.recordingId} autoPlay={false} alt={`${post.title} — study timelapse`} />
        <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-[2px] border border-white/25 bg-black/75 px-2 py-1 font-mono text-[9.5px] font-bold uppercase leading-none tracking-[0.08em] text-white backdrop-blur-sm">
          <Timer size={11} aria-hidden />
          {formatCompactDuration(post.focusDurationSec)} focus
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <SubjectBadge subject={post.subject} activity={post.activity} size="sm" />
          <span className="shrink-0 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
            {formatPostDate(post.createdAt)}
          </span>
        </div>
        <h3 className="mt-2.5 text-balance font-feed text-[17px] font-bold leading-snug tracking-[-0.015em] text-ink">
          <Link to={`/post/${post.id}`} className="transition-colors hover:text-clay-dark">
            {post.title}
          </Link>
        </h3>
        <div className="mt-3 flex items-center gap-3 text-[11.5px] font-semibold text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            <Heart size={13.5} className="text-clay" aria-hidden />
            {likeCount}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageCircle size={13.5} className="text-muted" aria-hidden />
            {commentCount}
          </span>
          {author && (
            <Link
              to={`/profile/${author.id}`}
              className="ml-auto truncate font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted transition-colors hover:text-ink"
            >
              @{author.username}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProfilePage() {
  const navigate = useNavigate();
  const { userId } = useParams<{ userId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const posts = useAppStore((s) => s.posts);
  const saves = useAppStore((s) => s.saves);
  const follows = useAppStore((s) => s.follows);
  const sessions = useAppStore((s) => s.sessions);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const toast = useToast();

  const profile = useMemo<User | undefined>(() => {
    const id = userId ?? currentUserId;
    return users.find((u) => u.id === id);
  }, [users, userId, currentUserId]);

  const isOwn = Boolean(profile && profile.id === currentUserId);
  usePageTitle(profile ? `${profile.displayName} (@${profile.username})` : 'Student not found');

  const [tab, setTab] = useState<ProfileTab>('posts');
  const [shareOpen, setShareOpen] = useState(searchParams.get('share') === '1');
  const [avatarBuilderOpen, setAvatarBuilderOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get('share') === '1') setShareOpen(true);
  }, [searchParams]);

  useEffect(() => {
    setTab('posts');
  }, [profile?.id]);

  const closeShare = () => {
    setShareOpen(false);
    if (searchParams.has('share')) {
      const next = new URLSearchParams(searchParams);
      next.delete('share');
      setSearchParams(next, { replace: true });
    }
  };

  const stats = useMemo(
    () => calculateFocusStats(sessions, profile?.id ?? '', new Date()),
    [sessions, profile?.id],
  );

  const userPosts = useMemo(
    () =>
      posts
        .filter((p) => p.userId === profile?.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [posts, profile?.id],
  );

  const savedPosts = useMemo(() => {
    if (!profile) return [];
    const savedIds = saves
      .filter((s) => s.userId === profile.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((s) => s.postId);
    return savedIds
      .map((postId) => posts.find((p) => p.id === postId))
      .filter((p): p is Post => Boolean(p));
  }, [saves, posts, profile]);

  const achievementGroups = useMemo(
    () => [
      {
        key: 'streak',
        title: 'Streaks',
        description: 'Days in a row with at least one completed session. Missing a day resets the run.',
        icon: Flame,
        items: MILESTONES.map((n) => ({ label: `${n}-day streak`, earned: stats.longestStreak >= n })),
      },
      {
        key: 'sessions',
        title: 'Sessions',
        description: 'Every finished block of focus counts, whether recorded in the studio or logged by hand.',
        icon: Layers,
        items: [1, 10, 25, 50, 100, 250].map((n) => ({
          label: n === 1 ? 'First session logged' : `${n} sessions logged`,
          earned: stats.totalSessions >= n,
        })),
      },
      {
        key: 'focus',
        title: 'Focus hours',
        description: 'Time on task adds up. These unlock as your all-time focus climbs.',
        icon: Hourglass,
        items: [1, 5, 10, 25, 50, 100, 250].map((n) => ({
          label: `${n} hour${n === 1 ? '' : 's'} in focus`,
          earned: stats.totalFocusSec >= n * 3600,
        })),
      },
      {
        key: 'posts',
        title: 'Sharing the work',
        description: 'Unlocked by exporting and publishing timelapses to your feed.',
        icon: Send,
        items: [1, 5, 10].map((n) => ({
          label: n === 1 ? 'Published first timelapse' : `${n} timelapses published`,
          earned: userPosts.length >= n,
        })),
      },
    ],
    [stats.longestStreak, stats.totalSessions, stats.totalFocusSec, userPosts.length],
  );

  if (!profile) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-[640px] flex-col justify-center">
        <EmptyState
          icon={<UserRound size={21} />}
          eyebrow="404 · Student not found"
          title="We couldn’t find that student"
          description="This profile may belong to an account from another browser. Everything on TimeLarp lives locally on this device, so accounts don’t travel between them."
          action={
            <>
              <Link to="/explore" className={buttonStyles({ variant: 'dark', size: 'md' })}>
                Browse students
              </Link>
              <Link to="/" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                Back to feed
              </Link>
            </>
          }
        />
      </div>
    );
  }

  const followersCount =
    (profile.communityFollowers ?? 0) + follows.filter((f) => f.followingId === profile.id).length;
  const followingCount = follows.filter((f) => f.followerId === profile.id).length;
  const earnedCount = achievementGroups.reduce(
    (sum, group) => sum + group.items.filter((item) => item.earned).length,
    0,
  );
  const totalAchievements = achievementGroups.reduce((sum, group) => sum + group.items.length, 0);

  const activeTab: ProfileTab = tab === 'saved' && !isOwn ? 'posts' : tab;
  const tabItems: Array<{ id: ProfileTab; label: string; count?: number }> = [
    { id: 'posts', label: 'Posts', count: userPosts.length },
    { id: 'media', label: 'Media', count: userPosts.length },
    ...(isOwn ? [{ id: 'saved' as ProfileTab, label: 'Saved', count: savedPosts.length }] : []),
    { id: 'achievements', label: 'Badges', count: earnedCount },
  ];

  const handleAvatarSave = (config: AvatarConfig, dataUrl: string) => {
    if (!isOwn || !profile) return;
    updateProfile({ avatarConfig: config, avatar: dataUrl });
    toast.success('Avatar updated.');
  };

  return (
    <>
      <div className="mx-auto w-full max-w-[760px]">
        <section className="card overflow-hidden" aria-label={`${profile.displayName}’s profile`}>
          {/* Top compact header bar */}
          <div className="flex items-center gap-4 border-b border-line bg-surface px-4 py-2.5 sm:px-5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-2"
            >
              <ArrowLeft size={18} aria-hidden />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[17px] font-bold leading-tight tracking-[-0.025em] text-ink">
                {profile.displayName}
              </p>
              <p className="mt-0.5 text-[12px] leading-none text-muted tabular-nums">
                {pluralize(userPosts.length, 'post')}
              </p>
            </div>
            {isOwn && (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  aria-label="Share activity card"
                  title="Share activity card"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <Share2 size={16} aria-hidden />
                </button>
                <Link
                  to="/studio"
                  aria-label="Record session"
                  title="Record session"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-clay text-surface shadow-vermilion transition-colors hover:bg-clay-dark"
                >
                  <Video size={16} aria-hidden />
                </Link>
              </div>
            )}
          </div>

          {/* Banner */}
          <div className="relative h-36 overflow-hidden bg-[#181412] sm:h-44">
            {profile.banner ? (
              <img src={profile.banner} alt="" className="h-full w-full object-cover" />
            ) : (
              <>
                <div className="pointer-events-none absolute inset-0 surface-grid" aria-hidden />
                <div
                  className="pointer-events-none absolute -right-12 -top-24 h-[280px] w-[280px] rounded-full border border-white/10"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute -bottom-20 right-14 h-[200px] w-[200px] rounded-full border border-clay/45"
                  aria-hidden
                />
              </>
            )}
          </div>

          {/* Avatar + right-aligned action + identity */}
          <div className="px-4 pb-5 sm:px-6">
            <div className="flex items-end justify-between gap-3">
              <div className="-mt-11 sm:-mt-14">
                <span className="relative inline-flex rounded-full border-4 border-surface bg-surface leading-none shadow-card">
                  <Avatar
                    src={profile.avatar}
                    config={profile.avatarConfig}
                    name={profile.displayName}
                    size={104}
                  />
                  {isOwn && (
                    <button
                      type="button"
                      onClick={() => setAvatarBuilderOpen(true)}
                      aria-label="Customise avatar"
                      title="Customise avatar"
                      className="pressable absolute -bottom-0.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-clay text-surface shadow-vermilion transition-colors hover:bg-clay-dark"
                    >
                      <Palette size={14} aria-hidden />
                    </button>
                  )}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2 pb-1">
                {isOwn ? (
                  <button
                    type="button"
                    onClick={() => setEditProfileOpen(true)}
                    className="inline-flex h-9 items-center justify-center rounded-full border border-line-strong bg-surface px-4 text-[13.5px] font-bold leading-none text-ink transition-colors hover:border-ink hover:bg-surface-2/60"
                  >
                    Edit profile
                  </button>
                ) : (
                  <FollowButton userId={profile.id} size="md" />
                )}
              </div>
            </div>

            <div className="mt-3">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.025em] text-ink sm:text-[25px]">
                  {profile.displayName}
                </h1>
                {isOwn && (
                  <PixelBanner
                    variant="ticket"
                    size="sm"
                    fill="#FFFBF5"
                    stroke="#5B403B"
                    textColor="#5B403B"
                    rivet="#8A7773"
                  >
                    You
                  </PixelBanner>
                )}
                {profile.isDemo && (
                  <PixelBanner
                    variant="ribbon"
                    size="sm"
                    fill="#F9DDD8"
                    stroke="#B51D04"
                    textColor="#8E1703"
                    rivet="#B51D04"
                  >
                    Demo
                  </PixelBanner>
                )}
              </div>
              <p className="mt-0.5 text-[13.5px] text-muted">@{profile.username}</p>

              {profile.bio && (
                <p className="mt-2.5 max-w-[600px] whitespace-pre-line text-pretty text-[14px] leading-relaxed text-ink">
                  {profile.bio}
                </p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted">
                {profile.school && (
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap size={14} className="shrink-0" aria-hidden />
                    {profile.school.split(' · ')[0]}
                  </span>
                )}
                {profile.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={14} className="shrink-0" aria-hidden />
                    {profile.location}
                  </span>
                )}
                {profile.website && (
                  <a
                    href={profile.website}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 text-clay hover:underline hover:underline-offset-2"
                  >
                    <Link2 size={14} className="shrink-0" aria-hidden />
                    {profile.website.replace(/^https?:\/\//i, '')}
                  </a>
                )}
                {profile.birthDate && isValid(parseISO(profile.birthDate)) && (
                  <span className="inline-flex items-center gap-1.5">
                    <Cake size={14} className="shrink-0" aria-hidden />
                    Born {format(parseISO(profile.birthDate), 'MMMM d, yyyy')}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={14} className="shrink-0" aria-hidden />
                  Joined {format(new Date(profile.createdAt), 'MMMM yyyy')}
                </span>
              </div>

              {profile.interests.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {profile.interests.map((interest) => (
                    <PixelBanner
                      key={interest}
                      variant="scroll"
                      size="sm"
                      fill="#FFF8E8"
                      stroke="#5B403B"
                      textColor="#5B403B"
                      rivet="#8A7773"
                    >
                      {interest}
                    </PixelBanner>
                  ))}
                </div>
              )}

              {/* Inline X-rhythm stats customized for TimeLarp focus */}
              <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13.5px]">
                <span>
                  <strong className="font-bold text-ink tabular-nums">{formatCount(followingCount)}</strong>{' '}
                  <span className="text-muted">Following</span>
                </span>
                <span>
                  <strong className="font-bold text-ink tabular-nums">{formatCount(followersCount)}</strong>{' '}
                  <span className="text-muted">Followers</span>
                </span>
                <span>
                  <strong className="font-bold text-ink tabular-nums">{formatFocusTime(stats.totalFocusSec)}</strong>{' '}
                  <span className="text-muted">Focus</span>
                </span>
                {stats.currentStreak > 0 && (
                  <span>
                    <strong className="font-bold text-clay tabular-nums">{stats.currentStreak}d</strong>{' '}
                    <span className="text-muted">Streak</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Crisp full-width tab strip (no Reposts / Replies) */}
          <div
            role="tablist"
            aria-label="Profile sections"
            className="grid border-t border-line"
            style={{ gridTemplateColumns: `repeat(${tabItems.length}, minmax(0, 1fr))` }}
          >
            {tabItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'relative flex h-12 items-center justify-center gap-1.5 text-[13.5px] transition-colors hover:bg-surface-2/60',
                    active ? 'font-bold text-ink' : 'font-medium text-muted hover:text-ink',
                  )}
                >
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span className={cn('text-[11px] tabular-nums', active ? 'text-clay' : 'text-muted/70')}>
                      {item.count}
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden
                      className="absolute bottom-0 left-1/2 h-[3px] w-14 -translate-x-1/2 rounded-t-full bg-clay"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <div className="mt-4">
          {activeTab === 'posts' && (
            <>
              {userPosts.length === 0 ? (
                isOwn ? (
                  <EmptyState
                    icon={<Clapperboard size={21} />}
                    title="No posts yet"
                    description="Record a focus session and share it to your profile."
                    action={
                      <Link to="/studio" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                        <Video size={15} aria-hidden />
                        Record a session
                      </Link>
                    }
                  />
                ) : (
                  <EmptyState
                    compact
                    icon={<Clapperboard size={20} />}
                    title={`${profile.displayName.split(/\s+/)[0]} hasn’t posted yet`}
                    action={
                      <Link to="/explore" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                        Explore students
                      </Link>
                    }
                  />
                )
              ) : (
                <div className="-mt-4 divide-y divide-line border-x border-b border-line bg-paper">
                  {userPosts.map((post) => (
                    <PostCard key={post.id} post={post} autoPlay={false} />
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'media' && (
            <>
              {userPosts.length === 0 ? (
                isOwn ? (
                  <EmptyState
                    icon={<Clapperboard size={21} />}
                    eyebrow="Your first timelapse"
                    title="Your desk is ready for its close-up"
                    description="Record a session in the studio, add your widgets in the editor and publish it. Your timelapses will live here for your feed and your profile."
                    action={
                      <>
                        <Link to="/studio" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                          <Video size={15} aria-hidden />
                          Record a session
                        </Link>
                        {stats.totalSessions > 0 && (
                          <Button variant="secondary" size="md" icon={<Share2 size={15} aria-hidden />} onClick={() => setShareOpen(true)}>
                            Share activity card
                          </Button>
                        )}
                      </>
                    }
                  />
                ) : (
                  <EmptyState
                    compact
                    icon={<Clapperboard size={20} />}
                    eyebrow="No timelapses yet"
                    title={`${profile.displayName.split(/\s+/)[0]} hasn’t posted a timelapse yet`}
                    description="When they publish a session, it will show up right here."
                    action={
                      <Link to="/explore" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                        Explore other students
                      </Link>
                    }
                  />
                )
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  {userPosts.map((post) => (
                    <ProfilePostTile key={post.id} post={post} />
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'saved' && isOwn && (
            <>
              {savedPosts.length === 0 ? (
                <EmptyState
                  icon={<Bookmark size={21} />}
                  eyebrow="Your collection"
                  title="No saved sessions yet"
                  description="Tap the bookmark on any timelapse in your feed or Explore and it’ll be waiting here for the next time you need a nudge."
                  action={
                    <Link to="/explore" className={buttonStyles({ variant: 'dark', size: 'md' })}>
                      Explore sessions
                    </Link>
                  }
                />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  {savedPosts.map((post) => (
                    <ProfilePostTile key={post.id} post={post} />
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'achievements' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <p className="text-[12.5px] text-ink-soft">
                  <span className="font-bold text-ink">
                    {earnedCount} of {totalAchievements}
                  </span>{' '}
                  milestones unlocked · calculated from real sessions only.
                </p>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">
                  {pluralize(stats.totalSessions, 'session')} logged
                </span>
              </div>
              {achievementGroups.map((group) => {
                const GroupIcon = group.icon;
                const groupEarned = group.items.filter((item) => item.earned).length;
                const next = group.items.find((item) => !item.earned);
                return (
                  <section key={group.key} className="card p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-paper text-clay">
                        <GroupIcon size={18} aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <h3 className="text-[15px] font-bold tracking-[-0.01em] text-ink">{group.title}</h3>
                          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                            {groupEarned} / {group.items.length} unlocked
                          </span>
                        </div>
                        <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">{group.description}</p>
                      </div>
                    </div>
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {group.items.map((item) => (
                        <li
                          key={item.label}
                          className={cn(
                            'flex items-center gap-2.5 rounded-[11px] border px-3 py-2.5',
                            item.earned ? 'border-line bg-paper' : 'border-dashed border-line bg-surface',
                          )}
                        >
                          <span
                            className={cn(
                              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                              item.earned ? 'bg-clay text-surface' : 'bg-surface-2 text-muted',
                            )}
                          >
                            {item.earned ? <Award size={14} aria-hidden /> : <Lock size={12} aria-hidden />}
                          </span>
                          <span
                            className={cn(
                              'text-[12px] font-semibold leading-snug',
                              item.earned ? 'text-ink' : 'text-muted',
                            )}
                          >
                            {item.label}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {next && (
                      <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.09em] text-muted">
                        Next up · {next.label}
                      </p>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {isOwn && <ShareCardStudio open={shareOpen} onClose={closeShare} />}
      {isOwn && profile && (
        <EditProfileModal
          open={editProfileOpen}
          suspended={avatarBuilderOpen}
          onClose={() => setEditProfileOpen(false)}
          user={profile}
          followersCount={followersCount}
          followingCount={followingCount}
          onSave={(patch) => {
            updateProfile(patch);
            toast.success('Profile updated.');
          }}
          onOpenAvatarBuilder={() => setAvatarBuilderOpen(true)}
        />
      )}
      {isOwn && profile && avatarBuilderOpen && (
        <AvatarBuilder
          open={avatarBuilderOpen}
          onClose={() => setAvatarBuilderOpen(false)}
          name={profile.displayName}
          initial={profile.avatarConfig ?? makeAvatarConfig(profile.id, 0)}
          onSave={handleAvatarSave}
        />
      )}
    </>
  );
}
