export type WidgetType =
  | 'clock'
  | 'timer'
  | 'elapsed'
  | 'focus'
  | 'streak'
  | 'subject'
  | 'custom'
  | 'stats'
  | 'date';

export type WidgetStyle = 'solid' | 'paper' | 'glass' | 'accent' | 'outline' | 'ghost';

export interface Widget {
  id: string;
  type: WidgetType;
  /** Position and size are expressed in a 1280 × 720 design space. */
  x: number;
  y: number;
  w: number;
  h: number;
  visible: boolean;
  style: WidgetStyle;
  /** 20–100 */
  opacity: number;
  textColor: string | null;
  bgColor: string | null;
  text?: string;
  fontSize: number;
}

export interface WidgetRuntime {
  now: Date;
  elapsedSec: number;
  focusTodaySec: number;
  sessionsToday: number;
  streakDays: number;
  subject: string;
  activity: string;
  date: Date;
}

export interface UserPreferences {
  defaultSubject: string;
  defaultActivity: string;
  defaultCaptureInterval: number;
  defaultOutputFps: number;
  defaultCaptureResolution: CaptureResolution;
  defaultExportQuality: ExportQuality;
  mirrorCamera: boolean;
  autoplayFeed: boolean;
}

export type CaptureResolution = '480p' | '720p' | '1080p';
export type ExportQuality = '480p' | '720p' | '1080p';

export type AvatarFace = 'round' | 'oval' | 'soft';
export type AvatarHairStyle = 'short' | 'bob' | 'long' | 'curly' | 'bun' | 'puffs' | 'wavy' | 'buzz';
export type AvatarOutfitStyle =
  | 'hoodie'
  | 'crewneck'
  | 'shirt'
  | 'turtleneck'
  | 'jacket'
  | 'overalls'
  | 'blazer';
export type AvatarHat = 'none' | 'beanie' | 'cap' | 'grad';
export type AvatarGlasses = 'none' | 'round' | 'square' | 'shades';
export type AvatarAccessory = 'none' | 'book' | 'laptop' | 'coffee' | 'pencil' | 'headphones';

/** Composable avatar definition. Rendered as a deterministic layered SVG. */
export interface AvatarConfig {
  face: AvatarFace;
  skinTone: string;
  hairStyle: AvatarHairStyle;
  hairColor: string;
  outfitStyle: AvatarOutfitStyle;
  outfitColor: string;
  hat: AvatarHat;
  glasses: AvatarGlasses;
  accessory: AvatarAccessory;
  background: string;
}

export interface User {
  id: string;
  username: string;
  displayName: string;
  email: string;
  /** Prototype-only local credential. Never used for anything sensitive. */
  password?: string;
  bio: string;
  school: string;
  location?: string;
  website?: string;
  birthDate?: string;
  banner?: string;
  avatar: string;
  /** When present, Avatar renders the customisable element-built character. */
  avatarConfig?: AvatarConfig;
  interests: string[];
  createdAt: string;
  /** Non-local community followers shown as a baseline on mock profiles. */
  communityFollowers: number;
  isDemo?: boolean;
}

export interface RecordingCapture {
  intervalSec: number;
  outputFps: number;
  speedFactor: number;
  frameCount: number;
  mirrorCamera: boolean;
}

export interface RecordingMeta {
  id: string;
  userId: string;
  sessionId?: string;
  title: string;
  /** sample = bundled demo footage, studio = raw timelapse take, export = watermarked final video */
  source: 'sample' | 'studio' | 'export';
  /** Only sample footage is loaded from a URL. User recordings live in IndexedDB as Blobs. */
  url?: string;
  poster?: string;
  mimeType: string;
  width: number;
  height: number;
  durationSec: number;
  sizeBytes: number;
  createdAt: string;
  capture?: RecordingCapture;
  exportQuality?: ExportQuality;
}

export interface Post {
  id: string;
  userId: string;
  recordingId: string;
  title: string;
  caption: string;
  subject: string;
  activity: string;
  /** The length of the study session itself, not the compressed clip. */
  focusDurationSec: number;
  createdAt: string;
  /** Community reactions that are not stored as local like rows. */
  guestLikes: number;
  guestSaves: number;
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  text: string;
  createdAt: string;
  /** When set, this comment is a threaded reply to another comment. */
  parentId?: string;
}

export interface Like {
  id: string;
  postId: string;
  userId: string;
  createdAt: string;
}

export interface SavedPost {
  id: string;
  postId: string;
  userId: string;
  createdAt: string;
}

export interface Follow {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: string;
}

export type NotificationType = 'like' | 'comment' | 'follow' | 'mention' | 'achievement';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  actorId?: string;
  postId?: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export type SessionStatus = 'completed' | 'recording' | 'discarded';

export interface StudySession {
  id: string;
  userId: string;
  title: string;
  subject: string;
  activity: string;
  startTime: string;
  endTime: string;
  durationSec: number;
  recordingId?: string;
  status: SessionStatus;
  source: 'seed' | 'recording' | 'manual';
  createdAt: string;
}

export interface DraftCapture extends RecordingCapture {
  resolution: CaptureResolution;
  width: number;
  height: number;
}

export interface RecordingDraft {
  id: string;
  userId: string;
  sessionId: string;
  rawRecordingId: string;
  title: string;
  caption: string;
  subject: string;
  activity: string;
  widgets: Widget[];
  exportQuality: ExportQuality;
  exportedRecordingId: string | null;
  publishedPostId: string | null;
  capture: DraftCapture;
  durationSec: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudyGroup {
  id: string;
  name: string;
  description: string;
  emoji: string;
  accent: string;
  memberIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface GroupMessage {
  id: string;
  groupId: string;
  senderId: string;
  text: string;
  createdAt: string;
  kind: 'chat' | 'system' | 'battle';
  battleId?: string;
}

export interface FriendlyBattle {
  id: string;
  groupId: string;
  title: string;
  subject: string;
  goalMinutes: number;
  createdBy: string;
  createdAt: string;
  endsAt: string;
  participantIds: string[];
  /** Accumulated focus seconds per participant userId. */
  progressSec: Record<string, number>;
  status: 'active' | 'ended';
}

export interface PersistedState {
  version: number;
  users: User[];
  currentUserId: string | null;
  posts: Post[];
  comments: Comment[];
  likes: Like[];
  saves: SavedPost[];
  follows: Follow[];
  notifications: AppNotification[];
  sessions: StudySession[];
  recordings: RecordingMeta[];
  drafts: RecordingDraft[];
  groups?: StudyGroup[];
  groupMessages?: GroupMessage[];
  battles?: FriendlyBattle[];
  preferences: UserPreferences;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
}
