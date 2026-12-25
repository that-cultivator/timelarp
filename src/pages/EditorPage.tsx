import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clapperboard,
  Download,
  ExternalLink,
  Film,
  Info,
  Layers,
  Loader2,
  Pause,
  Play,
  Send,
  Video,
  Wand2,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { PixelBanner } from '../components/ui/PixelBanner';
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
import { createWidgetRuntimeBase, runtimeFromBase } from '../lib/widgets';
import {
  clamp,
  cn,
  formatBytes,
  formatCompactDuration,
  slugify,
  uid,
} from '../lib/utils';
import type { Widget } from '../types';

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

  usePageTitle(draft ? draft.title.trim() || 'Video editor' : 'Video editor');

  /* ------------------------------- state ------------------------------- */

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

  const published = Boolean(draft?.publishedPostId);
  const hasExport = Boolean(draft?.exportedRecordingId);
  const showingExport = hasExport && showExported && Boolean(exportedUrl);
  const videoSrc = showingExport ? exportedUrl : rawUrl;
  const videoLoading = showingExport ? exportedLoading : rawLoading;
  const videoError = showingExport ? exportedError : rawError;

  // When switching drafts, reset transient preview state.
  useEffect(() => {
    setSelectedWidgetId(null);
    setShowExported(true);
    setCurrentTime(0);
    setClipDuration(0);
    setPlaying(false);
  }, [draftId]);

  // Reset time state whenever the preview source changes and probe true WebM duration
  // so headers that underestimate real cluster length never grow mid-playback.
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
    return frames / (draft.capture.outputFps || 8);
  }, [draft, rawMeta?.durationSec]);

  const duration = clipDuration > 0 ? clipDuration : showingExport ? exportedMeta?.durationSec ?? rawDuration : rawDuration;
  const displayTime = clamp(currentTime, 0, Math.max(0.05, duration));

  // Drive preview clock at 60Hz while playing so fast timelapse timers count smoothly without skipping seconds.
  useEffect(() => {
    if (!playing || !videoSrc) return;
    let rafId = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video) {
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
    toast.info(`Export quality set to ${qualityId}. ${draft.exportedRecordingId ? 'Re-export to apply it.' : ''}`.trim());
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
    const video = videoRef.current;
    setCurrentTime(value);
    if (video) video.currentTime = value;
  };

  const handleExport = async () => {
    if (!draft || !currentUserId || exporting || published) return;
    setExporting(true);
    setExportProgress(0);
    setShowExported(false);
    try {
      const stored = await getRecordingBlob(draft.rawRecordingId);
      if (!stored) {
        throw new Error(
          'The raw take couldn’t be found in browser storage. Record it again from the Recording Studio.',
        );
      }
      const quality = getExportQuality(draft.exportQuality);
      const runtimeBase = createWidgetRuntimeBase({
        sessions,
        userId: currentUserId,
        now: startDate,
        excludeSessionId: draft.sessionId,
        subject: draft.subject,
        activity: draft.activity,
        date: startDate,
      });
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
      toast.success(`${quality.label} export is ready with widgets and the TimeLarp watermark.`);
    } catch (err) {
      console.error('Export failed:', err);
      toast.error(err instanceof Error ? err.message : 'The export didn’t finish. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownload = async () => {
    if (!draft?.exportedRecordingId || downloading) return;
    setDownloading(true);
    try {
      const stored = await getRecordingBlob(draft.exportedRecordingId);
      if (!stored) throw new Error('The exported video is missing from browser storage. Re-export to create it again.');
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
      toast.success('Download started — check your downloads folder.');
    } catch (err) {
      console.error('Download failed:', err);
      toast.error(err instanceof Error ? err.message : 'The video could not be downloaded.');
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
        toast.error('That session couldn’t be published. Make sure you’re signed in and try again.');
        return;
      }
      toast.success('Published to your feed.');
    } catch (err) {
      console.error('Publish failed:', err);
      toast.error('Something went wrong while publishing. Please try again.');
    } finally {
      setPublishing(false);
    }
  };

  /* ------------------------------ empty states ------------------------- */

  if (!draft || !currentUserId) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-[640px] flex-col justify-center">
        <EmptyState
          icon={<Clapperboard size={21} />}
          eyebrow="Draft not found"
          title="That draft isn’t on this desk"
          description="It may have been recorded in another browser or account, or the local data was reset. Head to the studio and make a new one — it only takes a minute."
          action={
            <>
              <Link to="/studio" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                <Video size={15} aria-hidden />
                Open Recording Studio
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
  const frameCount = draft.capture.frameCount;
  const captureSummary = `${draft.capture.speedFactor}× timelapse · ${draft.capture.outputFps} fps output · ${draft.capture.width}×${draft.capture.height}`;

  return (
    <>
      <PageHeader
        title={
          draft.title.trim() ? (
            draft.title
          ) : (
            <>
              Untitled <em>session.</em>
            </>
          )
        }
        actions={
          <>
            <Link to="/studio" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
              <ArrowLeft size={15} aria-hidden />
              Back to studio
            </Link>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_372px] xl:items-start">
        <div className="min-w-0 space-y-5">
          {published && draft.publishedPostId && (
            <div className="flex flex-col gap-3 rounded-card border border-moss/30 bg-moss-soft px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-moss" aria-hidden />
                <div>
                  <p className="text-[13.5px] font-bold text-ink">Published to your feed</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
                    Visuals are locked so the post always matches its export. You can still tweak the title and
                    caption below.
                  </p>
                </div>
              </div>
              <Link
                to={`/post/${draft.publishedPostId}`}
                className={buttonStyles({ variant: 'dark', size: 'md', className: 'shrink-0' })}
              >
                View post <ExternalLink size={14} aria-hidden />
              </Link>
            </div>
          )}

          {/* ----------------------------- Preview ----------------------------- */}
          <section className="card overflow-hidden" aria-label="Timelapse preview">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2.5">
                <span className="flex items-center gap-2 text-[12.5px] font-bold tracking-[-0.01em] text-ink">
                  <Film size={15} className="text-ink-soft" aria-hidden />
                  Preview
                </span>
                <PixelBanner
                  variant={showingExport ? 'banner' : 'ribbon'}
                  size="sm"
                  fill={showingExport ? '#D2F2EE' : '#FFF8E8'}
                  stroke={showingExport ? '#0F766E' : '#B51D04'}
                  textColor={showingExport ? '#006A63' : '#8E1703'}
                  rivet={showingExport ? '#0F766E' : '#B51D04'}
                >
                  {showingExport ? 'Exported film' : 'Raw take + overlays'}
                </PixelBanner>
              </div>

              {hasExport && (
                <div
                  role="group"
                  aria-label="Preview source"
                  className="inline-flex rounded-[10px] border border-line bg-paper p-1"
                >
                  <button
                    type="button"
                    aria-pressed={!showingExport}
                    onClick={() => setShowExported(false)}
                    className={cn(
                      'h-8 rounded-[7px] px-3 text-[11.5px] font-semibold leading-none transition-colors',
                      !showingExport ? 'bg-ink text-surface' : 'text-ink-soft hover:text-ink',
                    )}
                  >
                    Edit overlays
                  </button>
                  <button
                    type="button"
                    aria-pressed={showingExport}
                    onClick={() => setShowExported(true)}
                    className={cn(
                      'h-8 rounded-[7px] px-3 text-[11.5px] font-semibold leading-none transition-colors',
                      showingExport ? 'bg-ink text-surface' : 'text-ink-soft hover:text-ink',
                    )}
                  >
                    Exported film
                  </button>
                </div>
              )}
            </div>

            <div className="relative aspect-video w-full overflow-hidden bg-[#141310]">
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
                    if (!playing) setCurrentTime(event.currentTarget.currentTime);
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
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#141310] text-surface">
                  <Loader2 size={22} className="animate-spin" aria-hidden />
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-surface/55">
                    Loading your take
                  </p>
                </div>
              )}

              {videoError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#141310] px-6 text-center text-surface">
                  <AlertTriangle size={22} className="text-clay" aria-hidden />
                  <p className="font-serif text-[26px] leading-none">This video couldn’t be loaded</p>
                  <p className="max-w-[360px] text-[12.5px] leading-relaxed text-surface/65">{videoError}</p>
                  {showingExport && (
                    <button
                      type="button"
                      onClick={() => setShowExported(false)}
                      className="mt-1 text-[12px] font-semibold text-clay hover:underline hover:underline-offset-2"
                    >
                      Go back to the raw take
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Transport controls */}
            <div className="flex items-center gap-3 border-t border-line bg-surface px-4 py-3 sm:gap-4 sm:px-5">
              <button
                type="button"
                onClick={togglePlay}
                disabled={!videoSrc || Boolean(videoError)}
                aria-label={playing ? 'Pause preview' : 'Play preview'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-surface transition-colors hover:bg-clay disabled:opacity-40"
              >
                {playing ? (
                  <Pause size={15} fill="currentColor" aria-hidden />
                ) : (
                  <Play size={15} fill="currentColor" className="translate-x-[1px]" aria-hidden />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.05, duration)}
                  step={0.01}
                  value={displayTime}
                  onChange={(event) => seek(Number(event.target.value))}
                  disabled={!videoSrc || Boolean(videoError)}
                  aria-label="Seek preview"
                  className="range"
                />
              </div>
              <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-ink-soft">
                {displayTime.toFixed(1)}s
                <span className="mx-1 text-line-strong">/</span>
                {duration.toFixed(1)}s
              </span>
            </div>

            <div className="flex items-start gap-2.5 border-t border-line bg-paper px-4 py-3 sm:px-5">
              <Info size={14} className="mt-0.5 shrink-0 text-clay" aria-hidden />
              <p className="text-[11.5px] leading-relaxed text-ink-soft">
                {showingExport ? (
                  <>
                    This is the final watermarked video stored in your browser. The widgets, watermark and focus
                    figures are baked into the pixels. Switch to <span className="font-semibold text-ink">Edit overlays</span>{' '}
                    to change them — visual edits reset the export so the two never drift apart.
                  </>
                ) : published ? (
                  <>
                    This draft is published, so overlays are locked. To change the visuals you’d record and publish
                    a new session.
                  </>
                ) : selectedWidgetId ? (
                  <>
                    Drag the selected overlay to move it, or pull the clay handle to resize. Changes reset the
                    export — nothing is final until you publish.
                  </>
                ) : (
                  <>
                    Click an overlay to select it, then drag to move it. The timer and focus figures advance across
                    the clip exactly as they will in the export.
                  </>
                )}
              </p>
            </div>
          </section>

          {/* ----------------------------- Post copy ----------------------------- */}
          <section className="card p-4 sm:p-5" aria-label="Post copy">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-paper text-ink-soft">
                <Layers size={15} aria-hidden />
              </span>
              <div>
                <p className="eyebrow text-clay">Post copy</p>
                <h2 className="text-[16px] font-bold leading-tight tracking-[-0.02em] text-ink">
                  Title &amp; caption
                </h2>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="editor-title" className="text-[12.5px] font-semibold text-ink-soft">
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
                  placeholder="Give this session a headline"
                  className="field-input text-[14px]"
                />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="editor-caption" className="text-[12.5px] font-semibold text-ink-soft">
                    Caption
                  </label>
                  <span className="font-mono text-[10px] text-muted">{draft.caption.length}/500</span>
                </div>
                <textarea
                  id="editor-caption"
                  rows={4}
                  maxLength={500}
                  value={draft.caption}
                  onChange={(event) => updateDraft(draft.id, { caption: event.target.value })}
                  placeholder="What were you working on? What got you unstuck? What would you tell the you from the start of the session?"
                  className="field-textarea text-[13.5px]"
                />
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                  {published
                    ? 'This session is live — edits here update your published post straight away.'
                    : 'You can keep editing this after exporting. It appears on the post when you publish.'}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* ----------------------------- Sidebar ----------------------------- */}
        <aside className="min-w-0 space-y-5">
          <section className="card p-4 sm:p-5" aria-label="Export and publish">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-paper text-ink-soft">
                <Wand2 size={15} aria-hidden />
              </span>
              <div>
                <p className="eyebrow text-clay">Finish</p>
                <h2 className="text-[16px] font-bold leading-tight tracking-[-0.02em] text-ink">
                  Export &amp; publish
                </h2>
              </div>
            </div>

            {published ? (
              <div className="mb-4 rounded-[11px] border border-moss/30 bg-moss-soft px-3.5 py-3">
                <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-ink">
                  <CheckCircle2 size={14} className="text-moss" aria-hidden />
                  Live on your feed
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">
                  {exportedMeta
                    ? `${formatCompactDuration(draft.durationSec)} session · ${exportedMeta.width}×${exportedMeta.height} · ${formatBytes(exportedMeta.sizeBytes)}`
                    : 'Export saved and published.'}
                </p>
              </div>
            ) : draft.exportedRecordingId ? (
              <div className="mb-4 rounded-[11px] border border-moss/30 bg-moss-soft px-3.5 py-3">
                <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-ink">
                  <CheckCircle2 size={14} className="text-moss" aria-hidden />
                  Watermarked export is ready
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">
                  {exportedMeta
                    ? `${quality.label} · ${exportedMeta.width}×${exportedMeta.height} · ${formatBytes(exportedMeta.sizeBytes)} · ${exportedMeta.durationSec.toFixed(1)}s clip`
                    : 'Saved in browser storage.'}
                </p>
              </div>
            ) : (
              <div className="mb-4 rounded-[11px] border border-butter/60 bg-butter-soft px-3.5 py-3">
                <p className="text-[12.5px] font-bold text-ink">No export yet</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">
                  Render a real video with your overlays and the TimeLarp watermark. Takes about as long as
                  the clip.
                </p>
              </div>
            )}

            <div>
              <p className="mb-2 text-[12.5px] font-semibold text-ink-soft">Export quality</p>
              <div className="space-y-1.5" role="radiogroup" aria-label="Export quality">
                {EXPORT_QUALITIES.map((option) => {
                  const active = draft.exportQuality === option.id;
                  const disabled = published || exporting;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={disabled}
                      onClick={() => handleQualityChange(option.id)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-[11px] border px-3 py-2.5 text-left transition-all disabled:cursor-not-allowed disabled:opacity-55',
                        active
                          ? 'border-ink bg-paper shadow-[0_0_0_1px_rgb(var(--tl-ink))]'
                          : 'border-line bg-surface hover:border-line-strong',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
                          active ? 'border-clay' : 'border-line-strong',
                        )}
                        aria-hidden
                      >
                        {active && <span className="h-2 w-2 rounded-full bg-clay" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="text-[13px] font-bold leading-none text-ink">{option.label}</span>
                          <span className="font-mono text-[9.5px] font-medium text-muted">
                            {option.width}×{option.height}
                          </span>
                        </span>
                        <span className="mt-1 block text-[11px] leading-snug text-muted">{option.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {!published && hasExport && (
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  Changing quality or overlays clears the current export so you can re-export.
                </p>
              )}
            </div>

            <div className="mt-4 space-y-2.5 border-t border-line pt-4">
              {!published && (
                <Button
                  variant={draft.exportedRecordingId ? 'secondary' : 'primary'}
                  size="lg"
                  fullWidth
                  icon={<Wand2 size={16} aria-hidden />}
                  loading={exporting}
                  disabled={published || exporting}
                  onClick={() => void handleExport()}
                >
                  {exporting
                    ? `Exporting… ${pct}%`
                    : draft.exportedRecordingId
                      ? `Re-export at ${quality.label}`
                      : 'Export with watermark'}
                </Button>
              )}

              <Button
                variant="secondary"
                size="lg"
                fullWidth
                icon={<Download size={16} aria-hidden />}
                loading={downloading}
                disabled={!draft.exportedRecordingId || exporting || downloading}
                onClick={() => void handleDownload()}
              >
                Download video
              </Button>

              {!published ? (
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  icon={<Send size={15} aria-hidden />}
                  loading={publishing}
                  disabled={!draft.exportedRecordingId || exporting || publishing}
                  onClick={handlePublish}
                >
                  Publish to feed
                </Button>
              ) : (
                draft.publishedPostId && (
                  <Link
                    to={`/post/${draft.publishedPostId}`}
                    className={buttonStyles({ variant: 'dark', size: 'lg', className: 'w-full' })}
                  >
                    View post <ExternalLink size={15} aria-hidden />
                  </Link>
                )
              )}

              {!draft.exportedRecordingId && !published && (
                <p className="text-center text-[11px] leading-relaxed text-muted">
                  Export first — publishing needs the watermarked video.
                </p>
              )}
            </div>
          </section>

          <section className="card p-4 sm:p-5" aria-label="Overlay editor">
            <WidgetPanel
              widgets={draft.widgets}
              runtime={runtime}
              onChange={handleWidgetsChange}
              selectedId={selectedWidgetId}
              onSelect={setSelectedWidgetId}
              disabled={published}
              showTitle={false}
            />
            {published && (
              <p className="mt-4 rounded-[10px] border border-line bg-paper px-3 py-2.5 text-[11.5px] leading-relaxed text-ink-soft">
                Overlays are locked because this session is published. Copy edits in the title and caption still
                update the post.
              </p>
            )}
          </section>

          <p className="px-1 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-muted">
            {captureSummary}
            <br />
            {frameCount} captured frames · {draft.capture.speedFactor}× speed ·{' '}
            {formatCompactDuration(draft.durationSec)} session
          </p>
        </aside>
      </div>

      <Modal
        open={exporting}
        onClose={() => undefined}
        showClose={false}
        eyebrow="Export in progress"
        title="Rendering your timelapse"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-[13px] leading-relaxed text-ink-soft">
            Your raw take is playing through once while each frame is redrawn at{' '}
            <span className="font-semibold text-ink">
              {quality.width}×{quality.height}
            </span>{' '}
            with your overlays, live stats and the TimeLarp watermark. Keep this tab open — it usually takes
            about as long as the clip.
          </p>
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
          <p className="flex items-center gap-2 rounded-[10px] border border-line bg-paper px-3 py-2.5 text-[11.5px] leading-relaxed text-ink-soft">
            <Loader2 size={14} className="shrink-0 animate-spin text-clay" aria-hidden />
            This is a real browser render using canvas + MediaRecorder, not a progress animation.
          </p>
        </div>
      </Modal>
    </>
  );
}
