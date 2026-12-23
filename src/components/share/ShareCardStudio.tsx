import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Loader2,
  Share2,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button, buttonStyles } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { useToast } from '../ui/Toast';
import { useAppStore } from '../../store/useAppStore';
import {
  SHARE_CARD_TEMPLATES,
  SHARE_CARD_TYPES,
  buildShareCardData,
  createShareCardBlob,
  renderShareCard,
  shareCardCaption,
  shareCardFileName,
  supportsNativeFileShare,
  type ShareCardTemplate,
  type ShareCardType,
} from '../../lib/shareCard';
import { branding } from '../../config/branding';
import { cn, formatShortDate } from '../../lib/utils';

interface ShareCardStudioProps {
  open: boolean;
  onClose: () => void;
  initialType?: ShareCardType;
  initialSessionId?: string;
}

const PERIOD_TYPES: ShareCardType[] = ['day', 'week', 'month'];

export function ShareCardStudio({ open, onClose, initialType, initialSessionId }: ShareCardStudioProps) {
  const toast = useToast();
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const sessions = useAppStore((s) => s.sessions);
  const user = users.find((u) => u.id === currentUserId);

  const userSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.userId === currentUserId && s.status === 'completed')
        .sort((a, b) => new Date(b.endTime).getTime() - new Date(a.endTime).getTime()),
    [sessions, currentUserId],
  );

  const [type, setType] = useState<ShareCardType>(initialType ?? 'week');
  const [template, setTemplate] = useState<ShareCardTemplate>('paper');
  const [offset, setOffset] = useState(0);
  const [sessionId, setSessionId] = useState<string | undefined>(initialSessionId);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Reset the selection each time the studio opens.
  useEffect(() => {
    if (!open) return;
    setType(initialType ?? 'week');
    setSessionId(initialSessionId);
    setOffset(0);
    setError(null);
    setBusy(null);
  }, [open, initialType, initialSessionId]);

  const data = useMemo(() => {
    if (!user) return null;
    const validSessionId = sessionId && userSessions.some((s) => s.id === sessionId) ? sessionId : undefined;
    return buildShareCardData({
      type,
      template,
      user,
      sessions,
      now: new Date(),
      sessionId: validSessionId,
      offset,
    });
  }, [type, template, user, sessions, sessionId, offset, userSessions]);

  const nativeShare = useMemo(() => (open ? supportsNativeFileShare() : false), [open]);

  useEffect(() => {
    if (!open || !user || !data || !data.hasData) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    setRendering(true);
    setError(null);
    renderShareCard(canvas, data, user)
      .then(() => {
        if (!cancelled) setRendering(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Share card render failed:', err);
        setError('The card preview could not be drawn in this browser.');
        setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, data, user]);

  const handleDownload = async () => {
    if (!data || !user || !data.hasData || busy) return;
    setBusy('download');
    try {
      const blob = await createShareCardBlob(data, user);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = shareCardFileName(data, user);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 15_000);
      toast.success('Share card downloaded as a PNG.');
    } catch (err) {
      console.error('Share card download failed:', err);
      toast.error(err instanceof Error ? err.message : 'The PNG could not be created. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    if (!data || !user || !data.hasData || busy) return;
    setBusy('share');
    try {
      const blob = await createShareCardBlob(data, user);
      const file = new File([blob], shareCardFileName(data, user), { type: 'image/png' });
      if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${user.displayName} on ${branding.name}`,
          text: shareCardCaption(data, user),
        });
      } else {
        toast.info('This browser can’t share image files directly — download the PNG instead.');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      console.error('Native share failed:', err);
      toast.error('Sharing didn’t work this time. Download the PNG and share it from there.');
    } finally {
      setBusy(null);
    }
  };

  const canGoNext = PERIOD_TYPES.includes(type) && offset < 0;
  const canGoPrev = PERIOD_TYPES.includes(type);
  const hasAnySessions = userSessions.length > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Activity card studio"
      title="Share your progress"
      maxWidth="lg"
    >
      {!user || !hasAnySessions || !data ? (
        <EmptyState
          compact
          icon={<ImageIcon size={20} />}
          eyebrow="Nothing to share yet"
          title="Your first card starts with a session"
          description="Log a focus session manually or record a timelapse — every card is drawn from your real sessions, so the numbers are always yours."
          action={
            <>
              <Link to="/studio" onClick={onClose} className={buttonStyles({ variant: 'primary', size: 'md' })}>
                Record a session
              </Link>
              <Link to="/statistics" onClick={onClose} className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                Log one instead
              </Link>
            </>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-[286px_minmax(0,1fr)] sm:items-start lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* ------------------------------ Preview ------------------------------ */}
          <div className="mx-auto w-full max-w-[320px] sm:sticky sm:top-0 sm:max-w-none">
            <div className="relative overflow-hidden rounded-[18px] border border-line bg-surface-2 shadow-card">
              {data.hasData ? (
                <canvas
                  ref={canvasRef}
                  width={1080}
                  height={1350}
                  role="img"
                  aria-label={`${data.type} share card preview: ${data.headline}`}
                  className="block h-auto w-full"
                />
              ) : (
                <div className="flex aspect-[4/5] flex-col items-center justify-center px-6 text-center">
                  <ImageIcon size={22} className="text-muted" aria-hidden />
                  <p className="mt-3 font-serif text-[24px] leading-none text-ink">No focus logged yet</p>
                  <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                    {type === 'day'
                      ? 'This day has no sessions on the record.'
                      : type === 'week'
                        ? 'This week has no sessions on the record.'
                        : 'This month has no sessions on the record.'}{' '}
                    Pick another period, or log a session first.
                  </p>
                </div>
              )}
              {rendering && data.hasData && (
                <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-ink/80 px-2.5 py-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-surface">
                  <Loader2 size={11} className="animate-spin" aria-hidden />
                  Drawing
                </span>
              )}
            </div>
            <p className="mt-2.5 flex items-center justify-between gap-2 px-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">
              <span>1080 × 1350 PNG</span>
              <span>{template === 'paper' ? 'Paper' : template === 'ink' ? 'Ink' : 'Clay'} template</span>
            </p>
            {error && (
              <p className="mt-2.5 flex items-start gap-2 rounded-[10px] border border-danger/25 bg-danger-soft px-3 py-2.5 text-[11.5px] leading-relaxed text-danger">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
                {error}
              </p>
            )}
          </div>

          {/* ------------------------------ Controls ------------------------------ */}
          <div className="min-w-0 space-y-5">
            <div>
              <p className="field-label">What are we celebrating?</p>
              <div
                role="tablist"
                aria-label="Card type"
                className="grid grid-cols-5 gap-1 rounded-[11px] border border-line bg-paper p-1"
              >
                {SHARE_CARD_TYPES.map((option) => {
                  const active = type === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      title={option.hint}
                      onClick={() => {
                        setType(option.id);
                        setOffset(0);
                      }}
                      className={cn(
                        'h-9 rounded-[8px] px-1 text-[11.5px] font-semibold leading-none transition-colors',
                        active ? 'bg-ink text-surface' : 'text-ink-soft hover:bg-surface hover:text-ink',
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {type === 'session' && (
              <div>
                <label htmlFor="share-session" className="field-label">
                  Session
                </label>
                <select
                  id="share-session"
                  value={sessionId && userSessions.some((s) => s.id === sessionId) ? sessionId : userSessions[0]?.id ?? ''}
                  onChange={(event) => setSessionId(event.target.value)}
                  className="field-select text-[13px]"
                >
                  {userSessions.slice(0, 40).map((session) => (
                    <option key={session.id} value={session.id}>
                      {formatShortDate(session.endTime)} · {session.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {PERIOD_TYPES.includes(type) && (
              <div>
                <p className="field-label">Period</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOffset((current) => current - 1)}
                    disabled={!canGoPrev}
                    aria-label="Previous period"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-surface text-ink transition-colors hover:border-ink disabled:opacity-40"
                  >
                    <ChevronLeft size={17} aria-hidden />
                  </button>
                  <div className="flex h-10 min-w-0 flex-1 items-center justify-center rounded-control border border-line bg-paper px-3 text-center text-[12.5px] font-semibold text-ink">
                    <span className="truncate">{data.periodLabel}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOffset((current) => Math.min(0, current + 1))}
                    disabled={!canGoNext}
                    aria-label="Next period"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-surface text-ink transition-colors hover:border-ink disabled:opacity-40"
                  >
                    <ChevronRight size={17} aria-hidden />
                  </button>
                </div>
              </div>
            )}

            <div>
              <p className="field-label">Template</p>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Card template">
                {SHARE_CARD_TEMPLATES.map((option) => {
                  const active = template === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setTemplate(option.id)}
                      className={cn(
                        'flex flex-col items-start gap-2 rounded-[12px] border px-3 py-2.5 text-left transition-all',
                        active
                          ? 'border-ink bg-paper shadow-[0_0_0_1px_rgb(var(--tl-ink))]'
                          : 'border-line bg-surface hover:border-line-strong',
                      )}
                    >
                      <span
                        className="h-6 w-6 rounded-full border border-ink/15 shadow-[0_1px_2px_rgba(27,26,23,0.15)]"
                        style={{ backgroundColor: option.swatch }}
                        aria-hidden
                      />
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-bold leading-none text-ink">{option.label}</span>
                        <span className="mt-1 block text-[10.5px] leading-snug text-muted">{option.description}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-line pt-4">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                icon={<Download size={16} aria-hidden />}
                loading={busy === 'download'}
                disabled={!data.hasData || rendering || Boolean(error) || busy !== null}
                onClick={() => void handleDownload()}
              >
                {busy === 'download' ? 'Creating PNG…' : 'Download PNG'}
              </Button>

              {nativeShare ? (
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  icon={<Share2 size={16} aria-hidden />}
                  loading={busy === 'share'}
                  disabled={!data.hasData || rendering || Boolean(error) || busy !== null}
                  onClick={() => void handleShare()}
                >
                  {busy === 'share' ? 'Opening share sheet…' : 'Share card'}
                </Button>
              ) : (
                <p className="flex items-start gap-2 rounded-[11px] border border-line bg-paper px-3.5 py-3 text-[11.5px] leading-relaxed text-ink-soft">
                  <Share2 size={14} className="mt-0.5 shrink-0 text-ink-soft" aria-hidden />
                  <span>
                    Native image sharing isn’t available in this browser (it usually works on phones and some
                    desktops). Download the PNG and post it anywhere — it’s already sized for feeds and stories.
                  </span>
                </p>
              )}

              <p className="px-1 text-[11px] leading-relaxed text-muted">
                Every card is drawn live on a canvas from your stored sessions. Nothing is pre-made and no
                numbers are made up.
              </p>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
