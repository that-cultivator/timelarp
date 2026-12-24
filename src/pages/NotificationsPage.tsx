import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AtSign,
  Bell,
  BellOff,
  CheckCheck,
  Heart,
  MessageCircle,
  Trophy,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Avatar } from '../components/ui/Avatar';
import { Button, buttonStyles } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Tabs } from '../components/ui/Tabs';
import { useToast } from '../components/ui/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import { cn, formatNotificationTime } from '../lib/utils';
import type { AppNotification, NotificationType } from '../types';

type NotificationFilter = 'all' | 'unread' | NotificationType;

const TYPE_META: Record<NotificationType, { icon: LucideIcon; fg: string; bg: string; label: string }> = {
  like: { icon: Heart, fg: 'text-clay-dark', bg: 'bg-clay-soft', label: 'Likes' },
  comment: { icon: MessageCircle, fg: 'text-[#3F6E8A]', bg: 'bg-sky-soft', label: 'Comments' },
  follow: { icon: UserPlus, fg: 'text-moss-dark', bg: 'bg-moss-soft', label: 'Follows' },
  mention: { icon: AtSign, fg: 'text-[#8A6A1F]', bg: 'bg-butter-soft', label: 'Mentions' },
  achievement: { icon: Trophy, fg: 'text-[#6B527E]', bg: 'bg-plum-soft', label: 'Achievements' },
};

const FILTER_ORDER: NotificationType[] = ['like', 'comment', 'follow', 'mention', 'achievement'];

export function NotificationsPage() {
  usePageTitle('Notifications');
  const navigate = useNavigate();
  const toast = useToast();

  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);

  const [filter, setFilter] = useState<NotificationFilter>('all');

  const mine = useMemo(
    () =>
      notifications
        .filter((n) => n.userId === currentUserId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [notifications, currentUserId],
  );

  const unreadCount = mine.filter((n) => !n.read).length;
  const countOf = (type: NotificationType) => mine.filter((n) => n.type === type).length;

  const tabItems: Array<{ id: NotificationFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: mine.length },
    { id: 'unread', label: 'Unread', count: unreadCount },
    ...FILTER_ORDER.map((type) => ({ id: type as NotificationFilter, label: TYPE_META[type].label, count: countOf(type) })),
  ];

  const filtered = useMemo(() => {
    if (filter === 'all') return mine;
    if (filter === 'unread') return mine.filter((n) => !n.read);
    return mine.filter((n) => n.type === filter);
  }, [mine, filter]);

  const handleMarkAll = () => {
    if (unreadCount === 0) return;
    markAllNotificationsRead();
    toast.success('All caught up — every notification is marked as read.');
  };

  const handleOpen = (notification: AppNotification) => {
    if (!notification.read) markNotificationRead(notification.id);
    if (notification.postId) {
      navigate(`/post/${notification.postId}`);
      return;
    }
    if (notification.actorId && users.some((u) => u.id === notification.actorId)) {
      navigate(`/profile/${notification.actorId}`);
    }
  };

  const filterLabel = tabItems.find((tab) => tab.id === filter)?.label.toLowerCase() ?? 'notifications';

  return (
    <div className="mx-auto w-full max-w-[780px]">
      <PageHeader
        eyebrow="Notifications · What you missed"
        title={
          <>
            While you were <em>in flow.</em>
          </>
        }
        description="Likes, comments, new followers and milestone cheers from your corner of campus. Opening a notification marks it as read."
        actions={
          <Button
            variant="secondary"
            size="md"
            icon={<CheckCheck size={16} aria-hidden />}
            disabled={unreadCount === 0}
            onClick={handleMarkAll}
          >
            Mark all as read
          </Button>
        }
      />

      {mine.length === 0 ? (
        <EmptyState
          icon={<BellOff size={21} />}
          eyebrow="Inbox zero"
          title="All quiet for now"
          description="When someone likes your timelapse, leaves a comment, follows your desk or you unlock a milestone, it’ll land right here."
          action={
            <>
              <Link to="/explore" className={buttonStyles({ variant: 'dark', size: 'md' })}>
                Explore sessions
              </Link>
              <Link to="/studio" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                Record a session
              </Link>
            </>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div className="no-scrollbar min-w-0 flex-1 overflow-x-auto">
              <Tabs<NotificationFilter>
                ariaLabel="Notification filters"
                items={tabItems}
                value={filter}
                onChange={setFilter}
                className="min-w-max"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              compact
              icon={<Bell size={20} />}
              eyebrow={filter === 'unread' ? 'You’re all caught up' : `No ${filterLabel}`}
              title={filter === 'unread' ? 'Nothing unread — nice.' : `No ${filterLabel} yet`}
              description={
                filter === 'unread'
                  ? 'Every notification has been read. Switch back to All to look through your history.'
                  : 'When something shows up in this category, you’ll find it here. Try another filter in the meantime.'
              }
              action={
                filter !== 'all' ? (
                  <Button variant="secondary" size="md" onClick={() => setFilter('all')}>
                    Show all notifications
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <section className="card overflow-hidden" aria-label="Notifications list">
              <ul className="divide-y divide-line">
                {filtered.map((notification) => {
                  const meta = TYPE_META[notification.type];
                  const Icon = meta.icon;
                  const actor = notification.actorId
                    ? users.find((u) => u.id === notification.actorId)
                    : undefined;
                  const clickable = Boolean(notification.postId || actor);
                  return (
                    <li
                      key={notification.id}
                      className={cn('relative transition-colors', !notification.read && 'bg-clay-soft/30')}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpen(notification)}
                        aria-label={`${notification.read ? '' : 'Unread: '}${notification.title}. ${notification.body}`}
                        className={cn(
                          'flex w-full items-start gap-3.5 px-4 py-4 text-left transition-colors sm:px-5',
                          clickable ? 'hover:bg-paper' : 'cursor-default hover:bg-paper/60',
                        )}
                      >
                        {!notification.read && (
                          <span
                            className="absolute left-0 top-0 h-full w-[3px] bg-clay"
                            aria-hidden
                          />
                        )}
                        <span className="relative mt-0.5 shrink-0">
                          {actor ? (
                            <Avatar src={actor.avatar} config={actor.avatarConfig} name={actor.displayName} size={42} />
                          ) : (
                            <span
                              className={cn(
                                'flex h-[42px] w-[42px] items-center justify-center rounded-full',
                                meta.bg,
                                meta.fg,
                              )}
                            >
                              <Icon size={18} strokeWidth={1.9} aria-hidden />
                            </span>
                          )}
                          {actor && (
                            <span
                              className={cn(
                                'absolute -bottom-0.5 -right-0.5 flex h-[20px] w-[20px] items-center justify-center rounded-full border-2 border-surface',
                                meta.bg,
                                meta.fg,
                              )}
                            >
                              <Icon size={10.5} strokeWidth={2.3} aria-hidden />
                            </span>
                          )}
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-3">
                            <span
                              className={cn(
                                'min-w-0 text-[13px] leading-snug',
                                notification.read ? 'font-medium text-ink-soft' : 'font-bold text-ink',
                              )}
                            >
                              {notification.title}
                            </span>
                            <span className="shrink-0 pt-0.5 font-mono text-[9.5px] uppercase tracking-[0.04em] text-muted">
                              {formatNotificationTime(notification.createdAt)}
                            </span>
                          </span>
                          <span className="mt-1 block text-[12.5px] leading-relaxed text-ink-soft">
                            {notification.body}
                          </span>
                          {!notification.read && (
                            <span className="mt-2 inline-flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-clay-dark">
                              <span className="h-1.5 w-1.5 rounded-full bg-clay" aria-hidden />
                              New
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <p className="mt-5 text-center font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">
            {mine.length - unreadCount} read · {unreadCount} unread · stored locally
          </p>
        </>
      )}
    </div>
  );
}
