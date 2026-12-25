import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { PixelBanner } from '../ui/PixelBanner';
import { UserHoverCard } from './UserHoverCard';
import { useAppStore } from '../../store/useAppStore';
import { formatRelativePostTime } from '../../lib/utils';

interface PostCommentsProps {
  postId: string;
}

export function PostComments({ postId }: PostCommentsProps) {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const allComments = useAppStore((s) => s.comments);
  const addComment = useAppStore((s) => s.addComment);

  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const comments = useMemo(
    () =>
      allComments
        .filter((c) => c.postId === postId)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [allComments, postId],
  );

  const currentUser = users.find((u) => u.id === currentUserId);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Write something before replying.');
      textareaRef.current?.focus();
      return;
    }
    addComment(postId, trimmed);
    setText('');
    setError(null);
    textareaRef.current?.focus();
  };

  return (
    <section id="comments" aria-label="Replies" className="card mt-4 overflow-hidden">
      {/* Inline X-style reply composer */}
      <div className="border-b border-line px-4 py-4 sm:px-5">
        {currentUser ? (
          <form onSubmit={handleSubmit} className="flex items-start gap-3">
            <Avatar
              src={currentUser.avatar}
              config={currentUser.avatarConfig}
              name={currentUser.displayName}
              size={40}
              className="mt-0.5 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <label htmlFor="reply-input" className="sr-only">
                Post your reply
              </label>
              <textarea
                ref={textareaRef}
                id="reply-input"
                rows={2}
                maxLength={500}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Post your reply…"
                className="w-full resize-none bg-transparent py-1.5 text-[14.5px] leading-relaxed text-ink placeholder:text-muted focus:outline-none"
              />
              {error && <p className="mt-1 text-[12px] font-medium text-danger">{error}</p>}
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-line/70 pt-3">
                <span className="text-[11.5px] text-muted">
                  {comments.length} {comments.length === 1 ? 'reply' : 'replies'}
                </span>
                <button
                  type="submit"
                  disabled={!text.trim()}
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-ink px-4 text-[13px] font-bold leading-none text-surface transition-colors hover:bg-clay disabled:pointer-events-none disabled:opacity-40"
                >
                  Reply
                </button>
              </div>
            </div>
          </form>
        ) : (
          <p className="py-2 text-center text-[13px] text-ink-soft">Sign in to reply to this session.</p>
        )}
      </div>

      {/* Inline reply list */}
      {comments.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-10 text-center">
          <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-paper text-muted">
            <MessageCircle size={17} strokeWidth={1.8} aria-hidden />
          </span>
          <p className="text-[14px] font-bold text-ink">No replies yet</p>
          <p className="mt-1 max-w-[260px] text-[12.5px] leading-relaxed text-muted">
            Start the thread with a note about this session.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {comments.map((comment) => {
            const user = users.find((u) => u.id === comment.userId);
            const isOwn = comment.userId === currentUserId;
            return (
              <li key={comment.id} className="px-4 py-4 sm:px-5">
                <div className="flex items-start gap-3">
                  {user ? (
                    <UserHoverCard userId={user.id} className="shrink-0">
                      <Link to={`/profile/${user.id}`} className="block shrink-0">
                        <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={38} />
                      </Link>
                    </UserHoverCard>
                  ) : (
                    <Avatar name="Student" size={38} className="shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      {user ? (
                        <UserHoverCard userId={user.id} className="inline-flex min-w-0 items-center">
                          <Link
                            to={`/profile/${user.id}`}
                            className="truncate text-[13.5px] font-bold leading-tight text-ink hover:underline hover:decoration-line-strong hover:underline-offset-2"
                          >
                            {user.displayName}
                          </Link>
                        </UserHoverCard>
                      ) : (
                        <span className="text-[13.5px] font-bold leading-tight text-ink">Student</span>
                      )}
                      <span className="truncate text-[12.5px] text-muted">@{user?.username ?? 'student'}</span>
                      <span className="text-[12px] text-muted/70" aria-hidden>
                        ·
                      </span>
                      <time
                        dateTime={comment.createdAt}
                        title={new Date(comment.createdAt).toLocaleString()}
                        className="shrink-0 text-[12.5px] text-muted"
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
                    <p className="mt-1 whitespace-pre-wrap break-words text-[13.5px] leading-[1.6] text-ink-soft">
                      {comment.text}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
