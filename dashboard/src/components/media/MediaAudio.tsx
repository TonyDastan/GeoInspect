import { useEffect, useState } from 'react';
import { inspectionsApi } from '../../api/inspections.api';

interface MediaAudioProps {
  bucket: string;
  storageKey: string;
  className?: string;
}

export default function MediaAudio({ bucket, storageKey, className = '' }: MediaAudioProps) {
  const [src, setSrc] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);

    inspectionsApi.getMediaBlob(bucket, storageKey)
      .then((blob) => {
        if (active) {
          const url = URL.createObjectURL(blob);
          setSrc(url);
        }
      })
      .catch((err) => {
        console.error('Failed to load media audio', err);
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (src) {
        URL.revokeObjectURL(src);
      }
    };
  }, [bucket, storageKey]);

  if (loading) {
    return (
      <div className={`animate-pulse bg-slate-50 rounded-xl border border-slate-100 p-3 flex items-center justify-between ${className}`}>
        <span className="text-slate-400 text-xs font-medium">Loading audio...</span>
        <div className="w-16 h-3 bg-slate-200 rounded" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bg-slate-50 border border-dashed border-red-100 rounded-xl p-3 flex items-center gap-2 text-red-500 text-xs ${className}`}>
        <span className="font-semibold">Audio Load Failed</span>
        <span className="text-slate-400 text-[10px]">Unable to download</span>
      </div>
    );
  }

  return (
    <div className={`bg-slate-50 border border-slate-200 rounded-xl p-3 shadow-sm ${className}`}>
      <audio src={src} controls className="w-full h-10 outline-none" />
    </div>
  );
}
