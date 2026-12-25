import { useMemo, useState, type FormEvent, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Timer } from 'lucide-react';
import type { Post } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useToast } from '../ui/Toast';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';
import { SubjectBadge } from '../ui/SubjectBadge';
import { PixelBanner } from '../ui/PixelBanner';
import { FollowButton } from './FollowButton';
import { OwnerMenu } from './OwnerMenu';
import { UserHoverCard } from './UserHoverCard';
import { FeedVideo } from '../video/FeedVideo';
import { cn, formatCompactDuration, formatRelativePostTime } from '../../lib/utils';

interface PostCardProps {
  post: Post;
  variant?: 'feed' | 'detail';
  autoPlay?: boolean;
  className?: string;
}

/** Deterministic X-style compact count formatting (e.g. 35, 1.2K, 11K). */
function formatCompactCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (count >= 10_000) return `${Math.round(count / 1_000)}K`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(count);
}

function hashPostId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) % 1000;
  }
  return h / 1000;
}

/* Exact X / Twitter 24×24 action icon paths */
const XReplyIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18.75px] w-[18.75px] shrink-0 fill-current" aria-hidden>
    <path d="M1.751 10c0-4.42 3.584-8 8.005-8h4.366c4.49 0 8.129 3.64 8.129 8.13 0 2.96-1.607 5.68-4.196 7.11l-8.054 4.46v-3.69h-.067c-4.49.1-8.183-3.51-8.183-8.01zm8.005-6c-3.317 0-6.005 2.69-6.005 6 0 3.37 2.77 6.08 6.138 6.01l.351-.01h1.761v2.3l5.087-2.81c1.951-1.08 3.163-3.13 3.163-5.36 0-3.39-2.744-6.13-6.129-6.13H9.756z" />
  </svg>
);

const XHeartIcon = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-[18.75px] w-[18.75px] shrink-0 fill-current" aria-hidden>
    {filled ? (
      <path d="M20.884 13.19c-1.351 2.48-4.001 5.12-8.379 7.67l-.503.3-.504-.3c-4.379-2.55-7.029-5.19-8.382-7.67-1.36-2.5-1.41-4.86-.514-6.67.887-1.79 2.647-2.91 4.601-3.01 1.651-.09 3.368.56 4.798 2.01 1.429-1.45 3.146-2.1 4.796-2.01 1.954.1 3.714 1.22 4.601 3.01.896 1.81.846 4.17-.514 6.67z" />
    ) : (
      <path d="M16.697 5.5c-1.222-.06-2.679.51-3.89 2.16l-.805 1.09-.806-1.09C9.984 6.01 8.526 5.44 7.304 5.5c-1.243.07-2.349.78-2.91 1.91-.552 1.12-.633 2.78.479 4.82 1.074 1.97 3.257 4.27 7.129 6.61 3.87-2.34 6.052-4.64 7.126-6.61 1.111-2.04 1.03-3.7.477-4.82-.561-1.13-1.666-1.84-2.908-1.91zm4.187 7.69c-1.351 2.48-4.001 5.12-8.379 7.67l-.503.3-.504-.3c-4.379-2.55-7.029-5.19-8.382-7.67-1.36-2.5-1.41-4.86-.514-6.67.887-1.79 2.647-2.91 4.601-3.01 1.651-.09 3.368.56 4.798 2.01 1.429-1.45 3.146-2.1 4.796-2.01 1.954.1 3.714 1.22 4.601 3.01.896 1.81.846 4.17-.514 6.67z" />
    )}
  </svg>
);

const XViewsIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18.75px] w-[18.75px] shrink-0 fill-current" aria-hidden>
    <path d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-10h2L6 21H4zm9.248 0v-7h2v7h-2z" />
  </svg>
);

const XBookmarkIcon = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-[18.75px] w-[18.75px] shrink-0 fill-current" aria-hidden>
    {filled ? (
      <path d="M4 4.5C4 3.12 5.119 2 6.5 2h11C18.881 2 20 3.12 20 4.5v18.44l-8-5.71-8 5.71V4.5z" />
    ) : (
      <path d="M4 4.5C4 3.12 5.119 2 6.5 2h11C18.881 2 20 3.12 20 4.5v18.44l-8-5.71-8 5.71V4.5zM6.5 4c-.276 0-.5.22-.5.5v14.56l6-4.29 6 4.29V4.5c0-.28-.224-.5-.5-.5h-11z" />
    )}
  </svg>
);

const XShareIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18.75px] w-[18.75px] shrink-0 fill-current" aria-hidden>
    <path d="M12 2.59l5.7 5.7-1.41 1.42L13 6.41V16h-2V6.41l-3.3 3.3-1.41-1.42L12 2.59zM21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z" />
  </svg>
);

export function PostCard({ post, variant = 'feed', autoPlay, className }: PostCardProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const likes = useAppStore((s) => s.likes);
  const saves = useAppStore((s) => s.saves);
  const comments = useAppStore((s) => s.comments);
  const toggleLike = useAppStore((s) => s.toggleLike);
  const toggleSave = useAppStore((s) => s.toggleSave);
  const updatePost = useAppStore((s) => s.updatePost);
  const deletePost = useAppStore((s) => s.deletePost);
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(post.title);
  const [editCaption, setEditCaption] = useState(post.caption);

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
  const viewCount = Math.max(
    18,
    Math.round((likeCount * 14 + saveCount * 9 + commentCount * 11 + 87) * (0.85 + hashPostId(post.id) * 0.6)),
  );
  const isDetail = variant === 'detail';

  const handleCardClick = (event: MouseEvent<HTMLElement>) => {
    if (isDetail) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (
      target.closest('button, a, video, input, textarea, select, [data-video-area], [role="dialog"], [role="alertdialog"]')
    ) {
      return;
    }
    const selection = window.getSelection()?.toString();
    if (selection && selection.length > 0) return;
    navigate(`/post/${post.id}`);
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/post/${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Post link copied.');
    } catch {
      toast.info(url);
    }
  };

  return (
    <article
      onClick={handleCardClick}
      className={cn(
        'bg-transparent transition-colors',
        !isDetail && 'cursor-pointer hover:bg-surface-2/40',
        className,
      )}
      data-post-id={post.id}
      aria-labelledby={`post-title-${post.id}`}
    >
      <header className="flex items-start gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        <UserHoverCard userId={author.id} className="shrink-0">
          <Link to={`/profile/${author.id}`} aria-label={`${author.displayName}’s profile`} className="block shrink-0">
            <Avatar src={author.avatar} config={author.avatarConfig} name={author.displayName} size={42} />
          </Link>
        </UserHoverCard>
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <UserHoverCard userId={author.id} className="inline-flex min-w-0 max-w-full items-center">
                <Link
                  to={`/profile/${author.id}`}
                  className="truncate text-[14px] font-bold leading-tight tracking-[-0.015em] text-ink hover:underline hover:decoration-line-strong hover:underline-offset-2"
                >
                  {author.displayName}
                </Link>
              </UserHoverCard>
              <span className="truncate text-[13px] font-normal leading-tight text-muted">
                @{author.username}
              </span>
              <span className="text-[12px] leading-none text-muted/70" aria-hidden>
                ·
              </span>
              <time
                dateTime={post.createdAt}
                title={new Date(post.createdAt).toLocaleString()}
                className="shrink-0 text-[13px] font-normal leading-tight text-muted"
              >
                {formatRelativePostTime(post.createdAt)}
              </time>
              {isOwn && (
                <PixelBanner
                  variant="ticket"
                  size="sm"
                  fill="#FFFBF5"
                  stroke="#5B403B"
                  textColor="#5B403B"
                  rivet="#8A7773"
                  className="ml-0.5 shrink-0"
                >
                  You
                </PixelBanner>
              )}
            </div>
            {!isOwn ? (
              <FollowButton userId={author.id} stopPropagation className="shrink-0" />
            ) : (
              <OwnerMenu
                itemLabel="post"
                onEdit={() => {
                  setEditTitle(post.title);
                  setEditCaption(post.caption);
                  setEditOpen(true);
                }}
                onDelete={() => {
                  deletePost(post.id);
                  toast.success('Post deleted.');
                  if (isDetail) navigate('/');
                }}
                className="-mr-1.5"
              />
            )}
          </div>
        </div>
      </header>

      <div
        className={cn(
          'pb-3.5 pr-4 pt-1 sm:pr-5',
          isDetail ? 'pl-4 pt-3.5 sm:pl-5' : 'pl-[70px] sm:pl-[74px]',
        )}
      >
        <SubjectBadge subject={post.subject} activity={post.activity} size="sm" />
        {isDetail ? (
          <h1
            id={`post-title-${post.id}`}
            className="mt-2 text-balance font-feed text-[22px] font-extrabold leading-[1.25] tracking-[-0.02em] text-ink sm:text-[25px]"
          >
            {post.title}
          </h1>
        ) : (
          <h2
            id={`post-title-${post.id}`}
            className="mt-1.5 text-balance font-feed text-[18px] font-bold leading-[1.3] tracking-[-0.015em] text-ink sm:text-[19px]"
          >
            <Link to={`/post/${post.id}`} className="transition-colors hover:text-clay-dark">
              {post.title}
            </Link>
          </h2>
        )}
        {post.caption && (
          <p className="mt-1 whitespace-pre-line text-pretty font-feed text-[15px] leading-[1.45] text-ink">
            {post.caption}
          </p>
        )}
      </div>

      <div className={cn(isDetail ? 'px-2 sm:px-3' : 'pl-[70px] pr-4 sm:pl-[74px] sm:pr-5')}>
        <div
          data-video-area
          onClick={(event) => event.stopPropagation()}
          className="relative cursor-default overflow-hidden rounded-[13px] bg-[#121010]"
        >
          <FeedVideo
            recordingId={post.recordingId}
            autoPlay={autoPlay}
            alt={`${post.title} — study timelapse by ${author.displayName}`}
          />
          <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-[2px] border border-white/25 bg-black/75 px-2 py-1 font-mono text-[9.5px] font-bold uppercase leading-none tracking-[0.08em] text-white backdrop-blur-sm">
            <Timer size={11} aria-hidden />
            {formatCompactDuration(post.focusDurationSec)} focus
          </div>
        </div>
      </div>

      <footer
        onClick={(event) => event.stopPropagation()}
        className={cn(
          'flex cursor-default items-center justify-between gap-2 pb-2.5 pt-2',
          isDetail ? 'px-3 sm:px-4' : 'pl-[70px] pr-3 sm:pl-[74px] sm:pr-4',
        )}
      >
        <div className="flex flex-1 items-center gap-6 sm:gap-12">
          <button
            type="button"
            onClick={() => {
              if (isDetail) {
                const input = document.getElementById('reply-input') as HTMLTextAreaElement | null;
                if (input) {
                  input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  input.focus();
                }
              } else {
                navigate(`/post/${post.id}#comments`);
              }
            }}
            aria-label={`View replies (${commentCount})`}
            className="group inline-flex items-center gap-1 text-[13px] font-medium text-muted transition-colors hover:text-[#1D9BF0]"
          >
            <span className="-ml-2 flex h-[34px] w-[34px] items-center justify-center rounded-full transition-colors group-hover:bg-[#1D9BF0]/10">
              <XReplyIcon />
            </span>
            <span className="tabular-nums">{formatCompactCount(commentCount)}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleLike(post.id)}
            aria-pressed={liked}
            aria-label={liked ? `Unlike (${likeCount} likes)` : `Like (${likeCount} likes)`}
            className={cn(
              'group inline-flex items-center gap-1 text-[13px] font-medium transition-colors',
              liked ? 'text-clay' : 'text-muted hover:text-clay',
            )}
          >
            <span
              className={cn(
                '-ml-2 flex h-[34px] w-[34px] items-center justify-center rounded-full transition-all group-hover:bg-clay/10',
                liked && 'scale-105',
              )}
            >
              <XHeartIcon filled={liked} />
            </span>
            <span className="tabular-nums">{formatCompactCount(likeCount)}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <span
            aria-label={`${viewCount.toLocaleString()} views`}
            title={`${viewCount.toLocaleString()} views`}
            className="inline-flex items-center gap-1 pr-1.5 text-[13px] font-medium text-muted"
          >
            <span className="flex h-[34px] w-[26px] items-center justify-center">
              <XViewsIcon />
            </span>
            <span className="tabular-nums">{formatCompactCount(viewCount)}</span>
          </span>

          <button
            type="button"
            onClick={() => toggleSave(post.id)}
            aria-pressed={saved}
            aria-label={saved ? `Remove bookmark (${saveCount})` : `Bookmark (${saveCount})`}
            className={cn(
              'group flex h-[34px] w-[34px] items-center justify-center rounded-full transition-colors',
              saved ? 'text-[#1D9BF0] hover:bg-[#1D9BF0]/10' : 'text-muted hover:bg-[#1D9BF0]/10 hover:text-[#1D9BF0]',
            )}
          >
            <XBookmarkIcon filled={saved} />
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Share post link"
            title="Copy post link"
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-muted transition-colors hover:bg-[#1D9BF0]/10 hover:text-[#1D9BF0]"
          >
            <XShareIcon />
          </button>
        </div>
      </footer>

      {isOwn && (
        <Modal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          title="Edit post"
          maxWidth="md"
        >
          <form
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              if (!editTitle.trim()) return;
              updatePost(post.id, { title: editTitle, caption: editCaption });
              setEditOpen(false);
              toast.success('Post updated.');
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor={`edit-title-${post.id}`} className="field-label">
                Title
              </label>
              <input
                id={`edit-title-${post.id}`}
                type="text"
                maxLength={120}
                value={editTitle}
                onChange={(event) => setEditTitle(event.target.value)}
                className="field-input"
                required
              />
            </div>
            <div>
              <label htmlFor={`edit-caption-${post.id}`} className="field-label">
                Caption
              </label>
              <textarea
                id={`edit-caption-${post.id}`}
                rows={4}
                maxLength={800}
                value={editCaption}
                onChange={(event) => setEditCaption(event.target.value)}
                className="field-textarea"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="inline-flex h-9 items-center rounded-control border border-line-strong bg-surface px-4 text-[13px] font-semibold text-ink-soft transition-colors hover:border-ink hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!editTitle.trim()}
                className="inline-flex h-9 items-center rounded-control bg-ink px-4 text-[13px] font-bold text-surface transition-colors hover:bg-clay disabled:opacity-45"
              >
                Save changes
              </button>
            </div>
          </form>
        </Modal>
      )}
    </article>
  );
}
