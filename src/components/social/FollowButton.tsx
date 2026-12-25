import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Avatar } from '../ui/Avatar';
import { cn } from '../../lib/utils';
import type { ButtonSize, ButtonVariant } from '../ui/Button';
import { buttonStyles } from '../ui/Button';

interface FollowButtonProps {
  userId: string;
  size?: ButtonSize;
  className?: string;
  fullWidth?: boolean;
  stopPropagation?: boolean;
  onConfirmOpenChange?: (open: boolean) => void;
}

export function FollowButton({
  userId,
  size = 'sm',
  className,
  fullWidth,
  stopPropagation,
  onConfirmOpenChange,
}: FollowButtonProps) {
  const currentUserId = useAppStore((s) => s.currentUserId);
  const targetUser = useAppStore((s) => s.users.find((u) => u.id === userId));
  const follows = useAppStore((s) => s.follows);
  const toggleFollow = useAppStore((s) => s.toggleFollow);
  const [confirmOpen, setConfirmOpenState] = useState(false);

  const setConfirmOpen = (open: boolean) => {
    setConfirmOpenState(open);
    onConfirmOpenChange?.(open);
  };

  useEffect(() => {
    if (!confirmOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirmOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [confirmOpen]);

  if (!currentUserId || currentUserId === userId) return null;
  const isFollowing = follows.some((f) => f.followerId === currentUserId && f.followingId === userId);
  const variant: ButtonVariant = isFollowing ? 'secondary' : 'dark';
  const handleText = targetUser ? `@${targetUser.username}` : 'this student';
  const displayName = targetUser?.displayName ?? 'this student';

  return (
    <>
      <button
        type="button"
        aria-pressed={isFollowing}
        aria-label={isFollowing ? 'Following — click to unfollow' : 'Follow'}
        onClick={(event) => {
          if (stopPropagation) {
            event.stopPropagation();
            event.preventDefault();
          }
          setConfirmOpen(true);
        }}
        className={buttonStyles({
          variant,
          size,
          className: cn(fullWidth && 'w-full', !isFollowing && 'min-w-[82px]', className),
        })}
      >
        {isFollowing ? <Check size={14} strokeWidth={2.4} aria-hidden /> : <Plus size={14} strokeWidth={2.4} aria-hidden />}
        {isFollowing ? 'Following' : 'Follow'}
      </button>

      {confirmOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-6"
            onClick={(event) => {
              event.stopPropagation();
            }}
          >
            <button
              type="button"
              aria-label="Cancel"
              tabIndex={-1}
              onClick={() => setConfirmOpen(false)}
              className="absolute inset-0 h-full w-full cursor-default bg-black/60 backdrop-blur-[2px] animate-fade-in"
            />
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={`follow-dialog-title-${userId}`}
              className="relative z-10 w-full max-w-[300px] overflow-hidden rounded-[22px] border border-line bg-surface text-center shadow-pop animate-scale-in"
            >
              <div className="flex flex-col items-center px-6 pb-5 pt-7">
                {targetUser && (
                  <Avatar
                    src={targetUser.avatar}
                    config={targetUser.avatarConfig}
                    name={targetUser.displayName}
                    size={68}
                    className="mb-4 ring-1 ring-line"
                  />
                )}
                <h3
                  id={`follow-dialog-title-${userId}`}
                  className="text-[15.5px] font-bold leading-snug tracking-[-0.02em] text-ink"
                >
                  {isFollowing ? `Unfollow ${handleText}?` : `Follow ${handleText}?`}
                </h3>
                <p className="mt-1.5 text-pretty text-[12.5px] leading-relaxed text-muted">
                  {isFollowing
                    ? `You can always follow ${displayName} again later.`
                    : `${displayName}’s focus timelapses will show up in your feed.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  toggleFollow(userId);
                  setConfirmOpen(false);
                }}
                className={cn(
                  'w-full border-t border-line py-3.5 text-[13.5px] font-bold leading-none transition-colors',
                  isFollowing
                    ? 'text-danger hover:bg-danger-soft/50'
                    : 'text-clay hover:bg-clay-soft/45',
                )}
              >
                {isFollowing ? 'Unfollow' : 'Follow'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="w-full border-t border-line py-3.5 text-[13.5px] font-medium leading-none text-ink-soft transition-colors hover:bg-surface-2/70 hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
