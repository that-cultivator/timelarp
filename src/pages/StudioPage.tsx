import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Clapperboard,
  FlipHorizontal2,
  Grid3x3,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  SlidersHorizontal,
  SwitchCamera,
  Trash2,
  X,
} from 'lucide-react';
import { Brand } from '../components/brand/Brand';
import { SpeedDial } from '../components/studio/SpeedDial';
import { useToast } from '../components/ui/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAppStore } from '../store/useAppStore';
import {
  ACTIVITIES,
  CAPTURE_INTERVALS,
  CAPTURE_RESOLUTIONS,
  LOCKED_OUTPUT_FPS,
  SUBJECT_NAMES,
} from '../constants';
import {
  cameraErrorMessage,
  composeTimelapse,
  enumerateCameras,
  insecureCameraMessage,
  isCameraSupported,
  isCanvasRecordingSupported,
  isSecureCameraContext,
} from '../lib/media';
import {
  clearTempFrames,
  getTempFrame,
  putRecordingBlob,
  putTempFrame,
} from '../lib/db';
import {
  createLiveTimelapseRecorder,
  type LiveTimelapseRecorder,
} from '../lib/liveRecorder';
import { createWidget } from '../lib/widgets';
import { cn, formatClock, uid } from '../lib/utils';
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
  usePageTitle('Record');
  const navigate = useNavigate();
  const toast = useToast();

  const currentUser = useAppStore((s) => s.users.find((u) => u.id === s.currentUserId));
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
  const initialSpeed = CAPTURE_INTERVALS.some((i) => i.value === preferences.defaultCaptureInterval)
    ? preferences.defaultCaptureInterval
    : 4;

  // Session telemetry details (saved on draft so EditorPage always has real data for widgets)
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(initialSubject);
  const [activity, setActivity] = useState(initialActivity);

  // Capture settings (FPS locked at 30, timelapse speed 4×–100×, 480p/720p/1080p)
  const [speedFactor, setSpeedFactor] = useState(initialSpeed);
  const [resolution, setResolution] = useState<CaptureResolution>(
    preferences.defaultCaptureResolution in CAPTURE_RESOLUTIONS
      ? preferences.defaultCaptureResolution
      : '720p',
  );
  const [mirrorCamera, setMirrorCamera] = useState(preferences.mirrorCamera);
  const [showGrid, setShowGrid] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isFullscreen, setIsFullscreen] = useState(false);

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

  // Compact popovers
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveRecorderRef = useRef<LiveTimelapseRecorder | null>(null);
  const takeIdRef = useRef<string | null>(null);
  const storedFrameCountRef = useRef(0);
  const startingRecRef = useRef(false);
  const activeMsRef = useRef(0);
  const segmentStartRef = useRef<number | null>(null);
  const startedAtRef = useRef<Date | null>(null);
  const titleRef = useRef(title);
  titleRef.current = title;

  const cameraSupported = useMemo(() => isCameraSupported(), []);
  const secureContext = useMemo(() => isSecureCameraContext(), []);
  const canvasSupported = useMemo(() => isCanvasRecordingSupported(), []);

  const outputFps = LOCKED_OUTPUT_FPS;
  const locked = status !== 'idle';
  const isRecording = status === 'recording';
  const isPaused = status === 'paused';
  const isComposing = status === 'composing';
  const isError = status === 'error';
  const streamOn = cameraState === 'live' && Boolean(stream);
  const intervalSec = speedFactor / outputFps;
  const sessionFallbackTitle = `${activity} · ${subject}`;

  const pendingDrafts = useMemo(
    () =>
      drafts
        .filter((d) => d.userId === currentUser?.id && !d.publishedPostId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [drafts, currentUser?.id],
  );

  /* ----------------------------- fullscreen -------------------------- */

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await (rootRef.current ?? document.documentElement).requestFullscreen();
      }
    } catch {
      // ignore unsupported fullscreen requests
    }
  };

  /* ----------------------------- camera ------------------------------ */

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
    setCameraState('off');
    setCameraError(null);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!stream) {
      if (video) {
        video.pause();
        video.srcObject = null;
      }
      return;
    }
    if (video) {
      video.srcObject = stream;
      const playPromise = video.play();
      if (playPromise) playPromise.catch(() => undefined);
    }
    return () => {
      if (video) {
        video.pause();
        video.srcObject = null;
      }
    };
  }, [stream]);

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      liveRecorderRef.current?.cancel();
      liveRecorderRef.current = null;
      if (takeIdRef.current) {
        void clearTempFrames(takeIdRef.current).catch(() => undefined);
        takeIdRef.current = null;
      }
    },
    [],
  );

  const startCamera = useCallback(
    async (opts?: { deviceId?: string; facing?: 'user' | 'environment'; res?: CaptureResolution }) => {
      if (!cameraSupported) {
        setCameraState('error');
        setCameraError(
          secureContext
            ? 'Camera access is not available in this browser.'
            : insecureCameraMessage(),
        );
        return;
      }
      setCameraState('starting');
      setCameraError(null);
      try {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        const targetRes = CAPTURE_RESOLUTIONS[opts?.res ?? resolution];
        const videoConstraints: MediaTrackConstraints = {
          width: { ideal: targetRes.width },
          height: { ideal: targetRes.height },
        };
        if (opts?.deviceId) videoConstraints.deviceId = { exact: opts.deviceId };
        else videoConstraints.facingMode = opts?.facing ?? facingMode;

        const media = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
        streamRef.current = media;
        setStream(media);
        setCameraState('live');
        const settings = media.getVideoTracks()[0]?.getSettings();
        setCameraId(settings?.deviceId ?? opts?.deviceId ?? '');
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
    [cameraSupported, secureContext, resolution, facingMode],
  );

  const handleSwitchCamera = () => {
    if (locked || !streamOn) return;
    if (cameras.length > 1) {
      const idx = cameras.findIndex((c) => c.deviceId === cameraId);
      const next = cameras[(idx + 1) % cameras.length];
      setCameraId(next.deviceId);
      void startCamera({ deviceId: next.deviceId });
    } else {
      const nextFacing = facingMode === 'user' ? 'environment' : 'user';
      setFacingMode(nextFacing);
      void startCamera({ facing: nextFacing });
    }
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

    // Primary path: live WebCodecs encoding (zero JPEG array in RAM, instant stop even after 1h+)
    const live = liveRecorderRef.current;
    if (live) {
      if (live.addFrame(canvas)) {
        setFrameCount(live.frameCount);
      }
      return;
    }

    // Fallback path (browsers without WebCodecs): spill JPEG frames straight to IndexedDB
    const takeId = takeIdRef.current;
    if (!takeId) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas!.toBlob(resolve, 'image/jpeg', 0.82));
    if (blob && blob.size > 0 && takeIdRef.current === takeId) {
      const idx = storedFrameCountRef.current;
      storedFrameCountRef.current += 1;
      try {
        await putTempFrame(takeId, idx, blob);
        setFrameCount(storedFrameCountRef.current);
      } catch (err) {
        console.error('Could not spill frame to IndexedDB:', err);
        storedFrameCountRef.current -= 1;
      }
    }
  }, [resolution, mirrorCamera]);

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
    const timer = window.setInterval(() => void tick(), Math.max(100, Math.round(intervalSec * 1000)));
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [status, cameraState, intervalSec, captureFrame]);

  useEffect(() => {
    if (status !== 'recording') return;
    const timer = window.setInterval(() => {
      const current =
        activeMsRef.current +
        (segmentStartRef.current != null ? performance.now() - segmentStartRef.current : 0);
      setElapsedMs(current);
    }, 200);
    return () => window.clearInterval(timer);
  }, [status]);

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

  const startRecording = async () => {
    if (status !== 'idle' || cameraState !== 'live' || !currentUser || startingRecRef.current) return;
    startingRecRef.current = true;
    try {
      liveRecorderRef.current?.cancel();
      liveRecorderRef.current = null;
      if (takeIdRef.current) {
        void clearTempFrames(takeIdRef.current).catch(() => undefined);
      }
      const res = CAPTURE_RESOLUTIONS[resolution];
      const live = await createLiveTimelapseRecorder({
        width: res.width,
        height: res.height,
        outputFps,
      });
      if (live) {
        liveRecorderRef.current = live;
        takeIdRef.current = null;
      } else {
        takeIdRef.current = uid('take');
      }
      storedFrameCountRef.current = 0;
      activeMsRef.current = 0;
      segmentStartRef.current = performance.now();
      startedAtRef.current = new Date();
      setFrameCount(0);
      setElapsedMs(0);
      setError(null);
      setComposeProgress({ done: 0, total: 0 });
      setDetailsOpen(false);
      setDraftsOpen(false);
      setStatus('recording');
    } finally {
      startingRecRef.current = false;
    }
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
    liveRecorderRef.current?.cancel();
    liveRecorderRef.current = null;
    if (takeIdRef.current) {
      void clearTempFrames(takeIdRef.current).catch(() => undefined);
      takeIdRef.current = null;
    }
    storedFrameCountRef.current = 0;
    activeMsRef.current = 0;
    segmentStartRef.current = null;
    startedAtRef.current = null;
    setFrameCount(0);
    setElapsedMs(0);
    setComposeProgress({ done: 0, total: 0 });
    setError(null);
    setStatus('idle');
  };

  const finalizeTake = async (totalMs: number) => {
    if (!currentUser) throw new Error('Sign in again to save this take.');
    const res = CAPTURE_RESOLUTIONS[resolution];
    const live = liveRecorderRef.current;
    const takeId = takeIdRef.current;

    let composed: { blob: Blob; mimeType: string; durationSec: number; frameCount: number };
    if (live) {
      liveRecorderRef.current = null;
      composed = await live.finish();
    } else {
      if (!canvasSupported) {
        throw new Error('This browser cannot compose timelapse video.');
      }
      const total = storedFrameCountRef.current;
      if (!takeId || total === 0) {
        throw new Error('No frames captured. Keep the camera active and try again.');
      }
      try {
        composed = await composeTimelapse({
          frameCount: total,
          getFrame: (idx) => getTempFrame(takeId, idx),
          width: res.width,
          height: res.height,
          outputFps,
          bitrate: res.bitrate,
          onProgress: (done, count) => setComposeProgress({ done, total: count }),
        });
      } finally {
        void clearTempFrames(takeId).catch(() => undefined);
        if (takeIdRef.current === takeId) takeIdRef.current = null;
        storedFrameCountRef.current = 0;
      }
    }

    const rawId = uid('rec');
    const draftId = uid('draft');
    const sessionTitle = titleRef.current.trim() || `${activity} · ${subject}`;
    await putRecordingBlob(rawId, composed.blob, composed.mimeType);

    // Record full real telemetry so post-recording editor widgets always have live session data.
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

    const savedIntervalSec = Number(intervalSec.toFixed(3));
    const capture: DraftCapture = {
      intervalSec: savedIntervalSec,
      outputFps,
      speedFactor,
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
        intervalSec: savedIntervalSec,
        outputFps,
        speedFactor,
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
      widgets: createDefaultWidgets(),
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
    toast.success('Take saved. Ready to edit.');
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
    const live = liveRecorderRef.current;
    setComposeProgress({
      done: live ? live.frameCount : 0,
      total: live ? live.frameCount : storedFrameCountRef.current,
    });
    try {
      await captureFrame();
      await finalizeTake(totalMs);
    } catch (err) {
      console.error('Compose failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to finish timelapse.');
      setStatus('error');
    }
  };

  const retryCompose = async () => {
    if (status !== 'error') return;
    setStatus('composing');
    setError(null);
    setComposeProgress({ done: 0, total: storedFrameCountRef.current });
    try {
      await finalizeTake(Math.max(1000, activeMsRef.current));
    } catch (err) {
      console.error('Compose retry failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to finish timelapse.');
      setStatus('error');
    }
  };

  if (!currentUser) return null;

  const composePct =
    composeProgress.total > 0 ? Math.round((composeProgress.done / composeProgress.total) * 100) : 0;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-[#060505] text-white"
    >
      {/* Full-bleed camera viewport */}
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        className={cn(
          'absolute inset-0 h-full w-full object-cover transition-opacity duration-300',
          streamOn ? 'opacity-100' : 'opacity-0',
          mirrorCamera && '-scale-x-100',
        )}
      />

      {/* Subtle rule-of-thirds grid overlay */}
      {showGrid && streamOn && (
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
        </div>
      )}

      {/* Subtle edge vignette + warm studio backdrop so frosted glass refracts even before camera starts */}
      {!streamOn && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 50% 44%, rgba(181, 29, 4, 0.22) 0%, rgba(120, 26, 14, 0.1) 36%, rgba(255, 255, 255, 0.03) 62%, #060505 100%)',
          }}
        />
      )}
      {!streamOn && (
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-[-140px] left-1/2 h-[340px] w-[720px] -translate-x-1/2 rounded-full blur-[90px]"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,0.14) 0%, rgba(181,29,4,0.34) 50%, rgba(255,255,255,0.14) 100%)',
          }}
        />
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(0,0,0,0.52)_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-black/60 via-black/20 to-transparent"
      />

      {/* Minimal boxless viewfinder center prompt when camera is off */}
      {!streamOn && !isComposing && !isError && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 pb-[196px] pt-[76px] text-center">
          {/* Subtle cinema viewfinder brackets around open center frame */}
          <div className="pointer-events-none relative flex h-[min(46vh,340px)] w-[min(86vw,680px)] flex-col items-center justify-center">
            <span className="absolute left-0 top-0 h-6 w-6 border-l-[1.5px] border-t-[1.5px] border-white/25" aria-hidden />
            <span className="absolute right-0 top-0 h-6 w-6 border-r-[1.5px] border-t-[1.5px] border-white/25" aria-hidden />
            <span className="absolute bottom-0 left-0 h-6 w-6 border-b-[1.5px] border-l-[1.5px] border-white/25" aria-hidden />
            <span className="absolute bottom-0 right-0 h-6 w-6 border-b-[1.5px] border-r-[1.5px] border-white/25" aria-hidden />

            <div className="pointer-events-auto flex flex-col items-center">
              {cameraState === 'error' ? (
                <>
                  <p className="text-[19px] font-semibold tracking-[-0.02em] text-white/95">Camera unavailable</p>
                  <p className="mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-white/60">
                    {cameraError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="mt-5 inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/[0.14] px-6 text-[13.5px] font-semibold text-white backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition-all hover:bg-white/[0.22] active:scale-95"
                  >
                    <RefreshCw size={15} aria-hidden />
                    Try again
                  </button>
                </>
              ) : cameraState === 'starting' ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 size={24} className="animate-spin text-white/80" aria-hidden />
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/60">
                    Starting camera
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="group inline-flex h-12 items-center gap-2.5 rounded-full border border-white/25 bg-white/[0.12] px-7 text-[14px] font-semibold tracking-[-0.01em] text-white backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_12px_36px_-10px_rgba(0,0,0,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/40 hover:bg-white/[0.2] active:translate-y-0 active:scale-95"
                >
                  <Camera size={17} strokeWidth={1.9} className="transition-transform duration-200 group-hover:scale-110" aria-hidden />
                  Enable camera
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Composing overlay */}
      {isComposing && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 px-6 backdrop-blur-md">
          <div className="w-full max-w-[320px] rounded-[24px] border border-white/15 bg-black/60 p-6 text-center backdrop-blur-2xl">
            <Loader2 size={28} className="mx-auto animate-spin text-clay" aria-hidden />
            <p className="mt-3 text-[16px] font-bold text-white">
              {composeProgress.total > 0 && composeProgress.done < composeProgress.total
                ? 'Composing timelapse'
                : 'Saving timelapse'}
            </p>
            {composeProgress.total > 0 && composeProgress.done < composeProgress.total && (
              <>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-white/60 tabular-nums">
                  {composeProgress.done} / {composeProgress.total || frameCount} frames ({composePct}%)
                </p>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-clay transition-[width] duration-150"
                    style={{ width: `${composePct}%` }}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Error overlay */}
      {isError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 px-6 backdrop-blur-md">
          <div className="w-full max-w-[340px] rounded-[24px] border border-white/15 bg-black/65 p-6 text-center backdrop-blur-2xl">
            <AlertTriangle size={26} className="mx-auto text-clay" aria-hidden />
            <p className="mt-3 text-[16px] font-bold text-white">Could not finish take</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-white/70">{error}</p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={discardTake}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-[13px] font-semibold text-white hover:bg-white/15"
              >
                <Trash2 size={14} aria-hidden />
                Discard
              </button>
              <button
                type="button"
                onClick={() => void retryCompose()}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-clay px-5 text-[13px] font-bold text-white shadow-vermilion hover:bg-clay-dark"
              >
                <RefreshCw size={14} aria-hidden />
                Retry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------- Top floating glass bar ---------------------- */}
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="flex items-center gap-2.5">
          <Link
            to="/"
            aria-label="Exit recorder"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.22] bg-white/[0.11] text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-2xl backdrop-saturate-150 transition-colors hover:bg-white/[0.2]"
          >
            <X size={18} aria-hidden />
          </Link>
          <span className="hidden rounded-full border border-white/[0.22] bg-white/[0.11] px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-2xl backdrop-saturate-150 sm:inline-flex">
            <Brand to="/" tone="dark" size="sm" markOnly />
          </span>
        </div>

        {/* Center live timer pill (shown while recording / paused) */}
        {(isRecording || isPaused) && (
          <div
            className={cn(
              'inline-flex h-10 items-center gap-3 rounded-full border px-4 font-mono text-[13px] font-bold tracking-[0.06em] tabular-nums backdrop-blur-2xl backdrop-saturate-150',
              isRecording
                ? 'border-clay/70 bg-clay/85 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_28px_-8px_rgba(181,29,4,0.75)]'
                : 'border-white/[0.24] bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
            )}
          >
            <span>{formatClock(elapsedMs / 1000)}</span>
            <span className="h-3.5 w-px bg-white/30" aria-hidden />
            <span
              className="text-[11px] font-semibold text-white/85"
              title={`Timelapse duration at ${speedFactor}× speed`}
            >
              {formatClock(elapsedMs / 1000 / speedFactor)}
            </span>
          </div>
        )}

        {/* Right glass utility buttons */}
        <div className="flex items-center gap-1.5 rounded-full border border-white/[0.22] bg-white/[0.11] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-2xl backdrop-saturate-150">
          <button
            type="button"
            onClick={() => setShowGrid((prev) => !prev)}
            aria-pressed={showGrid}
            aria-label="Toggle grid"
            title="Grid"
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
              showGrid ? 'bg-white text-[#181412]' : 'text-white/80 hover:bg-white/15 hover:text-white',
            )}
          >
            <Grid3x3 size={16} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setMirrorCamera((prev) => !prev)}
            disabled={locked}
            aria-pressed={mirrorCamera}
            aria-label="Mirror camera"
            title="Mirror"
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full transition-colors disabled:opacity-35',
              mirrorCamera ? 'bg-white text-[#181412]' : 'text-white/80 hover:bg-white/15 hover:text-white',
            )}
          >
            <FlipHorizontal2 size={16} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="hidden h-8 w-8 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white sm:flex"
          >
            {isFullscreen ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />}
          </button>
          <button
            type="button"
            onClick={() => {
              setDetailsOpen(false);
              setDraftsOpen((prev) => !prev);
            }}
            aria-label={`Drafts (${pendingDrafts.length})`}
            title="Drafts"
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 font-mono text-[11px] font-bold transition-colors',
              draftsOpen ? 'bg-white text-[#181412]' : 'text-white/85 hover:bg-white/15 hover:text-white',
            )}
          >
            <Clapperboard size={14} aria-hidden />
            <span className="tabular-nums">{pendingDrafts.length}</span>
          </button>
        </div>
      </header>

      {/* -------------------- Bottom popovers (Details / Drafts) -------------------- */}
      {detailsOpen && (
        <div className="absolute inset-x-4 bottom-[188px] z-30 mx-auto w-auto max-w-[380px] rounded-[22px] border border-white/15 bg-black/75 p-4 text-white backdrop-blur-2xl shadow-pop animate-pop-up">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[13.5px] font-bold">Session details</p>
            <button
              type="button"
              onClick={() => setDetailsOpen(false)}
              aria-label="Close session details"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/15 hover:text-white"
            >
              <X size={15} aria-hidden />
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <label htmlFor="rec-title" className="mb-1 block text-[11.5px] font-medium text-white/60">
                Title
              </label>
              <input
                id="rec-title"
                type="text"
                maxLength={70}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={sessionFallbackTitle}
                className="w-full rounded-[11px] border border-white/15 bg-white/[0.08] px-3 py-2 text-[13.5px] text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="rec-subject" className="mb-1 block text-[11.5px] font-medium text-white/60">
                  Subject
                </label>
                <select
                  id="rec-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-[11px] border border-white/15 bg-[#191614] px-2.5 py-2 text-[13px] text-white focus:border-white/40 focus:outline-none"
                >
                  {SUBJECT_NAMES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rec-activity" className="mb-1 block text-[11.5px] font-medium text-white/60">
                  Activity
                </label>
                <select
                  id="rec-activity"
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  className="w-full rounded-[11px] border border-white/15 bg-[#191614] px-2.5 py-2 text-[13px] text-white focus:border-white/40 focus:outline-none"
                >
                  {ACTIVITIES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {draftsOpen && (
        <div className="absolute right-4 top-[66px] z-30 w-[calc(100vw-2rem)] max-w-[310px] overflow-hidden rounded-[20px] border border-white/15 bg-black/80 text-white backdrop-blur-2xl shadow-pop animate-pop sm:right-6">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <p className="text-[13.5px] font-bold">Drafts</p>
            <button
              type="button"
              onClick={() => setDraftsOpen(false)}
              aria-label="Close drafts"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/15 hover:text-white"
            >
              <X size={15} aria-hidden />
            </button>
          </div>
          {pendingDrafts.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-white/55">No drafts yet</p>
          ) : (
            <ul className="max-h-[300px] divide-y divide-white/10 overflow-y-auto">
              {pendingDrafts.map((draft) => (
                <li key={draft.id}>
                  <Link
                    to={`/editor/${draft.id}`}
                    onClick={() => setDraftsOpen(false)}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/[0.08]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-white">
                        {draft.title || 'Untitled session'}
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-[10px] uppercase tracking-[0.06em] text-white/55">
                        {draft.subject} | {draft.capture.width}×{draft.capture.height}
                      </span>
                    </span>
                    <ArrowRight size={15} className="shrink-0 text-white/55" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ---------------- Bottom iPhone-style frosted liquid glass dock ---------------- */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center px-4 pb-5 sm:pb-7">
        <div className="pointer-events-auto flex w-full max-w-[540px] flex-col items-center gap-3.5 rounded-[32px] border border-white/[0.24] bg-white/[0.11] px-5 py-4 backdrop-blur-3xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.36),inset_0_-1px_0_0_rgba(255,255,255,0.08),0_28px_70px_-16px_rgba(0,0,0,0.72)]">
          {/* Top capture options row: edges flush with bottom shutter row */}
          <div className="flex w-full items-center justify-between gap-2.5 sm:gap-3">
            {/* Glassmorphic interactive speed dial (4×–100×) */}
            <SpeedDial
              value={speedFactor}
              min={4}
              max={100}
              step={4}
              disabled={locked}
              onChange={setSpeedFactor}
              className="shrink-0"
            />

            {/* Resolution quality */}
            <div role="group" aria-label="Capture quality" className="inline-flex shrink-0 items-center rounded-full border border-white/[0.18] bg-white/[0.09] p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
              {(Object.keys(CAPTURE_RESOLUTIONS) as CaptureResolution[]).map((key) => {
                const active = resolution === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      setResolution(key);
                      if (streamOn) {
                        void startCamera({ deviceId: cameraId || undefined, res: key });
                      }
                    }}
                    className={cn(
                      'rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold leading-none transition-colors disabled:opacity-45',
                      active ? 'bg-white text-[#181412] shadow-sm' : 'text-white/80 hover:text-white',
                    )}
                  >
                    {CAPTURE_RESOLUTIONS[key].short}
                  </button>
                );
              })}
            </div>

            {/* Locked 30 FPS & speed readout */}
            <span className="shrink-0 whitespace-nowrap text-right font-mono text-[10px] font-bold uppercase leading-none tracking-[0.07em] text-white/85 tabular-nums sm:text-[10.5px]">
              {outputFps} FPS | {speedFactor}× SPEED
            </span>
          </div>

          {/* Centered iPhone shutter row */}
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-4 pt-0.5">
            {/* Left controls */}
            <div className="flex items-center justify-start gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftsOpen(false);
                  setDetailsOpen((prev) => !prev);
                }}
                aria-label="Session details"
                title="Session details"
                className={cn(
                  'flex h-11 items-center gap-2 rounded-full border px-3.5 text-[12px] font-semibold transition-colors',
                  detailsOpen
                    ? 'border-white bg-white text-[#181412]'
                    : 'border-white/15 bg-white/[0.08] text-white/90 hover:bg-white/[0.16]',
                )}
              >
                <SlidersHorizontal size={15} aria-hidden />
                <span className="hidden max-w-[110px] truncate sm:inline">{subject}</span>
              </button>

              {(isRecording || isPaused) && (
                <button
                  type="button"
                  onClick={isRecording ? pauseRecording : resumeRecording}
                  aria-label={isRecording ? 'Pause recording' : 'Resume recording'}
                  title={isRecording ? 'Pause' : 'Resume'}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.1] text-white transition-colors hover:bg-white/[0.2]"
                >
                  {isRecording ? <Pause size={17} fill="currentColor" aria-hidden /> : <Play size={17} fill="currentColor" className="translate-x-[1px]" aria-hidden />}
                </button>
              )}
            </div>

            {/* Center iconic iPhone shutter button */}
            <button
              type="button"
              onClick={
                !streamOn
                  ? () => void startCamera()
                  : isRecording || isPaused
                    ? () => void stopAndCompose()
                    : () => void startRecording()
              }
              disabled={isComposing || cameraState === 'starting'}
              aria-label={
                !streamOn
                  ? 'Start camera'
                  : isRecording || isPaused
                    ? 'Stop and save timelapse'
                    : 'Start recording timelapse'
              }
              className="group flex h-[74px] w-[74px] items-center justify-center rounded-full border-[4px] border-white/95 bg-transparent p-[4px] shadow-[0_0_24px_rgba(0,0,0,0.45)] transition-transform duration-150 active:scale-95 disabled:opacity-45"
            >
              <span
                className={cn(
                  'transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                  !streamOn
                    ? 'flex h-full w-full items-center justify-center rounded-full bg-white/15 text-white group-hover:bg-white/25'
                    : isRecording || isPaused
                      ? 'h-[26px] w-[26px] rounded-[7px] bg-clay shadow-vermilion'
                      : 'h-full w-full rounded-full bg-clay shadow-vermilion group-hover:scale-[0.96]',
                )}
              >
                {!streamOn && <Camera size={24} strokeWidth={1.9} aria-hidden />}
              </span>
            </button>

            {/* Right controls */}
            <div className="flex items-center justify-end gap-2">
              {isPaused && (
                <button
                  type="button"
                  onClick={discardTake}
                  aria-label="Discard take"
                  title="Discard"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.1] text-white/85 transition-colors hover:bg-clay/80 hover:text-white"
                >
                  <Trash2 size={17} aria-hidden />
                </button>
              )}

              <button
                type="button"
                onClick={handleSwitchCamera}
                disabled={locked || !streamOn}
                aria-label="Switch camera"
                title="Switch camera"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white/90 transition-colors hover:bg-white/[0.18] disabled:opacity-35"
              >
                <SwitchCamera size={18} aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
