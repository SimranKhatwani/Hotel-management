import React, { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';
import { websiteImageUrl } from '../../services/hotelBackendApi';

export default function SafeImage({ src, alt, className = '', fallbackTitle = '', ...props }) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = websiteImageUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EAE3D7] via-[#F8F5EF] to-[#DDD2C0] text-[#542B32] p-6 ${className}`}
        role="img"
        aria-label={alt || fallbackTitle || 'Luxury Property'}
      >
        <Building2 className="w-8 h-8 opacity-60 mb-2" />
        <span className="font-serif text-sm tracking-wide text-center opacity-80">
          {fallbackTitle || alt || 'WESTAYS Hospitality'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      {...props}
    />
  );
}
