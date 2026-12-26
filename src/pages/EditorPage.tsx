import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clapperboard,
  Download,
  ExternalLink,
  Film,
  Layers,
  Loader2,
  Pause,
  Play,
  Send,
  SkipBack,
  Type,
  Video,
  Wand2,
} from 'lucide-react';
import { Button, buttonStyles } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import { WidgetLayer } from '../components/widgets/WidgetLayer';
import { WidgetPanel } from '../components/widgets/WidgetPanel';
import { usePageTitle } from '../hooks/usePageTitle';
import { useRecordingUrl } from '../hooks/useRecordingUrl';
import { useAppStore } from '../store/useAppStore';
import { EXPORT_QUALITIES, getExportQuality } from '../constants';
import { getRecordingBlob, putRecordingBlob } from '../lib/db';
import { exportWatermarkedVideo, probeVideoDuration, videoExtensionForMime } from '../lib/media';
import { createWidgetRuntimeBase, runtimeFromBase, WIDGET_LIBRARY } from '../lib/widgets';
import {
  clamp,
  cn,
  formatBytes,
  formatCompactDuration,
  slugify,
  uid,
} from '../lib/utils';
import type { Widget } from '../types';

type LeftTab = 'overlays' | 'post';

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export function EditorPage() {
  const { draftId } = useParams<{ draftId: string }>();
  const toast = useToast();

  const currentUserId = useAppStore((s) => s.currentUserId);
  const drafts = useAppStore((s) => s.drafts);
  const sessions = useAppStore((s) => s.sessions);
  const recordings = useAppStore((s) => s.recordings);
  const updateDraft = useAppStore((s) => s.updateDraft);
  const addRecording = useAppStore((s) => s.addRecording);
  const publishDraft = useAppStore((s) => s.publishDraft);

  const rawDraft = drafts.find((d) => d.id === draftId);
  const draft = rawDraft && rawDraft.userId === currentUserId ? rawDraft : undefined;

  const rawMeta = recordings.find((r) => r.id === draft?.rawRecordingId);
  const exportedMeta = recordings.find((r) => r.id === draft?.exportedRecordingId);
  const session = sessions.find((s) => s.id === draft?.sessionId);

  const { url: rawUrl, loading: rawLoading, error: rawError } = useRecordingUrl(draft?.rawRecordingId);
  const {
    url: exportedUrl,
    loading: exportedLoading,
    error: exportedError,
  } = useRecordingUrl(draft?.exportedRecordingId);

  usePageTitle(draft ? draft.title.trim() || 'Editor' : 'Editor');

  /* ------------------------------- state ------------------------------- */

  const [leftTab, setLeftTab] = useState<LeftTab>('overlays');
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [showExported, setShowExported] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [clipDuration, setClipDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const scrubbingRef = useRef(false);

  const published = Boolean(draft?.publishedPostId);
  const hasExport = Boolean(draft?.exportedRecordingId);
  const showingExport = hasExport && showExported && Boolean(exportedUrl);
  const videoSrc = showingExport ? exportedUrl : rawUrl;
  const videoLoading = showingExport ? exportedLoading : rawLoading;
  const videoError = showingExport ? exportedError : rawError;

  useEffect(() => {
    setSelectedWidgetId(null);
    setShowExported(true);
    setCurrentTime(0);
    setClipDuration(0);
    setPlaying(false);
  }, [draftId]);

  useEffect(() => {
    setCurrentTime(0);
    setClipDuration(0);
    setPlaying(false);
    if (!videoSrc) return;
    let cancelled = false;
    void probeVideoDuration(videoSrc, 0).then((trueDuration) => {
      if (!cancelled && Number.isFinite(trueDuration) && trueDuration > 0.03) {
        setClipDuration((prev) => Math.max(prev, trueDuration));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [videoSrc]);

  const startDate = useMemo(
    () => new Date(session?.startTime ?? draft?.createdAt ?? Date.now()),
    [session?.startTime, draft?.createdAt],
  );

  const rawDuration = useMemo(() => {
    if (!draft) return 1;
    if (rawMeta?.durationSec && rawMeta.durationSec > 0) return rawMeta.durationSec;
    const frames = Math.max(2, draft.capture.frameCount || 0);
    return frames / (draft.capture.outputFps || 30);
  }, [draft, rawMeta?.durationSec]);

  const duration = clipDuration > 0 ? clipDuration : showingExport ? exportedMeta?.durationSec ?? rawDuration : rawDuration;
  const displayTime = clamp(currentTime, 0, Math.max(0.05, duration));
  const playheadPct = (displayTime / Math.max(0.05, duration)) * 100;

  // 60 Hz preview clock while playing so fast timelapse timers count smoothly without skipping seconds.
  useEffect(() => {
    if (!playing || !videoSrc) return;
    let rafId = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video && !scrubbingRef.current) {
        setCurrentTime(video.currentTime);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, videoSrc]);

  const runtimeBase = useMemo(() => {
    if (!draft || !currentUserId) {
      return createWidgetRuntimeBase({ sessions: [], userId: '', subject: '', activity: '' });
    }
    return createWidgetRuntimeBase({
      sessions,
      userId: currentUserId,
      now: startDate,
      excludeSessionId: draft.sessionId,
      subject: draft.subject,
      activity: draft.activity,
      date: startDate,
    });
  }, [draft, currentUserId, sessions, startDate]);

  const runtime = useMemo(() => {
    if (!draft || !currentUserId) {
      return runtimeFromBase(runtimeBase, 0);
    }
    const ratio = clamp(displayTime / Math.max(0.05, duration), 0, 1);
    const elapsed = draft.durationSec * ratio;
    return runtimeFromBase(runtimeBase, elapsed, new Date(startDate.getTime() + elapsed * 1000));
  }, [draft, currentUserId, runtimeBase, startDate, displayTime, duration]);

  /* ------------------------------ handlers ----------------------------- */

  const handleWidgetsChange = (next: Widget[]) => {
    if (!draft || draft.publishedPostId) return;
    updateDraft(draft.id, { widgets: next }, { invalidateExport: true });
  };

  const handleQualityChange = (qualityId: typeof EXPORT_QUALITIES[number]['id']) => {
    if (!draft || draft.publishedPostId || exporting) return;
    if (draft.exportQuality === qualityId) return;
    setShowExported(false);
    updateDraft(draft.id, { exportQuality: qualityId }, { invalidateExport: true });
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      const promise = video.play();
      if (promise) promise.catch(() => setPlaying(false));
    } else {
      video.pause();
    }
  };

  const seek = (value: number) => {
    const clamped = clamp(value, 0, Math.max(0.05, duration));
    setCurrentTime(clamped);
    if (videoRef.current) videoRef.current.currentTime = clamped;
  };

  const scrubFromClientX = (clientX: number) => {
    const el = rulerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    seek(ratio * duration);
  };

  const handleTimelinePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!videoSrc || Boolean(videoError)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    scrubbingRef.current = true;
    scrubFromClientX(event.clientX);
  };

  const handleTimelinePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    scrubFromClientX(event.clientX);
  };

  const handleTimelinePointerUp = () => {
    scrubbingRef.current = false;
  };

  const handleExport = async () => {
    if (!draft || !currentUserId || exporting || published) return;
    setExporting(true);
    setExportProgress(0);
    setShowExported(false);
    try {
      const stored = await getRecordingBlob(draft.rawRecordingId);
      if (!stored) {
        throw new Error('Raw recording missing from browser storage.');
      }
      const quality = getExportQuality(draft.exportQuality);
      const composed = await exportWatermarkedVideo({
        source: stored.blob,
        fallbackDurationSec: rawDuration,
        sessionDurationSec: draft.durationSec,
        width: quality.width,
        height: quality.height,
        bitrate: quality.bitrate,
        widgets: draft.widgets,
        runtimeBase,
        onProgress: (ratio) => setExportProgress(Math.min(1, ratio)),
      });
      const exportId = uid('rec');
      await putRecordingBlob(exportId, composed.blob, composed.mimeType);
      addRecording({
        id: exportId,
        userId: currentUserId,
        sessionId: draft.sessionId,
        title: draft.title.trim() || 'Untitled focus session',
        source: 'export',
        mimeType: composed.mimeType,
        width: quality.width,
        height: quality.height,
        durationSec: composed.durationSec,
        sizeBytes: composed.blob.size,
        createdAt: new Date().toISOString(),
        exportQuality: quality.id,
      });
      updateDraft(draft.id, { exportedRecordingId: exportId });
      setExportProgress(1);
      setShowExported(true);
      toast.success(`${quality.label} export ready.`);
    } catch (err) {
      console.error('Export failed:', err);
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownload = async () => {
    if (!draft?.exportedRecordingId || downloading) return;
    setDownloading(true);
    try {
      const stored = await getRecordingBlob(draft.exportedRecordingId);
      if (!stored) throw new Error('Export missing from storage. Re-export first.');
      const mimeType = stored.mimeType || exportedMeta?.mimeType || 'video/webm';
      const extension = videoExtensionForMime(mimeType);
      const url = URL.createObjectURL(stored.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${slugify(draft.title || 'focus-session')}-timelarp.${extension}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 20_000);
      toast.success('Download started.');
    } catch (err) {
      console.error('Download failed:', err);
      toast.error(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };

  const handlePublish = () => {
    if (!draft || !draft.exportedRecordingId || draft.publishedPostId || publishing) return;
    setPublishing(true);
    try {
      const post = publishDraft(draft.id, draft.exportedRecordingId);
      if (!post) {
        toast.error('Could not publish session.');
        return;
      }
      toast.success('Published.');
    } catch (err) {
      console.error('Publish failed:', err);
      toast.error('Publish failed.');
    } finally {
      setPublishing(false);
    }
  };

  /* ------------------------------ empty states ------------------------- */

  if (!draft || !currentUserId) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-[640px] flex-col justify-center px-6">
        <EmptyState
          icon={<Clapperboard size={21} />}
          eyebrow="Draft not found"
          title="That draft isn’t on this desk"
          description="Record a new timelapse from the studio."
          action={
            <>
              <Link to="/studio" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                <Video size={15} aria-hidden />
                Open Studio
              </Link>
              <Link to="/" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                Back to feed
              </Link>
            </>
          }
        />
      </div>
    );
  }

  const quality = getExportQuality(draft.exportQuality);
  const pct = Math.round(exportProgress * 100);
  const visibleWidgets = draft.widgets.filter((w) => w.visible);
  const rulerStep = duration <= 8 ? 1 : duration <= 20 ? 2 : duration <= 60 ? 5 : 10;
  const rulerTicks: number[] = [];
  for (let t = 0; t <= Math.ceil(duration); t += rulerStep) {
    if (t <= duration + 0.05) rulerTicks.push(t);
  }

  return (
    <div className="flex h-[calc(100dvh-118px)] w-full flex-col overflow-hidden bg-paper lg:h-dvh">
      {/* --------------------------- CapCut Top Bar --------------------------- */}
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to="/studio"
            aria-label="Back to studio"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeft size={16} aria-hidden />
          </Link>
          <input
            type="text"
            value={draft.title}
            maxLength={80}
            aria-label="Session title"
            placeholder="Untitled session"
            onChange={(event) => updateDraft(draft.id, { title: event.target.value })}
            className="min-w-0 max-w-[260px] truncate rounded-[7px] border border-transparent bg-transparent px-2 py-1 text-[13.5px] font-bold text-ink transition-colors hover:border-line focus:border-line-strong focus:bg-paper focus:outline-none sm:max-w-[340px]"
          />
          {hasExport && (
            <div className="hidden items-center rounded-[8px] border border-line bg-paper p-0.5 sm:inline-flex">
              <button
                type="button"
                onClick={() => setShowExported(false)}
                className={cn(
                  'rounded-[6px] px-2.5 py-1 text-[11px] font-semibold leading-none transition-colors',
                  !showingExport ? 'bg-ink text-surface' : 'text-muted hover:text-ink',
                )}
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setShowExported(true)}
                className={cn(
                  'rounded-[6px] px-2.5 py-1 text-[11px] font-semibold leading-none transition-colors',
                  showingExport ? 'bg-ink text-surface' : 'text-muted hover:text-ink',
                )}
              >
                Export
              </button>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Quality segmented pill */}
          <div className="hidden items-center rounded-[8px] border border-line bg-paper p-0.5 md:inline-flex" role="group" aria-label="Export quality">
            {EXPORT_QUALITIES.map((option) => {
              const active = draft.exportQuality === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={published || exporting}
                  onClick={() => handleQualityChange(option.id)}
                  className={cn(
                    'rounded-[6px] px-2 py-1 font-mono text-[10px] font-bold leading-none transition-colors disabled:opacity-45',
                    active ? 'bg-ink text-surface' : 'text-muted hover:text-ink',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={!draft.exportedRecordingId || exporting || downloading}
            aria-label="Download exported video"
            title="Download video"
            className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-line bg-surface text-ink-soft transition-colors hover:border-line-strong hover:text-ink disabled:opacity-40"
          >
            {downloading ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Download size={14} aria-hidden />}
          </button>

          {!published && (
            <Button
              variant={draft.exportedRecordingId ? 'secondary' : 'primary'}
              size="sm"
              icon={<Wand2 size={13} aria-hidden />}
              loading={exporting}
              disabled={published || exporting}
              onClick={() => void handleExport()}
            >
              {exporting ? `${pct}%` : draft.exportedRecordingId ? 'Re-export' : 'Export'}
            </Button>
          )}

          {!published ? (
            <Button
              variant="primary"
              size="sm"
              icon={<Send size={13} aria-hidden />}
              loading={publishing}
              disabled={!draft.exportedRecordingId || exporting || publishing}
              onClick={handlePublish}
            >
              Publish
            </Button>
          ) : (
            draft.publishedPostId && (
              <Link
                to={`/post/${draft.publishedPostId}`}
                className={buttonStyles({ variant: 'dark', size: 'sm' })}
              >
                View post <ExternalLink size={13} aria-hidden />
              </Link>
            )
          )}
        </div>
      </header>

      {/* ----------------------- Upper 3-Pane Workspace ----------------------- */}
      <div className="grid min-h-0 flex-1 overflow-y-auto lg:overflow-hidden lg:grid-cols-[268px_minmax(0,1fr)_280px]">
        {/* Left Pane: Overlays / Post copy */}
        <aside className="order-2 flex min-h-0 flex-col border-t border-line bg-surface lg:order-1 lg:border-r lg:border-t-0">
          <div className="grid shrink-0 grid-cols-2 border-b border-line p-1.5">
            <button
              type="button"
              onClick={() => setLeftTab('overlays')}
              className={cn(
                'flex h-8 items-center justify-center gap-1.5 rounded-[7px] text-[12px] font-semibold transition-colors',
                leftTab === 'overlays' ? 'bg-surface-2 text-ink' : 'text-muted hover:text-ink',
              )}
            >
              <Layers size={13} aria-hidden />
              Overlays
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('post')}
              className={cn(
                'flex h-8 items-center justify-center gap-1.5 rounded-[7px] text-[12px] font-semibold transition-colors',
                leftTab === 'post' ? 'bg-surface-2 text-ink' : 'text-muted hover:text-ink',
              )}
            >
              <Type size={13} aria-hidden />
              Caption
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
            {leftTab === 'overlays' ? (
              <WidgetPanel
                widgets={draft.widgets}
                runtime={runtime}
                onChange={handleWidgetsChange}
                selectedId={null}
                onSelect={(id) => {
                  setSelectedWidgetId(id);
                  if (id && showingExport) setShowExported(false);
                }}
                disabled={published}
                showTitle={false}
              />
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="editor-title" className="text-[12px] font-semibold text-ink-soft">
                      Title
                    </label>
                    <span className="font-mono text-[10px] text-muted">{draft.title.length}/80</span>
                  </div>
                  <input
                    id="editor-title"
                    type="text"
                    maxLength={80}
                    value={draft.title}
                    onChange={(event) => updateDraft(draft.id, { title: event.target.value })}
                    placeholder="Headline"
                    className="field-input text-[13px]"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="editor-caption" className="text-[12px] font-semibold text-ink-soft">
                      Caption
                    </label>
                    <span className="font-mono text-[10px] text-muted">{draft.caption.length}/500</span>
                  </div>
                  <textarea
                    id="editor-caption"
                    rows={5}
                    maxLength={500}
                    value={draft.caption}
                    onChange={(event) => updateDraft(draft.id, { caption: event.target.value })}
                    placeholder="What did you work on?"
                    className="field-textarea text-[13px]"
                  />
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center Pane: Player Stage */}
        <main className="order-1 flex min-h-[260px] flex-col items-center justify-center bg-paper p-3 sm:p-5 lg:order-2 lg:min-h-0">
          <div className="flex w-full max-w-[820px] flex-1 flex-col items-center justify-center gap-3 min-h-0">
            <div className="relative aspect-video w-full max-h-full overflow-hidden rounded-[12px] border border-line bg-[#111010] shadow-[0_18px_50px_-24px_rgba(0,0,0,0.65)]">
              {videoSrc && (
                <video
                  key={videoSrc}
                  ref={videoRef}
                  src={videoSrc}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  aria-label={showingExport ? 'Exported timelapse preview' : 'Raw take preview with overlays'}
                  onLoadedMetadata={(event) => {
                    const d = event.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0.03) {
                      setClipDuration((prev) => Math.max(prev, d));
                    }
                  }}
                  onDurationChange={(event) => {
                    const d = event.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0.03) {
                      setClipDuration((prev) => Math.max(prev, d));
                    }
                  }}
                  onTimeUpdate={(event) => {
                    if (!playing && !scrubbingRef.current) setCurrentTime(event.currentTarget.currentTime);
                  }}
                  onEnded={() => setCurrentTime(0)}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}

              {!showingExport && rawUrl && (
                <WidgetLayer
                  widgets={draft.widgets}
                  runtime={runtime}
                  interactive={!published}
                  selectedId={selectedWidgetId}
                  onSelect={setSelectedWidgetId}
                  onChange={handleWidgetsChange}
                  showWatermark
                />
              )}

              {(videoLoading || (!videoSrc && !videoError)) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#111010] text-white">
                  <Loader2 size={20} className="animate-spin" aria-hidden />
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">Loading</span>
                </div>
              )}

              {videoError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#111010] px-6 text-center text-white">
                  <AlertTriangle size={20} className="text-clay" aria-hidden />
                  <p className="text-[12.5px] text-white/75">{videoError}</p>
                </div>
              )}
            </div>

            {/* Compact player transport bar */}
            <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 px-1">
              <div className="font-mono text-[11px] font-semibold tabular-nums text-ink-soft">
                <span className="text-clay">{formatTimecode(displayTime)}</span>
                <span className="mx-1.5 text-line-strong">/</span>
                <span>{formatTimecode(duration)}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => seek(0)}
                  disabled={!videoSrc || Boolean(videoError)}
                  aria-label="Restart"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-40"
                >
                  <SkipBack size={13} fill="currentColor" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={!videoSrc || Boolean(videoError)}
                  aria-label={playing ? 'Pause preview' : 'Play preview'}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-surface transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
                >
                  {playing ? (
                    <Pause size={14} fill="currentColor" aria-hidden />
                  ) : (
                    <Play size={14} fill="currentColor" className="translate-x-[1px]" aria-hidden />
                  )}
                </button>
              </div>

              <div className="flex justify-end font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-muted tabular-nums">
                {draft.capture.speedFactor}× · {draft.capture.width}×{draft.capture.height}
              </div>
            </div>
          </div>
        </main>

        {/* Right Pane: Selected Widget Inspector OR Export Summary */}
        <aside className="order-3 flex min-h-0 flex-col border-t border-line bg-surface lg:border-l lg:border-t-0">
          <div className="flex h-[44px] shrink-0 items-center justify-between border-b border-line px-4">
            <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">
              {selectedWidgetId ? 'Inspector' : 'Session'}
            </span>
            {selectedWidgetId && (
              <button
                type="button"
                onClick={() => setSelectedWidgetId(null)}
                className="text-[11px] font-semibold text-clay hover:underline"
              >
                Done
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
            {selectedWidgetId ? (
              <WidgetPanel
                widgets={draft.widgets}
                runtime={runtime}
                onChange={handleWidgetsChange}
                selectedId={selectedWidgetId}
                onSelect={setSelectedWidgetId}
                disabled={published}
                showTitle={false}
              />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-[10px] border border-line bg-paper p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Duration</p>
                    <p className="mt-1 font-mono text-[15px] font-bold text-ink tabular-nums">
                      {formatCompactDuration(draft.durationSec)}
                    </p>
                  </div>
                  <div className="rounded-[10px] border border-line bg-paper p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Speed</p>
                    <p className="mt-1 font-mono text-[15px] font-bold text-ink tabular-nums">
                      {draft.capture.speedFactor}×
                    </p>
                  </div>
                  <div className="rounded-[10px] border border-line bg-paper p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Frames</p>
                    <p className="mt-1 font-mono text-[15px] font-bold text-ink tabular-nums">
                      {draft.capture.frameCount}
                    </p>
                  </div>
                  <div className="rounded-[10px] border border-line bg-paper p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Overlays</p>
                    <p className="mt-1 font-mono text-[15px] font-bold text-ink tabular-nums">
                      {visibleWidgets.length}
                    </p>
                  </div>
                </div>

                {published ? (
                  <div className="rounded-[10px] border border-moss/30 bg-moss-soft px-3.5 py-2.5">
                    <p className="flex items-center gap-1.5 text-[12px] font-bold text-ink">
                      <CheckCircle2 size={14} className="text-moss" aria-hidden />
                      Published
                    </p>
                    {exportedMeta && (
                      <p className="mt-0.5 font-mono text-[10px] text-ink-soft">
                        {exportedMeta.width}×{exportedMeta.height} · {formatBytes(exportedMeta.sizeBytes)}
                      </p>
                    )}
                  </div>
                ) : draft.exportedRecordingId ? (
                  <div className="rounded-[10px] border border-moss/30 bg-moss-soft px-3.5 py-2.5">
                    <p className="flex items-center gap-1.5 text-[12px] font-bold text-ink">
                      <CheckCircle2 size={14} className="text-moss" aria-hidden />
                      Export ready
                    </p>
                    {exportedMeta && (
                      <p className="mt-0.5 font-mono text-[10px] text-ink-soft">
                        {quality.label} · {formatBytes(exportedMeta.sizeBytes)} · {exportedMeta.durationSec.toFixed(1)}s
                      </p>
                    )}
                  </div>
                ) : null}

                <div className="space-y-1.5 md:hidden">
                  <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                    Export quality
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {EXPORT_QUALITIES.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        disabled={published || exporting}
                        onClick={() => handleQualityChange(option.id)}
                        className={cn(
                          'h-8 rounded-[8px] border font-mono text-[10.5px] font-bold transition-colors',
                          draft.exportQuality === option.id
                            ? 'border-ink bg-ink text-surface'
                            : 'border-line bg-paper text-ink-soft',
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* ------------------------ Bottom CapCut Timeline ------------------------ */}
      <section
        aria-label="Timeline"
        className="hidden h-[148px] shrink-0 flex-col border-t border-line bg-surface lg:flex"
      >
        <div
          ref={rulerRef}
          onPointerDown={handleTimelinePointerDown}
          onPointerMove={handleTimelinePointerMove}
          onPointerUp={handleTimelinePointerUp}
          onPointerCancel={handleTimelinePointerUp}
          className="relative mx-4 flex min-h-0 flex-1 cursor-ew-resize select-none flex-col justify-between py-2"
        >
          {/* Timecode ruler */}
          <div className="relative h-5 border-b border-line">
            {rulerTicks.map((t) => {
              const leftPct = (t / Math.max(0.05, duration)) * 100;
              return (
                <span
                  key={t}
                  style={{ left: `${leftPct}%` }}
                  className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center gap-0.5"
                >
                  <span className="font-mono text-[9px] font-medium text-muted tabular-nums">{t}s</span>
                  <span className="h-1.5 w-px bg-line-strong" aria-hidden />
                </span>
              );
            })}
          </div>

          {/* Overlay track pills */}
          <div className="flex h-7 items-center gap-1.5 overflow-x-auto no-scrollbar">
            {visibleWidgets.length === 0 ? (
              <span className="font-mono text-[9.5px] text-muted">No overlays on timeline</span>
            ) : (
              visibleWidgets.map((w) => {
                const label = WIDGET_LIBRARY.find((l) => l.type === w.type)?.label ?? w.type;
                const active = w.id === selectedWidgetId;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      setSelectedWidgetId(w.id);
                      if (showingExport) setShowExported(false);
                    }}
                    className={cn(
                      'shrink-0 rounded-[5px] border px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.04em] transition-colors',
                      active
                        ? 'border-clay bg-clay text-white'
                        : 'border-clay/35 bg-clay/15 text-clay hover:border-clay',
                    )}
                  >
                    {label}
                  </button>
                );
              })
            )}
          </div>

          {/* Primary video clip track */}
          <div className="flex h-[46px] items-center gap-2 rounded-[9px] border-2 border-moss/75 bg-moss/[0.14] px-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
            <Film size={15} className="shrink-0 text-moss" aria-hidden />
            <span className="truncate text-[12px] font-bold text-ink">
              {draft.title.trim() || `${draft.activity} · ${draft.subject}`}
            </span>
            <span className="ml-auto shrink-0 font-mono text-[10px] font-semibold text-ink-soft tabular-nums">
              {draft.capture.speedFactor}× · {duration.toFixed(1)}s
            </span>
          </div>

          {/* Playhead needle */}
          <div
            aria-hidden
            style={{ left: `${playheadPct}%` }}
            className="pointer-events-none absolute inset-y-0 z-10 w-[2px] -translate-x-1/2 bg-clay shadow-[0_0_8px_rgba(229,45,64,0.7)]"
          >
            <span className="absolute -top-0.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-sm bg-clay rotate-45" />
          </div>
        </div>
      </section>

      <Modal
        open={exporting}
        onClose={() => undefined}
        showClose={false}
        eyebrow="Export in progress"
        title="Rendering your timelapse"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div>
            <div className="h-[8px] w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-clay transition-[width] duration-150"
                style={{ width: `${Math.max(4, pct)}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
              <span>{pct}% rendered</span>
              <span>
                {quality.label} · {quality.width}×{quality.height}
              </span>
            </div>
          </div>
          <p className="flex items-center gap-2 rounded-[10px] border border-line bg-paper px-3 py-2.5 text-[11.5px] text-ink-soft">
            <Loader2 size={14} className="shrink-0 animate-spin text-clay" aria-hidden />
            Keep this tab open until done.
          </p>
        </div>
      </Modal>
    </div>
  );
}
