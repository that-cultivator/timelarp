import { useEffect, useMemo } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, GraduationCap, SearchX, UserRound } from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { buttonStyles } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PostCard } from '../components/social/PostCard';
import { PostComments } from '../components/social/PostComments';
import { FollowButton } from '../components/social/FollowButton';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import { calculateFocusStats } from '../lib/stats';
import { formatCompactDuration } from '../lib/utils';

export function PostDetailPage() {
  const { postId } = useParams<{ postId: string }>();
  const { hash } = useLocation();
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const posts = useAppStore((s) => s.posts);
  const follows = useAppStore((s) => s.follows);
  const sessions = useAppStore((s) => s.sessions);

  const post = useMemo(() => posts.find((p) => p.id === postId), [posts, postId]);
  const author = useMemo(() => users.find((u) => u.id === post?.userId), [users, post?.userId]);

  usePageTitle(post ? post.title : 'Post not found');

  useEffect(() => {
    if (hash !== '#comments' || !post) return;
    const timer = window.setTimeout(() => {
      document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      (document.getElementById('reply-input') as HTMLTextAreaElement | null)?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [hash, post]);

  const stats = useMemo(
    () => calculateFocusStats(sessions, author?.id ?? '', new Date()),
    [sessions, author?.id],
  );

  const related = useMemo(
    () =>
      post
        ? posts
            .filter((p) => p.id !== post.id && p.subject === post.subject)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, 3)
        : [],
    [posts, post],
  );

  if (!post || !author) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-[640px] flex-col justify-center">
        <EmptyState
          icon={<SearchX size={21} />}
          eyebrow="404 · Post not found"
          title="That timelapse has left the building"
          description="The link may be old, or the post lived in another browser. Everything on TimeLarp is stored locally, so posts don’t travel between devices."
          action={
            <>
              <Link to="/" className={buttonStyles({ variant: 'dark', size: 'md' })}>
                Back to feed
              </Link>
              <Link to="/explore" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                Explore sessions
              </Link>
            </>
          }
        />
      </div>
    );
  }

  const followersCount =
    (author.communityFollowers ?? 0) + follows.filter((f) => f.followingId === author.id).length;
  const isOwn = author.id === currentUserId;

  return (
    <div className="mx-auto w-full max-w-[1060px]">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} aria-hidden />
        Back to feed
      </Link>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_312px] lg:items-start">
        <div className="min-w-0">
          <PostCard post={post} variant="detail" />
          <PostComments postId={post.id} />
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-6">
          <section className="card p-5" aria-label="About the student">
            <p className="eyebrow text-clay">About the student</p>
            <div className="mt-3.5 flex items-center gap-3">
              <Link to={`/profile/${author.id}`} className="shrink-0" aria-label={`${author.displayName}’s profile`}>
                <Avatar src={author.avatar} config={author.avatarConfig} name={author.displayName} size={52} />
              </Link>
              <div className="min-w-0">
                <Link
                  to={`/profile/${author.id}`}
                  className="block truncate text-[14.5px] font-bold leading-tight tracking-[-0.01em] text-ink hover:underline hover:decoration-line-strong hover:underline-offset-2"
                >
                  {author.displayName}
                </Link>
                <p className="mt-1 truncate text-[11.5px] text-muted">@{author.username}</p>
              </div>
            </div>

            {author.school && (
              <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-relaxed text-ink-soft">
                <GraduationCap size={14} className="mt-0.5 shrink-0 text-muted" aria-hidden />
                {author.school}
              </p>
            )}
            {author.bio && (
              <p className="mt-2.5 whitespace-pre-line text-pretty text-[12.5px] leading-relaxed text-ink-soft">
                {author.bio}
              </p>
            )}

            <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-[11px] border border-line bg-line">
              {[
                { label: 'Followers', value: followersCount.toLocaleString('en-US') },
                { label: 'Sessions', value: String(stats.totalSessions) },
                { label: 'Streak', value: `${stats.currentStreak}d` },
              ].map((cell) => (
                <div key={cell.label} className="bg-surface px-2.5 py-2.5 text-center">
                  <p className="font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                    {cell.label}
                  </p>
                  <p className="mt-1 text-[15px] font-extrabold tabular-nums leading-none tracking-[-0.02em] text-ink">
                    {cell.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4">
              {isOwn ? (
                <Link to="/profile" className={buttonStyles({ variant: 'secondary', size: 'md', className: 'w-full' })}>
                  <UserRound size={15} aria-hidden />
                  View your profile
                </Link>
              ) : (
                <FollowButton userId={author.id} size="md" fullWidth />
              )}
            </div>
          </section>

          <section className="card p-5" aria-label={`More timelapses in ${post.subject}`}>
            <p className="eyebrow text-ink-soft">More in {post.subject}</p>
            {related.length === 0 ? (
              <p className="mt-3 text-[12px] leading-relaxed text-muted">
                No other {post.subject} timelapses yet.{' '}
                <Link to="/explore" className="font-semibold text-clay-dark hover:underline hover:underline-offset-2">
                  Explore other subjects
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {related.map((item) => {
                  const itemAuthor = users.find((u) => u.id === item.userId);
                  return (
                    <li key={item.id} className="py-3 first:pt-1 last:pb-0">
                      <Link to={`/post/${item.id}`} className="group block">
                        <p className="text-balance font-serif text-[20px] leading-[1.06] tracking-[-0.01em] text-ink transition-colors group-hover:text-clay-dark">
                          {item.title}
                        </p>
                        <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.09em] text-muted">
                          {itemAuthor?.displayName ?? 'Student'} · {formatCompactDuration(item.focusDurationSec)}
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <p className="px-1.5 font-mono text-[9px] uppercase leading-relaxed tracking-[0.11em] text-muted">
            Local-first prototype · Reactions, comments and posts stay in this browser.
          </p>
        </aside>
      </div>
    </div>
  );
}
