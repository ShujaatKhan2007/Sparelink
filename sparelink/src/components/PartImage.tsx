import React, { useState } from 'react';
import { Cog } from 'lucide-react';

interface PartImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const PartImage: React.FC<PartImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0e1726] via-[#090d16] to-[#0b1322] text-slate-400 p-4 text-center">
        <Cog className="w-8 h-8 text-cyan-400/60 mb-2" strokeWidth={1.5} />
        <span className="font-mono text-xs text-slate-300 truncate max-w-full">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
