import { Crown, Flame, Plus, Swords, Trophy } from 'lucide-react';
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

  const leaderSec = ranked[0]?.sec ?? 0;

  return (
    <div
      className={cn(
        'w-full max-w-[440px] rounded-[6px] border border-l-[3px] p-3.5',
        isActive
          ? 'border-line border-l-clay bg-surface-2/45'
          : 'border-line border-l-muted/50 bg-paper/70',
      )}
    >
      {/* Discord rich-embed header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em]">
            {isActive ? (
              <Swords size={12} className="text-clay" aria-hidden />
            ) : (
              <Trophy size={12} className="text-muted" aria-hidden />
            )}
            <span className={isActive ? 'text-clay' : 'text-muted'}>
              {isActive ? 'Friendly battle' : 'Battle finished'}
            </span>
            <span className="font-normal text-muted">
              · {isActive ? formatTimeLeft(battle.endsAt) : battle.subject}
            </span>
          </div>
          <h3 className="mt-1 truncate text-[14.5px] font-bold leading-snug text-ink">
            {battle.title}
          </h3>
        </div>
        <span className="shrink-0 rounded-[4px] border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-soft tabular-nums">
          Goal {formatCompactDuration(goalSec)}
        </span>
      </div>

      {/* Compact ranked scoreboard */}
      <ul className="mt-3 space-y-2">
        {ranked.map((entry, idx) => {
          const user = entry.user!;
          const isMe = entry.id === currentUserId;
          const isLeader = idx === 0 && entry.sec > 0;
          const pct = Math.min(100, Math.round((entry.sec / Math.max(goalSec, leaderSec || 1)) * 100));
          const goalPct = Math.min(100, Math.round((entry.sec / goalSec) * 100));

          return (
            <li key={entry.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      'w-3.5 shrink-0 text-center font-mono text-[10px] font-bold tabular-nums',
                      isLeader ? 'text-[#E0A12A]' : 'text-muted',
                    )}
                  >
                    {isLeader ? <Crown size={11} className="mx-auto fill-current" aria-hidden /> : idx + 1}
                  </span>
                  <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={20} />
                  <span className={cn('truncate font-semibold', isMe ? 'text-ink' : 'text-ink-soft')}>
                    {isMe ? 'You' : user.displayName}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[10.5px] font-semibold text-ink-soft tabular-nums">
                  {formatCompactDuration(entry.sec)}
                  <span className="ml-1 text-[9.5px] text-muted">{goalPct}%</span>
                </span>
              </div>
              <div className="ml-[22px] h-[4px] overflow-hidden rounded-full bg-line">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    isLeader ? 'bg-[#E0A12A]' : isMe ? 'bg-clay' : 'bg-ink-soft/45',
                  )}
                  style={{ width: `${Math.max(entry.sec > 0 ? 5 : 0, pct)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {/* Compact Discord-style component buttons */}
      {isActive && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/80 pt-2.5">
          {!isParticipant ? (
            <button
              type="button"
              onClick={() => joinBattle(battle.id)}
              className="inline-flex h-7 items-center gap-1.5 rounded-[4px] bg-clay px-3 text-[12px] font-semibold text-white transition-colors hover:bg-clay-dark"
            >
              <Flame size={12} aria-hidden />
              Join battle
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              {[15, 30, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => logBattleMinutes(battle.id, mins)}
                  className="inline-flex h-7 items-center gap-0.5 rounded-[4px] border border-line bg-surface px-2.5 font-mono text-[10.5px] font-bold text-ink transition-colors hover:border-clay hover:bg-clay hover:text-white"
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
              className="text-[11px] font-medium text-muted transition-colors hover:text-clay"
            >
              End battle
            </button>
          )}
        </div>
      )}
    </div>
  );
}
