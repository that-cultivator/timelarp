import { Check, Crown, Plus } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { useAppStore } from '../../store/useAppStore';
import { cn, formatCompactDuration } from '../../lib/utils';
import type { FriendlyBattle, User } from '../../types';

interface BattleCardProps {
  battle: FriendlyBattle;
  users: User[];
  currentUserId: string;
}

export function formatTimeLeft(endsAtIso: string): string {
  const diffMs = new Date(endsAtIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Ended';
  const totalMin = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

export function BattleCard({ battle, users, currentUserId }: BattleCardProps) {
  const joinBattle = useAppStore((s) => s.joinBattle);
  const logBattleMinutes = useAppStore((s) => s.logBattleMinutes);
  const endBattle = useAppStore((s) => s.endBattle);

  const userById = new Map(users.map((u) => [u.id, u]));
  const goalSec = Math.max(60, battle.goalMinutes * 60);
  const isActive = battle.status === 'active';
  const isParticipant = battle.participantIds.includes(currentUserId);
  const isCreator = battle.createdBy === currentUserId;

  const ranked = [...battle.participantIds]
    .map((id) => ({
      id,
      user: userById.get(id),
      sec: battle.progressSec[id] ?? 0,
    }))
    .filter((entry) => Boolean(entry.user))
    .sort((a, b) => b.sec - a.sec);

  return (
    <div
      className={cn(
        'w-full max-w-[420px] rounded-[10px] border border-line bg-paper p-3.5',
        isActive && 'border-l-[3px] border-l-clay',
      )}
    >
      {/* Clean title + single-line quiet metadata */}
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="truncate text-[14.5px] font-bold leading-snug tracking-[-0.015em] text-ink">
          {battle.title}
        </h3>
        <span
          className={cn(
            'shrink-0 text-[11px] font-semibold',
            isActive ? 'text-clay' : 'text-muted',
          )}
        >
          {isActive ? formatTimeLeft(battle.endsAt) : 'Finished'}
        </span>
      </div>
      <p className="mt-0.5 text-[11.5px] text-muted">
        {battle.subject} · {formatCompactDuration(goalSec)} goal
      </p>

      {/* Discord-Poll-style horizontal filled scoreboard rows */}
      <ul className="mt-3 space-y-1.5">
        {ranked.map((entry, idx) => {
          const user = entry.user!;
          const isMe = entry.id === currentUserId;
          const isWinner = idx === 0 && entry.sec > 0;
          const hitGoal = entry.sec >= goalSec;
          const fillPct = Math.min(100, Math.round((entry.sec / goalSec) * 100));

          return (
            <li
              key={entry.id}
              className="relative flex h-[38px] items-center justify-between gap-3 overflow-hidden rounded-[7px] border border-line/80 bg-surface px-2.5"
            >
              {/* True proportional progress fill behind the row */}
              <span
                aria-hidden
                className={cn(
                  'pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-300',
                  isWinner
                    ? 'bg-[#E0A12A]/20'
                    : isMe
                      ? 'bg-clay/15'
                      : 'bg-surface-2/80',
                )}
                style={{ width: `${fillPct}%` }}
              />

              <div className="relative z-[1] flex min-w-0 items-center gap-2">
                <span
                  className={cn(
                    'flex w-4 shrink-0 items-center justify-center font-mono text-[10.5px] font-bold tabular-nums',
                    isWinner ? 'text-[#E0A12A]' : 'text-muted',
                  )}
                >
                  {isWinner ? (
                    <Crown size={12} className="fill-current" aria-hidden />
                  ) : (
                    idx + 1
                  )}
                </span>
                <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={22} />
                <span
                  className={cn(
                    'truncate text-[13px]',
                    isMe ? 'font-bold text-ink' : 'font-medium text-ink-soft',
                  )}
                >
                  {isMe ? 'You' : user.displayName}
                </span>
              </div>

              <div className="relative z-[1] flex shrink-0 items-center gap-1.5 font-mono text-[11.5px] font-semibold tabular-nums text-ink">
                <span>{formatCompactDuration(entry.sec)}</span>
                {hitGoal && (
                  <Check
                    size={12}
                    strokeWidth={2.8}
                    className={isWinner ? 'text-[#E0A12A]' : 'text-moss'}
                    aria-label="Goal reached"
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* Actions (active battles only) */}
      {isActive && (
        <div className="mt-3 flex items-center justify-between gap-2">
          {!isParticipant ? (
            <button
              type="button"
              onClick={() => joinBattle(battle.id)}
              className="inline-flex h-7 items-center rounded-[6px] bg-clay px-3 text-[12px] font-semibold text-white transition-colors hover:bg-clay-dark"
            >
              Join
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              {[15, 30, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => logBattleMinutes(battle.id, mins)}
                  className="inline-flex h-7 items-center gap-0.5 rounded-[6px] border border-line bg-surface px-2.5 font-mono text-[11px] font-semibold text-ink transition-colors hover:border-clay hover:text-clay"
                >
                  <Plus size={10} aria-hidden />
                  {mins}m
                </button>
              ))}
            </div>
          )}
          {isCreator && (
            <button
              type="button"
              onClick={() => endBattle(battle.id)}
              className="text-[11.5px] font-medium text-muted transition-colors hover:text-clay"
            >
              End
            </button>
          )}
        </div>
      )}
    </div>
  );
}
