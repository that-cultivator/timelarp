import fixWebmDuration from 'fix-webm-duration';
import type { Widget } from '../types';
import {
  DESIGN_W,
  drawWatermark,
  drawWidgets,
  runtimeFromBase,
  type WidgetRuntimeBase,
} from './widgets';
import { sleep } from './utils';

export class MediaSupportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MediaSupportError';
  }
}

export function isCameraSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export function isCanvasRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function'
  );
}

export function isSecureCameraContext(): boolean {
  if (typeof window === 'undefined') return false;
  return window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
}

/** Actionable explanation when the page isn't a secure context (e.g. phone on a LAN IP over HTTP). */
export function insecureCameraMessage(): string {
  if (typeof window === 'undefined') {
    return 'Camera capture needs a secure context. Open the app on localhost or over HTTPS.';
  }
  const { protocol, host } = window.location;
  const bareHost = window.location.hostname;
  if (protocol === 'http:' && !/^(localhost|127\.0\.0\.1)$/.test(bareHost)) {
    return `Camera capture is blocked on http://${host} because phones only allow the camera on HTTPS or localhost. On your computer, run “npm run dev:https” and open the https://${host} address here (accept the certificate warning), or plug in USB and run “adb reverse tcp:5173 tcp:5173”, then open http://localhost:5173.`;
  }
  return 'Camera capture needs a modern browser running on localhost or HTTPS. You can still set up your overlays here.';
}

export function cameraErrorMessage(error: unknown): string {
  const name = typeof error === 'object' && error && 'name' in error ? String((error as { name: string }).name) : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'Camera permission was blocked. Allow camera access in your browser’s site settings, then try again.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera was found on this device. Plug one in, then try again.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Your camera is busy in another app or tab. Close it and try again.';
    case 'OverconstrainedError':
      return 'This camera doesn’t support the requested quality. Try a different camera.';
    case 'AbortError':
      return 'The camera did not start. Give it another try.';
    default:
      return 'We couldn’t start your camera. Check your browser permissions and try again.';
  }
}

export function pickRecorderMimeType(preferMp4 = false): string {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') return '';
  const candidates = preferMp4
    ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1.42E01E', 'video/mp4'];
  return candidates.find((type) => window.MediaRecorder.isTypeSupported(type)) ?? '';
}

export function videoExtensionForMime(mimeType: string): string {
  return mimeType.includes('mp4') ? 'mp4' : 'webm';
}

export async function probeVideoDuration(source: Blob | string, fallbackSec: number): Promise<number> {
  if (typeof document === 'undefined') return fallbackSec;
  const isBlob = typeof source !== 'string';
  const url = isBlob ? URL.createObjectURL(source) : source;
  const v = document.createElement('video');
  v.preload = 'metadata';
  v.muted = true;
  try {
    const measured = await new Promise<number>((resolve) => {
      const timer = window.setTimeout(() => resolve(fallbackSec), 1500);
      const finish = (d: number) => {
        window.clearTimeout(timer);
        resolve(Number.isFinite(d) && d > 0.05 ? d : fallbackSec);
      };
      v.onerror = () => finish(fallbackSec);
      v.onloadedmetadata = () => {
        const onSeeked = () => {
          v.removeEventListener('seeked', onSeeked);
          finish(v.duration);
        };
        v.addEventListener('seeked', onSeeked);
        try {
          v.currentTime = 1e7;
        } catch {
          v.removeEventListener('seeked', onSeeked);
          finish(v.duration);
        }
      };
      v.src = url;
    });
    return Math.max(fallbackSec, measured);
  } finally {
    v.removeAttribute('src');
    v.load();
    if (isBlob) URL.revokeObjectURL(url);
  }
}

async function fixDuration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!blob.type.includes('webm')) return blob;
  try {
    return await fixWebmDuration(blob, Math.max(1, Math.round(durationMs)), { logger: false });
  } catch {
    // A playable file without patched duration is still better than no file at all.
    return blob;
  }
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
) {
  if (!sourceWidth || !sourceHeight) return;
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = targetWidth / targetHeight;
  let sx = 0;
  let sy = 0;
  let sw = sourceWidth;
  let sh = sourceHeight;
  if (sourceRatio > targetRatio) {
    sw = sourceHeight * targetRatio;
    sx = (sourceWidth - sw) / 2;
  } else if (sourceRatio < targetRatio) {
    sh = sourceWidth / targetRatio;
    sy = (sourceHeight - sh) / 2;
  }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
}

async function drawBlobFrame(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  frame: Blob,
  mirror = false,
): Promise<void> {
  ctx.save();
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(frame);
    try {
      drawCover(ctx, bitmap, bitmap.width, bitmap.height, canvas.width, canvas.height);
    } finally {
      bitmap.close();
    }
  } else {
    const url = URL.createObjectURL(frame);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('Could not decode a captured frame.'));
        image.src = url;
      });
      drawCover(ctx, image, image.naturalWidth, image.naturalHeight, canvas.width, canvas.height);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  ctx.restore();
}

export interface ComposeTimelapseOptions {
  frames: Blob[];
  width: number;
  height: number;
  outputFps: number;
  bitrate: number;
  mirror?: boolean;
  onProgress?: (done: number, total: number) => void;
}

export interface ComposedVideo {
  blob: Blob;
  mimeType: string;
  durationSec: number;
  frameCount: number;
}

/**
 * Turns the captured still frames into a genuine timelapse video:
 * every captured frame is drawn in sequence at the target frame rate and
 * recorded with MediaRecorder from the canvas stream.
 */
export async function composeTimelapse(opts: ComposeTimelapseOptions): Promise<ComposedVideo> {
  if (!isCanvasRecordingSupported()) {
    throw new MediaSupportError(
      'This browser can’t compose canvas videos (MediaRecorder or captureStream is unavailable). Try the latest Chrome, Edge or Firefox.',
    );
  }
  const inputFrames = opts.frames.filter((f) => f.size > 0);
  if (inputFrames.length === 0) throw new Error('No frames were captured, so there is nothing to compose.');
  const frames = inputFrames.length === 1 ? [inputFrames[0], inputFrames[0]] : inputFrames;

  const canvas = document.createElement('canvas');
  canvas.width = opts.width;
  canvas.height = opts.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available in this browser.');

  const mimeType = pickRecorderMimeType();
  const stream = canvas.captureStream(opts.outputFps);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  const recorderOptions: MediaRecorderOptions = {
    videoBitsPerSecond: opts.bitrate,
    ...(mimeType ? { mimeType } : {}),
  };
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, recorderOptions);
  } catch (error) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error(
      `Your browser refused to start the video encoder${error instanceof Error ? `: ${error.message}` : '.'}`,
    );
  }

  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error('The browser’s video encoder stopped unexpectedly.'));
  });

  // Draw the first frame before starting the recorder so the stream never opens on a blank canvas.
  await drawBlobFrame(canvas, ctx, frames[0], opts.mirror);
  const recStart = performance.now();
  recorder.start(250);
  await sleep(40);

  const frameMs = 1000 / opts.outputFps;
  const loopStart = performance.now();
  try {
    for (let i = 0; i < frames.length; i += 1) {
      if (i > 0) await drawBlobFrame(canvas, ctx, frames[i], opts.mirror);
      track?.requestFrame?.();
      opts.onProgress?.(i + 1, frames.length);
      const targetTime = loopStart + (i + 1) * frameMs;
      const remaining = targetTime - performance.now();
      if (remaining > 0) await sleep(remaining);
    }
    // Hold the final frame briefly so the encoder definitely flushes it.
    await sleep(Math.min(90, Math.max(34, frameMs)));
    recorder.stop();
    await stopped;
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }

  const rawBlob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'video/webm' });
  if (rawBlob.size === 0) {
    throw new Error('The video encoder returned an empty file. Please try recording again.');
  }
  const expectedDurationMs = frames.length * frameMs;
  const wallDurationSec = Math.max(expectedDurationMs, performance.now() - recStart) / 1000;
  const trueDurationSec = await probeVideoDuration(rawBlob, wallDurationSec);
  const blob = await fixDuration(rawBlob, trueDurationSec * 1000);
  return {
    blob,
    mimeType: blob.type || rawBlob.type,
    durationSec: trueDurationSec,
    frameCount: frames.length,
  };
}

export interface ExportWatermarkedOptions {
  /** Raw timelapse take (no widgets, no watermark). */
  source: Blob;
  /** Known duration of the raw take in seconds. Used if the container duration is unavailable. */
  fallbackDurationSec: number;
  /** The real length of the study session — timers advance across the compressed clip. */
  sessionDurationSec: number;
  width: number;
  height: number;
  bitrate: number;
  widgets: Widget[];
  runtimeBase: WidgetRuntimeBase;
  onProgress?: (ratio: number) => void;
}

async function ensureFontsLoaded() {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load('700 40px "Recursive Variable"'),
      document.fonts.load('700 40px "Unbounded Variable"'),
      document.fonts.load('600 12px "Spline Sans Mono"'),
      document.fonts.ready,
    ]);
  } catch {
    /* fall back to system fonts */
  }
}

/**
 * Composites raw footage + live widgets + the TimeLarp watermark into a
 * brand-new video file using canvas drawing and MediaRecorder.
 */
export async function exportWatermarkedVideo(opts: ExportWatermarkedOptions): Promise<ComposedVideo> {
  if (!isCanvasRecordingSupported()) {
    throw new MediaSupportError(
      'This browser can’t export canvas videos (MediaRecorder or captureStream is unavailable). Try the latest Chrome, Edge or Firefox.',
    );
  }
  if (!opts.source || opts.source.size === 0) {
    throw new Error('The raw recording is missing, so this draft can’t be exported.');
  }
  await ensureFontsLoaded();

  const canvas = document.createElement('canvas');
  canvas.width = opts.width;
  canvas.height = opts.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available in this browser.');

  const sourceUrl = URL.createObjectURL(opts.source);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  const mimeType = pickRecorderMimeType();
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let rafId = 0;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('The recorded video could not be decoded for export.'));
      video.src = sourceUrl;
      video.load();
    });

    const durationSec =
      Number.isFinite(video.duration) && video.duration > 0.05 ? video.duration : opts.fallbackDurationSec;
    if (!Number.isFinite(durationSec) || durationSec <= 0) {
      throw new Error('The recorded video has no readable duration.');
    }

    const scale = opts.width / DESIGN_W;
    const drawAt = (timeSec: number) => {
      const ratio = Math.min(1, Math.max(0, timeSec / durationSec));
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#181412';
      ctx.fillRect(0, 0, opts.width, opts.height);
      drawCover(ctx, video, video.videoWidth, video.videoHeight, opts.width, opts.height);
      ctx.restore();

      const elapsed = opts.sessionDurationSec * ratio;
      const frameDate = new Date(opts.runtimeBase.date.getTime() + elapsed * 1000);
      const runtime = runtimeFromBase(opts.runtimeBase, elapsed, frameDate);
      drawWidgets(ctx, opts.widgets, runtime, scale);
      drawWatermark(ctx, scale);
    };

    drawAt(0);

    stream = canvas.captureStream(30);
    const recorderOptions: MediaRecorderOptions = {
      videoBitsPerSecond: opts.bitrate,
      ...(mimeType ? { mimeType } : {}),
    };
    recorder = new MediaRecorder(stream, recorderOptions);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    const stopped = new Promise<void>((resolve, reject) => {
      if (!recorder) return reject(new Error('Recorder unavailable.'));
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error('The browser’s video encoder stopped unexpectedly during export.'));
    });

    const recStart = performance.now();
    recorder.start(250);
    await sleep(40);

    video.currentTime = 0;
    const playPromise = video.play();
    if (playPromise) await playPromise;

    await new Promise<void>((resolve, reject) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        resolve();
      };
      const tick = () => {
        if (video.error) {
          reject(new Error('Playback failed while exporting.'));
          return;
        }
        drawAt(video.currentTime);
        opts.onProgress?.(Math.min(1, video.currentTime / durationSec));
        if (video.ended || video.currentTime >= durationSec - 0.015) {
          finish();
          return;
        }
        rafId = requestAnimationFrame(tick);
      };
      video.onended = () => {
        drawAt(durationSec);
        opts.onProgress?.(1);
        finish();
      };
      rafId = requestAnimationFrame(tick);
      // Safety net: never hang forever if the media clock stalls.
      window.setTimeout(() => finish(), (durationSec + 12) * 1000);
    });

    if (rafId) cancelAnimationFrame(rafId);
    // Paint the final frame with the completed timer before closing the encoder.
    drawAt(durationSec);
    opts.onProgress?.(1);
    await sleep(90);
    recorder.stop();
    await stopped;

    const rawBlob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'video/webm' });
    if (rawBlob.size === 0) {
      throw new Error('Export produced an empty file. Please try again.');
    }
    const wallDurationSec = Math.max(durationSec, (performance.now() - recStart) / 1000);
    const actualDurationSec = await probeVideoDuration(rawBlob, wallDurationSec);
    const blob = await fixDuration(rawBlob, actualDurationSec * 1000);
    return {
      blob,
      mimeType: blob.type || rawBlob.type,
      durationSec: actualDurationSec,
      frameCount: Math.round(actualDurationSec * 30),
    };
  } finally {
    if (rafId) cancelAnimationFrame(rafId);
    try {
      video.pause();
    } catch {
      /* noop */
    }
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(sourceUrl);
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        /* noop */
      }
    }
    stream?.getTracks().forEach((track) => track.stop());
  }
}

export async function enumerateCameras(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((device) => device.kind === 'videoinput');
  } catch {
    return [];
  }
}
