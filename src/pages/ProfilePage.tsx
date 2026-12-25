import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Award,
  Bookmark,
  Clapperboard,
  Flame,
  GraduationCap,
  Heart,
  Hourglass,
  Layers,
  Lock,
  MessageCircle,
  Palette,
  Pencil,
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
import { Tabs } from '../components/ui/Tabs';
import { FeedVideo } from '../components/video/FeedVideo';
import { FollowButton } from '../components/social/FollowButton';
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

type ProfileTab = 'timelapses' | 'saved' | 'achievements';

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
      <div className="relative border-b border-ink/10 bg-ink">
        <FeedVideo recordingId={post.recordingId} alt={`${post.title} — study timelapse`} />
        <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-[2px] border border-surface/25 bg-ink/85 px-2 py-1 font-mono text-[9.5px] font-bold uppercase leading-none tracking-[0.08em] text-surface">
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
        <h3 className="mt-2.5 text-balance font-serif text-[23px] leading-[1.05] tracking-[-0.01em] text-ink">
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
  const { userId } = useParams<{ userId: string }>();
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

  const [tab, setTab] = useState<ProfileTab>('timelapses');
  const [shareOpen, setShareOpen] = useState(searchParams.get('share') === '1');
  const [avatarBuilderOpen, setAvatarBuilderOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get('share') === '1') setShareOpen(true);
  }, [searchParams]);

  useEffect(() => {
    setTab('timelapses');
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

  const activeTab: ProfileTab = tab === 'saved' && !isOwn ? 'timelapses' : tab;
  const tabItems: Array<{ id: ProfileTab; label: string; count?: number }> = [
    { id: 'timelapses', label: 'Timelapses', count: userPosts.length },
    ...(isOwn ? [{ id: 'saved' as ProfileTab, label: 'Saved', count: savedPosts.length }] : []),
    { id: 'achievements', label: 'Achievements', count: earnedCount },
  ];

  const statCells = [
    { label: 'Followers', value: formatCount(followersCount) },
    { label: 'Following', value: formatCount(followingCount) },
    { label: 'Total focus', value: formatFocusTime(stats.totalFocusSec) },
    { label: 'Sessions', value: String(stats.totalSessions) },
    { label: 'Current streak', value: `${stats.currentStreak} ${stats.currentStreak === 1 ? 'day' : 'days'}` },
  ];

  const handleAvatarSave = (config: AvatarConfig, dataUrl: string) => {
    if (!isOwn || !profile) return;
    updateProfile({ avatarConfig: config, avatar: dataUrl });
    toast.success('Avatar updated.');
  };

  return (
    <>
      <div className="mx-auto w-full max-w-[1040px]">
        <section className="card overflow-hidden" aria-label={`${profile.displayName}’s profile`}>
          <div className="relative h-28 overflow-hidden bg-ink sm:h-36">
            <div className="pointer-events-none absolute inset-0 surface-grid" aria-hidden />
            <div
              className="pointer-events-none absolute -right-10 -top-24 h-[260px] w-[260px] rounded-full border border-surface/10"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute right-16 -top-6 h-[150px] w-[150px] rounded-full border border-clay/40"
              aria-hidden
            />
            <p className="absolute left-5 top-5 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-surface/45 sm:left-7">
              Profile · @{profile.username}
            </p>
            <p className="absolute bottom-4 right-5 hidden font-serif text-[22px] italic leading-none text-surface/70 sm:block">
              The work is the content.
            </p>
          </div>

          <div className="px-5 pb-5 sm:px-7 sm:pb-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="-mt-12 sm:-mt-14">
                  <span className="relative inline-flex rounded-full border-4 border-surface bg-surface leading-none shadow-card">
                    <Avatar
                      src={profile.avatar}
                      config={profile.avatarConfig}
                      name={profile.displayName}
                      size={96}
                    />
                    {isOwn && (
                      <button
                        type="button"
                        onClick={() => setAvatarBuilderOpen(true)}
                        aria-label="Open avatar studio"
                        title="Customise avatar"
                        className="pressable absolute -bottom-0.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-clay text-surface shadow-vermilion transition-colors hover:bg-clay-dark"
                      >
                        <Palette size={14} aria-hidden />
                      </button>
                    )}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <h1 className="font-serif text-[36px] leading-[0.98] tracking-[-0.015em] text-ink sm:text-[42px]">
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
                      Demo account
                    </PixelBanner>
                  )}
                </div>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                  <span className="font-semibold text-ink-soft">@{profile.username}</span>
                  <span className="opacity-60">·</span>
                  <span>Joined {format(new Date(profile.createdAt), 'MMMM yyyy')}</span>
                </p>
                {profile.school && (
                  <p className="mt-2 flex items-center gap-1.5 text-[12.5px] font-medium text-ink-soft">
                    <GraduationCap size={15} className="shrink-0 text-muted" aria-hidden />
                    {profile.school}
                  </p>
                )}
                {profile.bio ? (
                  <p className="mt-3 max-w-[580px] whitespace-pre-line text-pretty text-[13.5px] leading-relaxed text-ink-soft">
                    {profile.bio}
                  </p>
                ) : (
                  isOwn && (
                    <p className="mt-3 text-[13px] text-muted">
                      No bio yet —{' '}
                      <Link to="/settings#profile" className="font-semibold text-clay-dark hover:underline hover:underline-offset-2">
                        add a line about what you study
                      </Link>
                      .
                    </p>
                  )
                )}
                {profile.interests.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-2">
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
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {isOwn ? (
                  <>
                    <Link to="/studio" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                      <Video size={15} aria-hidden />
                      Record session
                    </Link>
                    <Button
                      variant="secondary"
                      size="md"
                      icon={<Palette size={15} aria-hidden />}
                      onClick={() => setAvatarBuilderOpen(true)}
                    >
                      Customise avatar
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      icon={<Share2 size={15} aria-hidden />}
                      onClick={() => setShareOpen(true)}
                    >
                      Share activity card
                    </Button>
                    <Link to="/settings#profile" className={buttonStyles({ variant: 'ghost', size: 'md' })}>
                      <Pencil size={14} aria-hidden />
                      Edit profile
                    </Link>
                  </>
                ) : (
                  <FollowButton userId={profile.id} size="md" />
                )}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[13px] border border-line bg-line sm:grid-cols-5">
              {statCells.map((cell) => (
                <div key={cell.label} className="bg-surface px-4 py-3">
                  <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                    {cell.label}
                  </p>
                  <p className="mt-1.5 text-[19px] font-extrabold leading-none tabular-nums tracking-[-0.025em] text-ink">
                    {cell.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="no-scrollbar mt-6 overflow-x-auto">
          <Tabs<ProfileTab>
            ariaLabel="Profile sections"
            items={tabItems}
            value={activeTab}
            onChange={setTab}
            className="min-w-max"
          />
        </div>

        <div className="mt-5">
          {activeTab === 'timelapses' && (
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
