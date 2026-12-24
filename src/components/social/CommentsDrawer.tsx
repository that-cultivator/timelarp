import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Send } from 'lucide-react';
import { Drawer } from '../ui/Drawer';
import { Avatar } from '../ui/Avatar';
import { SubjectBadge } from '../ui/SubjectBadge';
import { Button } from '../ui/Button';
import { useAppStore } from '../../store/useAppStore';
import { formatMessageTime } from '../../lib/utils';

interface CommentsDrawerProps {
  open: boolean;
  onClose: () => void;
  postId: string;
}

export function CommentsDrawer({ open, onClose, postId }: CommentsDrawerProps) {
  const post = useAppStore((s) => s.posts.find((p) => p.id === postId));
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const allComments = useAppStore((s) => s.comments);
  const addComment = useAppStore((s) => s.addComment);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const comments = useMemo(
    () =>
      allComments
        .filter((c) => c.postId === postId)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [allComments, postId],
  );

  useEffect(() => {
    if (!open) {
      setError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      listEndRef.current?.scrollIntoView({ block: 'end' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [open, comments.length]);

  if (!post) return null;
  const author = users.find((u) => u.id === post.userId);
  const currentUser = users.find((u) => u.id === currentUserId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Write something before posting.');
      textareaRef.current?.focus();
      return;
    }
    addComment(post.id, trimmed);
    setText('');
    setError(null);
    textareaRef.current?.focus();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Comments"
      subtitle={`${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}`}
      footer={
        currentUser ? (
          <form onSubmit={submit} className="flex items-end gap-2.5">
            <Avatar src={currentUser.avatar} config={currentUser.avatarConfig} name={currentUser.displayName} size={32} className="mb-0.5" />
            <div className="min-w-0 flex-1">
              <label htmlFor="comment-input" className="sr-only">
                Add a comment
              </label>
              <textarea
                ref={textareaRef}
                id="comment-input"
                rows={1}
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
                placeholder="Add a comment…"
                className="field-textarea min-h-[42px] max-h-28 py-2.5 text-[13px]"
              />
              {error && <p className="mt-1 text-[11.5px] font-medium text-danger">{error}</p>}
            </div>
            <Button
              type="submit"
              size="icon"
              variant="dark"
              aria-label="Post comment"
              disabled={!text.trim()}
              className="h-[42px] w-[42px] shrink-0"
              icon={<Send size={15} />}
            />
          </form>
        ) : (
          <p className="text-center text-[12.5px] text-ink-soft">Sign in to join the conversation.</p>
        )
      }
    >
      <div className="border-b border-line bg-paper px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          {author && (
            <Link to={`/profile/${author.id}`} onClick={onClose} className="shrink-0">
              <Avatar src={author.avatar} config={author.avatarConfig} name={author.displayName} size={34} />
            </Link>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-bold leading-tight text-ink">{post.title}</p>
            <p className="mt-1 truncate text-[11px] text-muted">
              @{author?.username ?? 'student'} · {post.subject}
            </p>
          </div>
          <Link to={`/post/${post.id}`} onClick={onClose} className="shrink-0" aria-label="Open session post">
            <SubjectBadge subject={post.subject} size="sm" />
          </Link>
        </div>
      </div>

      <div className="px-5 py-5 sm:px-6">
        {comments.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper text-ink-soft">
              <MessageCircle size={18} strokeWidth={1.8} />
            </span>
            <p className="text-[14px] font-bold text-ink">Start the conversation</p>
            <p className="mt-1 max-w-[240px] text-[12.5px] leading-relaxed text-ink-soft">
              Be the first to leave a note about this session.
            </p>
          </div>
        ) : (
          <ul className="space-y-5">
            {comments.map((comment) => {
              const user = users.find((u) => u.id === comment.userId);
              const isOwn = comment.userId === currentUserId;
              return (
                <li key={comment.id} className="flex items-start gap-3">
                  {user ? (
                    <Link to={`/profile/${user.id}`} onClick={onClose} className="shrink-0">
                      <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={32} />
                    </Link>
                  ) : (
                    <Avatar name="Student" size={32} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-[12.5px] font-bold text-ink">{user?.displayName ?? 'Student'}</span>
                      <span className="text-[11px] text-muted">
                        @{user?.username ?? 'student'} · {formatMessageTime(comment.createdAt)}
                      </span>
                      {isOwn && (
                        <span className="rounded-full bg-clay-soft px-1.5 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] text-clay-dark">
                          You
                        </span>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink-soft">
                      {comment.text}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div ref={listEndRef} className="h-1" />
      </div>
    </Drawer>
  );
}
