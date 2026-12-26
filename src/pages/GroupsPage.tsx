import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { format, isToday, isYesterday } from 'date-fns';
import {
  ArrowLeft,
  Crown,
  Hash,
  LogOut,
  Plus,
  Search,
  SendHorizontal,
  Swords,
  Users,
} from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { BattleCard, formatTimeLeft } from '../components/groups/BattleCard';
import { useToast } from '../components/ui/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import { SUBJECT_NAMES } from '../constants';
import { cn, formatCompactDuration } from '../lib/utils';

const GROUP_EMOJIS = ['⚡', '🧬', '📖', '🎯', '🧠', '🔥', '💻', '🎨'];
const GROUP_ACCENTS = ['#E52D40', '#0F766E', '#4A7C8C', '#8B5A73', '#E0A12A'];
const BATTLE_GOALS = [30, 60, 90, 120, 180];
const BATTLE_WINDOWS = [
  { hours: 2, label: '2h' },
  { hours: 6, label: '6h' },
  { hours: 24, label: '24h' },
  { hours: 168, label: '7d' },
];

const NAME_COLORS = ['#E52D40', '#2DD4BF', '#F5B441', '#78B4C8', '#C887A8'];

function formatDiscordTimestamp(iso: string): string {
  const d = new Date(iso);
  if (isToday(d)) return `Today at ${format(d, 'h:mm a')}`;
  if (isYesterday(d)) return `Yesterday at ${format(d, 'h:mm a')}`;
  return format(d, 'MMM d, h:mm a');
}

function formatShortTime(iso: string): string {
  return format(new Date(iso), 'h:mm a');
}

function memberColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return NAME_COLORS[Math.abs(hash) % NAME_COLORS.length];
}

function channelSlug(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'group';
}

export function GroupsPage() {
  usePageTitle('Groups');
  const { groupId: paramGroupId } = useParams<{ groupId?: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const groups = useAppStore((s) => s.groups ?? []);
  const groupMessages = useAppStore((s) => s.groupMessages ?? []);
  const battles = useAppStore((s) => s.battles ?? []);
  const createGroup = useAppStore((s) => s.createGroup);
  const toggleGroupMembership = useAppStore((s) => s.toggleGroupMembership);
  const sendGroupMessage = useAppStore((s) => s.sendGroupMessage);
  const startBattle = useAppStore((s) => s.startBattle);
  const logBattleMinutes = useAppStore((s) => s.logBattleMinutes);

  const [query, setQuery] = useState('');
  const [draftMsg, setDraftMsg] = useState('');
  const [showMemberRail, setShowMemberRail] = useState(true);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [newBattleOpen, setNewBattleOpen] = useState(false);
  const [showMobileChat, setShowMobileChat] = useState(Boolean(paramGroupId));
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Create group form state
  const [grpName, setGrpName] = useState('');
  const [grpDesc, setGrpDesc] = useState('');
  const [grpEmoji, setGrpEmoji] = useState(GROUP_EMOJIS[0]);
  const [grpAccent, setGrpAccent] = useState(GROUP_ACCENTS[0]);
  const [grpMembers, setGrpMembers] = useState<string[]>([]);

  // Start battle form state
  const [btlTitle, setBtlTitle] = useState('');
  const [btlSubject, setBtlSubject] = useState(SUBJECT_NAMES[0]);
  const [btlGoal, setBtlGoal] = useState(60);
  const [btlWindow, setBtlWindow] = useState(24);

  const userById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const otherUsers = useMemo(
    () => users.filter((u) => u.id !== currentUserId),
    [users, currentUserId],
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) => g.name.toLowerCase().includes(q) || g.description.toLowerCase().includes(q),
    );
  }, [groups, query]);

  const activeGroup = useMemo(() => {
    if (paramGroupId) return groups.find((g) => g.id === paramGroupId) ?? groups[0] ?? null;
    return groups[0] ?? null;
  }, [groups, paramGroupId]);

  useEffect(() => {
    if (paramGroupId) setShowMobileChat(true);
  }, [paramGroupId]);

  const activeMessages = useMemo(
    () =>
      activeGroup
        ? groupMessages
            .filter((m) => m.groupId === activeGroup.id)
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        : [],
    [groupMessages, activeGroup],
  );

  const activeBattle = useMemo(
    () =>
      activeGroup
        ? battles.find((b) => b.groupId === activeGroup.id && b.status === 'active') ?? null
        : null,
    [battles, activeGroup],
  );

  const battleById = useMemo(() => new Map(battles.map((b) => [b.id, b])), [battles]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, activeGroup?.id]);

  if (!currentUserId) return null;

  const isMember = Boolean(activeGroup && activeGroup.memberIds.includes(currentUserId));

  const selectGroup = (id: string) => {
    setShowMobileChat(true);
    navigate(`/groups/${id}`);
  };

  const handleSend = (event: FormEvent) => {
    event.preventDefault();
    if (!activeGroup || !draftMsg.trim()) return;
    if (!isMember) toggleGroupMembership(activeGroup.id);
    sendGroupMessage(activeGroup.id, draftMsg);
    setDraftMsg('');
  };

  const handleCreateGroup = (event: FormEvent) => {
    event.preventDefault();
    const created = createGroup({
      name: grpName,
      description: grpDesc,
      emoji: grpEmoji,
      accent: grpAccent,
      memberIds: grpMembers,
    });
    if (!created) {
      toast.error('Enter a group name.');
      return;
    }
    setGrpName('');
    setGrpDesc('');
    setGrpMembers([]);
    setNewGroupOpen(false);
    selectGroup(created.id);
  };

  const handleStartBattle = (event: FormEvent) => {
    event.preventDefault();
    if (!activeGroup) return;
    const created = startBattle({
      groupId: activeGroup.id,
      title: btlTitle,
      subject: btlSubject,
      goalMinutes: btlGoal,
      durationHours: btlWindow,
    });
    if (!created) {
      toast.error('Enter a battle title.');
      return;
    }
    setBtlTitle('');
    setNewBattleOpen(false);
  };

  const myBattleSec = activeBattle ? activeBattle.progressSec[currentUserId] ?? 0 : 0;
  const myBattleGoalPct = activeBattle
    ? Math.min(100, Math.round((myBattleSec / Math.max(60, activeBattle.goalMinutes * 60)) * 100))
    : 0;

  return (
    <div className="w-full">
      <div
        className={cn(
          'grid h-[calc(100dvh-118px)] min-h-[420px] w-full overflow-hidden bg-surface lg:h-dvh',
          showMemberRail ? 'lg:grid-cols-[248px_minmax(0,1fr)_228px]' : 'lg:grid-cols-[248px_minmax(0,1fr)]',
        )}
      >
        {/* ------------------- Left Channel Rail (Discord style) ------------------- */}
        <aside
          className={cn(
            'flex min-h-0 flex-col border-r border-line bg-paper',
            showMobileChat && activeGroup ? 'hidden lg:flex' : 'flex',
          )}
        >
          <div className="flex h-[50px] shrink-0 items-center justify-between gap-2 border-b border-line px-4">
            <h1 className="truncate text-[14.5px] font-bold tracking-[-0.015em] text-ink">Groups</h1>
            <button
              type="button"
              onClick={() => setNewGroupOpen(true)}
              aria-label="New group"
              title="New group"
              className="flex h-7 w-7 items-center justify-center rounded-[6px] text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <Plus size={16} strokeWidth={2.2} aria-hidden />
            </button>
          </div>

          <div className="px-2.5 pt-2.5">
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a group"
                className="h-8 w-full rounded-[6px] border border-line bg-surface pl-7 pr-2.5 text-[12px] text-ink placeholder:text-muted focus:border-line-strong focus:outline-none"
              />
            </div>
          </div>

          <p className="px-3.5 pb-1 pt-4 font-mono text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted">
            Study channels — {filteredGroups.length}
          </p>

          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
            {filteredGroups.map((group) => {
              const selected = activeGroup?.id === group.id;
              const liveBattle = battles.find((b) => b.groupId === group.id && b.status === 'active');
              return (
                <li key={group.id}>
                  <button
                    type="button"
                    onClick={() => selectGroup(group.id)}
                    className={cn(
                      'group flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left transition-colors',
                      selected
                        ? 'bg-surface-2 text-ink'
                        : 'text-ink-soft hover:bg-surface-2/55 hover:text-ink',
                    )}
                  >
                    <Hash size={15} className={cn('shrink-0', selected ? 'text-ink' : 'text-muted')} aria-hidden />
                    <span className={cn('min-w-0 flex-1 truncate text-[13.5px]', selected ? 'font-semibold' : 'font-medium')}>
                      {channelSlug(group.name)}
                    </span>
                    {liveBattle && (
                      <span
                        title="Live battle"
                        className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-clay/15 px-1.5 py-[2px] font-mono text-[8.5px] font-bold uppercase leading-none text-clay"
                      >
                        <Swords size={9} aria-hidden />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
            {filteredGroups.length === 0 && (
              <li className="px-3 py-6 text-center text-[12px] text-muted">No channels found.</li>
            )}
          </ul>
        </aside>

        {/* ------------------- Center Chat Stream (Discord style) ------------------- */}
        <section
          className={cn(
            'relative flex min-h-0 flex-col bg-surface',
            !showMobileChat && activeGroup ? 'hidden lg:flex' : 'flex',
          )}
        >
          {!activeGroup ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <Hash size={24} className="text-muted" aria-hidden />
              <p className="text-[14px] font-semibold text-ink">No group selected</p>
              <Button variant="primary" size="sm" onClick={() => setNewGroupOpen(true)}>
                New group
              </Button>
            </div>
          ) : (
            <>
              {/* Discord #channel header */}
              <header className="flex h-[50px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMobileChat(false)}
                    aria-label="Back to groups"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-ink-soft hover:bg-surface-2 lg:hidden"
                  >
                    <ArrowLeft size={16} aria-hidden />
                  </button>
                  <Hash size={18} className="shrink-0 text-muted" aria-hidden />
                  <h2 className="shrink-0 text-[14.5px] font-bold text-ink">
                    {channelSlug(activeGroup.name)}
                  </h2>
                  {activeGroup.description && (
                    <>
                      <span className="hidden h-4 w-px bg-line sm:block" aria-hidden />
                      <p className="hidden truncate text-[12.5px] text-muted sm:block">
                        {activeGroup.description}
                      </p>
                    </>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewBattleOpen(true)}
                    className="inline-flex h-7 items-center gap-1.5 rounded-[5px] bg-clay px-2.5 text-[12px] font-semibold text-white transition-colors hover:bg-clay-dark"
                  >
                    <Swords size={12} aria-hidden />
                    <span>Battle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMemberRail((prev) => !prev)}
                    aria-label="Toggle member list"
                    title="Members"
                    className={cn(
                      'hidden h-7 w-7 items-center justify-center rounded-[5px] transition-colors lg:flex',
                      showMemberRail
                        ? 'bg-surface-2 text-ink'
                        : 'text-ink-soft hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    <Users size={15} aria-hidden />
                  </button>
                </div>
              </header>

              {/* Slim active battle pinned bar */}
              {activeBattle && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-paper/70 px-4 py-2">
                  <div className="flex min-w-0 items-center gap-2 text-[12px]">
                    <Swords size={13} className="shrink-0 text-clay" aria-hidden />
                    <span className="truncate font-semibold text-ink">{activeBattle.title}</span>
                    <span className="hidden font-mono text-[10px] text-muted sm:inline">
                      {formatTimeLeft(activeBattle.endsAt)}
                    </span>
                    <div className="hidden h-[4px] w-20 overflow-hidden rounded-full bg-line sm:block">
                      <div
                        className="h-full rounded-full bg-clay transition-all duration-300"
                        style={{ width: `${myBattleGoalPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-ink-soft tabular-nums">
                      {formatCompactDuration(myBattleSec)}/{formatCompactDuration(activeBattle.goalMinutes * 60)}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {[15, 30].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => logBattleMinutes(activeBattle.id, m)}
                        className="inline-flex h-6 items-center gap-0.5 rounded-[4px] border border-line bg-surface px-2 font-mono text-[10px] font-bold text-ink transition-colors hover:border-clay hover:text-clay"
                      >
                        <Plus size={9} aria-hidden />
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Discord flat left-aligned message log */}
              <div className="min-h-0 flex-1 overflow-y-auto py-4">
                {/* Channel welcome marker */}
                <div className="mb-5 px-4 pb-4 border-b border-line/70">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-[22px]">
                    {activeGroup.emoji}
                  </div>
                  <h3 className="mt-3 text-[22px] font-bold tracking-[-0.02em] text-ink">
                    #{channelSlug(activeGroup.name)}
                  </h3>
                  {activeGroup.description && (
                    <p className="mt-1 text-[13px] text-muted">{activeGroup.description}</p>
                  )}
                </div>

                <div className="space-y-0.5">
                  {activeMessages.map((msg, idx) => {
                    const prev = idx > 0 ? activeMessages[idx - 1] : null;
                    const sender = userById.get(msg.senderId);
                    const isMe = msg.senderId === currentUserId;
                    const grouped =
                      msg.kind === 'chat' &&
                      prev &&
                      prev.kind === 'chat' &&
                      prev.senderId === msg.senderId &&
                      new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;

                    if (msg.kind === 'system') {
                      return (
                        <div
                          key={msg.id}
                          className="flex items-center gap-2 px-4 py-1 text-[12px] text-muted hover:bg-surface-2/30"
                        >
                          <span className="w-[40px] shrink-0 text-right font-mono text-[9.5px] opacity-60">
                            <Swords size={12} className="ml-auto text-clay/70" aria-hidden />
                          </span>
                          <span>
                            <strong className="font-semibold text-ink-soft">
                              {sender ? (isMe ? 'You' : sender.displayName) : 'Someone'}
                            </strong>{' '}
                            {msg.text.toLowerCase()}
                          </span>
                          <span className="ml-1 font-mono text-[9.5px] opacity-55">
                            {formatShortTime(msg.createdAt)}
                          </span>
                        </div>
                      );
                    }

                    if (msg.kind === 'battle' && msg.battleId) {
                      const battle = battleById.get(msg.battleId);
                      if (!battle) return null;
                      return (
                        <div
                          key={msg.id}
                          className="flex items-start gap-3.5 px-4 py-2 hover:bg-surface-2/30"
                        >
                          <div className="shrink-0 pt-0.5">
                            {sender ? (
                              <Avatar src={sender.avatar} config={sender.avatarConfig} name={sender.displayName} size={38} />
                            ) : (
                              <div className="h-[38px] w-[38px] rounded-full bg-surface-2" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="mb-1.5 flex items-baseline gap-2">
                              <span
                                className="text-[13.5px] font-semibold leading-none"
                                style={{ color: sender ? memberColor(sender.id) : undefined }}
                              >
                                {sender ? (isMe ? `${sender.displayName} (you)` : sender.displayName) : 'Student'}
                              </span>
                              <span className="text-[10.5px] text-muted">
                                {formatDiscordTimestamp(msg.createdAt)}
                              </span>
                            </div>
                            <BattleCard battle={battle} users={users} currentUserId={currentUserId} />
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          'group/msg flex items-start gap-3.5 px-4 hover:bg-surface-2/35',
                          grouped ? 'py-[2px]' : 'mt-2.5 py-1',
                        )}
                      >
                        {grouped ? (
                          <span className="w-[38px] shrink-0 pt-[3px] text-right font-mono text-[9px] text-muted opacity-0 group-hover/msg:opacity-100">
                            {format(new Date(msg.createdAt), 'h:mm')}
                          </span>
                        ) : (
                          <div className="shrink-0 pt-0.5">
                            {sender ? (
                              <Avatar src={sender.avatar} config={sender.avatarConfig} name={sender.displayName} size={38} />
                            ) : (
                              <div className="h-[38px] w-[38px] rounded-full bg-surface-2" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          {!grouped && (
                            <div className="mb-0.5 flex items-baseline gap-2">
                              <span
                                className="text-[13.5px] font-semibold leading-tight"
                                style={{ color: sender ? memberColor(sender.id) : undefined }}
                              >
                                {sender ? (isMe ? `${sender.displayName} (you)` : sender.displayName) : 'Student'}
                              </span>
                              <span className="text-[10.5px] text-muted">
                                {formatDiscordTimestamp(msg.createdAt)}
                              </span>
                            </div>
                          )}
                          <p className="whitespace-pre-wrap break-words font-feed text-[14.5px] leading-[1.42] text-ink">
                            {msg.text}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div ref={messagesEndRef} />
              </div>

              {/* Discord inset message composer */}
              <div className="shrink-0 px-4 pb-4 pt-1">
                <form
                  onSubmit={handleSend}
                  className="flex h-[44px] items-center gap-2.5 rounded-[10px] border border-line bg-surface-2/55 px-3 transition-colors focus-within:border-line-strong"
                >
                  <button
                    type="button"
                    onClick={() => setNewBattleOpen(true)}
                    title="Start friendly battle"
                    aria-label="Start friendly battle"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink-soft/20 text-ink-soft transition-colors hover:bg-clay hover:text-white"
                  >
                    <Plus size={14} strokeWidth={2.5} aria-hidden />
                  </button>
                  <input
                    type="text"
                    value={draftMsg}
                    onChange={(e) => setDraftMsg(e.target.value)}
                    placeholder={`Message #${channelSlug(activeGroup.name)}`}
                    className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-ink placeholder:text-muted focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!draftMsg.trim()}
                    aria-label="Send message"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-clay transition-colors hover:bg-clay/15 disabled:text-muted disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    <SendHorizontal size={17} aria-hidden />
                  </button>
                </form>
              </div>
            </>
          )}
        </section>

        {/* ------------------- Right Member Rail (Discord style) ------------------- */}
        {showMemberRail && activeGroup && (
          <aside className="hidden min-h-0 flex-col border-l border-line bg-paper lg:flex">
            <div className="flex h-[50px] shrink-0 items-center justify-between border-b border-line px-3.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                Members — {activeGroup.memberIds.length}
              </span>
              <button
                type="button"
                onClick={() => toggleGroupMembership(activeGroup.id)}
                title={isMember ? 'Leave group' : 'Join group'}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted transition-colors hover:text-clay"
              >
                <LogOut size={12} aria-hidden />
                {isMember ? 'Leave' : 'Join'}
              </button>
            </div>

            <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 py-2.5">
              {activeGroup.memberIds.map((id) => {
                const u = userById.get(id);
                if (!u) return null;
                const isOwner = id === activeGroup.createdBy;
                const battleSec = activeBattle?.progressSec[id] ?? 0;
                return (
                  <li
                    key={id}
                    className="flex items-center gap-2.5 rounded-[6px] px-2 py-1.5 transition-colors hover:bg-surface-2/60"
                  >
                    <Avatar src={u.avatar} config={u.avatarConfig} name={u.displayName} size={30} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span
                          className="truncate text-[13px] font-semibold leading-tight"
                          style={{ color: memberColor(u.id) }}
                        >
                          {id === currentUserId ? 'You' : u.displayName}
                        </span>
                        {isOwner && <Crown size={11} className="shrink-0 fill-[#E0A12A] text-[#E0A12A]" aria-hidden />}
                      </div>
                      <p className="truncate text-[10.5px] text-muted">
                        {activeBattle && battleSec > 0
                          ? `${formatCompactDuration(battleSec)} in battle`
                          : `@${u.username}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}
      </div>

      {/* --------------------------- Create Group Modal --------------------------- */}
      <Modal open={newGroupOpen} onClose={() => setNewGroupOpen(false)} title="New group" maxWidth="sm">
        <form onSubmit={handleCreateGroup} className="space-y-4">
          <div>
            <label htmlFor="grp-name" className="field-label">
              Name
            </label>
            <input
              id="grp-name"
              type="text"
              maxLength={40}
              required
              value={grpName}
              onChange={(e) => setGrpName(e.target.value)}
              placeholder="Finals grind"
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="grp-desc" className="field-label">
              Topic <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="grp-desc"
              type="text"
              maxLength={80}
              value={grpDesc}
              onChange={(e) => setGrpDesc(e.target.value)}
              placeholder="Nightly timers and check-ins"
              className="field-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="field-label">Icon</p>
              <div className="flex flex-wrap gap-1.5">
                {GROUP_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setGrpEmoji(em)}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-[7px] border text-[15px] transition-colors',
                      grpEmoji === em ? 'border-ink bg-surface-2' : 'border-line hover:border-line-strong',
                    )}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="field-label">Color</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {GROUP_ACCENTS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setGrpAccent(hex)}
                    aria-label={`Accent ${hex}`}
                    className={cn(
                      'h-7 w-7 rounded-full transition-transform',
                      grpAccent === hex ? 'scale-110 ring-2 ring-ink ring-offset-2 ring-offset-surface' : 'hover:scale-105',
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="field-label">Invite members</p>
            <div className="flex max-h-[150px] flex-wrap gap-1.5 overflow-y-auto">
              {otherUsers.map((u) => {
                const picked = grpMembers.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      setGrpMembers((prev) =>
                        prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id],
                      )
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-[11.5px] font-semibold transition-colors',
                      picked
                        ? 'border-ink bg-ink text-surface'
                        : 'border-line bg-paper text-ink-soft hover:border-line-strong hover:text-ink',
                    )}
                  >
                    <Avatar src={u.avatar} config={u.avatarConfig} name={u.displayName} size={20} />
                    {u.displayName.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="ghost" size="sm" onClick={() => setNewGroupOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={!grpName.trim()}>
              Create
            </Button>
          </div>
        </form>
      </Modal>

      {/* --------------------------- Start Battle Modal --------------------------- */}
      <Modal open={newBattleOpen} onClose={() => setNewBattleOpen(false)} title="Start a friendly battle" maxWidth="sm">
        <form onSubmit={handleStartBattle} className="space-y-4">
          <div>
            <label htmlFor="btl-title" className="field-label">
              Battle name
            </label>
            <input
              id="btl-title"
              type="text"
              maxLength={48}
              required
              value={btlTitle}
              onChange={(e) => setBtlTitle(e.target.value)}
              placeholder="Sunday algorithm lock-in"
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="btl-subject" className="field-label">
              Subject
            </label>
            <Select
              id="btl-subject"
              ariaLabel="Battle subject"
              value={btlSubject}
              onChange={setBtlSubject}
              options={SUBJECT_NAMES.map((name) => ({ value: name, label: name }))}
            />
          </div>

          <div>
            <p className="field-label">Focus goal</p>
            <div className="grid grid-cols-5 gap-1.5">
              {BATTLE_GOALS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setBtlGoal(m)}
                  className={cn(
                    'h-9 rounded-[7px] border font-mono text-[11.5px] font-bold transition-colors',
                    btlGoal === m
                      ? 'border-ink bg-ink text-surface'
                      : 'border-line bg-paper text-ink-soft hover:border-line-strong',
                  )}
                >
                  {formatCompactDuration(m * 60)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="field-label">Duration</p>
            <div className="grid grid-cols-4 gap-1.5">
              {BATTLE_WINDOWS.map((w) => (
                <button
                  key={w.hours}
                  type="button"
                  onClick={() => setBtlWindow(w.hours)}
                  className={cn(
                    'h-9 rounded-[7px] border font-mono text-[11.5px] font-bold transition-colors',
                    btlWindow === w.hours
                      ? 'border-clay bg-clay text-white'
                      : 'border-line bg-paper text-ink-soft hover:border-line-strong',
                  )}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="ghost" size="sm" onClick={() => setNewBattleOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={<Swords size={13} aria-hidden />}
              disabled={!btlTitle.trim()}
            >
              Start battle
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
