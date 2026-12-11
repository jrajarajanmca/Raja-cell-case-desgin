import { useState } from 'react';
import { Smartphone } from 'lucide-react';

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  bgColor?: string;
  accentColor?: string;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  bgColor = '#121216',
  accentColor = '#2563EB',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
        style={{
          background: `radial-gradient(circle at 30% 20%, ${accentColor}26, ${bgColor} 75%)`,
        }}
      >
        <Smartphone className="w-10 h-10 mb-3 text-zinc-400" strokeWidth={1.5} />
        {fallbackTitle && (
          <span className="font-display text-sm font-semibold text-zinc-200 max-w-[18ch] text-balance">
            {fallbackTitle}
          </span>
        )}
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
}
