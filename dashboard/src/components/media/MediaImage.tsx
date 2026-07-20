import { useEffect, useState } from 'react';
import { inspectionsApi } from '../../api/inspections.api';

interface MediaImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  bucket: string;
  storageKey: string;
}

export default function MediaImage({ bucket, storageKey, ...props }: MediaImageProps) {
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
        console.error('Failed to load media image', err);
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
      <div className={`animate-pulse bg-slate-100 rounded-lg flex items-center justify-center ${props.className || 'w-full h-full min-h-[150px]'}`}>
        <span className="text-slate-400 text-xs font-medium">Loading image...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bg-slate-100 border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center p-4 text-center ${props.className || 'w-full h-full min-h-[150px]'}`}>
        <span className="text-red-400 text-xs font-semibold">Image Load Failed</span>
        <span className="text-slate-400 text-[10px] mt-1">Unable to download</span>
      </div>
    );
  }

  return <img src={src} {...props} />;
}
