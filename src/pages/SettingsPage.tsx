import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  Check,
  Database,
  Info,
  LogOut,
  Palette,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { PixelBanner } from '../components/ui/PixelBanner';
import { Avatar } from '../components/ui/Avatar';
import { Button, buttonStyles } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { AvatarBuilder } from '../components/avatar/AvatarBuilder';
import { Toggle } from '../components/ui/Toggle';
import { useToast } from '../components/ui/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import {
  ACTIVITIES,
  CAPTURE_INTERVALS,
  CAPTURE_RESOLUTIONS,
  EXPORT_QUALITIES,
  OUTPUT_FPS_OPTIONS,
  SUBJECT_NAMES,
} from '../constants';
import { makeInitialsAvatar } from '../lib/avatar';
import { makeAvatarConfig } from '../lib/avatarConfig';
import {
  cn,
  formatBytes,
  isValidUsername,
  normalizeUsername,
} from '../lib/utils';
import type { AvatarConfig, CaptureResolution, ExportQuality, UserPreferences } from '../types';

interface FormErrors {
  displayName?: string;
  username?: string;
}

function SettingsCard({
  id,
  icon,
  eyebrow,
  title,
  description,
  aside,
  children,
}: {
  id: string;
  icon: ReactNode;
  eyebrow: string;
  title: string;
  description: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="card scroll-mt-24 p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-paper text-ink-soft">
            {icon}
          </span>
          <div className="min-w-0">
            <p className="eyebrow text-clay">{eyebrow}</p>
            <h2 className="mt-1 font-serif text-[27px] leading-none tracking-[-0.01em] text-ink">{title}</h2>
            <p className="mt-2 max-w-[530px] text-[12.5px] leading-relaxed text-ink-soft">{description}</p>
          </div>
        </div>
        {aside && <div className="shrink-0 sm:pt-1">{aside}</div>}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="grid gap-1 rounded-[11px] border border-line bg-paper p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-9 rounded-[8px] px-2 text-[12px] font-semibold leading-none transition-colors',
              active ? 'bg-ink text-surface' : 'text-ink-soft hover:bg-surface hover:text-ink',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function SettingsPage() {
  usePageTitle('Settings');
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const preferences = useAppStore((s) => s.preferences);
  const storageError = useAppStore((s) => s.storageError);
  const sessions = useAppStore((s) => s.sessions);
  const recordings = useAppStore((s) => s.recordings);
  const drafts = useAppStore((s) => s.drafts);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const updatePreferences = useAppStore((s) => s.updatePreferences);
  const resetAppData = useAppStore((s) => s.resetAppData);
  const logout = useAppStore((s) => s.logout);

  const currentUser = users.find((u) => u.id === currentUserId);

  /* ------------------------------ Profile form ------------------------------ */

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [school, setSchool] = useState('');
  const [bio, setBio] = useState('');
  const [interests, setInterests] = useState('');
  const [avatar, setAvatar] = useState('');
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Sync the form whenever a different local account becomes active.
  useEffect(() => {
    if (!currentUser) return;
    setDisplayName(currentUser.displayName);
    setUsername(currentUser.username);
    setSchool(currentUser.school);
    setBio(currentUser.bio);
    setInterests(currentUser.interests.join(', '));
    setAvatar(currentUser.avatar);
    setAvatarConfig(currentUser.avatarConfig ?? null);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  const parsedInterests = useMemo(
    () =>
      Array.from(
        new Set(
          interests
            .split(',')
            .map((tag) => tag.trim().slice(0, 24))
            .filter(Boolean),
        ),
      ),
    [interests],
  );
  const savedInterests = parsedInterests.slice(0, 8);

  const dirty = Boolean(
    currentUser &&
      (displayName.trim() !== currentUser.displayName ||
        normalizeUsername(username) !== currentUser.username ||
        school.trim() !== currentUser.school ||
        bio.trim() !== currentUser.bio ||
        savedInterests.join('|') !== currentUser.interests.join('|') ||
        avatar !== currentUser.avatar ||
        JSON.stringify(avatarConfig) !== JSON.stringify(currentUser.avatarConfig ?? null)),
  );

  const handleAvatarFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Pick an image file — PNG, JPG, WebP or SVG.');
      return;
    }
    if (file.size > 750 * 1024) {
      toast.error('That image is over 750 KB. Choose a smaller file so it can be stored locally.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatar(reader.result);
        setAvatarConfig(null);
      }
    };
    reader.onerror = () => toast.error('That image couldn’t be read. Try another file.');
    reader.readAsDataURL(file);
  };

  const handleUseInitials = () => {
    setAvatar(makeInitialsAvatar(displayName.trim() || currentUser?.displayName || 'Student', users.length));
    setAvatarConfig(null);
  };

  const handleAvatarBuilt = (config: AvatarConfig, dataUrl: string) => {
    setAvatar(dataUrl);
    setAvatarConfig(config);
    if (currentUser) {
      updateProfile({ avatar: dataUrl, avatarConfig: config });
      toast.success('Avatar saved.');
    }
  };

  const handleSaveProfile = (event: FormEvent) => {
    event.preventDefault();
    if (!currentUser) return;
    const nextErrors: FormErrors = {};
    const name = displayName.trim();
    const handle = normalizeUsername(username);

    if (name.length < 2) nextErrors.displayName = 'Use at least 2 characters so people know who you are.';
    else if (name.length > 48) nextErrors.displayName = 'Keep your display name under 48 characters.';

    if (!isValidUsername(handle)) {
      nextErrors.username = 'Usernames need 3–20 characters: letters, numbers, dots or underscores.';
    } else if (users.some((u) => u.id !== currentUser.id && u.username.toLowerCase() === handle)) {
      nextErrors.username = 'That username is already taken in this browser. Try another.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    updateProfile({
      displayName: name,
      username: handle,
      school: school.trim(),
      bio: bio.trim(),
      interests: savedInterests,
      avatar,
      avatarConfig: avatarConfig ?? undefined,
    });
    setDisplayName(name);
    setUsername(handle);
    setInterests(savedInterests.join(', '));
    toast.success('Profile saved.');
  };

  /* ------------------------------ Preferences ------------------------------ */

  const setPref = (patch: Partial<UserPreferences>) => updatePreferences(patch);

  /* ------------------------------ Data + account --------------------------- */

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleResetData = async () => {
    setResetting(true);
    try {
      await resetAppData();
      setConfirmOpen(false);
      toast.success('Local data reset — the demo desk is fresh again.');
      navigate('/auth', { replace: true });
    } catch (error) {
      console.error('Reset failed:', error);
      toast.error('Local data could not be reset. Please try again.');
    } finally {
      setResetting(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.info('Logged out of this local prototype.');
    navigate('/auth', { replace: true });
  };

  // Scroll to the requested section when arriving with a hash (e.g. /settings#profile).
  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [location.hash, location.key]);

  if (!currentUser) return null;

  const yourSessions = sessions.filter((s) => s.userId === currentUser.id && s.status === 'completed').length;
  const storedVideos = recordings.filter((r) => r.source !== 'sample');
  const storedBytes = storedVideos.reduce((sum, r) => sum + (r.sizeBytes || 0), 0);
  const yourDrafts = drafts.filter((d) => d.userId === currentUser.id).length;

  return (
    <div className="mx-auto w-full max-w-[860px]">
      <PageHeader
        eyebrow="Settings · Your desk, your rules"
        title={
          <>
            Make it <em>yours.</em>
          </>
        }
        description="Update how you show up, set your recording defaults and look after the data stored in this browser. Everything here saves locally."
        actions={
          <Link to="/profile" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
            <UserRound size={15} aria-hidden />
            View profile
          </Link>
        }
      />

      <div className="space-y-5">
        {/* ------------------------------- Profile ------------------------------ */}
        <SettingsCard
          id="profile"
          icon={<UserRound size={16} aria-hidden />}
          eyebrow="Profile"
          title="How you show up"
          description="This is what people see on your timelapses, comments and profile. You can change everything here whenever you like."
          aside={
            dirty ? (
              <PixelBanner
                variant="chamfer"
                size="sm"
                fill="#FAEDD2"
                stroke="#8A6A1F"
                textColor="#6F5312"
                rivet="#E0A12A"
              >
                Unsaved changes
              </PixelBanner>
            ) : (
              <PixelBanner
                variant="ticket"
                size="sm"
                fill="#D2F2EE"
                stroke="#0F766E"
                textColor="#006A63"
                rivet="#0F766E"
              >
                <Check size={11} aria-hidden />
                Up to date
              </PixelBanner>
            )
          }
        >
          <form onSubmit={handleSaveProfile} noValidate className="space-y-5">
            <div className="flex flex-col gap-4 rounded-[13px] border border-line bg-paper p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <span className="rounded-full border-2 border-surface bg-surface shadow-card">
                  <Avatar
                    src={avatar}
                    config={avatarConfig}
                    name={displayName.trim() || currentUser.displayName}
                    size={76}
                  />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-ink">Avatar</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                    Build a character from hats, hair, outfits and accessories — or upload a photo up to 750 KB.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                  className="sr-only"
                  onChange={handleAvatarFile}
                  aria-label="Upload profile photo"
                />
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Palette size={14} aria-hidden />}
                  onClick={() => setBuilderOpen(true)}
                >
                  Build avatar
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Upload size={14} aria-hidden />}
                  onClick={() => avatarInputRef.current?.click()}
                >
                  Upload photo
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Camera size={14} aria-hidden />}
                  onClick={handleUseInitials}
                >
                  Use initials
                </Button>
              </div>
            </div>
            <p className="-mt-2 px-1 text-[11px] leading-relaxed text-muted">
              Photo changes appear in the preview right away — press <span className="font-semibold text-ink-soft">Save profile</span> to keep them.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="set-name" className="field-label">
                  Display name
                </label>
                <input
                  id="set-name"
                  type="text"
                  autoComplete="name"
                  maxLength={48}
                  value={displayName}
                  onChange={(event) => {
                    setDisplayName(event.target.value);
                    if (errors.displayName) setErrors((prev) => ({ ...prev, displayName: undefined }));
                  }}
                  aria-invalid={Boolean(errors.displayName)}
                  className={cn('field-input text-[14px]', errors.displayName && 'border-danger')}
                  placeholder="Alex Morgan"
                />
                {errors.displayName && (
                  <p role="alert" className="mt-1.5 text-[11.5px] font-medium leading-relaxed text-danger">
                    {errors.displayName}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="set-username" className="field-label">
                  Username
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13.5px] font-semibold text-muted">
                    @
                  </span>
                  <input
                    id="set-username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={20}
                    value={username}
                    onChange={(event) => {
                      setUsername(event.target.value);
                      if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }));
                    }}
                    aria-invalid={Boolean(errors.username)}
                    className={cn('field-input pl-8 text-[14px]', errors.username && 'border-danger')}
                    placeholder="alexstudies"
                  />
                </div>
                {errors.username ? (
                  <p role="alert" className="mt-1.5 text-[11.5px] font-medium leading-relaxed text-danger">
                    {errors.username}
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                    3–20 characters · letters, numbers, dots or underscores.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="set-school" className="field-label">
                  School or course <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="set-school"
                  type="text"
                  autoComplete="organization"
                  maxLength={80}
                  value={school}
                  onChange={(event) => setSchool(event.target.value)}
                  className="field-input text-[14px]"
                  placeholder="University of Leeds · Computer Science"
                />
              </div>
              <div>
                <label htmlFor="set-email" className="field-label">
                  Email
                </label>
                <input
                  id="set-email"
                  type="email"
                  value={currentUser.email}
                  readOnly
                  disabled
                  className="field-input cursor-not-allowed text-[14px] opacity-65"
                />
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                  Used only to sign in to this local prototype. It can’t be changed after registering.
                </p>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="set-bio" className="text-[12.5px] font-semibold text-ink-soft">
                  Bio
                </label>
                <span className="font-mono text-[10px] text-muted">{bio.length}/240</span>
              </div>
              <textarea
                id="set-bio"
                rows={3}
                maxLength={240}
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                placeholder="What are you studying? What are you working towards? A line or two is plenty."
                className="field-textarea text-[13.5px]"
              />
            </div>

            <div>
              <label htmlFor="set-interests" className="field-label">
                Interests
              </label>
              <input
                id="set-interests"
                type="text"
                value={interests}
                onChange={(event) => setInterests(event.target.value)}
                className="field-input text-[14px]"
                placeholder="TypeScript, Victorian novels, Organic chemistry"
              />
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                Separate with commas · up to 8 tags. {parsedInterests.length > 8 && 'Only the first 8 will be saved.'}
              </p>
              {savedInterests.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {savedInterests.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-semibold leading-none text-ink-soft"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11.5px] leading-relaxed text-muted">
                Changes apply to your existing posts and comments straight away.
              </p>
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={<Save size={15} aria-hidden />}
                disabled={!dirty}
              >
                Save profile
              </Button>
            </div>
          </form>
        </SettingsCard>

        {/* ----------------------------- Preferences ---------------------------- */}
        <SettingsCard
          id="preferences"
          icon={<SlidersHorizontal size={16} aria-hidden />}
          eyebrow="Recording & feed"
          title="Your defaults"
          description="These pre-fill the Recording Studio and editor so you can start faster. You can always override them for a single session."
          aside={
            <PixelBanner
              variant="ticket"
              size="sm"
              fill="#D2F2EE"
              stroke="#0F766E"
              textColor="#006A63"
              rivet="#0F766E"
            >
              <Check size={11} aria-hidden />
              Saved automatically
            </PixelBanner>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-subject" className="field-label">
                Default subject
              </label>
              <Select
                id="pref-subject"
                ariaLabel="Default subject"
                value={SUBJECT_NAMES.includes(preferences.defaultSubject) ? preferences.defaultSubject : SUBJECT_NAMES[0]}
                onChange={(value) => setPref({ defaultSubject: value })}
                options={SUBJECT_NAMES.map((name) => ({ value: name, label: name }))}
              />
            </div>
            <div>
              <label htmlFor="pref-activity" className="field-label">
                Default activity
              </label>
              <Select
                id="pref-activity"
                ariaLabel="Default activity"
                value={ACTIVITIES.includes(preferences.defaultActivity) ? preferences.defaultActivity : ACTIVITIES[0]}
                onChange={(value) => setPref({ defaultActivity: value })}
                options={ACTIVITIES.map((name) => ({ value: name, label: name }))}
              />
            </div>

            <div>
              <label htmlFor="pref-interval" className="field-label">
                Capture a frame
              </label>
              <Select
                id="pref-interval"
                ariaLabel="Default capture interval"
                value={
                  CAPTURE_INTERVALS.some((option) => option.value === preferences.defaultCaptureInterval)
                    ? preferences.defaultCaptureInterval
                    : 1
                }
                onChange={(value) => setPref({ defaultCaptureInterval: Number(value) })}
                options={CAPTURE_INTERVALS.map((option) => ({ value: option.value, label: option.label }))}
              />
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                How often a frame is grabbed while recording.
              </p>
            </div>
            <div>
              <label htmlFor="pref-fps" className="field-label">
                Output frame rate
              </label>
              <Select
                id="pref-fps"
                ariaLabel="Default output frame rate"
                value={
                  OUTPUT_FPS_OPTIONS.some((option) => option.value === preferences.defaultOutputFps)
                    ? preferences.defaultOutputFps
                    : 8
                }
                onChange={(value) => setPref({ defaultOutputFps: Number(value) })}
                options={OUTPUT_FPS_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
              />
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                Playback smoothness of the stitched timelapse.
              </p>
            </div>

            <div>
              <p className="field-label">Capture quality</p>
              <Segmented<CaptureResolution>
                ariaLabel="Default capture quality"
                value={preferences.defaultCaptureResolution}
                onChange={(value) => setPref({ defaultCaptureResolution: value })}
                options={(Object.keys(CAPTURE_RESOLUTIONS) as CaptureResolution[]).map((key) => ({
                  value: key,
                  label: CAPTURE_RESOLUTIONS[key].label,
                }))}
              />
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                {CAPTURE_RESOLUTIONS[preferences.defaultCaptureResolution]?.hint}.
              </p>
            </div>
            <div>
              <p className="field-label">Export quality</p>
              <Segmented<ExportQuality>
                ariaLabel="Default export quality"
                value={preferences.defaultExportQuality}
                onChange={(value) => setPref({ defaultExportQuality: value })}
                options={EXPORT_QUALITIES.map((option) => ({ value: option.id, label: option.label }))}
              />
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                Used for the watermarked video in the editor.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3 border-t border-line pt-5">
            <div className="rounded-[11px] border border-line bg-paper px-3.5 py-3">
              <Toggle
                checked={preferences.mirrorCamera}
                onChange={(checked) => setPref({ mirrorCamera: checked })}
                label="Mirror camera by default"
                description="Flips the preview and captured frames horizontally, like a mirror. You can still toggle it in the studio."
              />
            </div>
            <div className="rounded-[11px] border border-line bg-paper px-3.5 py-3">
              <Toggle
                checked={preferences.autoplayFeed}
                onChange={(checked) => setPref({ autoplayFeed: checked })}
                label="Autoplay timelapses in feeds"
                description="Muted videos play as you scroll past them. Turn this off for calmer browsing — click any video to play it."
              />
            </div>
          </div>
        </SettingsCard>

        {/* ------------------------------- Data --------------------------------- */}
        <SettingsCard
          id="data"
          icon={<Database size={16} aria-hidden />}
          eyebrow="Data & storage"
          title="Local-first, by design"
          description="TimeLarp is a local prototype: accounts, sessions, drafts, posts and video blobs live in this browser’s IndexedDB. Nothing is uploaded to a server."
        >
          {storageError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-[11px] border border-danger/25 bg-danger-soft px-3.5 py-3 text-[12.5px] leading-relaxed text-danger"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span>
                Local storage reported an error in this tab: <span className="font-semibold">{storageError}</span>.
                Changes may not survive a refresh.
              </span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[12px] border border-line bg-line">
            {[
              { label: 'Your sessions', value: String(yourSessions) },
              { label: 'Video files kept', value: String(storedVideos.length), hint: formatBytes(storedBytes) },
              { label: 'Open drafts', value: String(yourDrafts) },
            ].map((cell) => (
              <div key={cell.label} className="bg-surface px-3 py-3.5 sm:px-4">
                <p className="font-mono text-[8.5px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-muted">
                  {cell.label}
                </p>
                <p className="mt-1.5 text-[20px] font-extrabold leading-none tabular-nums tracking-[-0.02em] text-ink">
                  {cell.value}
                  {cell.hint && (
                    <span className="ml-1.5 font-mono text-[9.5px] font-medium tracking-normal text-muted">
                      {cell.hint}
                    </span>
                  )}
                </p>
              </div>
            ))}
          </div>

          <ul className="mt-4 space-y-2.5 text-[12.5px] leading-relaxed text-ink-soft">
            <li className="flex items-start gap-2.5">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-clay" aria-hidden />
              <span>
                <span className="font-semibold text-ink">Account & app state</span> — users, posts, sessions,
                likes, saves, follows and preferences live in IndexedDB under the <span className="font-mono text-[11px]">kv</span>{' '}
                store.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-clay" aria-hidden />
              <span>
                <span className="font-semibold text-ink">Recordings</span> — raw studio takes and watermarked
                exports are stored as Blobs in IndexedDB. The feed reads them back and creates fresh object URLs.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-clay" aria-hidden />
              <span>
                <span className="font-semibold text-ink">Clearing browser data</span> — deleting site data or
                using private windows wipes everything, including accounts and videos. Download exports you want
                to keep.
              </span>
            </li>
          </ul>

          <div className="mt-5 flex flex-col gap-3 rounded-[12px] border border-danger/25 bg-danger-soft/50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Trash2 size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden />
              <div>
                <p className="text-[13px] font-bold text-ink">Reset local app data</p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-soft">
                  Deletes local accounts, sessions, recordings, drafts and posts, then restores the seeded demo.
                </p>
              </div>
            </div>
            <Button
              variant="danger"
              size="md"
              icon={<RefreshCw size={15} aria-hidden />}
              onClick={() => setConfirmOpen(true)}
              className="shrink-0"
            >
              Reset data…
            </Button>
          </div>
        </SettingsCard>

        {/* ------------------------------ Account ------------------------------- */}
        <SettingsCard
          id="account"
          icon={<ShieldCheck size={16} aria-hidden />}
          eyebrow="Account"
          title="Local prototype auth"
          description="This build includes a deliberately simple, local-only sign-in so you can try the full product without a backend."
        >
          <div className="flex flex-col gap-4 rounded-[12px] border border-line bg-paper px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar src={currentUser.avatar} config={currentUser.avatarConfig} name={currentUser.displayName} size={44} />
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold text-ink">{currentUser.displayName}</p>
                <p className="truncate text-[11.5px] text-muted">
                  @{currentUser.username} · {currentUser.email}
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="md"
              icon={<LogOut size={15} aria-hidden />}
              onClick={handleLogout}
              className="shrink-0"
            >
              Log out
            </Button>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-[11px] border border-line px-3.5 py-3">
            <Info size={15} className="mt-0.5 shrink-0 text-clay" aria-hidden />
            <p className="text-[11.5px] leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">How this works:</span> passwords are compared as plain
              text against the local account record in IndexedDB. There is no server, no email verification and
              no password recovery. That is perfect for a prototype and never acceptable for production — see{' '}
              <span className="font-mono text-[10.5px]">src/store/useAppStore.ts</span> for the whole auth
              implementation in one place.
            </p>
          </div>
        </SettingsCard>

        <p className="px-1 pb-2 text-center font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
          TimeLarp · Local-first prototype · {currentUser.isDemo ? 'Demo account' : 'Local account'}
        </p>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => {
          if (!resetting) setConfirmOpen(false);
        }}
        eyebrow="Danger zone"
        title="Reset all local data?"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-[13px] leading-relaxed text-ink-soft">
            This permanently deletes everything TimeLarp has stored in this browser — local accounts,
            sessions, statistics, drafts, published posts, comments, follows and every recorded video blob —
            and restores the seeded demo desk.
          </p>
          <ul className="space-y-1.5 rounded-[11px] border border-line bg-paper px-3.5 py-3 text-[12px] leading-relaxed text-ink-soft">
            <li>· Local accounts and profile edits are removed</li>
            <li>· Recorded and exported videos in IndexedDB are deleted</li>
            <li>· You’ll be signed out and returned to the welcome screen</li>
            <li>· This can’t be undone</li>
          </ul>
          <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <Button variant="ghost" size="md" disabled={resetting} onClick={() => setConfirmOpen(false)}>
              Keep my data
            </Button>
            <Button
              variant="danger"
              size="md"
              icon={<Trash2 size={15} aria-hidden />}
              loading={resetting}
              onClick={() => void handleResetData()}
            >
              {resetting ? 'Resetting…' : 'Delete everything'}
            </Button>
          </div>
        </div>
      </Modal>
      {builderOpen && currentUser && (
        <AvatarBuilder
          open={builderOpen}
          onClose={() => setBuilderOpen(false)}
          name={displayName.trim() || currentUser.displayName}
          initial={avatarConfig ?? makeAvatarConfig(currentUser.id, users.length)}
          onSave={handleAvatarBuilt}
        />
      )}
    </div>
  );
}
