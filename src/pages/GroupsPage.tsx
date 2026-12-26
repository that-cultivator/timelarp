import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Crown,
  LogOut,
  Plus,
  Search,
  Send,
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
import { cn, formatCompactDuration, formatRelativePostTime } from '../lib/utils';

const GROUP_EMOJIS = ['⚡', '🧬', '📖', '🎯', '🧠', '🔥', '💻', '🎨'];
const GROUP_ACCENTS = ['#E52D40', '#0F766E', '#4A7C8C', '#8B5A73', '#E0A12A'];
const BATTLE_GOALS = [30, 60, 90, 120, 180];
const BATTLE_WINDOWS = [
  { hours: 2, label: '2h' },
  { hours: 6, label: '6h' },
  { hours: 24, label: '24h' },
  { hours: 168, label: '7d' },
];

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
  const [membersOpen, setMembersOpen] = useState(false);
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
    if (paramGroupId) {
      return groups.find((g) => g.id === paramGroupId) ?? groups[0] ?? null;
    }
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
    setMembersOpen(false);
    setShowMobileChat(true);
    navigate(`/groups/${id}`);
  };

  const handleSend = (event: FormEvent) => {
    event.preventDefault();
    if (!activeGroup || !draftMsg.trim()) return;
    if (!isMember) {
      toggleGroupMembership(activeGroup.id);
    }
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
    toast.success(`Created ${created.name}.`);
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
    toast.success('Battle started.');
  };

  // Active battle pinned summary
  const myBattleSec = activeBattle ? activeBattle.progressSec[currentUserId] ?? 0 : 0;
  const myBattleGoalPct = activeBattle
    ? Math.min(100, Math.round((myBattleSec / Math.max(60, activeBattle.goalMinutes * 60)) * 100))
    : 0;
  const myRank = activeBattle
    ? [...activeBattle.participantIds]
        .sort((a, b) => (activeBattle.progressSec[b] ?? 0) - (activeBattle.progressSec[a] ?? 0))
        .indexOf(currentUserId) + 1
    : 0;

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      <div className="grid h-[calc(100dvh-156px)] min-h-[540px] overflow-hidden rounded-[20px] border border-line bg-surface shadow-card lg:h-[calc(100dvh-84px)] lg:grid-cols-[310px_minmax(0,1fr)]">
        {/* --------------------------- Left pane: Group list --------------------------- */}
        <aside
          className={cn(
            'flex min-h-0 flex-col border-r border-line bg-paper/55',
            showMobileChat && activeGroup ? 'hidden lg:flex' : 'flex',
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
            <h1 className="font-display text-[19px] font-bold tracking-[-0.03em] text-ink">Groups</h1>
            <button
              type="button"
              onClick={() => setNewGroupOpen(true)}
              aria-label="New group"
              title="New group"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-clay text-white shadow-vermilion transition-transform hover:scale-105 active:scale-95"
            >
              <Plus size={16} strokeWidth={2.5} aria-hidden />
            </button>
          </div>

          <div className="px-3 pb-2.5 pt-3">
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search groups…"
                className="field-input h-9 pl-8 text-[12.5px]"
              />
            </div>
          </div>

          <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto px-1.5 pb-2">
            {filteredGroups.map((group) => {
              const selected = activeGroup?.id === group.id;
              const liveBattle = battles.find((b) => b.groupId === group.id && b.status === 'active');
              const lastMsg = [...groupMessages]
                .filter((m) => m.groupId === group.id)
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
              const lastSender = lastMsg ? userById.get(lastMsg.senderId) : null;

              return (
                <li key={group.id}>
                  <button
                    type="button"
                    onClick={() => selectGroup(group.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-[12px] px-3 py-3 text-left transition-colors',
                      selected ? 'bg-surface shadow-sm ring-1 ring-line' : 'hover:bg-surface/65',
                    )}
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-[18px]"
                      style={{ backgroundColor: `${group.accent}1f`, border: `1px solid ${group.accent}44` }}
                      aria-hidden
                    >
                      {group.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13.5px] font-bold text-ink">{group.name}</span>
                        {liveBattle && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-clay/15 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-clay">
                            <Swords size={9} aria-hidden />
                            Live
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11.5px] text-muted">
                        {lastMsg
                          ? lastMsg.kind === 'chat'
                            ? `${lastSender?.id === currentUserId ? 'You' : lastSender?.displayName.split(' ')[0] ?? ''}: ${lastMsg.text}`
                            : lastMsg.text
                          : `${group.memberIds.length} members`}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
            {filteredGroups.length === 0 && (
              <li className="px-4 py-8 text-center text-[12.5px] text-muted">No groups found.</li>
            )}
          </ul>
        </aside>

        {/* --------------------------- Right pane: Chat + Battle --------------------------- */}
        <section
          className={cn(
            'relative flex min-h-0 flex-col bg-surface',
            !showMobileChat && activeGroup ? 'hidden lg:flex' : 'flex',
          )}
        >
          {!activeGroup ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <Users size={24} className="text-muted" aria-hidden />
              <p className="text-[14px] font-semibold text-ink">No group selected</p>
              <Button variant="primary" size="sm" onClick={() => setNewGroupOpen(true)}>
                New group
              </Button>
            </div>
          ) : (
            <>
              {/* Group header */}
              <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowMobileChat(false)}
                    aria-label="Back to groups"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-surface-2 lg:hidden"
                  >
                    <ArrowLeft size={17} aria-hidden />
                  </button>
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] text-[16px]"
                    style={{
                      backgroundColor: `${activeGroup.accent}1f`,
                      border: `1px solid ${activeGroup.accent}44`,
                    }}
                    aria-hidden
                  >
                    {activeGroup.emoji}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-[14.5px] font-bold leading-tight text-ink">
                      {activeGroup.name}
                    </h2>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {activeGroup.memberIds.length} members
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNewBattleOpen(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-clay px-3 text-[12px] font-bold text-white shadow-vermilion transition-all hover:bg-clay-dark active:scale-95"
                  >
                    <Swords size={13} aria-hidden />
                    <span>Battle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMembersOpen((prev) => !prev)}
                    aria-label="Toggle members"
                    title="Members"
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full border transition-colors',
                      membersOpen
                        ? 'border-ink bg-ink text-surface'
                        : 'border-line text-ink-soft hover:border-line-strong hover:text-ink',
                    )}
                  >
                    <Users size={15} aria-hidden />
                  </button>
                </div>
              </header>

              {/* Compact pinned live battle strip */}
              {activeBattle && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-line bg-surface-2/45 px-4 py-2.5 sm:px-5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] bg-clay/15 text-clay">
                      <Crown size={13} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-bold leading-tight text-ink">
                        {activeBattle.title}
                        <span className="ml-2 font-mono text-[10px] font-semibold text-muted">
                          {formatTimeLeft(activeBattle.endsAt)}
                        </span>
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-[4px] w-28 overflow-hidden rounded-full bg-line sm:w-40">
                          <div
                            className="h-full rounded-full bg-clay transition-all duration-300"
                            style={{ width: `${myBattleGoalPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] font-semibold text-ink-soft tabular-nums">
                          {myRank > 0 ? `#${myRank} · ` : ''}
                          {formatCompactDuration(myBattleSec)} / {formatCompactDuration(activeBattle.goalMinutes * 60)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {[15, 30].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => logBattleMinutes(activeBattle.id, m)}
                        className="inline-flex h-7 items-center gap-0.5 rounded-full border border-line-strong bg-surface px-2.5 font-mono text-[10.5px] font-bold text-ink transition-colors hover:border-clay hover:text-clay"
                      >
                        <Plus size={10} aria-hidden />
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Members slide-down drawer */}
              {membersOpen && (
                <div className="shrink-0 border-b border-line bg-paper px-4 py-3 sm:px-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {activeGroup.memberIds.map((id) => {
                        const u = userById.get(id);
                        if (!u) return null;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pl-0.5 pr-2.5 text-[11.5px] font-semibold text-ink"
                          >
                            <Avatar src={u.avatar} config={u.avatarConfig} name={u.displayName} size={20} />
                            {id === currentUserId ? 'You' : u.displayName}
                          </span>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleGroupMembership(activeGroup.id)}
                      className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-muted hover:text-clay"
                    >
                      <LogOut size={12} aria-hidden />
                      {isMember ? 'Leave' : 'Join'}
                    </button>
                  </div>
                </div>
              )}

              {/* Chat stream */}
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
                {activeMessages.map((msg) => {
                  const sender = userById.get(msg.senderId);
                  const isMe = msg.senderId === currentUserId;

                  if (msg.kind === 'battle' && msg.battleId) {
                    const battle = battleById.get(msg.battleId);
                    if (!battle) return null;
                    return (
                      <div key={msg.id} className="py-1">
                        <BattleCard battle={battle} users={users} currentUserId={currentUserId} />
                      </div>
                    );
                  }

                  if (msg.kind === 'system') {
                    return (
                      <div key={msg.id} className="flex justify-center py-0.5">
                        <span className="rounded-full border border-line bg-paper px-3 py-1 font-mono text-[10px] font-medium text-muted">
                          {sender ? (isMe ? 'You' : sender.displayName.split(' ')[0]) : 'Someone'} · {msg.text}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={cn('flex items-end gap-2', isMe ? 'justify-end' : 'justify-start')}
                    >
                      {!isMe && sender && (
                        <Avatar src={sender.avatar} config={sender.avatarConfig} name={sender.displayName} size={28} />
                      )}
                      <div className={cn('max-w-[78%]', isMe ? 'items-end' : 'items-start')}>
                        {!isMe && sender && (
                          <p className="mb-1 ml-1 text-[10.5px] font-semibold text-muted">
                            {sender.displayName}
                            <span className="ml-1.5 font-normal opacity-70">
                              {formatRelativePostTime(msg.createdAt)}
                            </span>
                          </p>
                        )}
                        <div
                          className={cn(
                            'rounded-[16px] px-3.5 py-2 text-[13.5px] leading-relaxed',
                            isMe
                              ? 'rounded-br-[5px] bg-ink text-surface'
                              : 'rounded-bl-[5px] border border-line bg-paper text-ink',
                          )}
                        >
                          {msg.text}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="flex shrink-0 items-center gap-2 border-t border-line bg-surface px-3 py-3 sm:px-4"
              >
                <input
                  type="text"
                  value={draftMsg}
                  onChange={(e) => setDraftMsg(e.target.value)}
                  placeholder={`Message ${activeGroup.name}…`}
                  className="field-input h-10 flex-1 rounded-full px-4 text-[13.5px]"
                />
                <button
                  type="submit"
                  disabled={!draftMsg.trim()}
                  aria-label="Send message"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-clay text-white shadow-vermilion transition-all hover:bg-clay-dark active:scale-95 disabled:opacity-40"
                >
                  <Send size={15} className="-translate-x-[1px]" aria-hidden />
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* --------------------------- Create Group Modal --------------------------- */}
      <Modal
        open={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        title="New group"
        maxWidth="sm"
      >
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
              Description <span className="font-normal text-muted">(optional)</span>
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
                      'flex h-8 w-8 items-center justify-center rounded-[9px] border text-[15px] transition-colors',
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
      <Modal
        open={newBattleOpen}
        onClose={() => setNewBattleOpen(false)}
        title="Start a friendly battle"
        maxWidth="sm"
      >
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
                    'h-9 rounded-[9px] border font-mono text-[11.5px] font-bold transition-colors',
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
                    'h-9 rounded-[9px] border font-mono text-[11.5px] font-bold transition-colors',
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
