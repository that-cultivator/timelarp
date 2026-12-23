import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CameraOff,
  Circle,
  Clapperboard,
  FlipHorizontal2,
  Gauge,
  Info,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Video,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button, buttonStyles } from '../components/ui/Button';
import { Toggle } from '../components/ui/Toggle';
import { useToast } from '../components/ui/Toast';
import { WidgetLayer } from '../components/widgets/WidgetLayer';
import { WidgetPanel } from '../components/widgets/WidgetPanel';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import {
  ACTIVITIES,
  CAPTURE_INTERVALS,
  CAPTURE_RESOLUTIONS,
  OUTPUT_FPS_OPTIONS,
  SUBJECT_NAMES,
} from '../constants';
import {
  cameraErrorMessage,
  composeTimelapse,
  enumerateCameras,
  isCameraSupported,
  isCanvasRecordingSupported,
  isSecureCameraContext,
} from '../lib/media';
import { putRecordingBlob } from '../lib/db';
import {
  createWidget,
  createWidgetRuntimeBase,
  runtimeFromBase,
} from '../lib/widgets';
import { cn, formatClock, formatCompactDuration, uid } from '../lib/utils';
import type {
  CaptureResolution,
  DraftCapture,
  RecordingDraft,
  Widget,
  WidgetType,
} from '../types';

type StudioStatus = 'idle' | 'recording' | 'paused' | 'composing' | 'error';
type CameraState = 'off' | 'starting' | 'live' | 'error';

const DEFAULT_WIDGET_ORDER: WidgetType[] = ['clock', 'timer', 'focus', 'subject', 'custom'];

function createDefaultWidgets(): Widget[] {
  const list: Widget[] = [];
  for (const type of DEFAULT_WIDGET_ORDER) {
    list.push(createWidget(type, list));
  }
  return list;
}

export function StudioPage() {
  usePageTitle('Recording Studio');
  const navigate = useNavigate();
  const toast = useToast();

  const currentUser = useAppStore((s) => s.users.find((u) => u.id === s.currentUserId));
  const sessions = useAppStore((s) => s.sessions);
  const drafts = useAppStore((s) => s.drafts);
  const preferences = useAppStore((s) => s.preferences);
  const addSession = useAppStore((s) => s.addSession);
  const addRecording = useAppStore((s) => s.addRecording);
  const saveDraft = useAppStore((s) => s.saveDraft);

  const initialSubject = SUBJECT_NAMES.includes(preferences.defaultSubject)
    ? preferences.defaultSubject
    : 'Computer Science';
  const initialActivity = ACTIVITIES.includes(preferences.defaultActivity)
    ? preferences.defaultActivity
    : 'Deep work';
  const initialInterval = CAPTURE_INTERVALS.some((i) => i.value === preferences.defaultCaptureInterval)
    ? preferences.defaultCaptureInterval
    : 1;
  const initialFps = OUTPUT_FPS_OPTIONS.some((f) => f.value === preferences.defaultOutputFps)
    ? preferences.defaultOutputFps
    : 8;

  // Session details
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(initialSubject);
  const [activity, setActivity] = useState(initialActivity);
  const [widgets, setWidgets] = useState<Widget[]>(createDefaultWidgets);
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);

  // Capture settings
  const [intervalSec, setIntervalSec] = useState(initialInterval);
  const [outputFps, setOutputFps] = useState(initialFps);
  const [resolution, setResolution] = useState<CaptureResolution>(preferences.defaultCaptureResolution);
  const [mirrorCamera, setMirrorCamera] = useState(preferences.mirrorCamera);

  // Camera + recording state
  const [cameraState, setCameraState] = useState<CameraState>('off');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraId] = useState('');
  const [status, setStatus] = useState<StudioStatus>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [frameCount, setFrameCount] = useState(0);
  const [composeProgress, setComposeProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => new Date());

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const framesRef = useRef<Blob[]>([]);
  const activeMsRef = useRef(0);
  const segmentStartRef = useRef<number | null>(null);
  const startedAtRef = useRef<Date | null>(null);
  const titleRef = useRef(title);
  titleRef.current = title;

  const cameraSupported = useMemo(() => isCameraSupported(), []);
  const secureContext = useMemo(() => isSecureCameraContext(), []);
  const canvasSupported = useMemo(() => isCanvasRecordingSupported(), []);

  const locked = status !== 'idle';
  const isRecording = status === 'recording';
  const isPaused = status === 'paused';
  const isComposing = status === 'composing';
  const isError = status === 'error';
  const streamOn = cameraState === 'live' && Boolean(stream);
  const canEditWidgets = status === 'idle' && cameraState === 'live';
  const speedFactor = Math.round(intervalSec * outputFps * 100) / 100;
  const captureRes = CAPTURE_RESOLUTIONS[resolution];
  const clipEstimateSec = frameCount > 0 ? frameCount / outputFps : 0;

  const pendingDrafts = useMemo(
    () =>
      drafts
        .filter((d) => d.userId === currentUser?.id && !d.publishedPostId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [drafts, currentUser?.id],
  );

  /* ----------------------------- runtime ----------------------------- */

  const runtimeBase = useMemo(
    () =>
      createWidgetRuntimeBase({
        sessions,
        userId: currentUser?.id ?? '',
        now: nowTick,
        subject,
        activity,
      }),
    [sessions, currentUser?.id, nowTick, subject, activity],
  );
  const runtime = useMemo(
    () => runtimeFromBase(runtimeBase, elapsedMs / 1000, nowTick),
    [runtimeBase, elapsedMs, nowTick],
  );

  /* ----------------------------- camera ------------------------------ */

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
    setCameraState('off');
    setCameraError(null);
    setCameras([]);
    setCameraId('');
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    const playPromise = video.play();
    if (playPromise) playPromise.catch(() => undefined);
    return () => {
      video.pause();
      video.srcObject = null;
    };
  }, [stream]);

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    },
    [],
  );

  const startCamera = useCallback(
    async (deviceId?: string) => {
      if (!cameraSupported) {
        setCameraState('error');
        setCameraError(
          secureContext
            ? 'This browser doesn’t expose camera access. Try the latest Chrome, Edge, Firefox or Safari.'
            : 'Camera access needs a secure context. Open the app on http://localhost:5173 or over HTTPS.',
        );
        return;
      }
      setCameraState('starting');
      setCameraError(null);
      try {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        const chosen = deviceId ?? '';
        const videoConstraints: MediaTrackConstraints = {
          width: { ideal: 1280 },
          height: { ideal: 720 },
        };
        if (chosen) videoConstraints.deviceId = { exact: chosen };
        else videoConstraints.facingMode = 'user';
        const media = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
        streamRef.current = media;
        setStream(media);
        setCameraState('live');
        const settings = media.getVideoTracks()[0]?.getSettings();
        setCameraId(settings?.deviceId ?? chosen);
        setCameras(await enumerateCameras());
      } catch (err) {
        console.error('Camera could not start:', err);
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setStream(null);
        setCameraError(cameraErrorMessage(err));
        setCameraState('error');
      }
    },
    [cameraSupported, secureContext],
  );

  const handleCameraSelect = (nextId: string) => {
    if (locked) return;
    setCameraId(nextId);
    void startCamera(nextId);
  };

  /* ----------------------------- capture ----------------------------- */

  const captureFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
    const { width, height } = CAPTURE_RESOLUTIONS[resolution];
    let canvas = captureCanvasRef.current;
    if (!canvas) {
      canvas = document.createElement('canvas');
      captureCanvasRef.current = canvas;
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Cover-crop the camera frame into the capture canvas, mirroring when asked.
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    if (mirrorCamera) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    const sourceRatio = video.videoWidth / video.videoHeight;
    const targetRatio = width / height;
    let sx = 0;
    let sy = 0;
    let sw = video.videoWidth;
    let sh = video.videoHeight;
    if (sourceRatio > targetRatio) {
      sw = video.videoHeight * targetRatio;
      sx = (video.videoWidth - sw) / 2;
    } else if (sourceRatio < targetRatio) {
      sh = video.videoWidth / targetRatio;
      sy = (video.videoHeight - sh) / 2;
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
    ctx.restore();

    const blob = await new Promise<Blob | null>((resolve) => canvas!.toBlob(resolve, 'image/jpeg', 0.9));
    if (blob && blob.size > 0) {
      framesRef.current.push(blob);
      setFrameCount(framesRef.current.length);
    }
  }, [resolution, mirrorCamera]);

  // Capture at the chosen interval while recording (never while paused).
  useEffect(() => {
    if (status !== 'recording' || cameraState !== 'live') return;
    let cancelled = false;
    let busy = false;
    const tick = async () => {
      if (cancelled || busy) return;
      busy = true;
      try {
        await captureFrame();
      } finally {
        busy = false;
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), Math.max(250, intervalSec * 1000));
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [status, cameraState, intervalSec, captureFrame]);

  // Live timer while recording; slow clock tick otherwise.
  useEffect(() => {
    if (status !== 'recording') return;
    const timer = window.setInterval(() => {
      const current =
        activeMsRef.current +
        (segmentStartRef.current != null ? performance.now() - segmentStartRef.current : 0);
      setElapsedMs(current);
      setNowTick(new Date());
    }, 200);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (status === 'recording') return;
    const timer = window.setInterval(() => setNowTick(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  // Warn before closing the tab mid-take.
  useEffect(() => {
    if (status !== 'recording' && status !== 'paused' && status !== 'composing') return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [status]);

  /* --------------------------- state machine -------------------------- */

  const startRecording = () => {
    if (status !== 'idle' || cameraState !== 'live' || !currentUser) return;
    framesRef.current = [];
    activeMsRef.current = 0;
    segmentStartRef.current = performance.now();
    startedAtRef.current = new Date();
    setFrameCount(0);
    setElapsedMs(0);
    setError(null);
    setComposeProgress({ done: 0, total: 0 });
    setSelectedWidgetId(null);
    setNowTick(new Date());
    setStatus('recording');
  };

  const pauseRecording = () => {
    if (status !== 'recording') return;
    if (segmentStartRef.current != null) {
      activeMsRef.current += performance.now() - segmentStartRef.current;
      segmentStartRef.current = null;
    }
    setElapsedMs(activeMsRef.current);
    setStatus('paused');
  };

  const resumeRecording = () => {
    if (status !== 'paused') return;
    segmentStartRef.current = performance.now();
    setStatus('recording');
  };

  const discardTake = () => {
    framesRef.current = [];
    activeMsRef.current = 0;
    segmentStartRef.current = null;
    startedAtRef.current = null;
    setFrameCount(0);
    setElapsedMs(0);
    setComposeProgress({ done: 0, total: 0 });
    setError(null);
    setNowTick(new Date());
    setStatus('idle');
  };

  const finalizeTake = async (totalMs: number, frames: Blob[]) => {
    if (!currentUser) throw new Error('Your session expired. Sign in again to save this take.');
    if (!canvasSupported) {
      throw new Error(
        'This browser can’t compose videos because MediaRecorder or canvas capture is unavailable. Try the latest Chrome, Edge or Firefox.',
      );
    }
    const res = CAPTURE_RESOLUTIONS[resolution];
    const composed = await composeTimelapse({
      frames,
      width: res.width,
      height: res.height,
      outputFps,
      bitrate: res.bitrate,
      onProgress: (done, total) => setComposeProgress({ done, total }),
    });

    const rawId = uid('rec');
    const draftId = uid('draft');
    const sessionTitle = titleRef.current.trim() || `${activity} · ${subject}`;
    try {
      await putRecordingBlob(rawId, composed.blob, composed.mimeType);
    } catch (storageError) {
      console.error('Could not save composed timelapse:', storageError);
      throw new Error(
        'The timelapse was composed but couldn’t be saved in browser storage. Free up some space and try again.',
      );
    }

    const startedAt = startedAtRef.current ?? new Date(Date.now() - totalMs);
    const endedAt = new Date(startedAt.getTime() + totalMs);
    const session = addSession({
      title: sessionTitle,
      subject,
      activity,
      startTime: startedAt.toISOString(),
      endTime: endedAt.toISOString(),
      durationSec: totalMs / 1000,
      recordingId: rawId,
      source: 'recording',
    });
    const speed = Math.round(intervalSec * outputFps * 100) / 100;
    const capture: DraftCapture = {
      intervalSec,
      outputFps,
      speedFactor: speed,
      frameCount: composed.frameCount,
      mirrorCamera,
      resolution,
      width: res.width,
      height: res.height,
    };
    const nowIso = new Date().toISOString();
    addRecording({
      id: rawId,
      userId: currentUser.id,
      sessionId: session.id,
      title: sessionTitle,
      source: 'studio',
      mimeType: composed.mimeType,
      width: res.width,
      height: res.height,
      durationSec: composed.durationSec,
      sizeBytes: composed.blob.size,
      createdAt: nowIso,
      capture: {
        intervalSec,
        outputFps,
        speedFactor: speed,
        frameCount: composed.frameCount,
        mirrorCamera,
      },
    });
    const draft: RecordingDraft = {
      id: draftId,
      userId: currentUser.id,
      sessionId: session.id,
      rawRecordingId: rawId,
      title: sessionTitle,
      caption: '',
      subject,
      activity,
      widgets,
      exportQuality: preferences.defaultExportQuality,
      exportedRecordingId: null,
      publishedPostId: null,
      capture,
      durationSec: Math.max(1, Math.round(totalMs / 1000)),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    saveDraft(draft);
    stopCamera();
    toast.success('Timelapse composed. Time to make it yours.');
    navigate(`/editor/${draftId}`);
  };

  const stopAndCompose = async () => {
    if (status !== 'recording' && status !== 'paused') return;
    if (status === 'recording' && segmentStartRef.current != null) {
      activeMsRef.current += performance.now() - segmentStartRef.current;
      segmentStartRef.current = null;
    }
    const totalMs = Math.max(1000, activeMsRef.current);
    setElapsedMs(totalMs);
    setStatus('composing');
    setError(null);
    setComposeProgress({ done: 0, total: framesRef.current.length });
    try {
      // Grab one last frame so the take ends on the moment you stopped.
      await captureFrame();
      const frames = [...framesRef.current];
      if (frames.length === 0) {
        throw new Error('No frames were captured. Keep the camera on while recording, then try again.');
      }
      await finalizeTake(totalMs, frames);
    } catch (err) {
      console.error('Compose failed:', err);
      setError(err instanceof Error ? err.message : 'Something went wrong while composing your timelapse.');
      setStatus('error');
    }
  };

  const retryCompose = async () => {
    if (status !== 'error') return;
    setStatus('composing');
    setError(null);
    setComposeProgress({ done: 0, total: framesRef.current.length });
    try {
      const frames = [...framesRef.current];
      if (frames.length === 0) {
        throw new Error('No frames are left to compose. Discard this take and record again.');
      }
      await finalizeTake(Math.max(1000, activeMsRef.current), frames);
    } catch (err) {
      console.error('Compose retry failed:', err);
      setError(err instanceof Error ? err.message : 'Something went wrong while composing your timelapse.');
      setStatus('error');
    }
  };

  if (!currentUser) return null;

  const composePct =
    composeProgress.total > 0 ? Math.round((composeProgress.done / composeProgress.total) * 100) : 0;
  const headerStatus = isRecording
    ? { label: 'Recording', tone: 'clay' as const, pulse: true }
    : isPaused
      ? { label: 'Paused', tone: 'butter' as const, pulse: false }
      : isComposing
        ? { label: 'Composing', tone: 'clay' as const, pulse: false }
        : isError
          ? { label: 'Needs attention', tone: 'danger' as const, pulse: false }
          : cameraState === 'live'
            ? { label: 'Camera live', tone: 'moss' as const, pulse: false }
            : cameraState === 'starting'
              ? { label: 'Starting camera', tone: 'muted' as const, pulse: true }
              : cameraState === 'error'
                ? { label: 'Camera unavailable', tone: 'danger' as const, pulse: false }
                : { label: 'Camera off', tone: 'muted' as const, pulse: false };

  const showTimer = isRecording || isPaused || isComposing || isError;

  return (
    <>
      <PageHeader
        eyebrow="Recording Studio · Your desk, on camera"
        title={
          <>
            Sit down. <em>Press record.</em>
          </>
        }
        description="Your camera is captured frame by frame in the browser and stitched into a real timelapse. Add widgets, then polish and export with the Time Larpers watermark in the editor."
        actions={
          <Link to="/statistics" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
            <Gauge size={15} aria-hidden />
            View stats
          </Link>
        }
      />

      {pendingDrafts.length > 0 && (
        <section className="mb-5 rounded-card border border-line bg-surface px-4 py-3.5 shadow-card sm:px-5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-paper text-ink-soft">
                <Clapperboard size={15} aria-hidden />
              </span>
              <p className="text-[12.5px] font-semibold text-ink">
                {pendingDrafts.length} unpublished {pendingDrafts.length === 1 ? 'take' : 'takes'} waiting
                <span className="ml-1.5 font-normal text-muted">Pick up in the editor.</span>
              </p>
            </div>
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
              {pendingDrafts.slice(0, 4).map((draft) => (
                <Link
                  key={draft.id}
                  to={`/editor/${draft.id}`}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-paper py-1.5 pl-2.5 pr-2 text-[11px] font-semibold text-ink-soft transition-colors hover:border-ink hover:text-ink"
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      draft.exportedRecordingId ? 'bg-moss' : 'bg-butter',
                    )}
                    aria-hidden
                  />
                  <span className="max-w-[150px] truncate">{draft.title || 'Untitled session'}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-muted">
                    {draft.exportedRecordingId ? 'ready' : 'draft'}
                  </span>
                  <ArrowRight size={12} aria-hidden />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_366px] xl:items-start">
        <div className="min-w-0 space-y-5">
          {/* ----------------------------- Preview ----------------------------- */}
          <section className="card overflow-hidden" aria-label="Camera preview">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2.5">
                <span className="flex items-center gap-2 text-[12.5px] font-bold tracking-[-0.01em] text-ink">
                  <Video size={15} className="text-ink-soft" aria-hidden />
                  Live preview
                </span>
                <span className="hidden font-mono text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted sm:inline">
                  {captureRes.width} × {captureRes.height} capture
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1.5 font-mono text-[9.5px] font-semibold uppercase leading-none tracking-[0.08em] text-ink-soft">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      headerStatus.pulse && 'animate-pulse-dot',
                      headerStatus.tone === 'clay' && 'bg-clay',
                      headerStatus.tone === 'butter' && 'bg-butter',
                      headerStatus.tone === 'moss' && 'bg-success',
                      headerStatus.tone === 'danger' && 'bg-danger',
                      headerStatus.tone === 'muted' && 'bg-muted',
                    )}
                    aria-hidden
                  />
                  {headerStatus.label}
                </span>
                {showTimer && (
                  <span
                    className={cn(
                      'font-mono text-[13px] font-bold tabular-nums tracking-[-0.02em]',
                      isPaused ? 'text-[#9a7423]' : 'text-ink',
                    )}
                    aria-live="off"
                  >
                    {formatClock(elapsedMs / 1000)}
                  </span>
                )}
              </div>
            </div>

            <div
              className={cn(
                'relative w-full overflow-hidden bg-[#141310] transition-shadow',
                // When a stream is on screen the frame must stay 16:9. While the camera is off on
                // phones the placeholder flows naturally so its copy and button are never clipped.
                streamOn || isComposing || isError ? 'aspect-video' : 'sm:aspect-video',
                isRecording && 'shadow-[inset_0_0_0_3px_rgb(var(--tl-clay))]',
                isPaused && 'shadow-[inset_0_0_0_3px_rgb(var(--tl-butter))]',
              )}
            >
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                aria-label="Live camera preview"
                className={cn(
                  'absolute inset-0 h-full w-full object-cover transition-opacity duration-300',
                  streamOn ? 'opacity-100' : 'opacity-0',
                  mirrorCamera && '-scale-x-100',
                )}
              />

              {streamOn && (
                <WidgetLayer
                  widgets={widgets}
                  runtime={runtime}
                  interactive={canEditWidgets}
                  selectedId={selectedWidgetId}
                  onSelect={setSelectedWidgetId}
                  onChange={setWidgets}
                  showWatermark
                />
              )}

              {!streamOn && !isError && (
                <div className="surface-grid relative flex min-h-[300px] w-full flex-col items-center justify-center px-5 py-8 text-center sm:absolute sm:inset-0 sm:min-h-0 sm:py-0">
                  {cameraState === 'starting' ? (
                    <>
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-surface/15 bg-surface/5 text-surface">
                        <Loader2 size={22} className="animate-spin" aria-hidden />
                      </span>
                      <p className="mt-4 font-serif text-[28px] leading-none text-surface">
                        Waiting for your camera
                      </p>
                      <p className="mt-2.5 max-w-[320px] text-[12.5px] leading-relaxed text-surface/60">
                        If your browser asks for permission, choose <span className="text-surface">Allow</span>.
                        Nothing is recorded until you press start.
                      </p>
                    </>
                  ) : cameraState === 'error' ? (
                    <>
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-clay/40 bg-clay/15 text-clay">
                        <AlertTriangle size={22} aria-hidden />
                      </span>
                      <p className="mt-4 font-serif text-[28px] leading-none text-surface">
                        The camera didn’t start
                      </p>
                      <p className="mt-2.5 max-w-[400px] text-pretty text-[12.5px] leading-relaxed text-surface/65">
                        {cameraError ?? 'We couldn’t start your camera. Check your browser permissions.'}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        <Button
                          variant="primary"
                          size="md"
                          icon={<RefreshCw size={14} aria-hidden />}
                          onClick={() => void startCamera(cameraId || undefined)}
                        >
                          Try again
                        </Button>
                      </div>
                      <p className="mt-3 max-w-[380px] text-[11px] leading-relaxed text-surface/40">
                        Close other apps using the camera, allow camera access from the icon in your address bar,
                        or pick a different camera after retrying.
                      </p>
                    </>
                  ) : (
                    <>
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-surface/15 bg-surface/5 text-surface">
                        <Camera size={22} strokeWidth={1.8} aria-hidden />
                      </span>
                      <p className="mt-4 font-serif text-[30px] leading-none text-surface">
                        Set the scene, then roll.
                      </p>
                      <p className="mt-2.5 max-w-[360px] text-pretty text-[12.5px] leading-relaxed text-surface/60">
                        {!cameraSupported || !secureContext
                          ? 'Camera capture needs a modern browser running on localhost or HTTPS. You can still set up your overlays here.'
                          : 'Your camera stays on this device — frames are captured straight into your browser and never uploaded.'}
                      </p>
                      <div className="mt-4">
                        <Button
                          variant="primary"
                          size="lg"
                          icon={<Camera size={16} aria-hidden />}
                          disabled={!cameraSupported}
                          onClick={() => void startCamera()}
                        >
                          Start camera
                        </Button>
                      </div>
                      {widgets.some((w) => w.visible) && cameraSupported && (
                        <p className="mt-3 max-w-[320px] text-[11px] leading-relaxed text-surface/40">
                          Your {widgets.filter((w) => w.visible).length} overlay
                          {widgets.filter((w) => w.visible).length === 1 ? '' : 's'} will appear on the frame
                          once the camera is on — then you can drag them into place.
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}

              {isError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-[#141310]/95 px-5 py-4 text-center">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-clay/40 bg-clay/15 text-clay sm:h-14 sm:w-14">
                    <AlertTriangle size={20} className="sm:hidden" aria-hidden />
                    <AlertTriangle size={22} className="hidden sm:block" aria-hidden />
                  </span>
                  <p className="mt-3 font-serif text-[24px] leading-none text-surface sm:mt-4 sm:text-[30px]">
                    The take didn’t finish composing
                  </p>
                  <p className="mt-2 max-w-[420px] text-pretty text-[12px] leading-relaxed text-surface/65 sm:mt-2.5 sm:text-[12.5px]">
                    {error}
                  </p>
                  <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-surface/40 sm:mt-2 sm:text-[10px]">
                    {frameCount} frames kept in memory · {formatClock(elapsedMs / 1000)} on task
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4 sm:gap-2.5">
                    <Button
                      variant="primary"
                      icon={<RefreshCw size={14} aria-hidden />}
                      onClick={() => void retryCompose()}
                    >
                      Try composing again
                    </Button>
                    <Button
                      variant="secondary"
                      icon={<Trash2 size={14} aria-hidden />}
                      onClick={discardTake}
                      className="border-surface/25 bg-transparent text-surface hover:border-surface hover:bg-surface/10"
                    >
                      Discard take
                    </Button>
                  </div>
                </div>
              )}

              {isComposing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-[#141310]/92 px-6 py-3 text-center">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-surface/15 text-surface sm:h-12 sm:w-12">
                    <Loader2 size={19} className="animate-spin sm:hidden" aria-hidden />
                    <Loader2 size={20} className="hidden animate-spin sm:block" aria-hidden />
                  </span>
                  <p className="mt-3 font-serif text-[23px] leading-none text-surface sm:mt-4 sm:text-[28px]">
                    Stitching your timelapse
                  </p>
                  <p className="mt-2 max-w-[360px] text-[12px] leading-relaxed text-surface/60 sm:text-[12.5px]">
                    {composeProgress.total > 0
                      ? `Drawing ${composeProgress.total} captured frames into a ${outputFps} fps video. This plays out in real time — about ${Math.max(1, Math.ceil(composeProgress.total / outputFps))}s.`
                      : 'Getting your frames ready…'}
                  </p>
                  <div className="mt-4 h-[6px] w-full max-w-[320px] overflow-hidden rounded-full bg-surface/15">
                    <div
                      className="h-full rounded-full bg-clay transition-[width] duration-150"
                      style={{ width: `${Math.max(4, composePct)}%` }}
                    />
                  </div>
                  <p className="mt-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-surface/55">
                    {composeProgress.done} / {composeProgress.total || frameCount || 0} frames · {composePct}%
                  </p>
                </div>
              )}

              {/* Watermark note on the live frame */}
              {streamOn && !isComposing && !isError && (
                <span className="pointer-events-none absolute left-3 top-3 z-30 inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-2.5 py-1.5 font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.08em] text-surface/85">
                  <Info size={10} aria-hidden />
                  Watermark added in editor
                </span>
              )}
            </div>

            {/* Control bar */}
            <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                {isRecording || isPaused ? (
                  <>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">
                      {frameCount} {frameCount === 1 ? 'frame' : 'frames'} captured
                      <span className="mx-1.5 text-line-strong">/</span>
                      est. clip {clipEstimateSec.toFixed(1)}s
                    </p>
                    <p className="mt-1 text-[11.5px] leading-snug text-muted">
                      {isPaused
                        ? 'Paused — the timer and frame capture are on hold. Resume when you’re ready.'
                        : `Capturing every ${intervalSec}s. Stop to stitch the frames into a ${outputFps} fps timelapse.`}
                    </p>
                  </>
                ) : isComposing ? (
                  <>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">
                      Composing · {composeProgress.done}/{composeProgress.total || frameCount} frames
                    </p>
                    <p className="mt-1 text-[11.5px] leading-snug text-muted">
                      Keep this tab open while the frames are drawn and encoded.
                    </p>
                  </>
                ) : isError ? (
                  <>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-danger">
                      Take on hold
                    </p>
                    <p className="mt-1 text-[11.5px] leading-snug text-muted">
                      Retry the compose, or discard and record again.
                    </p>
                  </>
                ) : cameraState === 'live' ? (
                  <>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">
                      {speedFactor}× timelapse
                      <span className="mx-1.5 text-line-strong">/</span>
                      {intervalSec}s capture → {outputFps} fps
                    </p>
                    <p className="mt-1 text-[11.5px] leading-snug text-muted">
                      {selectedWidgetId
                        ? 'Drag the selected overlay to move it, or pull the clay handle to resize.'
                        : 'Click an overlay on the preview to select it, then drag to reposition.'}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">
                      {speedFactor}× timelapse
                      <span className="mx-1.5 text-line-strong">/</span>
                      {formatCompactDuration(Math.round(speedFactor))} of studying per second of video
                    </p>
                    <p className="mt-1 text-[11.5px] leading-snug text-muted">
                      Set your details and overlays below, then start the camera when you’re ready.
                    </p>
                  </>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {status === 'idle' && streamOn && (
                  <>
                    <Button
                      variant="secondary"
                      icon={<CameraOff size={15} aria-hidden />}
                      onClick={stopCamera}
                    >
                      Turn off
                    </Button>
                    <Button
                      variant="primary"
                      size="lg"
                      icon={<Circle size={14} fill="currentColor" aria-hidden />}
                      onClick={startRecording}
                    >
                      Start recording
                    </Button>
                  </>
                )}
                {isRecording && (
                  <>
                    <Button variant="secondary" size="lg" icon={<Pause size={15} aria-hidden />} onClick={pauseRecording}>
                      Pause
                    </Button>
                    <Button variant="dark" size="lg" icon={<Square size={13} fill="currentColor" aria-hidden />} onClick={() => void stopAndCompose()}>
                      Stop &amp; compose
                    </Button>
                  </>
                )}
                {isPaused && (
                  <>
                    <Button variant="primary" size="lg" icon={<Play size={15} fill="currentColor" aria-hidden />} onClick={resumeRecording}>
                      Resume
                    </Button>
                    <Button variant="dark" size="lg" icon={<Square size={13} fill="currentColor" aria-hidden />} onClick={() => void stopAndCompose()}>
                      Stop &amp; compose
                    </Button>
                  </>
                )}
                {status === 'idle' && !streamOn && cameraState === 'off' && (
                  <Button
                    variant="secondary"
                    icon={<FlipHorizontal2 size={15} aria-hidden />}
                    onClick={() => setMirrorCamera((current) => !current)}
                    aria-pressed={mirrorCamera}
                  >
                    {mirrorCamera ? 'Mirror on' : 'Mirror off'}
                  </Button>
                )}
              </div>
            </div>
          </section>

          {/* ----------------------------- Details ----------------------------- */}
          <section className="card p-4 sm:p-5" aria-label="Session details">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-paper text-ink-soft">
                <Clapperboard size={15} aria-hidden />
              </span>
              <div>
                <p className="eyebrow text-clay">Step 1</p>
                <h2 className="text-[16px] font-bold leading-tight tracking-[-0.02em] text-ink">Session details</h2>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="studio-title" className="text-[12.5px] font-semibold text-ink-soft">
                    Session title
                  </label>
                  <span className="font-mono text-[10px] text-muted">{title.length}/70</span>
                </div>
                <input
                  id="studio-title"
                  type="text"
                  maxLength={70}
                  disabled={locked}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={`${activity} · ${subject}`}
                  className="field-input text-[14px]"
                />
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                  Leave it blank and we’ll use{' '}
                  <span className="font-semibold text-ink-soft">
                    {activity} · {subject}
                  </span>
                  . You can refine it in the editor.
                </p>
              </div>
              <div>
                <label htmlFor="studio-subject" className="field-label">
                  Subject
                </label>
                <select
                  id="studio-subject"
                  disabled={locked}
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  className="field-select text-[13.5px]"
                >
                  {SUBJECT_NAMES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="studio-activity" className="field-label">
                  Activity
                </label>
                <select
                  id="studio-activity"
                  disabled={locked}
                  value={activity}
                  onChange={(event) => setActivity(event.target.value)}
                  className="field-select text-[13.5px]"
                >
                  {ACTIVITIES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* ----------------------------- Capture settings ----------------------------- */}
          <section className="card p-4 sm:p-5" aria-label="Capture and timelapse settings">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-paper text-ink-soft">
                <Gauge size={15} aria-hidden />
              </span>
              <div>
                <p className="eyebrow text-clay">Step 2</p>
                <h2 className="text-[16px] font-bold leading-tight tracking-[-0.02em] text-ink">
                  Capture &amp; timelapse
                </h2>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2 lg:col-span-1">
                <span className="field-label">Capture quality</span>
                <div className="grid grid-cols-2 gap-1 rounded-[10px] border border-line bg-paper p-1" role="group" aria-label="Capture quality">
                  {(Object.keys(CAPTURE_RESOLUTIONS) as CaptureResolution[]).map((key) => {
                    const option = CAPTURE_RESOLUTIONS[key];
                    const active = resolution === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={locked}
                        aria-pressed={active}
                        onClick={() => setResolution(key)}
                        className={cn(
                          'h-9 rounded-[7px] px-2 text-[12px] font-semibold leading-none transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                          active ? 'bg-ink text-surface' : 'text-ink-soft hover:bg-surface hover:text-ink',
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{captureRes.hint}.</p>
              </div>

              <div>
                <label htmlFor="studio-interval" className="field-label">
                  Capture a frame
                </label>
                <select
                  id="studio-interval"
                  disabled={locked}
                  value={intervalSec}
                  onChange={(event) => setIntervalSec(Number(event.target.value))}
                  className="field-select text-[13.5px]"
                >
                  {CAPTURE_INTERVALS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                  {CAPTURE_INTERVALS.find((option) => option.value === intervalSec)?.hint}
                </p>
              </div>

              <div>
                <label htmlFor="studio-fps" className="field-label">
                  Output frame rate
                </label>
                <select
                  id="studio-fps"
                  disabled={locked}
                  value={outputFps}
                  onChange={(event) => setOutputFps(Number(event.target.value))}
                  className="field-select text-[13.5px]"
                >
                  {OUTPUT_FPS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                  {OUTPUT_FPS_OPTIONS.find((option) => option.value === outputFps)?.hint}
                </p>
              </div>

              {cameras.length > 1 && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <label htmlFor="studio-camera" className="field-label">
                    Camera
                  </label>
                  <select
                    id="studio-camera"
                    disabled={locked || cameraState === 'starting'}
                    value={cameraId}
                    onChange={(event) => handleCameraSelect(event.target.value)}
                    className="field-select text-[13.5px] sm:max-w-[340px]"
                  >
                    {cameras.map((camera, index) => (
                      <option key={camera.deviceId || index} value={camera.deviceId}>
                        {camera.label || `Camera ${index + 1}`}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-[11.5px] text-muted">
                    Switching cameras restarts the preview. You can only change this while idle.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 rounded-[11px] border border-line bg-paper px-3.5 py-3">
              <Toggle
                checked={mirrorCamera}
                onChange={setMirrorCamera}
                disabled={locked}
                label="Mirror camera"
                description="Flip the preview and captured frames horizontally, like a mirror."
              />
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-[11px] border border-line bg-paper px-3.5 py-3">
              <Info size={14} className="mt-0.5 shrink-0 text-clay" aria-hidden />
              <p className="text-[11.5px] leading-relaxed text-ink-soft">
                <span className="font-semibold text-ink">{speedFactor}× timelapse.</span> Every{' '}
                {intervalSec} second{intervalSec === 1 ? '' : 's'} you study becomes one frame; frames play back at{' '}
                {outputFps} fps. A 10-minute session becomes about{' '}
                {formatCompactDuration(Math.round(600 / Math.max(0.1, speedFactor)))} of video. Overlays and the
                watermark are added during export so you can keep editing them.
              </p>
            </div>
          </section>
        </div>

        {/* ----------------------------- Widgets ----------------------------- */}
        <aside className="min-w-0">
          <div className="card p-4 sm:p-5 xl:sticky xl:top-6">
            <WidgetPanel
              widgets={widgets}
              runtime={runtime}
              onChange={setWidgets}
              selectedId={selectedWidgetId}
              onSelect={setSelectedWidgetId}
              disabled={locked}
            />
          </div>
        </aside>
      </div>
    </>
  );
}
