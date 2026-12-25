import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Heart, MessageCircle, Timer } from 'lucide-react';
import type { Post } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { Avatar } from '../ui/Avatar';
import { SubjectBadge } from '../ui/SubjectBadge';
import { PixelBanner } from '../ui/PixelBanner';
import { FollowButton } from './FollowButton';
import { FeedVideo } from '../video/FeedVideo';
import { CommentsDrawer } from './CommentsDrawer';
import { cn, formatCompactDuration, formatPostDate } from '../../lib/utils';

interface PostCardProps {
  post: Post;
  variant?: 'feed' | 'detail';
  className?: string;
}

export function PostCard({ post, variant = 'feed', className }: PostCardProps) {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const likes = useAppStore((s) => s.likes);
  const saves = useAppStore((s) => s.saves);
  const comments = useAppStore((s) => s.comments);
  const toggleLike = useAppStore((s) => s.toggleLike);
  const toggleSave = useAppStore((s) => s.toggleSave);
  const [commentsOpen, setCommentsOpen] = useState(false);

  const author = users.find((u) => u.id === post.userId);

  const postLikes = useMemo(() => likes.filter((l) => l.postId === post.id), [likes, post.id]);
  const postSaves = useMemo(() => saves.filter((s) => s.postId === post.id), [saves, post.id]);
  const commentCount = useMemo(() => comments.filter((c) => c.postId === post.id).length, [comments, post.id]);

  if (!author) return null;

  const isOwn = post.userId === currentUserId;
  const liked = postLikes.some((l) => l.userId === currentUserId);
  const saved = postSaves.some((s) => s.userId === currentUserId);
  const likeCount = post.guestLikes + postLikes.length;
  const saveCount = post.guestSaves + postSaves.length;
  const isDetail = variant === 'detail';

  return (
    <article
      className={cn('card overflow-hidden', className)}
      data-post-id={post.id}
      aria-labelledby={`post-title-${post.id}`}
    >
      <header className="flex items-center gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        <Link to={`/profile/${author.id}`} aria-label={`${author.displayName}’s profile`} className="shrink-0">
          <Avatar src={author.avatar} config={author.avatarConfig} name={author.displayName} size={42} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              to={`/profile/${author.id}`}
              className="truncate text-[13.5px] font-bold leading-tight tracking-[-0.01em] text-ink hover:underline hover:decoration-line-strong hover:underline-offset-2"
            >
              {author.displayName}
            </Link>
            {isOwn && (
              <PixelBanner
                variant="ticket"
                size="sm"
                fill="#FFFBF5"
                stroke="#5B403B"
                textColor="#5B403B"
                rivet="#8A7773"
                className="shrink-0"
              >
                You
              </PixelBanner>
            )}
          </div>
          <p className="mt-1 truncate text-[11.5px] leading-none text-muted">
            @{author.username} <span className="px-0.5 opacity-60">·</span> {formatPostDate(post.createdAt)}
          </p>
        </div>
        {!isOwn && <FollowButton userId={author.id} />}
      </header>

      <div className="px-4 pb-3.5 pt-3.5 sm:px-5">
        <SubjectBadge subject={post.subject} activity={post.activity} size="sm" />
        {isDetail ? (
          <h1
            id={`post-title-${post.id}`}
            className="mt-2.5 text-balance font-serif text-[30px] leading-[1.04] tracking-[-0.01em] text-ink sm:text-[34px]"
          >
            {post.title}
          </h1>
        ) : (
          <h2
            id={`post-title-${post.id}`}
            className="mt-2.5 text-balance font-serif text-[27px] leading-[1.04] tracking-[-0.01em] text-ink sm:text-[30px]"
          >
            <Link to={`/post/${post.id}`} className="transition-colors hover:text-clay-dark">
              {post.title}
            </Link>
          </h2>
        )}
        {post.caption && (
          <p className="mt-2 whitespace-pre-line text-pretty text-[13.5px] leading-[1.62] text-ink-soft">
            {post.caption}
          </p>
        )}
      </div>

      <div className="px-2 sm:px-3">
        <div className="relative overflow-hidden rounded-[13px] border border-ink/10 bg-ink">
          <FeedVideo recordingId={post.recordingId} alt={`${post.title} — study timelapse by ${author.displayName}`} />
          <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-[2px] border border-surface/25 bg-ink/85 px-2 py-1 font-mono text-[9.5px] font-bold uppercase leading-none tracking-[0.08em] text-surface">
            <Timer size={11} aria-hidden />
            {formatCompactDuration(post.focusDurationSec)} focus
          </div>
        </div>
      </div>

      <footer className="flex items-center justify-between gap-2 px-3 pb-3 pt-2 sm:px-4">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => toggleLike(post.id)}
            aria-pressed={liked}
            aria-label={liked ? `Unlike (${likeCount} likes)` : `Like (${likeCount} likes)`}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-control px-2.5 text-[12.5px] font-semibold transition-colors',
              liked ? 'bg-clay-soft text-clay-dark' : 'text-ink-soft hover:bg-surface-2 hover:text-ink',
            )}
          >
            <Heart
              size={17}
              strokeWidth={liked ? 2.2 : 1.9}
              fill={liked ? 'currentColor' : 'none'}
              className={cn('transition-transform', liked && 'scale-110')}
              aria-hidden
            />
            <span className="font-mono text-[11.5px] font-medium tabular-nums">{likeCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            aria-label={`Open comments (${commentCount})`}
            className="inline-flex h-9 items-center gap-1.5 rounded-control px-2.5 text-[12.5px] font-semibold text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <MessageCircle size={17} strokeWidth={1.9} aria-hidden />
            <span className="font-mono text-[11.5px] font-medium tabular-nums">{commentCount}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleSave(post.id)}
            aria-pressed={saved}
            aria-label={saved ? `Remove from saved (${saveCount} saves)` : `Save session (${saveCount} saves)`}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-control px-2.5 text-[12.5px] font-semibold transition-colors',
              saved ? 'bg-moss-soft text-moss-dark' : 'text-ink-soft hover:bg-surface-2 hover:text-ink',
            )}
          >
            <Bookmark size={17} strokeWidth={saved ? 2.2 : 1.9} fill={saved ? 'currentColor' : 'none'} aria-hidden />
            <span className="font-mono text-[11.5px] font-medium tabular-nums">{saveCount}</span>
          </button>
        </div>
        {!isDetail ? (
          <Link
            to={`/post/${post.id}`}
            className="inline-flex h-9 items-center gap-1 rounded-control px-2.5 text-[12px] font-semibold text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
          >
            Open
            <ArrowUpRight size={14} aria-hidden />
          </Link>
        ) : (
          <span className="pr-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">
            {author.school.split(' · ')[0]}
          </span>
        )}
      </footer>

      <CommentsDrawer open={commentsOpen} onClose={() => setCommentsOpen(false)} postId={post.id} />
    </article>
  );
}
