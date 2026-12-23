import { useEffect, useState } from 'react';
import { getRecordingBlob } from '../lib/db';
import { useAppStore } from '../store/useAppStore';

/**
 * Resolves a recording to a playable URL.
 * Bundled sample clips resolve from their public URL; user recordings are
 * read from IndexedDB and turned into a fresh object URL that is revoked on unmount.
 */
export function useRecordingUrl(recordingId?: string | null) {
  const meta = useAppStore((state) =>
    recordingId ? state.recordings.find((r) => r.id === recordingId) : undefined,
  );
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(recordingId && !meta?.url && !blobUrl));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!recordingId) {
      setBlobUrl(null);
      setError(null);
      setLoading(false);
      return;
    }
    if (meta?.url) {
      setBlobUrl(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setBlobUrl(null);
    setLoading(true);
    setError(null);
    getRecordingBlob(recordingId)
      .then((stored) => {
        if (cancelled) return;
        if (!stored) {
          setError('This recording could not be found in local storage.');
          setLoading(false);
          return;
        }
        objectUrl = URL.createObjectURL(stored.blob);
        setBlobUrl(objectUrl);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Unable to read recording:', err);
        setError('This recording could not be loaded from local storage.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [recordingId, meta?.url]);

  return {
    url: meta?.url ?? blobUrl,
    poster: meta?.poster,
    loading: Boolean(recordingId) && !meta?.url && loading,
    error,
    meta,
  };
}
