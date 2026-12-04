import React, { useState, useEffect } from 'react';
import { Disc3 } from 'lucide-react';
import { VISUAL_ASSETS } from '../constants/assets';

interface ArtworkImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export const ArtworkImage: React.FC<ArtworkImageProps> = ({ src, alt, className = '' }) => {
  const [imgSrc, setImgSrc] = useState<string>(src || VISUAL_ASSETS.defaultLocalCover);
  const [failedCompletely, setFailedCompletely] = useState<boolean>(false);

  useEffect(() => {
    setImgSrc(src || VISUAL_ASSETS.defaultLocalCover);
    setFailedCompletely(false);
  }, [src]);

  if (failedCompletely) {
    return (
      <div
        className={`flex items-center justify-center bg-[#17132B] text-[#A9A5C7] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Disc3 className="w-1/2 h-1/2 opacity-60" />
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (imgSrc !== VISUAL_ASSETS.defaultLocalCover) {
          setImgSrc(VISUAL_ASSETS.defaultLocalCover);
        } else {
          setFailedCompletely(true);
        }
      }}
      className={`object-cover ${className}`}
    />
  );
};
