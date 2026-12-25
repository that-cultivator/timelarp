import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useRecordingUrl } from '../../hooks/useRecordingUrl';
import { cn } from '../../lib/utils';

interface FeedVideoProps {
  recordingId: string;
  className?: string;
  /** Override the account preference (e.g. in small profile tiles). */
  autoPlay?: boolean;
  showControls?: boolean;
  alt?: string;
}

/**
 * A muted, looping timelapse preview. Autoplays only while at least ~35% in
 * the viewport (and the tab is visible), pausing itself off-screen.
 */
export function FeedVideo({ recordingId, className, autoPlay, showControls = true, alt }: FeedVideoProps) {
  const { url, poster, loading, error } = useRecordingUrl(recordingId);
  const preferAutoplay = useAppStore((s) => s.preferences.autoplayFeed);
  const shouldAutoplay = autoPlay ?? preferAutoplay;

  const videoRef = useRef<HTMLVideoElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const userPausedRef = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    userPausedRef.current = false;
    setLoaded(false);
    setFailed(false);
    setPlaying(false);
  }, [url]);

  // Play only while visible in the viewport (and never override an explicit pause).
  useEffect(() => {
    const video = videoRef.current;
    const wrapper = wrapperRef.current;
    if (!video || !wrapper || !url) return;

    const tryPlay = () => {
      if (!shouldAutoplay || userPausedRef.current || document.visibilityState !== 'visible') return;
      video.muted = muted;
      void video.play().catch(() => {
        setPlaying(false);
      });
    };
    const tryPause = () => {
      video.pause();
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) tryPlay();
            else tryPause();
          }
        },
        { threshold: 0.35 },
      );
      observer.observe(wrapper);
    } else if (shouldAutoplay) {
      tryPlay();
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') tryPlay();
      else tryPause();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      video.pause();
    };
  }, [url, shouldAutoplay, muted]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPausedRef.current = false;
      video.muted = muted;
      void video.play().catch(() => setPlaying(false));
    } else {
      userPausedRef.current = true;
      video.pause();
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const next = !muted;
    setMuted(next);
    if (video) video.muted = next;
  };

  return (
    <div
      ref={wrapperRef}
      className={cn('group relative aspect-video w-full overflow-hidden bg-ink', className)}
      data-feed-video
    >
      {poster && !failed && (
        <img
          src={poster}
          alt=""
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-300',
            loaded ? 'opacity-0' : 'opacity-100',
          )}
        />
      )}
      {url && !failed && (
        <video
          ref={videoRef}
          src={url}
          poster={poster}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          aria-label={alt ?? 'Study session timelapse'}
          onClick={togglePlay}
          onLoadedData={() => setLoaded(true)}
          onCanPlay={() => setLoaded(true)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setFailed(true)}
          className={cn(
            'absolute inset-0 h-full w-full cursor-pointer object-cover transition-opacity duration-300',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}

      {(loading || (!loaded && !failed && Boolean(url))) && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 text-white">
          <Loader2 size={22} className="animate-spin" aria-hidden />
          <span className="sr-only">Loading timelapse</span>
        </div>
      )}

      {(failed || error) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#121010] px-5 text-center text-[#F7F2ED]">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
            Preview unavailable
          </p>
          <p className="max-w-[260px] text-[12.5px] leading-relaxed text-white/80">
            {error ?? 'This timelapse could not be played in your browser.'}
          </p>
        </div>
      )}

      {!loading && !url && !failed && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#121010] text-white/70">
          <Loader2 size={22} className="animate-spin" aria-hidden />
        </div>
      )}

      {showControls && url && !failed && loaded && (
        <div
          className={cn(
            'absolute inset-x-0 bottom-0 flex items-end justify-between p-3 transition-opacity duration-200',
            playing
              ? 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
              : 'opacity-100',
          )}
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              togglePlay();
            }}
            aria-label={playing ? 'Pause timelapse' : 'Play timelapse'}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black focus-visible:opacity-100"
          >
            {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" className="translate-x-[1px]" />}
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              toggleMute();
            }}
            aria-label={muted ? 'Unmute timelapse' : 'Mute timelapse'}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black focus-visible:opacity-100"
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
        </div>
      )}
    </div>
  );
}
