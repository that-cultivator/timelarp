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
  // Prefer hardware-friendly H.264/VP8 before heavy software VP9 for smooth, lag-free encoding & playback.
  const candidates = preferMp4
    ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=h264', 'video/webm;codecs=vp8', 'video/webm', 'video/webm;codecs=vp9']
    : ['video/webm;codecs=h264', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9'];
  return candidates.find((type) => window.MediaRecorder.isTypeSupported(type)) ?? '';
}

export function videoExtensionForMime(mimeType: string): string {
  return mimeType.includes('mp4') ? 'mp4' : 'webm';
}

/** Read an EBML variable-length integer (VINT). Returns value, length in bytes, and whether it represents "unknown size". */
function readVint(bytes: Uint8Array, offset: number, keepMarker: boolean): { value: number; length: number; unknown: boolean } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  if (first === 0) return null;
  let length = 1;
  let mask = 0x80;
  while (length <= 8 && (first & mask) === 0) {
    mask >>= 1;
    length += 1;
  }
  if (length > 8 || offset + length > bytes.length) return null;
  let value = keepMarker ? first : first & (mask - 1);
  let allOnes = !keepMarker && value === mask - 1;
  for (let i = 1; i < length; i += 1) {
    const b = bytes[offset + i];
    value = value * 256 + b;
    if (b !== 0xff) allOnes = false;
  }
  return { value, length, unknown: !keepMarker && allOnes };
}

function readUintBE(bytes: Uint8Array, offset: number, length: number): number {
  let value = 0;
  for (let i = 0; i < length && offset + i < bytes.length; i += 1) {
    value = value * 256 + bytes[offset + i];
  }
  return value;
}

/**
 * Walks WebM EBML Segment -> Cluster -> SimpleBlock/Block timestamps directly from raw bytes.
 * Returns the true maximum frame timestamp in seconds (ignoring underestimated headers written by Chrome).
 */
function parseWebmRealDurationSec(buffer: ArrayBuffer): number {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 32) return 0;

  // Quick EBML header signature check: 0x1A 0x45 0xDF 0xA3
  if (bytes[0] !== 0x1a || bytes[1] !== 0x45 || bytes[2] !== 0xdf || bytes[3] !== 0xa3) {
    return 0;
  }

  let timecodeScale = 1_000_000; // default 1ms in nanoseconds
  let maxTimestamp = -1;
  let pos = 0;

  // Skip EBML Header element
  const ebmlId = readVint(bytes, pos, true);
  if (!ebmlId) return 0;
  const ebmlSize = readVint(bytes, pos + ebmlId.length, false);
  if (!ebmlSize || ebmlSize.unknown) return 0;
  pos += ebmlId.length + ebmlSize.length + ebmlSize.value;

  // Enter Segment (0x18538067)
  if (pos >= bytes.length) return 0;
  const segId = readVint(bytes, pos, true);
  if (!segId || segId.value !== 0x18538067) return 0;
  const segSize = readVint(bytes, pos + segId.length, false);
  if (!segSize) return 0;
  pos += segId.length + segSize.length;
  const segEnd = segSize.unknown ? bytes.length : Math.min(bytes.length, pos + segSize.value);

  const scanBlock = (blockStart: number, blockLen: number, clusterTime: number) => {
    const track = readVint(bytes, blockStart, false);
    if (!track) return;
    const relPos = blockStart + track.length;
    if (relPos + 2 > blockStart + blockLen || relPos + 2 > bytes.length) return;
    let relTime = (bytes[relPos] << 8) | bytes[relPos + 1];
    if (relTime >= 0x8000) relTime -= 0x10000; // signed int16 BE
    const ts = clusterTime + relTime;
    if (ts > maxTimestamp) maxTimestamp = ts;
  };

  while (pos < segEnd) {
    const id = readVint(bytes, pos, true);
    if (!id) break;
    const size = readVint(bytes, pos + id.length, false);
    if (!size) break;
    const dataStart = pos + id.length + size.length;
    const dataEnd = size.unknown ? segEnd : Math.min(segEnd, dataStart + size.value);

    if (id.value === 0x1549a966) {
      // Info element: find TimecodeScale (0x2AD7B1)
      let p = dataStart;
      while (p < dataEnd) {
        const cid = readVint(bytes, p, true);
        if (!cid) break;
        const csize = readVint(bytes, p + cid.length, false);
        if (!csize || csize.unknown) break;
        const cData = p + cid.length + csize.length;
        if (cid.value === 0x2ad7b1 && csize.value <= 8) {
          timecodeScale = readUintBE(bytes, cData, csize.value) || 1_000_000;
        }
        p = cData + csize.value;
      }
      pos = dataEnd;
    } else if (id.value === 0x1f43b675) {
      // Cluster element
      let p = dataStart;
      let clusterTime = 0;
      let nextPos = dataEnd;
      while (p < dataEnd) {
        const cid = readVint(bytes, p, true);
        if (!cid) break;
        // Stop scanning unknown-size cluster if we hit next top-level Segment child (e.g. next Cluster or Cues)
        if (
          size.unknown &&
          (cid.value === 0x1f43b675 || cid.value === 0x1c53bb6b || cid.value === 0x1254c367 || cid.value === 0x1941a469)
        ) {
          nextPos = p;
          break;
        }
        const csize = readVint(bytes, p + cid.length, false);
        if (!csize) break;
        const cData = p + cid.length + csize.length;
        const cEnd = csize.unknown ? dataEnd : Math.min(dataEnd, cData + csize.value);

        if (cid.value === 0xe7 && csize.value <= 8) {
          clusterTime = readUintBE(bytes, cData, csize.value);
          if (clusterTime > maxTimestamp) maxTimestamp = clusterTime;
        } else if (cid.value === 0xa3) {
          scanBlock(cData, cEnd - cData, clusterTime);
        } else if (cid.value === 0xa0) {
          // BlockGroup: look for Block (0xA1)
          let gp = cData;
          while (gp < cEnd) {
            const gid = readVint(bytes, gp, true);
            if (!gid) break;
            const gsize = readVint(bytes, gp + gid.length, false);
            if (!gsize || gsize.unknown) break;
            const gData = gp + gid.length + gsize.length;
            if (gid.value === 0xa1) {
              scanBlock(gData, gsize.value, clusterTime);
            }
            gp = gData + gsize.value;
          }
        }
        if (cEnd <= p) break;
        p = cEnd;
      }
      if (nextPos <= pos) break;
      pos = nextPos;
    } else {
      if (size.unknown || dataEnd <= pos) break;
      pos = dataEnd;
    }
  }

  if (maxTimestamp <= 0) return 0;
  // Convert to seconds + ~1 frame duration at 30fps so the final frame counts cleanly.
  return (maxTimestamp * timecodeScale) / 1e9 + 1 / 30;
}

const MAX_WEBM_BUFFER_PROBE_BYTES = 24 * 1024 * 1024;

export async function probeVideoDuration(source: Blob | string, fallbackSec: number): Promise<number> {
  try {
    let buffer: ArrayBuffer | null = null;
    if (typeof source !== 'string') {
      if (
        source.size > 0 &&
        source.size <= MAX_WEBM_BUFFER_PROBE_BYTES &&
        (!source.type || source.type.includes('webm'))
      ) {
        buffer = await source.arrayBuffer();
      }
    } else if (source.startsWith('blob:')) {
      const res = await fetch(source);
      const len = Number(res.headers.get('content-length') || 0);
      if (len === 0 || len <= MAX_WEBM_BUFFER_PROBE_BYTES) {
        const blob = await res.blob();
        if (blob.size <= MAX_WEBM_BUFFER_PROBE_BYTES && (!blob.type || blob.type.includes('webm'))) {
          buffer = await blob.arrayBuffer();
        }
      }
    }
    if (buffer) {
      const realSec = parseWebmRealDurationSec(buffer);
      if (Number.isFinite(realSec) && realSec > 0.05) {
        return Math.max(fallbackSec, realSec);
      }
    }
  } catch {
    /* fall through to <video> metadata probe */
  }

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
      v.onloadedmetadata = () => finish(v.duration);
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
  /** Pre-loaded frame blobs (small takes). Omit when using `frameCount` + `getFrame` for low-RAM streaming. */
  frames?: Blob[];
  frameCount?: number;
  getFrame?: (index: number) => Promise<Blob | null>;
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
  const useLoader = typeof opts.getFrame === 'function' && (opts.frameCount ?? 0) > 0;
  const inputFrames = useLoader ? [] : (opts.frames ?? []).filter((f) => f.size > 0);
  const rawCount = useLoader ? opts.frameCount! : inputFrames.length;
  if (rawCount === 0) throw new Error('No frames were captured, so there is nothing to compose.');
  const totalFrames = rawCount === 1 ? 2 : rawCount;
  const fetchFrame = async (idx: number): Promise<Blob | null> => {
    const safeIdx = rawCount === 1 ? 0 : idx;
    if (useLoader) return opts.getFrame!(safeIdx);
    return inputFrames[safeIdx] ?? null;
  };

  const canvas = document.createElement('canvas');
  canvas.width = opts.width;
  canvas.height = opts.height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D is not available in this browser.');

  const mimeType = pickRecorderMimeType();
  // Use manual captureStream(0) + requestFrame() so zero duplicate/stale frames stutter the timelapse.
  const probeStream = canvas.captureStream(0);
  const probeTrack = probeStream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  const supportsManualFrame = typeof probeTrack?.requestFrame === 'function';
  if (!supportsManualFrame) probeStream.getTracks().forEach((t) => t.stop());
  const stream = supportsManualFrame ? probeStream : canvas.captureStream(opts.outputFps);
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

  const canBitmap = typeof createImageBitmap === 'function';
  const decodeBitmap = async (index: number): Promise<ImageBitmap | null> => {
    const blob = await fetchFrame(index);
    if (!blob) return null;
    return canBitmap ? createImageBitmap(blob) : null;
  };

  // Draw the first frame before starting the recorder so the stream never opens on a blank canvas.
  const firstBlob = await fetchFrame(0);
  if (!firstBlob) throw new Error('First captured frame could not be read.');
  if (canBitmap) {
    const bmp = await createImageBitmap(firstBlob);
    try {
      ctx.save();
      if (opts.mirror) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      drawCover(ctx, bmp, bmp.width, bmp.height, canvas.width, canvas.height);
      ctx.restore();
    } finally {
      bmp.close();
    }
  } else {
    await drawBlobFrame(canvas, ctx, firstBlob, opts.mirror);
  }

  // Pre-decode frame 1 while recorder spins up.
  let nextBitmapPromise: Promise<ImageBitmap | null> | null =
    totalFrames > 1 && canBitmap ? decodeBitmap(1) : null;
  const recStart = performance.now();
  recorder.start(250);
  track?.requestFrame?.();
  await sleep(34);

  const frameMs = 1000 / opts.outputFps;
  const loopStart = performance.now();
  try {
    for (let i = 0; i < totalFrames; i += 1) {
      if (i > 0) {
        const upcoming = i + 1 < totalFrames && canBitmap ? decodeBitmap(i + 1) : null;
        if (nextBitmapPromise) {
          const bmp = await nextBitmapPromise;
          if (bmp) {
            try {
              ctx.save();
              if (opts.mirror) {
                ctx.translate(canvas.width, 0);
                ctx.scale(-1, 1);
              }
              drawCover(ctx, bmp, bmp.width, bmp.height, canvas.width, canvas.height);
              ctx.restore();
            } finally {
              bmp.close();
            }
          }
        } else {
          const blob = await fetchFrame(i);
          if (blob) await drawBlobFrame(canvas, ctx, blob, opts.mirror);
        }
        nextBitmapPromise = upcoming;
        track?.requestFrame?.();
      }
      opts.onProgress?.(i + 1, totalFrames);
      const targetTime = loopStart + (i + 1) * frameMs;
      const remaining = targetTime - performance.now();
      if (remaining > 0) await sleep(remaining);
    }
    // Hold the final frame briefly so the encoder definitely flushes it.
    await sleep(Math.min(70, Math.max(34, frameMs)));
    recorder.stop();
    await stopped;
  } finally {
    if (nextBitmapPromise) {
      void nextBitmapPromise.then((bmp) => bmp?.close()).catch(() => undefined);
    }
    stream.getTracks().forEach((t) => t.stop());
  }

  const rawBlob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'video/webm' });
  if (rawBlob.size === 0) {
    throw new Error('The video encoder returned an empty file. Please try recording again.');
  }
  const expectedDurationMs = totalFrames * frameMs;
  const wallDurationSec = Math.max(expectedDurationMs, performance.now() - recStart) / 1000;
  const trueDurationSec = await probeVideoDuration(rawBlob, wallDurationSec);
  const blob = await fixDuration(rawBlob, trueDurationSec * 1000);
  return {
    blob,
    mimeType: blob.type || rawBlob.type,
    durationSec: trueDurationSec,
    frameCount: totalFrames,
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

    const trueSourceDuration = await probeVideoDuration(opts.source, opts.fallbackDurationSec);
    const metaDuration = Number.isFinite(video.duration) && video.duration > 0.05 ? video.duration : 0;
    const durationSec = Math.max(trueSourceDuration, metaDuration);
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

    const probeStream = canvas.captureStream(0);
    const probeTrack = probeStream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
    const supportsManual = typeof probeTrack?.requestFrame === 'function';
    if (!supportsManual) probeStream.getTracks().forEach((t) => t.stop());
    stream = supportsManual ? probeStream : canvas.captureStream(30);
    const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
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
    track?.requestFrame?.();
    await sleep(34);

    video.currentTime = 0;
    const playPromise = video.play();
    if (playPromise) await playPromise;

    await new Promise<void>((resolve, reject) => {
      let finished = false;
      let lastDrawAt = -1;
      const finish = () => {
        if (finished) return;
        finished = true;
        resolve();
      };
      const tick = (now: number) => {
        if (video.error) {
          reject(new Error('Playback failed while exporting.'));
          return;
        }
        // Pace canvas emission cleanly at ~30fps so encoder never chokes on duplicate frames.
        if (lastDrawAt < 0 || now - lastDrawAt >= 30) {
          lastDrawAt = now;
          drawAt(video.currentTime);
          track?.requestFrame?.();
          opts.onProgress?.(Math.min(1, video.currentTime / durationSec));
        }
        if (video.ended || video.currentTime >= durationSec - 0.015) {
          finish();
          return;
        }
        rafId = requestAnimationFrame(tick);
      };
      video.onended = () => {
        drawAt(durationSec);
        track?.requestFrame?.();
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
    track?.requestFrame?.();
    opts.onProgress?.(1);
    await sleep(70);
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
