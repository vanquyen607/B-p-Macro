import React, { useState } from 'react';
import { Utensils } from 'lucide-react';
import { sanitizeImageSrc } from '../utils/urlSafety';

interface FoodThumbnailProps {
  src?: string;
  alt: string;
  className?: string;
}

export const FoodThumbnail: React.FC<FoodThumbnailProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeImageSrc(src);

  if (!safeSrc || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-900 text-slate-400 dark:text-slate-500 p-2 text-center"
        aria-label={alt}
      >
        <Utensils className="w-6 h-6 mb-1" />
        <span className="text-[11px] font-medium line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
