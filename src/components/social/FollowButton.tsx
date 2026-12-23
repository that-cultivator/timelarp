import { Check, Plus } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../lib/utils';
import type { ButtonSize, ButtonVariant } from '../ui/Button';
import { buttonStyles } from '../ui/Button';

interface FollowButtonProps {
  userId: string;
  size?: ButtonSize;
  className?: string;
  fullWidth?: boolean;
  stopPropagation?: boolean;
}

export function FollowButton({ userId, size = 'sm', className, fullWidth, stopPropagation }: FollowButtonProps) {
  const currentUserId = useAppStore((s) => s.currentUserId);
  const follows = useAppStore((s) => s.follows);
  const toggleFollow = useAppStore((s) => s.toggleFollow);

  if (!currentUserId || currentUserId === userId) return null;
  const isFollowing = follows.some((f) => f.followerId === currentUserId && f.followingId === userId);
  const variant: ButtonVariant = isFollowing ? 'secondary' : 'dark';

  return (
    <button
      type="button"
      aria-pressed={isFollowing}
      aria-label={isFollowing ? 'Following — click to unfollow' : 'Follow'}
      onClick={(event) => {
        if (stopPropagation) event.stopPropagation();
        toggleFollow(userId);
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
  );
}
