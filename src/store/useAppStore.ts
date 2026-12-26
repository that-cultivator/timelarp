import { create } from 'zustand';
import { DEFAULT_PREFERENCES } from '../constants';
import { makeInitialsAvatar } from '../lib/avatar';
import { makeAvatarConfig } from '../lib/avatarConfig';
import { clearAllLocalData, getStoredState, setStoredState } from '../lib/db';
import { buildSeedState, DEMO_USER_ID, STATE_VERSION } from '../lib/seed';
import { buildSeedGroups } from '../lib/groupSeed';
import type {
  AppNotification,
  AuthResult,
  Comment,
  DraftCapture,
  Follow,
  FriendlyBattle,
  GroupMessage,
  Like,
  PersistedState,
  Post,
  RecordingDraft,
  RecordingMeta,
  SavedPost,
  StudyGroup,
  StudySession,
  User,
  UserPreferences,
} from '../types';
import { normalizeUsername, uid } from '../lib/utils';

interface RegisterInput {
  displayName: string;
  username: string;
  email: string;
  password: string;
  school?: string;
}

interface AddSessionInput {
  title: string;
  subject: string;
  activity: string;
  startTime: string;
  endTime: string;
  durationSec: number;
  recordingId?: string;
  source: StudySession['source'];
}

interface DraftPatch {
  title?: string;
  caption?: string;
  widgets?: RecordingDraft['widgets'];
  exportQuality?: RecordingDraft['exportQuality'];
  exportedRecordingId?: string | null;
  capture?: DraftCapture;
  durationSec?: number;
  rawRecordingId?: string;
  publishedPostId?: string | null;
}

interface CreateGroupInput {
  name: string;
  description: string;
  emoji: string;
  accent: string;
  memberIds: string[];
}

interface StartBattleInput {
  groupId: string;
  title: string;
  subject: string;
  goalMinutes: number;
  durationHours: number;
}

export interface AppStore extends PersistedState {
  hydrated: boolean;
  storageError: string | null;
  hydrate: () => Promise<void>;
  enterDemo: () => void;
  login: (email: string, password: string) => AuthResult;
  register: (input: RegisterInput) => AuthResult;
  logout: () => void;
  updateProfile: (
    patch: Partial<
      Pick<
        User,
        | 'displayName'
        | 'username'
        | 'bio'
        | 'school'
        | 'location'
        | 'website'
        | 'birthDate'
        | 'banner'
        | 'avatar'
        | 'avatarConfig'
        | 'interests'
      >
    >,
  ) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  toggleLike: (postId: string) => void;
  toggleSave: (postId: string) => void;
  toggleFollow: (userId: string) => void;
  addComment: (postId: string, text: string, parentId?: string) => void;
  updateComment: (commentId: string, text: string) => void;
  deleteComment: (commentId: string) => void;
  updatePost: (postId: string, patch: Partial<Pick<Post, 'title' | 'caption'>>) => void;
  deletePost: (postId: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addSession: (input: AddSessionInput) => StudySession;
  deleteSession: (id: string) => void;
  addRecording: (meta: RecordingMeta) => void;
  saveDraft: (draft: RecordingDraft) => void;
  updateDraft: (id: string, patch: DraftPatch, options?: { invalidateExport?: boolean }) => void;
  publishDraft: (draftId: string, exportedRecordingId: string) => Post | null;
  createGroup: (input: CreateGroupInput) => StudyGroup | null;
  toggleGroupMembership: (groupId: string) => void;
  sendGroupMessage: (groupId: string, text: string) => void;
  startBattle: (input: StartBattleInput) => FriendlyBattle | null;
  joinBattle: (battleId: string) => void;
  logBattleMinutes: (battleId: string, minutes: number) => void;
  endBattle: (battleId: string) => void;
  resetAppData: () => Promise<void>;
}

const selectPersisted = (state: AppStore): PersistedState => ({
  version: STATE_VERSION,
  users: state.users,
  currentUserId: state.currentUserId,
  posts: state.posts,
  comments: state.comments,
  likes: state.likes,
  saves: state.saves,
  follows: state.follows,
  notifications: state.notifications,
  sessions: state.sessions,
  recordings: state.recordings,
  drafts: state.drafts,
  groups: state.groups,
  groupMessages: state.groupMessages,
  battles: state.battles,
  preferences: state.preferences,
});

const PERSISTED_KEYS: Array<keyof PersistedState> = [
  'users',
  'currentUserId',
  'posts',
  'comments',
  'likes',
  'saves',
  'follows',
  'notifications',
  'sessions',
  'recordings',
  'drafts',
  'groups',
  'groupMessages',
  'battles',
  'preferences',
];

function normalizePersisted(stored: PersistedState): PersistedState {
  const users = stored.users ?? [];
  const seededGroups =
    !stored.groups || stored.groups.length === 0 ? buildSeedGroups(users, DEMO_USER_ID) : null;
  return {
    version: STATE_VERSION,
    users,
    currentUserId: stored.currentUserId ?? null,
    posts: stored.posts ?? [],
    comments: stored.comments ?? [],
    likes: stored.likes ?? [],
    saves: stored.saves ?? [],
    follows: stored.follows ?? [],
    notifications: stored.notifications ?? [],
    sessions: stored.sessions ?? [],
    recordings: stored.recordings ?? [],
    drafts: stored.drafts ?? [],
    groups: seededGroups ? seededGroups.groups : stored.groups ?? [],
    groupMessages: seededGroups ? seededGroups.groupMessages : stored.groupMessages ?? [],
    battles: seededGroups ? seededGroups.battles : stored.battles ?? [],
    preferences: { ...DEFAULT_PREFERENCES, ...(stored.preferences ?? {}) },
  };
}

const initialSeed = buildSeedState();
const initialGroupSeed = buildSeedGroups(initialSeed.users, DEMO_USER_ID);

export const useAppStore = create<AppStore>((set, get) => ({
  ...initialSeed,
  groups: initialGroupSeed.groups,
  groupMessages: initialGroupSeed.groupMessages,
  battles: initialGroupSeed.battles,
  currentUserId: null,
  hydrated: false,
  storageError: null,

  hydrate: async () => {
    try {
      let stored = await getStoredState();
      if (!stored || stored.version !== STATE_VERSION) {
        stored = buildSeedState();
        await setStoredState(stored);
      }
      const normalized = normalizePersisted(stored);
      normalized.users = normalized.users.map((user) =>
        user.avatarConfig ? user : { ...user, avatarConfig: makeAvatarConfig(user.id, 0) },
      );
      set({ ...normalized, hydrated: true, storageError: null });
    } catch (error) {
      console.error('TimeLarp could not open local storage:', error);
      set({
        ...buildSeedState(),
        currentUserId: null,
        hydrated: true,
        storageError: error instanceof Error ? error.message : 'Local storage is unavailable.',
      });
    }
  },

  enterDemo: () => {
    const demo = get().users.find((u) => u.id === DEMO_USER_ID);
    if (!demo) return;
    set({ currentUserId: demo.id });
  },

  login: (email, password) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) return { ok: false, error: 'Enter your email and password.' };
    const user = get().users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !user.password || user.password !== password) {
      return { ok: false, error: 'That email and password don’t match a local account.' };
    }
    set({ currentUserId: user.id });
    return { ok: true };
  },

  register: (input) => {
    const state = get();
    const displayName = input.displayName.trim();
    const username = normalizeUsername(input.username);
    const email = input.email.trim().toLowerCase();
    if (displayName.length < 2) return { ok: false, error: 'Add a display name with at least 2 characters.' };
    if (!/^[a-z0-9._]{3,20}$/.test(username)) {
      return { ok: false, error: 'Usernames need 3–20 characters: letters, numbers, dots or underscores.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'That email address doesn’t look right.' };
    if (input.password.length < 6) return { ok: false, error: 'Use a password with at least 6 characters.' };
    if (state.users.some((u) => u.username.toLowerCase() === username)) {
      return { ok: false, error: 'That username is already taken. Try another.' };
    }
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      return { ok: false, error: 'An account with that email already exists in this browser. Sign in instead.' };
    }
    const newId = uid('u');
    const avatarConfig = makeAvatarConfig(`${displayName}:${username}:${newId}`, state.users.length);
    const user: User = {
      id: newId,
      username,
      displayName,
      email,
      password: input.password,
      bio: '',
      school: input.school?.trim() ?? '',
      avatar: makeInitialsAvatar(displayName, state.users.length),
      avatarConfig,
      interests: [],
      createdAt: new Date().toISOString(),
      communityFollowers: 0,
    };
    set({ users: [...state.users, user], currentUserId: user.id });
    return { ok: true };
  },

  logout: () => set({ currentUserId: null }),

  updateProfile: (patch) => {
    const { currentUserId, users } = get();
    if (!currentUserId) return;
    const nextPatch = { ...patch };
    if (nextPatch.username) nextPatch.username = normalizeUsername(nextPatch.username);
    set({
      users: users.map((u) => (u.id === currentUserId ? { ...u, ...nextPatch } : u)),
    });
  },

  updatePreferences: (patch) => set((state) => ({ preferences: { ...state.preferences, ...patch } })),

  toggleLike: (postId) => {
    const { currentUserId, likes, posts } = get();
    if (!currentUserId || !posts.some((p) => p.id === postId)) return;
    const existing = likes.find((l) => l.postId === postId && l.userId === currentUserId);
    if (existing) {
      set({ likes: likes.filter((l) => l.id !== existing.id) });
    } else {
      const like: Like = { id: uid('like'), postId, userId: currentUserId, createdAt: new Date().toISOString() };
      set({ likes: [...likes, like] });
    }
  },

  toggleSave: (postId) => {
    const { currentUserId, saves, posts } = get();
    if (!currentUserId || !posts.some((p) => p.id === postId)) return;
    const existing = saves.find((s) => s.postId === postId && s.userId === currentUserId);
    if (existing) {
      set({ saves: saves.filter((s) => s.id !== existing.id) });
    } else {
      const save: SavedPost = { id: uid('save'), postId, userId: currentUserId, createdAt: new Date().toISOString() };
      set({ saves: [...saves, save] });
    }
  },

  toggleFollow: (userId) => {
    const { currentUserId, follows, users } = get();
    if (!currentUserId || currentUserId === userId || !users.some((u) => u.id === userId)) return;
    const existing = follows.find((f) => f.followerId === currentUserId && f.followingId === userId);
    if (existing) {
      set({ follows: follows.filter((f) => f.id !== existing.id) });
    } else {
      const follow: Follow = {
        id: uid('follow'),
        followerId: currentUserId,
        followingId: userId,
        createdAt: new Date().toISOString(),
      };
      set({ follows: [...follows, follow] });
    }
  },

  addComment: (postId, text, parentId) => {
    const { currentUserId, comments, posts } = get();
    const trimmed = text.trim();
    if (!currentUserId || !trimmed || trimmed.length > 500 || !posts.some((p) => p.id === postId)) return;
    const validParent =
      parentId && comments.some((c) => c.id === parentId && c.postId === postId) ? parentId : undefined;
    const comment: Comment = {
      id: uid('comment'),
      postId,
      userId: currentUserId,
      text: trimmed,
      createdAt: new Date().toISOString(),
      ...(validParent ? { parentId: validParent } : {}),
    };
    set({ comments: [...comments, comment] });
  },

  updateComment: (commentId, text) => {
    const { currentUserId, comments } = get();
    const trimmed = text.trim();
    if (!currentUserId || !trimmed || trimmed.length > 500) return;
    set({
      comments: comments.map((c) =>
        c.id === commentId && c.userId === currentUserId ? { ...c, text: trimmed } : c,
      ),
    });
  },

  deleteComment: (commentId) => {
    const { currentUserId, comments } = get();
    if (!currentUserId) return;
    const target = comments.find((c) => c.id === commentId && c.userId === currentUserId);
    if (!target) return;
    const toRemove = new Set<string>([commentId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const c of comments) {
        if (c.parentId && toRemove.has(c.parentId) && !toRemove.has(c.id)) {
          toRemove.add(c.id);
          changed = true;
        }
      }
    }
    set({
      comments: comments.filter((c) => !toRemove.has(c.id)),
    });
  },

  updatePost: (postId, patch) => {
    const { currentUserId, posts } = get();
    if (!currentUserId) return;
    set({
      posts: posts.map((p) => {
        if (p.id !== postId || p.userId !== currentUserId) return p;
        const nextTitle = patch.title !== undefined ? patch.title.trim() : p.title;
        const nextCaption = patch.caption !== undefined ? patch.caption.trim() : p.caption;
        if (!nextTitle) return p;
        return { ...p, title: nextTitle, caption: nextCaption };
      }),
    });
  },

  deletePost: (postId) => {
    const { currentUserId, posts, comments, likes, saves } = get();
    if (!currentUserId) return;
    const target = posts.find((p) => p.id === postId && p.userId === currentUserId);
    if (!target) return;
    set({
      posts: posts.filter((p) => p.id !== postId),
      comments: comments.filter((c) => c.postId !== postId),
      likes: likes.filter((l) => l.postId !== postId),
      saves: saves.filter((s) => s.postId !== postId),
    });
  },

  markNotificationRead: (id) => {
    const { currentUserId, notifications } = get();
    if (!currentUserId) return;
    set({
      notifications: notifications.map((n) =>
        n.id === id && n.userId === currentUserId ? { ...n, read: true } : n,
      ),
    });
  },

  markAllNotificationsRead: () => {
    const { currentUserId, notifications } = get();
    if (!currentUserId) return;
    set({
      notifications: notifications.map((n) => (n.userId === currentUserId ? { ...n, read: true } : n)),
    });
  },

  addSession: (input) => {
    const { currentUserId } = get();
    if (!currentUserId) throw new Error('Sign in to save a session.');
    const session: StudySession = {
      id: uid('sess'),
      userId: currentUserId,
      title: input.title.trim() || 'Focus session',
      subject: input.subject,
      activity: input.activity,
      startTime: input.startTime,
      endTime: input.endTime,
      durationSec: Math.max(1, Math.round(input.durationSec)),
      recordingId: input.recordingId,
      status: 'completed',
      source: input.source,
      createdAt: new Date().toISOString(),
    };
    set({ sessions: [...get().sessions, session] });
    return session;
  },

  deleteSession: (id) => {
    const { sessions, currentUserId } = get();
    const target = sessions.find((s) => s.id === id);
    if (!target || target.userId !== currentUserId || target.source !== 'manual') return;
    set({ sessions: sessions.filter((s) => s.id !== id) });
  },

  addRecording: (meta) => set((state) => ({ recordings: [meta, ...state.recordings.filter((r) => r.id !== meta.id)] })),

  saveDraft: (draft) => set((state) => ({ drafts: [draft, ...state.drafts.filter((d) => d.id !== draft.id)] })),

  updateDraft: (id, patch, options) => {
    const { drafts, posts, currentUserId } = get();
    const target = drafts.find((d) => d.id === id);
    if (!target || target.userId !== currentUserId) return;
    let next: RecordingDraft = { ...target, ...patch, updatedAt: new Date().toISOString() };
    if (options?.invalidateExport) next = { ...next, exportedRecordingId: null };
    const nextDrafts = drafts.map((d) => (d.id === id ? next : d));

    // Keep the published post in sync for copy tweaks; visual changes are locked after publishing in the UI.
    let nextPosts = posts;
    if (target.publishedPostId && (patch.title !== undefined || patch.caption !== undefined)) {
      nextPosts = posts.map((p) =>
        p.id === target.publishedPostId
          ? {
              ...p,
              title: (patch.title ?? p.title).trim() || 'Untitled focus session',
              caption: patch.caption ?? p.caption,
            }
          : p,
      );
    }
    set({ drafts: nextDrafts, posts: nextPosts });
  },

  publishDraft: (draftId, exportedRecordingId) => {
    const state = get();
    const draft = state.drafts.find((d) => d.id === draftId);
    const currentUserId = state.currentUserId;
    if (!draft || !currentUserId || draft.userId !== currentUserId) return null;
    const existing = state.posts.find((p) => p.id === draft.publishedPostId);
    if (existing) return existing;
    const session = state.sessions.find((s) => s.id === draft.sessionId);
    const post: Post = {
      id: uid('post'),
      userId: currentUserId,
      recordingId: exportedRecordingId,
      title: draft.title.trim() || 'Untitled focus session',
      caption: draft.caption.trim(),
      subject: draft.subject,
      activity: draft.activity,
      focusDurationSec: session?.durationSec ?? draft.durationSec,
      createdAt: new Date().toISOString(),
      guestLikes: 0,
      guestSaves: 0,
    };
    set({
      posts: [post, ...state.posts],
      drafts: state.drafts.map((d) =>
        d.id === draft.id ? { ...d, publishedPostId: post.id, updatedAt: new Date().toISOString() } : d,
      ),
    });
    return post;
  },

  resetAppData: async () => {
    try {
      await clearAllLocalData();
    } catch (error) {
      console.error('Could not clear local data:', error);
    }
    const seeded = buildSeedState();
    try {
      await setStoredState(seeded);
    } catch {
      /* fall back to memory state */
    }
    const freshGroupSeed = buildSeedGroups(seeded.users, DEMO_USER_ID);
    set({
      ...seeded,
      groups: freshGroupSeed.groups,
      groupMessages: freshGroupSeed.groupMessages,
      battles: freshGroupSeed.battles,
      currentUserId: null,
      hydrated: true,
    });
  },

  createGroup: (input) => {
    const me = get().currentUserId;
    if (!me) return null;
    const name = input.name.trim();
    if (!name) return null;
    const group: StudyGroup = {
      id: uid('grp'),
      name,
      description: input.description.trim(),
      emoji: input.emoji || '⚡',
      accent: input.accent || '#E52D40',
      memberIds: Array.from(new Set([me, ...input.memberIds])),
      createdBy: me,
      createdAt: new Date().toISOString(),
    };
    const welcome: GroupMessage = {
      id: uid('gmsg'),
      groupId: group.id,
      senderId: me,
      text: `Created ${group.name}`,
      createdAt: group.createdAt,
      kind: 'system',
    };
    set((state) => ({
      groups: [group, ...(state.groups ?? [])],
      groupMessages: [...(state.groupMessages ?? []), welcome],
    }));
    return group;
  },

  toggleGroupMembership: (groupId) => {
    const me = get().currentUserId;
    if (!me) return;
    set((state) => {
      const groups = state.groups ?? [];
      const target = groups.find((g) => g.id === groupId);
      if (!target) return state;
      const isMember = target.memberIds.includes(me);
      const nextMemberIds = isMember
        ? target.memberIds.filter((id) => id !== me)
        : [...target.memberIds, me];
      const msg: GroupMessage = {
        id: uid('gmsg'),
        groupId,
        senderId: me,
        text: isMember ? 'Left the group' : 'Joined the group',
        createdAt: new Date().toISOString(),
        kind: 'system',
      };
      return {
        groups: groups.map((g) => (g.id === groupId ? { ...g, memberIds: nextMemberIds } : g)),
        groupMessages: [...(state.groupMessages ?? []), msg],
      };
    });
  },

  sendGroupMessage: (groupId, text) => {
    const me = get().currentUserId;
    const clean = text.trim();
    if (!me || !clean) return;
    const msg: GroupMessage = {
      id: uid('gmsg'),
      groupId,
      senderId: me,
      text: clean,
      createdAt: new Date().toISOString(),
      kind: 'chat',
    };
    set((state) => ({
      groupMessages: [...(state.groupMessages ?? []), msg],
    }));
  },

  startBattle: (input) => {
    const me = get().currentUserId;
    if (!me) return null;
    const title = input.title.trim();
    if (!title) return null;
    const now = Date.now();
    const battle: FriendlyBattle = {
      id: uid('btl'),
      groupId: input.groupId,
      title,
      subject: input.subject || 'General',
      goalMinutes: Math.max(15, Math.min(600, Math.round(input.goalMinutes))),
      createdBy: me,
      createdAt: new Date(now).toISOString(),
      endsAt: new Date(now + Math.max(1, input.durationHours) * 3_600_000).toISOString(),
      participantIds: [me],
      progressSec: { [me]: 0 },
      status: 'active',
    };
    const msg: GroupMessage = {
      id: uid('gmsg'),
      groupId: input.groupId,
      senderId: me,
      text: `Started a friendly battle: ${battle.title}`,
      createdAt: battle.createdAt,
      kind: 'battle',
      battleId: battle.id,
    };
    set((state) => ({
      battles: [battle, ...(state.battles ?? [])],
      groupMessages: [...(state.groupMessages ?? []), msg],
    }));
    return battle;
  },

  joinBattle: (battleId) => {
    const me = get().currentUserId;
    if (!me) return;
    set((state) => {
      const battles = state.battles ?? [];
      const target = battles.find((b) => b.id === battleId);
      if (!target || target.status !== 'active' || target.participantIds.includes(me)) return state;
      const updated: FriendlyBattle = {
        ...target,
        participantIds: [...target.participantIds, me],
        progressSec: { ...target.progressSec, [me]: target.progressSec[me] ?? 0 },
      };
      const msg: GroupMessage = {
        id: uid('gmsg'),
        groupId: target.groupId,
        senderId: me,
        text: `Joined ${target.title}`,
        createdAt: new Date().toISOString(),
        kind: 'system',
        battleId: target.id,
      };
      return {
        battles: battles.map((b) => (b.id === battleId ? updated : b)),
        groupMessages: [...(state.groupMessages ?? []), msg],
      };
    });
  },

  logBattleMinutes: (battleId, minutes) => {
    const me = get().currentUserId;
    const mins = Math.round(minutes);
    if (!me || mins <= 0) return;
    set((state) => {
      const battles = state.battles ?? [];
      const target = battles.find((b) => b.id === battleId);
      if (!target || target.status !== 'active') return state;
      const prevSec = target.progressSec[me] ?? 0;
      const participantIds = target.participantIds.includes(me)
        ? target.participantIds
        : [...target.participantIds, me];
      const updated: FriendlyBattle = {
        ...target,
        participantIds,
        progressSec: { ...target.progressSec, [me]: prevSec + mins * 60 },
      };
      const msg: GroupMessage = {
        id: uid('gmsg'),
        groupId: target.groupId,
        senderId: me,
        text: `Logged +${mins}m in ${target.title}`,
        createdAt: new Date().toISOString(),
        kind: 'system',
        battleId: target.id,
      };
      return {
        battles: battles.map((b) => (b.id === battleId ? updated : b)),
        groupMessages: [...(state.groupMessages ?? []), msg],
      };
    });
  },

  endBattle: (battleId) => {
    const me = get().currentUserId;
    if (!me) return;
    set((state) => {
      const battles = state.battles ?? [];
      const target = battles.find((b) => b.id === battleId);
      if (!target || target.status === 'ended') return state;
      const ranked = [...target.participantIds].sort(
        (a, b) => (target.progressSec[b] ?? 0) - (target.progressSec[a] ?? 0),
      );
      const winner = state.users.find((u) => u.id === ranked[0]);
      const msg: GroupMessage = {
        id: uid('gmsg'),
        groupId: target.groupId,
        senderId: me,
        text: winner
          ? `${target.title} ended · ${winner.displayName} takes the crown`
          : `${target.title} ended`,
        createdAt: new Date().toISOString(),
        kind: 'system',
        battleId: target.id,
      };
      return {
        battles: battles.map((b) => (b.id === battleId ? { ...b, status: 'ended' } : b)),
        groupMessages: [...(state.groupMessages ?? []), msg],
      };
    });
  },
}));

/* ------------------------------------------------------------------ */
/* Persistence: every store change is written to IndexedDB (debounced) */
/* ------------------------------------------------------------------ */

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pendingState: PersistedState | null = null;

function schedulePersist(state: AppStore) {
  pendingState = selectPersisted(state);
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void flushPersistedState();
  }, 60);
}

export async function flushPersistedState(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!pendingState) return;
  const snapshot = pendingState;
  pendingState = null;
  try {
    await setStoredState(snapshot);
  } catch (error) {
    console.error('TimeLarp could not save local changes:', error);
  }
}

useAppStore.subscribe((state, prev) => {
  if (!state.hydrated) return;
  const changed = PERSISTED_KEYS.some((key) => state[key] !== prev[key]);
  if (changed) schedulePersist(state);
});

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    void flushPersistedState();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushPersistedState();
  });
}

/* ------------------------------------------------------------------ */
/* Selectors / tiny derived helpers                                    */
/* ------------------------------------------------------------------ */

export function countPostLikes(likes: Like[], postId: string): number {
  return likes.filter((l) => l.postId === postId).length;
}

export function getPostCommentCount(comments: Comment[], postId: string): number {
  return comments.filter((c) => c.postId === postId).length;
}

export function hasSavedPost(saves: SavedPost[], userId: string, postId: string): boolean {
  return saves.some((s) => s.userId === userId && s.postId === postId);
}

export function getUnreadNotifications(notifications: AppNotification[], userId: string | null): number {
  if (!userId) return 0;
  return notifications.filter((n) => n.userId === userId && !n.read).length;
}
