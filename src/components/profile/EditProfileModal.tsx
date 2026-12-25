import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { format, parseISO, isValid } from 'date-fns';
import { Cake, CalendarDays, Camera, Eye, GraduationCap, Link2, MapPin, Palette, X } from 'lucide-react';
import type { User } from '../../types';
import { SUBJECT_NAMES } from '../../constants';
import { Avatar } from '../ui/Avatar';
import { PixelBanner } from '../ui/PixelBanner';
import { useToast } from '../ui/Toast';
import { cn } from '../../lib/utils';

interface EditProfileModalProps {
  open: boolean;
  suspended?: boolean;
  onClose: () => void;
  user: User;
  followersCount: number;
  followingCount: number;
  onSave: (
    patch: Partial<
      Pick<
        User,
        'displayName' | 'bio' | 'school' | 'location' | 'website' | 'birthDate' | 'banner' | 'avatar' | 'interests'
      >
    >,
  ) => void;
  onOpenAvatarBuilder: () => void;
}

const MAX_NAME = 50;
const MAX_BIO = 160;
const MAX_LOCATION = 30;
const MAX_WEBSITE = 92;
const MAX_SCHOOL = 60;

function formatBirthDate(iso?: string): string | null {
  if (!iso) return null;
  const parsed = parseISO(iso);
  if (!isValid(parsed)) return null;
  return format(parsed, 'MMMM d, yyyy');
}

function normalizeUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function EditProfileModal({
  open,
  suspended = false,
  onClose,
  user,
  followersCount,
  followingCount,
  onSave,
  onOpenAvatarBuilder,
}: EditProfileModalProps) {
  const toast = useToast();
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);

  const [preview, setPreview] = useState(false);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [school, setSchool] = useState(user.school);
  const [location, setLocation] = useState(user.location ?? '');
  const [website, setWebsite] = useState(user.website ?? '');
  const [birthDate, setBirthDate] = useState(user.birthDate ?? '');
  const [banner, setBanner] = useState(user.banner ?? '');
  const [interests, setInterests] = useState<string[]>(user.interests);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setPreview(false);
      setDisplayName(user.displayName);
      setBio(user.bio);
      setSchool(user.school);
      setLocation(user.location ?? '');
      setWebsite(user.website ?? '');
      setBirthDate(user.birthDate ?? '');
      setBanner(user.banner ?? '');
      setInterests(user.interests);
    }
    wasOpenRef.current = open;
  }, [open, user]);

  useEffect(() => {
    if (!open || suspended) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, suspended, onClose]);

  if (!open || suspended) return null;

  const handleBannerFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 1_200_000) {
      toast.error('Banner image must be under 1.2 MB.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setBanner(reader.result);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const toggleInterest = (name: string) => {
    setInterests((prev) => (prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      toast.error('Name cannot be empty.');
      return;
    }
    onSave({
      displayName: trimmedName,
      bio: bio.trim(),
      school: school.trim(),
      location: location.trim(),
      website: normalizeUrl(website),
      birthDate: birthDate.trim(),
      banner: banner || '',
      interests,
    });
    onClose();
  };

  const formattedBirth = formatBirthDate(birthDate);

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Close edit profile"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/65 backdrop-blur-[2px] animate-fade-in"
      />

      <form
        role="dialog"
        aria-modal="true"
        aria-label="Edit profile"
        onSubmit={handleSubmit}
        className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[22px] border border-line bg-surface shadow-pop animate-slide-up sm:max-w-[580px] sm:rounded-[20px] sm:animate-scale-in"
      >
        {/* Top action bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-2"
            >
              <X size={18} aria-hidden />
            </button>
            <h2 className="truncate font-display text-[17px] font-bold leading-none tracking-[-0.02em] text-ink">
              Edit profile
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-pressed={preview}
              onClick={() => setPreview((prev) => !prev)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold leading-none transition-colors',
                preview
                  ? 'border-ink bg-ink text-surface'
                  : 'border-line-strong bg-surface text-ink hover:border-ink',
              )}
            >
              <Eye size={14} aria-hidden />
              Preview
            </button>
            <button
              type="submit"
              disabled={!displayName.trim()}
              className="inline-flex h-8 items-center justify-center rounded-full bg-clay px-4 text-[13px] font-bold leading-none text-surface shadow-vermilion transition-colors hover:bg-clay-dark disabled:opacity-45"
            >
              Save
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Banner with optional upload */}
          <div className="relative h-36 overflow-hidden bg-[#181412] sm:h-40">
            {banner ? (
              <img src={banner} alt="" className="h-full w-full object-cover" />
            ) : (
              <>
                <div className="pointer-events-none absolute inset-0 surface-grid" aria-hidden />
                <div
                  className="pointer-events-none absolute -right-12 -top-24 h-[260px] w-[260px] rounded-full border border-surface/10"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute -bottom-20 right-14 h-[190px] w-[190px] rounded-full border border-clay/45"
                  aria-hidden
                />
              </>
            )}

            {!preview && (
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/25">
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleBannerFile}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  aria-label="Upload banner image"
                  title="Upload banner"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black"
                >
                  <Camera size={18} aria-hidden />
                </button>
                {banner && (
                  <button
                    type="button"
                    onClick={() => setBanner('')}
                    aria-label="Remove banner image"
                    title="Remove banner"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-clay"
                  >
                    <X size={18} aria-hidden />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Overlapping avatar + live identity preview */}
          <div className="px-5 pb-5">
            <div className="-mt-12 flex items-end justify-between">
              <span className="relative inline-flex rounded-full border-4 border-surface bg-surface leading-none shadow-card">
                <Avatar src={user.avatar} config={user.avatarConfig} name={displayName || user.displayName} size={88} />
                {!preview && (
                  <button
                    type="button"
                    onClick={onOpenAvatarBuilder}
                    aria-label="Customise avatar"
                    title="Customise avatar"
                    className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/55"
                  >
                    <Palette size={20} aria-hidden />
                  </button>
                )}
              </span>
            </div>

            <div className="mt-3">
              <p className="font-display text-[20px] font-bold leading-tight tracking-[-0.02em] text-ink">
                {displayName.trim() || user.displayName}
              </p>
              <p className="text-[13px] text-muted">@{user.username}</p>
              {bio.trim() && (
                <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">{bio.trim()}</p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
                {school.trim() && (
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap size={13} aria-hidden />
                    {school.trim()}
                  </span>
                )}
                {location.trim() && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={13} aria-hidden />
                    {location.trim()}
                  </span>
                )}
                {website.trim() && (
                  <span className="inline-flex items-center gap-1.5 text-clay">
                    <Link2 size={13} aria-hidden />
                    {website.trim().replace(/^https?:\/\//i, '')}
                  </span>
                )}
                {formattedBirth && (
                  <span className="inline-flex items-center gap-1.5">
                    <Cake size={13} aria-hidden />
                    Born {formattedBirth}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={13} aria-hidden />
                  Joined {format(new Date(user.createdAt), 'MMMM yyyy')}
                </span>
              </div>

              {preview && interests.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {interests.map((interest) => (
                    <PixelBanner
                      key={interest}
                      variant="scroll"
                      size="sm"
                      fill="#FFF8E8"
                      stroke="#5B403B"
                      textColor="#5B403B"
                      rivet="#8A7773"
                    >
                      {interest}
                    </PixelBanner>
                  ))}
                </div>
              )}

              <div className="mt-3 flex items-center gap-4 text-[13px]">
                <span>
                  <strong className="font-bold text-ink tabular-nums">{followingCount.toLocaleString()}</strong>{' '}
                  <span className="text-muted">Following</span>
                </span>
                <span>
                  <strong className="font-bold text-ink tabular-nums">{followersCount.toLocaleString()}</strong>{' '}
                  <span className="text-muted">Followers</span>
                </span>
              </div>
            </div>

            {!preview && (
              <div className="mt-5 space-y-4 border-t border-line pt-5">
                <div>
                  <label htmlFor="ep-name" className="field-label">
                    Name
                  </label>
                  <input
                    id="ep-name"
                    type="text"
                    maxLength={MAX_NAME}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    className="field-input"
                    required
                  />
                  <p className="mt-1 text-right font-mono text-[10px] text-muted tabular-nums">
                    {displayName.length} / {MAX_NAME}
                  </p>
                </div>

                <div>
                  <label htmlFor="ep-bio" className="field-label">
                    Bio
                  </label>
                  <textarea
                    id="ep-bio"
                    rows={3}
                    maxLength={MAX_BIO}
                    value={bio}
                    onChange={(event) => setBio(event.target.value)}
                    placeholder="What are you studying?"
                    className="field-textarea"
                  />
                  <p className="mt-1 text-right font-mono text-[10px] text-muted tabular-nums">
                    {bio.length} / {MAX_BIO}
                  </p>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ep-location" className="field-label">
                      Location
                    </label>
                    <input
                      id="ep-location"
                      type="text"
                      maxLength={MAX_LOCATION}
                      value={location}
                      onChange={(event) => setLocation(event.target.value)}
                      placeholder="City, Country"
                      className="field-input"
                    />
                    <p className="mt-1 text-right font-mono text-[10px] text-muted tabular-nums">
                      {location.length} / {MAX_LOCATION}
                    </p>
                  </div>

                  <div>
                    <label htmlFor="ep-website" className="field-label">
                      Website
                    </label>
                    <input
                      id="ep-website"
                      type="text"
                      maxLength={MAX_WEBSITE}
                      value={website}
                      onChange={(event) => setWebsite(event.target.value)}
                      placeholder="you.dev"
                      className="field-input"
                    />
                    <p className="mt-1 text-right font-mono text-[10px] text-muted tabular-nums">
                      {website.length} / {MAX_WEBSITE}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ep-school" className="field-label">
                      School
                    </label>
                    <input
                      id="ep-school"
                      type="text"
                      maxLength={MAX_SCHOOL}
                      value={school}
                      onChange={(event) => setSchool(event.target.value)}
                      placeholder="University or high school"
                      className="field-input"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="ep-birth" className="text-[12.5px] font-semibold text-ink-soft">
                        Birth date <span className="font-normal text-muted">(optional)</span>
                      </label>
                      {birthDate && (
                        <button
                          type="button"
                          onClick={() => setBirthDate('')}
                          className="text-[11px] font-medium text-muted hover:text-clay"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      id="ep-birth"
                      type="date"
                      value={birthDate}
                      max={new Date().toISOString().slice(0, 10)}
                      onChange={(event) => setBirthDate(event.target.value)}
                      className="field-input"
                    />
                  </div>
                </div>

                <div>
                  <span className="field-label">Interests</span>
                  <div className="flex flex-wrap gap-1.5">
                    {SUBJECT_NAMES.map((name) => {
                      const active = interests.includes(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => toggleInterest(name)}
                          className={cn(
                            'rounded-[2px] border px-2 py-1 font-mono text-[9.5px] font-bold uppercase leading-none tracking-[0.05em] transition-colors',
                            active
                              ? 'border-ink bg-ink text-surface'
                              : 'border-line-strong bg-paper text-ink-soft hover:border-ink hover:text-ink',
                          )}
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
