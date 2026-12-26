import { Muxer as Mp4Muxer, StreamTarget as Mp4StreamTarget } from 'mp4-muxer';
import { Muxer as WebmMuxer, StreamTarget as WebmStreamTarget } from 'webm-muxer';

export interface LiveRecorderOptions {
  width: number;
  height: number;
  outputFps: number;
  bitrate?: number;
}

export interface LiveRecorderResult {
  blob: Blob;
  mimeType: string;
  durationSec: number;
  frameCount: number;
}

export interface LiveTimelapseRecorder {
  readonly frameCount: number;
  readonly mimeType: string;
  readonly codec: string;
  readonly container: 'mp4' | 'webm';
  /** Encodes the current contents of `canvas` directly with the next monotonic timelapse timestamp. */
  addFrame: (canvas: HTMLCanvasElement) => boolean;
  /** Flushes remaining queued frames and finalizes the container Blob immediately. */
  finish: () => Promise<LiveRecorderResult>;
  /** Aborts encoding and releases all buffers / hardware encoder resources. */
  cancel: () => void;
}

const BLOCK_SIZE = 1024 * 1024; // 1 MiB blocks — avoids contiguous reallocation for long sessions

/**
 * Random-access sparse chunk store backing StreamTarget writes.
 * Writes append in O(1) and header/mdat patches touch only a single 1 MiB block.
 */
class SparseChunkStore {
  private blocks = new Map<number, Uint8Array>();
  private totalLength = 0;

  write(data: Uint8Array, position: number): void {
    let srcOffset = 0;
    let dstPos = position;
    while (srcOffset < data.byteLength) {
      const blockIdx = Math.floor(dstPos / BLOCK_SIZE);
      const blockOffset = dstPos % BLOCK_SIZE;
      const copyLen = Math.min(data.byteLength - srcOffset, BLOCK_SIZE - blockOffset);
      let block = this.blocks.get(blockIdx);
      if (!block) {
        block = new Uint8Array(BLOCK_SIZE);
        this.blocks.set(blockIdx, block);
      }
      block.set(data.subarray(srcOffset, srcOffset + copyLen), blockOffset);
      srcOffset += copyLen;
      dstPos += copyLen;
    }
    if (dstPos > this.totalLength) this.totalLength = dstPos;
  }

  toBlob(mimeType: string): Blob {
    const parts: BlobPart[] = [];
    const blockCount = Math.ceil(this.totalLength / BLOCK_SIZE);
    for (let i = 0; i < blockCount; i += 1) {
      const remaining = this.totalLength - i * BLOCK_SIZE;
      const len = Math.min(BLOCK_SIZE, remaining);
      const block = this.blocks.get(i);
      if (block) {
        parts.push(len === BLOCK_SIZE ? block : block.subarray(0, len));
      } else {
        parts.push(new Uint8Array(len));
      }
    }
    const blob = new Blob(parts, { type: mimeType });
    this.clear();
    return blob;
  }

  clear(): void {
    this.blocks.clear();
    this.totalLength = 0;
  }
}

function defaultBitrateFor(width: number, height: number): number {
  const pixels = width * height;
  if (pixels <= 854 * 480) return 1_500_000;
  if (pixels <= 1280 * 720) return 2_500_000;
  return 4_500_000;
}

interface ResolvedEncoderConfig {
  container: 'mp4' | 'webm';
  muxerCodec: 'avc' | 'V_VP8' | 'V_VP9';
  mimeType: string;
  config: VideoEncoderConfig;
}

async function resolveSupportedConfig(
  width: number,
  height: number,
  outputFps: number,
  bitrate: number,
): Promise<ResolvedEncoderConfig | null> {
  if (
    typeof window === 'undefined' ||
    typeof VideoEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined'
  ) {
    return null;
  }

  const isSmall = width <= 1280 && height <= 720;
  const h264Candidates = isSmall
    ? ['avc1.42001f', 'avc1.420028', 'avc1.4d0028', 'avc1.640028']
    : ['avc1.420028', 'avc1.4d0028', 'avc1.640028', 'avc1.420033'];

  for (const codec of h264Candidates) {
    const candidate: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: outputFps,
      avc: { format: 'avc' },
    };
    try {
      const support = await VideoEncoder.isConfigSupported(candidate);
      if (support.supported) {
        return {
          container: 'mp4',
          muxerCodec: 'avc',
          mimeType: 'video/mp4',
          config: support.config ?? candidate,
        };
      }
    } catch {
      // try next candidate
    }
  }

  const webmCandidates: Array<{ codec: string; muxerCodec: 'V_VP8' | 'V_VP9' }> = [
    { codec: 'vp8', muxerCodec: 'V_VP8' },
    { codec: 'vp09.00.10.08', muxerCodec: 'V_VP9' },
  ];

  for (const item of webmCandidates) {
    const candidate: VideoEncoderConfig = {
      codec: item.codec,
      width,
      height,
      bitrate,
      framerate: outputFps,
    };
    try {
      const support = await VideoEncoder.isConfigSupported(candidate);
      if (support.supported) {
        return {
          container: 'webm',
          muxerCodec: item.muxerCodec,
          mimeType: 'video/webm',
          config: support.config ?? candidate,
        };
      }
    } catch {
      // try next candidate
    }
  }

  return null;
}

/**
 * Creates a live WebCodecs timelapse encoder that compresses each captured frame
 * directly into an MP4 (H.264) or WebM (VP8/VP9) container with synthetic
 * timelapse timestamps (0, 1/fps, 2/fps, ...).
 *
 * Returns `null` when the browser does not support WebCodecs encoding so callers
 * can fall back to the MediaRecorder path.
 */
export async function createLiveTimelapseRecorder(
  opts: LiveRecorderOptions,
): Promise<LiveTimelapseRecorder | null> {
  // H.264 / VP8 encoders require even frame dimensions.
  const width = Math.max(2, opts.width & ~1);
  const height = Math.max(2, opts.height & ~1);
  const outputFps = Math.max(1, Math.round(opts.outputFps));
  const bitrate = opts.bitrate ?? defaultBitrateFor(width, height);

  const resolved = await resolveSupportedConfig(width, height, outputFps, bitrate);
  if (!resolved) return null;

  const store = new SparseChunkStore();
  let encoderError: Error | null = null;
  let closed = false;
  let finished = false;
  let frameIndex = 0;

  const mp4Muxer =
    resolved.container === 'mp4'
      ? new Mp4Muxer({
          target: new Mp4StreamTarget({
            onData: (data, position) => store.write(data, position),
            chunked: false,
          }),
          video: {
            codec: 'avc',
            width,
            height,
            frameRate: outputFps,
          },
          fastStart: false,
          firstTimestampBehavior: 'offset',
        })
      : null;

  const webmMuxer =
    resolved.container === 'webm'
      ? new WebmMuxer({
          target: new WebmStreamTarget({
            onData: (data, position) => store.write(data, position),
            chunked: false,
          }),
          video: {
            codec: resolved.muxerCodec,
            width,
            height,
            frameRate: outputFps,
          },
          firstTimestampBehavior: 'offset',
        })
      : null;

  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (closed) return;
      try {
        if (mp4Muxer) mp4Muxer.addVideoChunk(chunk, meta);
        else if (webmMuxer) webmMuxer.addVideoChunk(chunk, meta);
      } catch (err) {
        encoderError = err instanceof Error ? err : new Error('Failed to mux encoded frame.');
      }
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  try {
    encoder.configure(resolved.config);
  } catch {
    store.clear();
    return null;
  }

  const frameDurationUs = Math.round(1_000_000 / outputFps);
  const keyFrameEvery = Math.max(15, outputFps * 2);

  return {
    get frameCount() {
      return frameIndex;
    },
    get mimeType() {
      return resolved.mimeType;
    },
    get codec() {
      return resolved.config.codec;
    },
    get container() {
      return resolved.container;
    },
    addFrame(canvas: HTMLCanvasElement): boolean {
      if (closed || finished || encoderError) return false;
      // Backpressure guard so slow mobile devices never queue unbounded raw frames in RAM.
      if (encoder.encodeQueueSize > 8) return false;

      const timestamp = frameIndex * frameDurationUs;
      const keyFrame = frameIndex % keyFrameEvery === 0;
      const frame = new VideoFrame(canvas, { timestamp, duration: frameDurationUs });
      try {
        encoder.encode(frame, { keyFrame });
        frameIndex += 1;
        return true;
      } catch (err) {
        encoderError = err instanceof Error ? err : new Error('Video encoder failed.');
        return false;
      } finally {
        frame.close();
      }
    },
    async finish(): Promise<LiveRecorderResult> {
      if (finished) throw new Error('Recorder already finished.');
      if (closed) throw new Error('Recorder was cancelled.');
      finished = true;

      try {
        if (encoderError) throw encoderError;
        if (frameIndex === 0) {
          throw new Error('No frames were captured.');
        }
        await encoder.flush();
        if (encoderError) throw encoderError;

        if (mp4Muxer) mp4Muxer.finalize();
        else if (webmMuxer) webmMuxer.finalize();

        const blob = store.toBlob(resolved.mimeType);
        if (blob.size === 0) {
          throw new Error('The video encoder returned an empty file.');
        }
        return {
          blob,
          mimeType: resolved.mimeType,
          durationSec: Math.max(1 / outputFps, frameIndex / outputFps),
          frameCount: frameIndex,
        };
      } finally {
        closed = true;
        store.clear();
        if (encoder.state !== 'closed') {
          try {
            encoder.close();
          } catch {
            // noop
          }
        }
      }
    },
    cancel(): void {
      if (closed) return;
      closed = true;
      store.clear();
      if (encoder.state !== 'closed') {
        try {
          encoder.close();
        } catch {
          // noop
        }
      }
    },
  };
}
