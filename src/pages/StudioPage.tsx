import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CameraOff,
  Clapperboard,
  FlipHorizontal2,
  Gauge,
  Info,
  Layers,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Timer,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { Brand } from '../components/brand/Brand';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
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

interface ShutterControlProps {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  variant: 'record' | 'stop' | 'start';
  title?: string;
}

function ShutterControl({ onClick, disabled, label, variant, title }: ShutterControlProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      className="pressable group flex flex-col items-center gap-1.5 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span
        className={cn(
          'flex h-[64px] w-[64px] items-center justify-center rounded-full border-[3px] transition-all duration-200',
          variant === 'start'
            ? 'border-white/25 bg-white/[0.06] group-hover:border-white/45 group-focus-visible:ring-2 group-focus-visible:ring-clay'
            : 'border-white/90 bg-white/[0.04] shadow-[0_0_0_4px_rgba(255,255,255,0.06)] group-hover:border-white group-focus-visible:ring-2 group-focus-visible:ring-clay group-hover:shadow-[0_0_0_6px_rgba(255,255,255,0.08)]',
        )}
      >
        {variant === 'record' && (
          <span className="h-[46px] w-[46px] rounded-full bg-clay shadow-vermilion transition-transform duration-200 group-hover:scale-105 group-active:scale-95" />
        )}
        {variant === 'stop' && (
          <span className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-clay transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
            <span className="h-[17px] w-[17px] rounded-[4px] bg-white" aria-hidden />
          </span>
        )}
        {variant === 'start' && <Camera size={24} strokeWidth={1.9} className="text-white/55" aria-hidden />}
      </span>
      <span
        className={cn(
          'font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.11em] transition-colors',
          disabled ? 'text-white/40' : 'text-white/75 group-hover:text-white',
        )}
      >
        {label}
      </span>
    </button>
  );
}

function DockAction({
  onClick,
  disabled,
  icon,
  label,
  pressed,
  tone = 'default',
  title,
}: {
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
  pressed?: boolean;
  tone?: 'default' | 'accent';
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      title={title ?? label}
      className="pressable group flex w-[72px] shrink-0 flex-col items-center gap-1.5 focus:outline-none disabled:cursor-not-allowed disabled:opacity-35"
    >
      <span
        className={cn(
          'flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-200 group-hover:-translate-y-0.5 group-focus-visible:ring-2 group-focus-visible:ring-clay',
          tone === 'accent'
            ? 'border-transparent bg-clay text-white shadow-vermilion hover:bg-clay-dark'
            : 'border-white/12 bg-white/[0.08] text-white/80 hover:border-white/30 hover:bg-white/[0.14] hover:text-white',
        )}
      >
        {icon}
      </span>
      <span className="whitespace-nowrap font-mono text-[8.5px] font-semibold uppercase leading-none tracking-[0.08em] text-white/55 group-hover:text-white/85">
        {label}
      </span>
    </button>
  );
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

  // Camera-app shell state
  const [panelOpen, setPanelOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [frameArea, setFrameArea] = useState({ w: 960, h: 540 });

  const videoRef = useRef<HTMLVideoElement>(null);
  const ambientVideoRef = useRef<HTMLVideoElement>(null);
  const frameAreaRef = useRef<HTMLDivElement>(null);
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
  const visibleWidgetCount = widgets.filter((w) => w.visible).length;
  const sessionFallbackTitle = `${activity} · ${subject}`;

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

  /* --------------------------- stage sizing -------------------------- */

  useEffect(() => {
    const el = frameAreaRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameArea((current) =>
          Math.abs(current.w - rect.width) < 0.5 && Math.abs(current.h - rect.height) < 0.5
            ? current
            : { w: rect.width, h: rect.height },
        );
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const frameW = Math.max(120, Math.min(frameArea.w, frameArea.h * (16 / 9)));
  const frameH = frameW * (9 / 16);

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
    const ambient = ambientVideoRef.current;
    if (!stream) {
      if (video) {
        video.pause();
        video.srcObject = null;
      }
      if (ambient) {
        ambient.pause();
        ambient.srcObject = null;
      }
      return;
    }
    if (video) {
      video.srcObject = stream;
      const playPromise = video.play();
      if (playPromise) playPromise.catch(() => undefined);
    }
    if (ambient) {
      ambient.srcObject = stream;
      const ambientPlay = ambient.play();
      if (ambientPlay) ambientPlay.catch(() => undefined);
    }
    return () => {
      if (video) {
        video.pause();
        video.srcObject = null;
      }
      if (ambient) {
        ambient.pause();
        ambient.srcObject = null;
      }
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
  const statusInfo = isRecording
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

  const statusCopy = (() => {
    if (isRecording || isPaused) {
      return {
        main: `${frameCount} ${frameCount === 1 ? 'frame' : 'frames'} captured`,
        detail: `est. clip ${clipEstimateSec.toFixed(1)}s · ${isPaused ? 'paused' : `every ${intervalSec}s → ${outputFps} fps`}`,
        hint: isPaused
          ? 'Paused — the timer and frame capture are on hold. Resume when you’re ready.'
          : `Capturing every ${intervalSec}s. Stop to stitch the frames into ${outputFps === 8 ? 'an' : 'a'} ${outputFps} fps timelapse.`,
      };
    }
    if (isComposing) {
      return {
        main: `Composing · ${composeProgress.done}/${composeProgress.total || frameCount} frames`,
        detail: `${composePct}%`,
        hint: 'Keep this tab open while the frames are drawn and encoded.',
      };
    }
    if (isError) {
      return {
        main: 'Take on hold',
        detail: `${frameCount} frames kept in memory`,
        hint: 'Retry the compose, or discard and record again.',
      };
    }
    if (cameraState === 'live') {
      return {
        main: `${speedFactor}× timelapse`,
        detail: `${intervalSec}s capture → ${outputFps} fps · ${captureRes.width}×${captureRes.height}`,
        hint: selectedWidgetId
          ? 'Drag the selected overlay to move it, or pull the vermilion handle to resize.'
          : 'Tap an overlay on the preview to select it, then drag to reposition.',
      };
    }
    return {
      main: `${speedFactor}× timelapse`,
      detail: `${formatCompactDuration(Math.round(speedFactor))} of studying per video second`,
      hint: 'Set your details and overlays, then start the camera when you’re ready.',
    };
  })();

  const canShowPanelOnDesktop = true;

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0B0908] text-[#FFFBF5]">
      {/* ------------------------------- Top bar ------------------------------- */}
      <header className="relative z-40 flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0C0A09]/95 px-3 backdrop-blur-xl sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to="/"
            aria-label="Exit studio"
            title="Exit studio"
            className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/75 transition-colors hover:bg-white/[0.12] hover:text-white"
          >
            <X size={17} aria-hidden />
          </Link>
          <span className="hidden sm:inline-flex">
            <Brand to="/" tone="dark" size="sm" />
          </span>
          <span className="sm:hidden">
            <Brand to="/" tone="dark" size="md" markOnly />
          </span>
          <span className="hidden h-4 w-px bg-white/15 md:block" aria-hidden />
          <span className="hidden font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-white/45 md:block">
            Recording Studio
          </span>
          {title.trim() && (
            <>
              <span className="hidden h-4 w-px bg-white/10 lg:block" aria-hidden />
              <span className="hidden max-w-[220px] truncate font-mono text-[10px] uppercase tracking-[0.08em] text-white/55 lg:block">
                {title.trim()}
              </span>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.08em]',
              isRecording || isPaused
                ? 'border-clay/50 bg-clay/15 text-white'
                : 'border-white/10 bg-white/[0.06] text-white/65',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                statusInfo.pulse && 'animate-pulse-dot',
                statusInfo.tone === 'clay' && 'bg-clay',
                statusInfo.tone === 'butter' && 'bg-[#F5A524]',
                statusInfo.tone === 'moss' && 'bg-[#5FD6C8]',
                statusInfo.tone === 'danger' && 'bg-clay',
                statusInfo.tone === 'muted' && 'bg-white/35',
              )}
              aria-hidden
            />
            <span className="inline">{statusInfo.label}</span>
            {showTimer && (
              <span className="font-mono text-[10.5px] font-bold tabular-nums tracking-[-0.01em] text-white sm:ml-0.5">
                {formatClock(elapsedMs / 1000)}
              </span>
            )}
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setDraftsOpen((current) => !current)}
              aria-expanded={draftsOpen}
              aria-label={`Drafts${pendingDrafts.length ? `, ${pendingDrafts.length} waiting` : ''}`}
              title="Drafts"
              className="pressable relative flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-white/75 transition-colors hover:bg-white/[0.12] hover:text-white"
            >
              <Clapperboard size={14} aria-hidden />
              <span className="hidden sm:inline">Drafts</span>
              <span
                className={cn(
                  'inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[8.5px] font-bold leading-none',
                  pendingDrafts.length > 0 ? 'bg-clay text-white' : 'bg-white/10 text-white/55',
                )}
              >
                {pendingDrafts.length}
              </span>
            </button>

            {draftsOpen && (
              <>
                <button
                  type="button"
                  aria-label="Close drafts"
                  tabIndex={-1}
                  onClick={() => setDraftsOpen(false)}
                  className="fixed inset-0 z-40 cursor-default"
                />
                <div className="absolute right-0 top-[46px] z-50 w-[300px] max-w-[calc(100vw-24px)] animate-pop rounded-[16px] border border-white/10 bg-[#1A1512] p-3 shadow-pop">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-white/50">
                      Unpublished takes
                    </p>
                    <span className="font-mono text-[9px] text-white/35">{pendingDrafts.length}</span>
                  </div>
                  {pendingDrafts.length === 0 ? (
                    <p className="rounded-[10px] border border-dashed border-white/15 px-3 py-4 text-center text-[11.5px] leading-relaxed text-white/45">
                      No drafts yet. Finish a take and it’ll wait here for the editor.
                    </p>
                  ) : (
                    <ul className="max-h-[260px] space-y-1 overflow-y-auto">
                      {pendingDrafts.slice(0, 8).map((draft) => (
                        <li key={draft.id}>
                          <Link
                            to={`/editor/${draft.id}`}
                            onClick={() => setDraftsOpen(false)}
                            className="flex items-center gap-2 rounded-[10px] px-2.5 py-2 transition-colors hover:bg-white/[0.07]"
                          >
                            <span
                              className={cn(
                                'h-1.5 w-1.5 shrink-0 rounded-full',
                                draft.exportedRecordingId ? 'bg-[#5FD6C8]' : 'bg-[#F5A524]',
                              )}
                              aria-hidden
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[12px] font-semibold text-white/85">
                                {draft.title || 'Untitled session'}
                              </span>
                              <span className="mt-0.5 block font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/40">
                                {draft.exportedRecordingId ? 'Ready to publish' : 'Draft'}
                              </span>
                            </span>
                            <ArrowRight size={13} className="shrink-0 text-white/40" aria-hidden />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setPanelOpen((current) => !current)}
            aria-label="Open studio panel"
            aria-expanded={panelOpen}
            className="pressable flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-white/75 transition-colors hover:bg-white/[0.12] hover:text-white lg:hidden"
          >
            <Layers size={14} aria-hidden />
            <span>Widgets</span>
            <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[8px] text-white/70">
              {visibleWidgetCount}
            </span>
          </button>
        </div>
      </header>

      {/* --------------------------- Pending drafts --------------------------- */}
      {pendingDrafts.length > 0 && (
        <section className="relative z-20 flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#1A120F] px-3 py-2 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <Clapperboard size={13} className="shrink-0 text-[#F5A524]" aria-hidden />
            <p className="truncate text-[11px] font-semibold text-white/85 sm:text-[12px]">
              {pendingDrafts.length} unpublished {pendingDrafts.length === 1 ? 'take' : 'takes'} waiting
              <span className="ml-1.5 hidden font-normal text-white/45 sm:inline">Pick up in the editor.</span>
            </p>
          </div>
          <div className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto">
            {pendingDrafts.slice(0, 4).map((draft) => (
              <Link
                key={draft.id}
                to={`/editor/${draft.id}`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] py-1 pl-2 pr-1.5 text-[10px] font-semibold text-white/75 transition-colors hover:border-white/30 hover:text-white"
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    draft.exportedRecordingId ? 'bg-[#5FD6C8]' : 'bg-[#F5A524]',
                  )}
                  aria-hidden
                />
                <span className="hidden max-w-[130px] truncate sm:inline">
                  {draft.title || 'Untitled session'}
                </span>
                <span className="font-mono text-[8px] uppercase tracking-[0.06em] text-white/45">
                  {draft.exportedRecordingId ? 'ready' : 'draft'}
                </span>
                <ArrowRight size={11} aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ------------------------------- Body -------------------------------- */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          {/* --------------------------- Viewfinder --------------------------- */}
          <div ref={frameAreaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            {/* Ambient full-bleed camera feed */}
            <video
              ref={ambientVideoRef}
              autoPlay
              muted
              playsInline
              aria-hidden
              tabIndex={-1}
              className={cn(
                'pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-2xl saturate-125 transition-opacity duration-500',
                streamOn ? 'opacity-35' : 'opacity-0',
              )}
            />
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,250,244,0.06),transparent_62%)]"
              aria-hidden
            />
            <div className="surface-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden />

            {/* Mobile camera-app header meta */}
            <div className="pointer-events-none absolute inset-x-3 top-2 z-20 flex items-start justify-between gap-3 md:hidden">
              <div className="min-w-0">
                <p className="truncate font-display text-[15px] font-bold leading-tight tracking-[-0.02em] text-white/95 drop-shadow">
                  {title.trim() || sessionFallbackTitle}
                </p>
                <p className="mt-1 truncate font-mono text-[8.5px] uppercase tracking-[0.12em] text-white/50">
                  {activity} · {subject}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-[#F5A524]/30 bg-black/50 px-2.5 py-1 font-mono text-[9px] font-bold leading-none tracking-[0.06em] text-[#F5A524] backdrop-blur">
                {speedFactor}×
              </span>
            </div>

            <div
              className={cn(
                'absolute left-1/2 top-1/2 z-10 overflow-hidden rounded-[18px] bg-[#141110] shadow-[0_30px_90px_-20px_rgba(0,0,0,0.9)] transition-shadow duration-300 sm:rounded-[24px]',
                isRecording
                  ? 'ring-2 ring-clay ring-offset-2 ring-offset-[#0B0908] shadow-[0_30px_90px_-20px_rgba(217,56,30,0.45)]'
                  : isPaused
                    ? 'ring-2 ring-[#F5A524] ring-offset-2 ring-offset-[#0B0908]'
                    : 'ring-1 ring-white/12',
              )}
              style={{
                width: frameW,
                height: frameH,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <section aria-label="Camera preview" className="relative h-full w-full overflow-hidden bg-[#141110]">
                {/* Primary preview video (16:9 — matches the captured frame) */}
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

                {/* HUD corner brackets */}
                <div className="pointer-events-none absolute inset-2.5 z-20 sm:inset-3.5" aria-hidden>
                  <span className="absolute left-0 top-0 h-3.5 w-3.5 border-l-2 border-t-2 border-white/45 sm:h-5 sm:w-5" />
                  <span className="absolute right-0 top-0 h-3.5 w-3.5 border-r-2 border-t-2 border-white/45 sm:h-5 sm:w-5" />
                  <span className="absolute bottom-0 left-0 h-3.5 w-3.5 border-b-2 border-l-2 border-white/45 sm:h-5 sm:w-5" />
                  <span className="absolute bottom-0 right-0 h-3.5 w-3.5 border-b-2 border-r-2 border-white/45 sm:h-5 sm:w-5" />
                </div>

                {/* Camera off / starting / error placeholder */}
                {!streamOn && !isError && (
                  <div className="surface-grid relative flex h-full w-full flex-col items-center justify-center overflow-y-auto px-3 py-2 text-center sm:px-6 sm:py-5">
                    {cameraState === 'starting' ? (
                      <>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-surface/15 bg-surface/5 text-surface sm:h-14 sm:w-14">
                          <Loader2 size={17} className="animate-spin sm:hidden" aria-hidden />
                          <Loader2 size={22} className="hidden animate-spin sm:block" aria-hidden />
                        </span>
                        <p className="mt-2 font-display text-[16px] font-bold leading-tight tracking-[-0.03em] text-surface sm:mt-4 sm:text-[26px]">
                          Waiting for your camera
                        </p>
                        <p className="mt-1 max-w-[320px] text-[10px] leading-snug text-surface/60 sm:mt-2.5 sm:text-[12.5px] sm:leading-relaxed">
                          If your browser asks for permission, choose <span className="text-surface">Allow</span>.
                          Nothing is recorded until you press start.
                        </p>
                      </>
                    ) : cameraState === 'error' ? (
                      <>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-clay/40 bg-clay/15 text-clay sm:h-14 sm:w-14">
                          <AlertTriangle size={17} className="sm:hidden" aria-hidden />
                          <AlertTriangle size={22} className="hidden sm:block" aria-hidden />
                        </span>
                        <p className="mt-2 font-display text-[16px] font-bold leading-tight tracking-[-0.03em] text-surface sm:mt-4 sm:text-[26px]">
                          The camera didn’t start
                        </p>
                        <p className="mt-1 max-w-[400px] text-pretty text-[10px] leading-snug text-surface/65 sm:mt-2.5 sm:text-[12.5px] sm:leading-relaxed">
                          {cameraError ?? 'We couldn’t start your camera. Check your browser permissions.'}
                        </p>
                        <div className="mt-2 sm:mt-4">
                          <Button
                            variant="primary"
                            size="sm"
                            icon={<RefreshCw size={13} aria-hidden />}
                            onClick={() => void startCamera(cameraId || undefined)}
                          >
                            Try again
                          </Button>
                        </div>
                        <p className="mt-1.5 hidden max-w-[380px] text-[11px] leading-relaxed text-surface/40 sm:block">
                          Close other apps using the camera, allow camera access from the icon in your address
                          bar, or pick a different camera after retrying.
                        </p>
                      </>
                    ) : (
                      <>
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-surface/15 bg-surface/5 text-surface sm:h-12 sm:w-12">
                          <Camera size={15} strokeWidth={1.8} className="sm:hidden" aria-hidden />
                          <Camera size={21} strokeWidth={1.8} className="hidden sm:block" aria-hidden />
                        </span>
                        <p className="mt-1.5 font-display text-[15px] font-bold leading-tight tracking-[-0.03em] text-surface sm:mt-3 sm:text-[25px]">
                          Set the scene, then roll.
                        </p>
                        <p className="mt-1 max-w-[380px] text-pretty text-[9.5px] leading-snug text-surface/60 sm:mt-2 sm:text-[12px] sm:leading-relaxed">
                          {!cameraSupported || !secureContext
                            ? 'Camera capture needs a modern browser running on localhost or HTTPS. You can still set up your overlays here.'
                            : 'Your camera stays on this device — frames are captured straight into your browser and never uploaded.'}
                        </p>
                        <div className="mt-2 sm:mt-3">
                          <Button
                            variant="primary"
                            size="sm"
                            icon={<Camera size={14} aria-hidden />}
                            disabled={!cameraSupported}
                            onClick={() => void startCamera()}
                            className="h-8 px-3.5 text-[12px] sm:h-10 sm:px-4 sm:text-[13.5px]"
                          >
                            Start camera
                          </Button>
                        </div>
                        {visibleWidgetCount > 0 && cameraSupported && (
                          <p className="mt-1.5 line-clamp-2 max-w-[360px] text-[8.5px] leading-snug text-surface/40 sm:mt-2.5 sm:text-[11px] sm:leading-relaxed">
                            Your {visibleWidgetCount} overlay{visibleWidgetCount === 1 ? '' : 's'} will appear on the
                            frame once the camera is on — then you can drag them into place.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )}

                {isError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-[#141110]/95 px-4 py-2 text-center sm:py-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-clay/40 bg-clay/15 text-clay sm:h-12 sm:w-12">
                      <AlertTriangle size={16} className="sm:hidden" aria-hidden />
                      <AlertTriangle size={21} className="hidden sm:block" aria-hidden />
                    </span>
                    <p className="mt-1.5 font-display text-[15px] font-bold leading-tight tracking-[-0.03em] text-surface sm:mt-3 sm:text-[24px]">
                      The take didn’t finish composing
                    </p>
                    <p className="mt-1 max-w-[420px] text-pretty text-[10px] leading-snug text-surface/65 sm:mt-2 sm:text-[12.5px] sm:leading-relaxed">
                      {error}
                    </p>
                    <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-surface/40 sm:mt-2 sm:text-[10px]">
                      {frameCount} frames kept in memory · {formatClock(elapsedMs / 1000)} on task
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<RefreshCw size={13} aria-hidden />}
                        onClick={() => void retryCompose()}
                      >
                        Try composing again
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Trash2 size={13} aria-hidden />}
                        onClick={discardTake}
                        className="border-surface/25 bg-transparent text-surface hover:border-surface hover:bg-surface/10"
                      >
                        Discard take
                      </Button>
                    </div>
                  </div>
                )}

                {isComposing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-[#141110]/93 px-4 py-2 text-center sm:px-6 sm:py-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-surface/15 text-surface sm:h-11 sm:w-11">
                      <Loader2 size={16} className="animate-spin sm:hidden" aria-hidden />
                      <Loader2 size={19} className="hidden animate-spin sm:block" aria-hidden />
                    </span>
                    <p className="mt-1.5 font-display text-[15px] font-bold leading-tight tracking-[-0.03em] text-surface sm:mt-3 sm:text-[24px]">
                      Stitching your timelapse
                    </p>
                    <p className="mt-1 max-w-[360px] text-[10px] leading-snug text-surface/60 sm:mt-2 sm:text-[12px] sm:leading-relaxed">
                      {composeProgress.total > 0
                        ? `Drawing ${composeProgress.total} captured frames into a ${outputFps} fps video. This plays out in real time — about ${Math.max(1, Math.ceil(composeProgress.total / outputFps))}s.`
                        : 'Getting your frames ready…'}
                    </p>
                    <div className="mt-2 h-[6px] w-full max-w-[320px] overflow-hidden rounded-full bg-surface/15 sm:mt-4">
                      <div
                        className="h-full rounded-full bg-clay transition-[width] duration-150"
                        style={{ width: `${Math.max(4, composePct)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-surface/55 sm:mt-2 sm:text-[10px]">
                      {composeProgress.done} / {composeProgress.total || frameCount || 0} frames · {composePct}%
                    </p>
                  </div>
                )}
              </section>
            </div>

            {/* Small live hint below the frame on larger screens */}
            {streamOn && !isComposing && !isError && (
              <div className="pointer-events-none absolute bottom-2 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 md:flex">
                <span className="hud-pill !text-[9px] !normal-case !tracking-[0.02em] text-white/65">
                  <Info size={11} aria-hidden />
                  {canEditWidgets
                    ? visibleWidgetCount > 0
                      ? 'Drag overlays on the frame · watermark is added in the editor'
                      : 'Add overlays from the panel · watermark is added in the editor'
                    : 'Overlays are locked while recording'}
                </span>
              </div>
            )}
          </div>

          {/* ----------------------------- Camera dock ----------------------------- */}
          <div className="relative z-30 shrink-0 border-t border-white/10 bg-[#0C0A09]/95 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl sm:px-5">
            <div className="mx-auto max-w-[1040px]">
              {/* Status strip */}
              <div className="flex items-center justify-between gap-3 pb-2">
                <p className="flex min-w-0 items-center gap-2 truncate font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-white/80">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 shrink-0 rounded-full',
                      isRecording
                        ? 'animate-rec-blink bg-clay'
                        : isPaused
                          ? 'bg-[#F5A524]'
                          : isError
                            ? 'bg-clay'
                            : 'bg-[#5FD6C8]',
                    )}
                    aria-hidden
                  />
                  <span className="truncate">{statusCopy.main}</span>
                  <span className="hidden shrink-0 text-white/30 sm:inline">/</span>
                  <span className="hidden shrink-0 font-normal normal-case tracking-normal text-white/45 sm:inline">
                    {statusCopy.detail}
                  </span>
                </p>
                <p className="hidden max-w-[420px] truncate text-right text-[10.5px] leading-snug text-white/40 lg:block">
                  {statusCopy.hint}
                </p>
              </div>

              {/* Traditional camera-app settings strip */}
              <div className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-2.5">
                <div className="w-[126px] shrink-0">
                  <Select
                    id="studio-interval"
                    ariaLabel="Capture a frame"
                    tone="dark"
                    size="sm"
                    disabled={locked}
                    value={intervalSec}
                    onChange={(value) => setIntervalSec(Number(value))}
                    options={CAPTURE_INTERVALS.map((option) => ({
                      value: option.value,
                      label: option.label,
                      hint: option.hint,
                    }))}
                    leading={<Timer size={13} aria-hidden />}
                    buttonClassName="!rounded-full !border-white/12 !bg-white/[0.07] !px-3 !text-[11px]"
                  />
                </div>
                <div className="w-[96px] shrink-0">
                  <Select
                    id="studio-fps"
                    ariaLabel="Output frame rate"
                    tone="dark"
                    size="sm"
                    disabled={locked}
                    value={outputFps}
                    onChange={(value) => setOutputFps(Number(value))}
                    options={OUTPUT_FPS_OPTIONS.map((option) => ({
                      value: option.value,
                      label: option.label,
                      hint: option.hint,
                    }))}
                    leading={<Gauge size={13} aria-hidden />}
                    buttonClassName="!rounded-full !border-white/12 !bg-white/[0.07] !px-3 !text-[11px]"
                  />
                </div>
                <div className="w-[128px] shrink-0">
                  <Select
                    ariaLabel="Capture quality"
                    tone="dark"
                    size="sm"
                    disabled={locked}
                    value={resolution}
                    onChange={(value) => setResolution(value as CaptureResolution)}
                    options={(Object.keys(CAPTURE_RESOLUTIONS) as CaptureResolution[]).map((key) => ({
                      value: key,
                      label: CAPTURE_RESOLUTIONS[key].label,
                      hint: CAPTURE_RESOLUTIONS[key].hint,
                    }))}
                    leading={<Video size={13} aria-hidden />}
                    buttonClassName="!rounded-full !border-white/12 !bg-white/[0.07] !px-3 !text-[11px]"
                  />
                </div>
                {cameras.length > 1 && (
                  <div className="w-[168px] shrink-0">
                    <Select
                      id="studio-camera"
                      ariaLabel="Camera"
                      tone="dark"
                      size="sm"
                      disabled={locked || cameraState === 'starting'}
                      value={cameraId}
                      onChange={(value) => handleCameraSelect(String(value))}
                      options={cameras.map((camera, index) => ({
                        value: camera.deviceId,
                        label: camera.label || `Camera ${index + 1}`,
                      }))}
                      leading={<Camera size={13} aria-hidden />}
                      buttonClassName="!rounded-full !border-white/12 !bg-white/[0.07] !px-3 !text-[11px]"
                    />
                  </div>
                )}
                <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.08em] text-white/45 sm:inline-flex">
                  {captureRes.width} × {captureRes.height}
                </span>
              </div>

              {/* Shutter row */}
              <div className="flex items-center justify-center gap-5 pb-0.5 pt-0.5 sm:gap-10">
                <div className="flex w-[72px] justify-center">
                  {status === 'idle' && streamOn && (
                    <DockAction
                      onClick={stopCamera}
                      icon={<CameraOff size={18} aria-hidden />}
                      label="Turn off"
                    />
                  )}
                  {isRecording && (
                    <DockAction
                      onClick={pauseRecording}
                      icon={<Pause size={18} aria-hidden />}
                      label="Pause"
                    />
                  )}
                  {isPaused && (
                    <DockAction
                      onClick={resumeRecording}
                      icon={<Play size={18} fill="currentColor" aria-hidden />}
                      label="Resume"
                      tone="accent"
                    />
                  )}
                </div>

                {/* Center shutter */}
                {status === 'idle' && streamOn && (
                  <ShutterControl onClick={startRecording} label="Start recording" variant="record" />
                )}
                {status === 'idle' && !streamOn && (
                  <ShutterControl
                    onClick={() => void startCamera()}
                    label="Start recording"
                    variant="start"
                    disabled={!cameraSupported || cameraState === 'starting' || cameraState === 'error'}
                    title={cameraState === 'error' ? 'Retry the camera above first' : 'Start the camera first'}
                  />
                )}
                {(isRecording || isPaused) && (
                  <ShutterControl
                    onClick={() => void stopAndCompose()}
                    label="Stop & compose"
                    variant="stop"
                  />
                )}
                {isComposing && (
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="flex h-[64px] w-[64px] items-center justify-center rounded-full border-[3px] border-white/20 bg-white/[0.05] text-white/70">
                      <Loader2 size={24} className="animate-spin" aria-hidden />
                    </span>
                    <span className="font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.11em] text-white/55">
                      Composing
                    </span>
                  </div>
                )}
                {isError && (
                  <div className="flex flex-col items-center gap-1.5 opacity-70">
                    <span className="flex h-[64px] w-[64px] items-center justify-center rounded-full border-[3px] border-clay/50 bg-clay/10 text-clay">
                      <AlertTriangle size={22} aria-hidden />
                    </span>
                    <span className="font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.11em] text-white/60">
                      Take on hold
                    </span>
                  </div>
                )}

                <div className="flex w-[72px] justify-center">
                  <DockAction
                    onClick={() => setMirrorCamera((current) => !current)}
                    disabled={locked || !streamOn}
                    icon={<FlipHorizontal2 size={18} aria-hidden />}
                    label={mirrorCamera ? 'Mirror on' : 'Mirror off'}
                    pressed={mirrorCamera}
                    title="Flip the preview and captured frames horizontally"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* --------------------------- Side / sheet panel --------------------------- */}
        {panelOpen && (
          <button
            type="button"
            aria-label="Close studio panel"
            tabIndex={-1}
            onClick={() => setPanelOpen(false)}
            className="fixed inset-0 z-40 cursor-default bg-black/55 backdrop-blur-sm lg:hidden"
          />
        )}
        <aside
          aria-label="Studio panel"
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-[24px] border-t border-white/10 bg-[#110E0C] shadow-pop transition-transform duration-300',
            panelOpen ? 'visible translate-y-0' : 'invisible translate-y-full',
            canShowPanelOnDesktop &&
              'lg:visible lg:static lg:inset-auto lg:z-auto lg:h-auto lg:max-h-none lg:w-[368px] lg:shrink-0 lg:translate-y-0 lg:rounded-none lg:border-l lg:border-t-0 lg:border-white/10 lg:bg-[#0F0C0A] lg:shadow-none',
          )}
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 lg:hidden">
            <div>
              <p className="font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em] text-[#F5A524]">
                Studio panel
              </p>
              <p className="mt-0.5 text-[13px] font-bold text-white">Details &amp; overlays</p>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Close panel"
              className="pressable flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 hover:text-white"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
          <div className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
            {/* Session details */}
            <section
              aria-label="Session details"
              className="rounded-[18px] border border-line bg-surface p-4 text-ink shadow-card"
            >
              <div className="mb-3 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-paper text-ink-soft">
                  <Clapperboard size={15} aria-hidden />
                </span>
                <div>
                  <p className="eyebrow text-clay">Session details</p>
                  <h2 className="mt-1 text-[15px] font-bold leading-none tracking-[-0.02em] text-ink">
                    Set the scene
                  </h2>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="studio-title" className="text-[12px] font-semibold text-ink-soft">
                    Session title
                  </label>
                  <span className="font-mono text-[9.5px] text-muted">{title.length}/70</span>
                </div>
                <input
                  id="studio-title"
                  type="text"
                  maxLength={70}
                  disabled={locked}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={sessionFallbackTitle}
                  className="field-input text-[13.5px]"
                />
                <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                  Leave it blank and we’ll use{' '}
                  <span className="font-semibold text-ink-soft">{sessionFallbackTitle}</span>. Refine it in the
                  editor any time.
                </p>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="studio-subject" className="field-label !text-[11.5px]">
                    Subject
                  </label>
                  <Select
                    id="studio-subject"
                    ariaLabel="Subject"
                    size="sm"
                    disabled={locked}
                    value={subject}
                    onChange={setSubject}
                    options={SUBJECT_NAMES.map((name) => ({ value: name, label: name }))}
                    buttonClassName="!text-[12px]"
                  />
                </div>
                <div>
                  <label htmlFor="studio-activity" className="field-label !text-[11.5px]">
                    Activity
                  </label>
                  <Select
                    id="studio-activity"
                    ariaLabel="Activity"
                    size="sm"
                    disabled={locked}
                    value={activity}
                    onChange={setActivity}
                    options={ACTIVITIES.map((name) => ({ value: name, label: name }))}
                    buttonClassName="!text-[12px]"
                  />
                </div>
              </div>
            </section>

            {/* Overlays / widgets */}
            <section
              aria-label="Overlays"
              className="rounded-[18px] border border-line bg-surface p-4 text-ink shadow-card"
            >
              <WidgetPanel
                widgets={widgets}
                runtime={runtime}
                onChange={setWidgets}
                selectedId={selectedWidgetId}
                onSelect={setSelectedWidgetId}
                disabled={locked}
              />
            </section>

            <p className="px-1 pb-2 text-[10px] leading-relaxed text-white/35">
              Captured at {captureRes.width}×{captureRes.height} · {speedFactor}× timelapse.{' '}
              {captureRes.hint}. Overlays and the TimeLarp watermark are baked in when you export.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
