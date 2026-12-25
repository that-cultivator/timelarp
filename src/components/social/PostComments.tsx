import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Comment } from '../../types';
import { Avatar } from '../ui/Avatar';
import { PixelBanner } from '../ui/PixelBanner';
import { UserHoverCard } from './UserHoverCard';
import { OwnerMenu } from './OwnerMenu';
import { useToast } from '../ui/Toast';
import { useAppStore } from '../../store/useAppStore';
import { cn, formatRelativePostTime } from '../../lib/utils';

interface PostCommentsProps {
  postId: string;
}

const ReplyIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] shrink-0 fill-current" aria-hidden>
    <path d="M1.751 10c0-4.42 3.584-8 8.005-8h4.366c4.49 0 8.129 3.64 8.129 8.13 0 2.96-1.607 5.68-4.196 7.11l-8.054 4.46v-3.69h-.067c-4.49.1-8.183-3.51-8.183-8.01zm8.005-6c-3.317 0-6.005 2.69-6.005 6 0 3.37 2.77 6.08 6.138 6.01l.351-.01h1.761v2.3l5.087-2.81c1.951-1.08 3.163-3.13 3.163-5.36 0-3.39-2.744-6.13-6.129-6.13H9.756z" />
  </svg>
);

const HeartIcon = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] shrink-0 fill-current" aria-hidden>
    {filled ? (
      <path d="M20.884 13.19c-1.351 2.48-4.001 5.12-8.379 7.67l-.503.3-.504-.3c-4.379-2.55-7.029-5.19-8.382-7.67-1.36-2.5-1.41-4.86-.514-6.67.887-1.79 2.647-2.91 4.601-3.01 1.651-.09 3.368.56 4.798 2.01 1.429-1.45 3.146-2.1 4.796-2.01 1.954.1 3.714 1.22 4.601 3.01.896 1.81.846 4.17-.514 6.67z" />
    ) : (
      <path d="M16.697 5.5c-1.222-.06-2.679.51-3.89 2.16l-.805 1.09-.806-1.09C9.984 6.01 8.526 5.44 7.304 5.5c-1.243.07-2.349.78-2.91 1.91-.552 1.12-.633 2.78.479 4.82 1.074 1.97 3.257 4.27 7.129 6.61 3.87-2.34 6.052-4.64 7.126-6.61 1.111-2.04 1.03-3.7.477-4.82-.561-1.13-1.666-1.84-2.908-1.91zm4.187 7.69c-1.351 2.48-4.001 5.12-8.379 7.67l-.503.3-.504-.3c-4.379-2.55-7.029-5.19-8.382-7.67-1.36-2.5-1.41-4.86-.514-6.67.887-1.79 2.647-2.91 4.601-3.01 1.651-.09 3.368.56 4.798 2.01 1.429-1.45 3.146-2.1 4.796-2.01 1.954.1 3.714 1.22 4.601 3.01.896 1.81.846 4.17-.514 6.67z" />
    )}
  </svg>
);

const ViewsIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] shrink-0 fill-current" aria-hidden>
    <path d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-10h2L6 21H4zm9.248 0v-7h2v7h-2z" />
  </svg>
);

const BookmarkIcon = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] shrink-0 fill-current" aria-hidden>
    {filled ? (
      <path d="M4 4.5C4 3.12 5.119 2 6.5 2h11C18.881 2 20 3.12 20 4.5v18.44l-8-5.71-8 5.71V4.5z" />
    ) : (
      <path d="M4 4.5C4 3.12 5.119 2 6.5 2h11C18.881 2 20 3.12 20 4.5v18.44l-8-5.71-8 5.71V4.5zM6.5 4c-.276 0-.5.22-.5.5v14.56l6-4.29 6 4.29V4.5c0-.28-.224-.5-.5-.5h-11z" />
    )}
  </svg>
);

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] shrink-0 fill-current" aria-hidden>
    <path d="M12 2.59l5.7 5.7-1.41 1.42L13 6.41V16h-2V6.41l-3.3 3.3-1.41-1.42L12 2.59zM21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z" />
  </svg>
);

function commentViews(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) % 280;
  }
  return 24 + h;
}

interface CommentNodeProps {
  comment: Comment;
  postId: string;
  childrenByParent: Map<string, Comment[]>;
  depth: number;
  isLastSibling: boolean;
  likedIds: Set<string>;
  savedIds: Set<string>;
  expandedIds: Set<string>;
  replyingToId: string | null;
  onToggleLike: (id: string) => void;
  onToggleSave: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onSetReplying: (id: string | null) => void;
  onSubmitReply: (parentId: string, text: string) => void;
  onShare: () => void;
}

function CommentNode({
  comment,
  postId,
  childrenByParent,
  depth,
  isLastSibling,
  likedIds,
  savedIds,
  expandedIds,
  replyingToId,
  onToggleLike,
  onToggleSave,
  onToggleExpand,
  onSetReplying,
  onSubmitReply,
  onShare,
}: CommentNodeProps) {
  const toast = useToast();
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const updateComment = useAppStore((s) => s.updateComment);
  const deleteComment = useAppStore((s) => s.deleteComment);

  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(comment.text);
  const [replyText, setReplyText] = useState('');

  const user = users.find((u) => u.id === comment.userId);
  const currentUser = users.find((u) => u.id === currentUserId);
  const isOwn = comment.userId === currentUserId;
  const liked = likedIds.has(comment.id);
  const saved = savedIds.has(comment.id);
  const views = commentViews(comment.id);
  const replies = childrenByParent.get(comment.id) ?? [];
  const hasReplies = replies.length > 0;
  const isExpanded = expandedIds.has(comment.id);
  const isReplying = replyingToId === comment.id;
  const showThreadLineBelowAvatar = (hasReplies && isExpanded) || isReplying || (depth > 0 && !isLastSibling);
  const avatarSize = depth === 0 ? 38 : 32;

  const handleReplySubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) return;
    onSubmitReply(comment.id, trimmed);
    setReplyText('');
  };

  return (
    <div className={cn(depth === 0 ? 'px-4 pb-2 pt-3 sm:px-5' : 'pt-2.5')}>
      <div className="flex items-stretch gap-3">
        {/* Avatar + vertical thread connector rail */}
        <div className="flex shrink-0 flex-col items-center" style={{ width: avatarSize }}>
          {user ? (
            <UserHoverCard userId={user.id} className="shrink-0">
              <Link to={`/profile/${user.id}`} className="block shrink-0">
                <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={avatarSize} />
              </Link>
            </UserHoverCard>
          ) : (
            <Avatar name="Student" size={avatarSize} className="shrink-0" />
          )}
          {showThreadLineBelowAvatar && (
            <span className="mt-1.5 w-[2px] flex-1 rounded-full bg-line" aria-hidden />
          )}
        </div>

        {/* Mini-post content column */}
        <div className="min-w-0 flex-1 pb-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
              {user ? (
                <UserHoverCard userId={user.id} className="inline-flex min-w-0 items-center">
                  <Link
                    to={`/profile/${user.id}`}
                    className="truncate text-[14px] font-bold leading-tight text-ink hover:underline hover:decoration-line-strong hover:underline-offset-2"
                  >
                    {user.displayName}
                  </Link>
                </UserHoverCard>
              ) : (
                <span className="text-[14px] font-bold leading-tight text-ink">Student</span>
              )}
              <span className="truncate text-[13px] text-muted">@{user?.username ?? 'student'}</span>
              <span className="text-[12px] text-muted/70" aria-hidden>
                ·
              </span>
              <time
                dateTime={comment.createdAt}
                title={new Date(comment.createdAt).toLocaleString()}
                className="shrink-0 text-[13px] text-muted"
              >
                {formatRelativePostTime(comment.createdAt)}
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

            {isOwn && (
              <OwnerMenu
                itemLabel="reply"
                onEdit={() => {
                  setEditText(comment.text);
                  setEditing(true);
                }}
                onDelete={() => {
                  deleteComment(comment.id);
                  toast.success('Reply deleted.');
                }}
                className="-mr-1.5"
              />
            )}
          </div>

          {editing ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const trimmed = editText.trim();
                if (!trimmed) return;
                updateComment(comment.id, trimmed);
                setEditing(false);
                toast.success('Reply updated.');
              }}
              className="mt-2 space-y-2"
            >
              <input
                type="text"
                autoFocus
                maxLength={500}
                value={editText}
                onChange={(event) => setEditText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setEditing(false);
                    setEditText(comment.text);
                  }
                }}
                className="field-input py-2 text-[13.5px]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setEditText(comment.text);
                  }}
                  className="inline-flex h-7 items-center rounded-full px-3 text-[12px] font-semibold text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editText.trim()}
                  className="inline-flex h-7 items-center rounded-full bg-ink px-3.5 text-[12px] font-bold text-surface transition-colors hover:bg-clay disabled:opacity-40"
                >
                  Save
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-0.5 whitespace-pre-wrap break-words font-feed text-[15px] leading-[1.42] text-ink">
              {comment.text}
            </p>
          )}

          {/* X-style mini-post action bar */}
          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="flex items-center gap-5 sm:gap-9">
              <button
                type="button"
                onClick={() => onSetReplying(isReplying ? null : comment.id)}
                aria-label={`Reply to ${user?.displayName ?? 'student'}`}
                className={cn(
                  'group -ml-2 inline-flex h-[32px] items-center gap-1 rounded-full px-2 text-[12.5px] font-medium transition-colors hover:bg-[#1D9BF0]/10 hover:text-[#1D9BF0]',
                  isReplying ? 'text-[#1D9BF0]' : 'text-muted',
                )}
              >
                <ReplyIcon />
                {replies.length > 0 && <span className="tabular-nums">{replies.length}</span>}
              </button>

              <button
                type="button"
                onClick={() => onToggleLike(comment.id)}
                aria-pressed={liked}
                aria-label={liked ? 'Unlike reply' : 'Like reply'}
                className={cn(
                  'group -ml-2 inline-flex h-[32px] items-center gap-1 rounded-full px-2 text-[12.5px] font-medium transition-colors hover:bg-clay/10 hover:text-clay',
                  liked ? 'text-clay' : 'text-muted',
                )}
              >
                <HeartIcon filled={liked} />
                {liked && <span className="tabular-nums">1</span>}
              </button>
            </div>

            <div className="flex items-center gap-0.5">
              <span
                aria-label={`${views} views`}
                className="inline-flex h-[32px] items-center gap-1 pr-1.5 text-[12px] font-medium text-muted"
              >
                <ViewsIcon />
                <span className="tabular-nums">{views}</span>
              </span>

              <button
                type="button"
                onClick={() => onToggleSave(comment.id)}
                aria-pressed={saved}
                aria-label={saved ? 'Remove bookmark' : 'Bookmark reply'}
                className={cn(
                  'flex h-[32px] w-[32px] items-center justify-center rounded-full transition-colors hover:bg-[#1D9BF0]/10 hover:text-[#1D9BF0]',
                  saved ? 'text-[#1D9BF0]' : 'text-muted',
                )}
              >
                <BookmarkIcon filled={saved} />
              </button>

              <button
                type="button"
                onClick={onShare}
                aria-label="Share reply link"
                className="flex h-[32px] w-[32px] items-center justify-center rounded-full text-muted transition-colors hover:bg-[#1D9BF0]/10 hover:text-[#1D9BF0]"
              >
                <ShareIcon />
              </button>
            </div>
          </div>

          {/* Toggle nested replies link (like X's "Show replies") */}
          {hasReplies && (
            <button
              type="button"
              onClick={() => onToggleExpand(comment.id)}
              className="mt-1 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1D9BF0] hover:underline hover:underline-offset-2"
            >
              {isExpanded
                ? 'Hide replies'
                : `Show ${replies.length} ${replies.length === 1 ? 'reply' : 'replies'}`}
            </button>
          )}

          {/* Inline threaded reply composer attached under this comment */}
          {isReplying && currentUser && (
            <form onSubmit={handleReplySubmit} className="mt-2.5 flex items-center gap-2.5 rounded-[12px] border border-line bg-paper px-3 py-2">
              <Avatar
                src={currentUser.avatar}
                config={currentUser.avatarConfig}
                name={currentUser.displayName}
                size={28}
                className="shrink-0"
              />
              <input
                type="text"
                autoFocus
                maxLength={500}
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    onSetReplying(null);
                    setReplyText('');
                  }
                }}
                placeholder={`Reply to @${user?.username ?? 'student'}`}
                className="min-w-0 flex-1 bg-transparent text-[13.5px] text-ink placeholder:text-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  onSetReplying(null);
                  setReplyText('');
                }}
                className="shrink-0 text-[12px] font-medium text-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!replyText.trim()}
                className="inline-flex h-[28px] shrink-0 items-center justify-center rounded-full bg-ink px-3 text-[12px] font-bold leading-none text-surface transition-colors hover:bg-clay disabled:opacity-40"
              >
                Reply
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Nested child replies connected seamlessly along the left rail */}
      {hasReplies && isExpanded && (
        <div className={cn('mt-1', depth < 3 ? 'pl-[18px]' : '')}>
          {replies.map((child, idx) => (
            <CommentNode
              key={child.id}
              comment={child}
              postId={postId}
              childrenByParent={childrenByParent}
              depth={depth + 1}
              isLastSibling={idx === replies.length - 1}
              likedIds={likedIds}
              savedIds={savedIds}
              expandedIds={expandedIds}
              replyingToId={replyingToId}
              onToggleLike={onToggleLike}
              onToggleSave={onToggleSave}
              onToggleExpand={onToggleExpand}
              onSetReplying={onSetReplying}
              onSubmitReply={onSubmitReply}
              onShare={onShare}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function PostComments({ postId }: PostCommentsProps) {
  const toast = useToast();
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const allComments = useAppStore((s) => s.comments);
  const addComment = useAppStore((s) => s.addComment);

  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { rootComments, childrenByParent } = useMemo(() => {
    const postComments = allComments
      .filter((c) => c.postId === postId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const idSet = new Set(postComments.map((c) => c.id));
    const roots: Comment[] = [];
    const byParent = new Map<string, Comment[]>();

    for (const c of postComments) {
      if (c.parentId && idSet.has(c.parentId)) {
        const list = byParent.get(c.parentId) ?? [];
        list.push(c);
        byParent.set(c.parentId, list);
      } else {
        roots.push(c);
      }
    }
    return { rootComments: roots, childrenByParent: byParent };
  }, [allComments, postId]);

  const currentUser = users.find((u) => u.id === currentUserId);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Write something before replying.');
      inputRef.current?.focus();
      return;
    }
    addComment(postId, trimmed);
    setText('');
    setError(null);
    inputRef.current?.focus();
  };

  const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmitReply = (parentId: string, replyText: string) => {
    addComment(postId, replyText, parentId);
    setReplyingToId(null);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add(parentId);
      return next;
    });
  };

  const shareReply = async () => {
    const url = `${window.location.origin}/post/${postId}#comments`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Reply link copied.');
    } catch {
      toast.info(url);
    }
  };

  return (
    <section id="comments" aria-label="Replies" className="overflow-hidden">
      {/* Compact single-row X-style reply bar */}
      <div className="border-b border-line px-4 py-3 sm:px-5">
        {currentUser ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-3">
            <Avatar
              src={currentUser.avatar}
              config={currentUser.avatarConfig}
              name={currentUser.displayName}
              size={38}
              className="shrink-0"
            />
            <div className="min-w-0 flex-1">
              <label htmlFor="reply-input" className="sr-only">
                Post your reply
              </label>
              <input
                ref={inputRef}
                id="reply-input"
                type="text"
                maxLength={500}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="Post your reply"
                className="w-full bg-transparent py-1 text-[15px] text-ink placeholder:text-muted focus:outline-none"
              />
              {error && <p className="mt-0.5 text-[11.5px] font-medium text-danger">{error}</p>}
            </div>
            <button
              type="submit"
              disabled={!text.trim()}
              className="inline-flex h-[34px] shrink-0 items-center justify-center rounded-full bg-ink px-4 text-[13.5px] font-bold leading-none text-surface transition-colors hover:bg-clay disabled:pointer-events-none disabled:opacity-45"
            >
              Reply
            </button>
          </form>
        ) : (
          <p className="py-1.5 text-center text-[13px] text-ink-soft">Sign in to reply to this session.</p>
        )}
      </div>

      {/* Threaded X-style replies */}
      {rootComments.length === 0 ? (
        <p className="px-5 py-8 text-center text-[13px] text-muted">No replies yet. Be the first to reply.</p>
      ) : (
        <div className="divide-y divide-line">
          {rootComments.map((comment, idx) => (
            <CommentNode
              key={comment.id}
              comment={comment}
              postId={postId}
              childrenByParent={childrenByParent}
              depth={0}
              isLastSibling={idx === rootComments.length - 1}
              likedIds={likedIds}
              savedIds={savedIds}
              expandedIds={expandedIds}
              replyingToId={replyingToId}
              onToggleLike={(id) => toggleSet(setLikedIds, id)}
              onToggleSave={(id) => toggleSet(setSavedIds, id)}
              onToggleExpand={(id) => toggleSet(setExpandedIds, id)}
              onSetReplying={setReplyingToId}
              onSubmitReply={handleSubmitReply}
              onShare={() => void shareReply()}
            />
          ))}
        </div>
      )}
    </section>
  );
}
