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
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { useTheme, type ThemePreference } from '../hooks/useTheme';
import { PageHeader } from '../components/layout/PageHeader';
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
  LOCKED_OUTPUT_FPS,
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

function Section({
  id,
  title,
  aside,
  children,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line py-7 first:border-t-0 first:pt-2">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{title}</h2>
        {aside}
      </div>
      {children}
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
      className="grid gap-1 rounded-[10px] border border-line bg-surface-2/50 p-1"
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
              'h-8 rounded-[7px] px-2 text-[12px] font-semibold leading-none transition-colors',
              active ? 'bg-ink text-surface' : 'text-ink-soft hover:text-ink',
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
  const { preference: themePreference, setTheme } = useTheme();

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
      toast.error('Pick an image file (PNG, JPG, WebP, or SVG).');
      return;
    }
    if (file.size > 750 * 1024) {
      toast.error('Image must be under 750 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatar(reader.result);
        setAvatarConfig(null);
      }
    };
    reader.onerror = () => toast.error('Could not read that image.');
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

    if (name.length < 2) nextErrors.displayName = 'At least 2 characters.';
    else if (name.length > 48) nextErrors.displayName = 'Max 48 characters.';

    if (!isValidUsername(handle)) {
      nextErrors.username = '3–20 chars: letters, numbers, dots, underscores.';
    } else if (users.some((u) => u.id !== currentUser.id && u.username.toLowerCase() === handle)) {
      nextErrors.username = 'Username already taken.';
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
    toast.success('Saved.');
  };

  const setPref = (patch: Partial<UserPreferences>) => updatePreferences(patch);

  /* ------------------------------ Data + account --------------------------- */

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleResetData = async () => {
    setResetting(true);
    try {
      await resetAppData();
      setConfirmOpen(false);
      toast.success('Local data reset.');
      navigate('/auth', { replace: true });
    } catch (error) {
      console.error('Reset failed:', error);
      toast.error('Could not reset data.');
    } finally {
      setResetting(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/auth', { replace: true });
  };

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
    <div className="mx-auto w-full max-w-[680px]">
      <PageHeader
        title="Settings"
        actions={
          <Link to="/profile" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
            <UserRound size={14} aria-hidden />
            Profile
          </Link>
        }
      />

      {/* ------------------------------- Appearance ---------------------------- */}
      <Section id="appearance" title="Appearance">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Monitor },
            ] as Array<{ id: ThemePreference; label: string; icon: typeof Sun }>
          ).map(({ id, label, icon: Icon }) => {
            const active = themePreference === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setTheme(id)}
                className={cn(
                  'flex h-10 items-center justify-center gap-2 rounded-[10px] border text-[13px] font-semibold transition-colors',
                  active
                    ? 'border-ink bg-ink text-surface'
                    : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink',
                )}
              >
                <Icon size={14} aria-hidden />
                {label}
              </button>
            );
          })}
        </div>
      </Section>

      {/* -------------------------------- Profile ------------------------------ */}
      <Section
        id="profile"
        title="Profile"
        aside={
          dirty ? (
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-clay">
              Unsaved
            </span>
          ) : null
        }
      >
        <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar
              src={avatar}
              config={avatarConfig}
              name={displayName.trim() || currentUser.displayName}
              size={60}
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                className="sr-only"
                onChange={handleAvatarFile}
                aria-label="Upload profile photo"
              />
              <Button variant="secondary" size="sm" onClick={() => setBuilderOpen(true)}>
                Customize
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Upload size={13} aria-hidden />}
                onClick={() => avatarInputRef.current?.click()}
              >
                Upload
              </Button>
              <Button variant="ghost" size="sm" onClick={handleUseInitials}>
                Initials
              </Button>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="set-name" className="field-label">
                Name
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
                className={cn('field-input', errors.displayName && 'border-danger')}
              />
              {errors.displayName && (
                <p role="alert" className="mt-1 text-[11.5px] font-medium text-danger">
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
                  className={cn('field-input pl-8', errors.username && 'border-danger')}
                />
              </div>
              {errors.username && (
                <p role="alert" className="mt-1 text-[11.5px] font-medium text-danger">
                  {errors.username}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="set-school" className="field-label">
                School
              </label>
              <input
                id="set-school"
                type="text"
                autoComplete="organization"
                maxLength={80}
                value={school}
                onChange={(event) => setSchool(event.target.value)}
                className="field-input"
                placeholder="Optional"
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
                className="field-input opacity-60"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="set-bio" className="text-[12.5px] font-semibold text-ink-soft">
                Bio
              </label>
              <span className="font-mono text-[10px] text-muted tabular-nums">{bio.length}/240</span>
            </div>
            <textarea
              id="set-bio"
              rows={2}
              maxLength={240}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="A line about what you study"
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
              className="field-input"
              placeholder="Comma-separated (max 8)"
            />
            {savedInterests.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {savedInterests.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-line bg-surface-2/60 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-1">
            <Button type="submit" variant="primary" size="sm" disabled={!dirty}>
              Save changes
            </Button>
          </div>
        </form>
      </Section>

      {/* ------------------------------- Defaults ------------------------------ */}
      <Section id="preferences" title="Defaults">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="pref-subject" className="field-label">
              Subject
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
              Activity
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
              Timelapse speed
            </label>
            <Select
              id="pref-interval"
              ariaLabel="Default timelapse speed"
              value={
                CAPTURE_INTERVALS.some((option) => option.value === preferences.defaultCaptureInterval)
                  ? preferences.defaultCaptureInterval
                  : 10
              }
              onChange={(value) => setPref({ defaultCaptureInterval: Number(value) })}
              options={CAPTURE_INTERVALS.map((option) => ({ value: option.value, label: option.label }))}
            />
          </div>
          <div>
            <p className="field-label">Output FPS</p>
            <div className="flex h-[42px] items-center rounded-control border border-line bg-surface-2/40 px-3.5 font-mono text-[12.5px] font-semibold text-muted">
              {LOCKED_OUTPUT_FPS} fps (locked)
            </div>
          </div>

          <div>
            <p className="field-label">Capture quality</p>
            <Segmented<CaptureResolution>
              ariaLabel="Default capture quality"
              value={preferences.defaultCaptureResolution}
              onChange={(value) => setPref({ defaultCaptureResolution: value })}
              options={(Object.keys(CAPTURE_RESOLUTIONS) as CaptureResolution[]).map((key) => ({
                value: key,
                label: CAPTURE_RESOLUTIONS[key].short,
              }))}
            />
          </div>
          <div>
            <p className="field-label">Export quality</p>
            <Segmented<ExportQuality>
              ariaLabel="Default export quality"
              value={preferences.defaultExportQuality}
              onChange={(value) => setPref({ defaultExportQuality: value })}
              options={EXPORT_QUALITIES.map((option) => ({ value: option.id, label: option.label }))}
            />
          </div>
        </div>

        <div className="mt-5 divide-y divide-line border-t border-line">
          <div className="py-3.5">
            <Toggle
              checked={preferences.mirrorCamera}
              onChange={(checked) => setPref({ mirrorCamera: checked })}
              label="Mirror camera"
              description="Flip studio preview horizontally"
            />
          </div>
          <div className="pt-3.5">
            <Toggle
              checked={preferences.autoplayFeed}
              onChange={(checked) => setPref({ autoplayFeed: checked })}
              label="Autoplay in feed"
              description="Muted videos play while scrolling"
            />
          </div>
        </div>
      </Section>

      {/* -------------------------------- Storage ------------------------------ */}
      <Section id="data" title="Storage">
        {storageError && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-[10px] border border-danger/25 bg-danger-soft px-3 py-2.5 text-[12.5px] text-danger"
          >
            <AlertTriangle size={15} className="shrink-0" aria-hidden />
            <span>{storageError}</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-4 pb-5">
          {[
            { label: 'Sessions', value: String(yourSessions) },
            { label: 'Videos', value: String(storedVideos.length), sub: formatBytes(storedBytes) },
            { label: 'Drafts', value: String(yourDrafts) },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">{stat.label}</p>
              <p className="mt-1 text-[22px] font-bold leading-none tabular-nums tracking-[-0.02em] text-ink">
                {stat.value}
                {stat.sub && (
                  <span className="ml-1.5 font-mono text-[10px] font-medium text-muted">{stat.sub}</span>
                )}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[13px] font-medium text-ink-soft">Reset local data and restore demo</p>
          <Button
            variant="danger"
            size="sm"
            icon={<RefreshCw size={13} aria-hidden />}
            onClick={() => setConfirmOpen(true)}
          >
            Reset data
          </Button>
        </div>
      </Section>

      {/* -------------------------------- Account ------------------------------ */}
      <Section id="account" title="Account">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar src={currentUser.avatar} config={currentUser.avatarConfig} name={currentUser.displayName} size={40} />
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-bold text-ink">{currentUser.displayName}</p>
              <p className="truncate text-[12px] text-muted">
                @{currentUser.username} · {currentUser.email}
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<LogOut size={14} aria-hidden />}
            onClick={handleLogout}
          >
            Log out
          </Button>
        </div>
      </Section>

      <Modal
        open={confirmOpen}
        onClose={() => {
          if (!resetting) setConfirmOpen(false);
        }}
        title="Reset local data?"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-[13px] leading-relaxed text-ink-soft">
            Deletes all local accounts, sessions, videos, drafts, and posts, then restores the demo. This can’t be undone.
          </p>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="ghost" size="sm" disabled={resetting} onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={<Trash2 size={14} aria-hidden />}
              loading={resetting}
              onClick={() => void handleResetData()}
            >
              {resetting ? 'Resetting…' : 'Reset'}
            </Button>
          </div>
        </div>
      </Modal>

      {builderOpen && (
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
