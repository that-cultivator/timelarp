import { Crown, Flame, Plus, Swords, Trophy } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { LiquidGlass } from '../ui/LiquidGlass';
import { useAppStore } from '../../store/useAppStore';
import { cn, formatCompactDuration } from '../../lib/utils';
import type { FriendlyBattle, User } from '../../types';

interface BattleCardProps {
  battle: FriendlyBattle;
  users: User[];
  currentUserId: string;
  compact?: boolean;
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

export function BattleCard({ battle, users, currentUserId, compact = false }: BattleCardProps) {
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
    <LiquidGlass
      variant={isActive ? 'obsidian' : 'surface'}
      interactive={false}
      specular={false}
      className={cn(
        'w-full max-w-[460px] p-4',
        isActive ? 'text-[#F7F2ED]' : 'text-ink',
        compact && 'max-w-full',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]',
              isActive
                ? 'bg-[#E52D40]/20 text-[#FF4D6A] ring-1 ring-[#E52D40]/40'
                : 'bg-surface-2 text-muted',
            )}
          >
            {isActive ? <Swords size={15} aria-hidden /> : <Trophy size={15} aria-hidden />}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'font-mono text-[9.5px] font-bold uppercase tracking-[0.1em]',
                  isActive ? 'text-[#FF5C75]' : 'text-muted',
                )}
              >
                {isActive ? 'Live battle' : 'Finished'}
              </span>
              <span className={cn('font-mono text-[9.5px]', isActive ? 'text-white/50' : 'text-muted')}>
                · {isActive ? formatTimeLeft(battle.endsAt) : battle.subject}
              </span>
            </div>
            <h3
              className={cn(
                'mt-0.5 truncate text-[15px] font-bold leading-snug tracking-[-0.015em]',
                isActive ? 'text-[#FFFBF5]' : 'text-ink',
              )}
            >
              {battle.title}
            </h3>
          </div>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full border px-2 py-1 font-mono text-[9.5px] font-bold leading-none tabular-nums',
            isActive
              ? 'border-white/15 bg-white/[0.08] text-white/85'
              : 'border-line bg-surface-2 text-ink-soft',
          )}
        >
          Goal {formatCompactDuration(goalSec)}
        </span>
      </div>

      {/* Leaderboard */}
      <ul className="mt-3.5 space-y-2">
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
                      'w-4 shrink-0 text-center font-mono text-[10px] font-bold tabular-nums',
                      isLeader
                        ? 'text-[#F5B441]'
                        : isActive
                          ? 'text-white/50'
                          : 'text-muted',
                    )}
                  >
                    {isLeader ? <Crown size={12} className="mx-auto fill-current" aria-hidden /> : idx + 1}
                  </span>
                  <Avatar src={user.avatar} config={user.avatarConfig} name={user.displayName} size={22} />
                  <span
                    className={cn(
                      'truncate font-semibold',
                      isMe ? (isActive ? 'text-white' : 'text-ink') : isActive ? 'text-white/80' : 'text-ink-soft',
                    )}
                  >
                    {isMe ? 'You' : user.displayName}
                  </span>
                </div>
                <span
                  className={cn(
                    'shrink-0 font-mono text-[10.5px] font-semibold tabular-nums',
                    isActive ? 'text-white/80' : 'text-ink-soft',
                  )}
                >
                  {formatCompactDuration(entry.sec)}
                  <span className={cn('ml-1 text-[9.5px]', isActive ? 'text-white/45' : 'text-muted')}>
                    {goalPct}%
                  </span>
                </span>
              </div>
              <div
                className={cn(
                  'ml-6 h-[5px] overflow-hidden rounded-full',
                  isActive ? 'bg-white/10' : 'bg-line',
                )}
              >
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    isLeader
                      ? 'bg-gradient-to-r from-[#F5B441] to-[#FFE082]'
                      : isMe
                        ? 'bg-gradient-to-r from-[#E52D40] to-[#FF5B73]'
                        : isActive
                          ? 'bg-white/45'
                          : 'bg-ink-soft/45',
                  )}
                  style={{ width: `${Math.max(entry.sec > 0 ? 6 : 0, pct)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {/* Actions */}
      {isActive && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          {!isParticipant ? (
            <button
              type="button"
              onClick={() => joinBattle(battle.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-clay px-3.5 text-[12px] font-bold text-white transition-colors hover:bg-clay-dark"
            >
              <Flame size={13} aria-hidden />
              Join battle
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              {[15, 30, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => logBattleMinutes(battle.id, mins)}
                  className="inline-flex h-7 items-center gap-0.5 rounded-full border border-white/15 bg-white/[0.08] px-2.5 font-mono text-[10.5px] font-bold text-white transition-colors hover:border-[#E52D40]/60 hover:bg-[#E52D40]/25"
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
              className="text-[11px] font-semibold text-white/55 transition-colors hover:text-white"
            >
              End
            </button>
          )}
        </div>
      )}
    </LiquidGlass>
  );
}
