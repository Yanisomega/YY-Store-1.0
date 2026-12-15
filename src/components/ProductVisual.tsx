import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { BlueprintVariant } from '../types/store';

interface ProductVisualProps {
  imageUrl?: string;
  blueprint?: BlueprintVariant;
  alt: string;
  colorName?: string;
  className?: string;
}

const COLOR_SWATCH_MAP: Record<string, string> = {
  'Noir Encre': '#18181b',
  Craie: '#e4e4e7',
  Anthracite: '#3f3f46',
  'Noir Onyx': '#141417',
  'Gris Souris': '#52525b',
  'Noir Mat': '#18181b',
  'Sable Foncé': '#78716c',
};

function BlueprintArtwork({
  variant,
  colorName,
}: {
  variant: BlueprintVariant;
  colorName?: string;
}) {
  const fillTone = (colorName && COLOR_SWATCH_MAP[colorName]) || '#27272a';
  const strokeTone = fillTone === '#e4e4e7' ? '#52525b' : '#a1a1aa';

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-zinc-900 px-6 py-5 select-none">
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {variant === 'tee-boxy' && (
        <svg viewBox="0 0 240 180" className="relative h-36 w-auto drop-shadow-lg" aria-hidden="true">
          <path
            d="M72 30 L96 24 C105 34 135 34 144 24 L168 30 L206 58 L188 90 L168 78 L168 154 L72 154 L72 78 L52 90 L34 58 Z"
            fill={fillTone}
            stroke={strokeTone}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M96 24 C105 36 135 36 144 24"
            fill="none"
            stroke={strokeTone}
            strokeWidth="2"
          />
          <line x1="72" y1="144" x2="168" y2="144" stroke={strokeTone} strokeWidth="1" strokeDasharray="3 3" />
        </svg>
      )}

      {variant === 'runner-onyx' && (
        <svg viewBox="0 0 240 160" className="relative h-36 w-auto drop-shadow-lg" aria-hidden="true">
          <path
            d="M36 106 C42 82 62 66 84 62 L114 40 C124 52 138 56 154 50 L172 68 C194 76 208 90 210 108 L36 106 Z"
            fill={fillTone}
            stroke={strokeTone}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M32 106 L212 108 C214 120 204 128 188 128 L42 128 C30 128 28 118 32 106 Z"
            fill="#09090b"
            stroke={strokeTone}
            strokeWidth="2"
          />
          <path d="M92 66 L142 88 M104 58 L152 80" stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}

      {variant === 'cap-nylon' && (
        <svg viewBox="0 0 240 160" className="relative h-36 w-auto drop-shadow-lg" aria-hidden="true">
          <path
            d="M52 102 C52 62 82 40 120 40 C158 40 188 62 188 102 Z"
            fill={fillTone}
            stroke={strokeTone}
            strokeWidth="2"
          />
          <path
            d="M120 40 C112 64 112 84 116 102 M120 40 C132 64 134 84 132 102"
            fill="none"
            stroke={strokeTone}
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <path
            d="M50 102 C90 98 164 100 208 114 C180 124 120 120 50 102 Z"
            fill="#09090b"
            stroke={strokeTone}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="120" cy="38" r="3.5" fill="#f59e0b" />
        </svg>
      )}

      <span className="relative mt-2 font-mono text-[11px] tracking-wider text-zinc-400">
        FICHE STUDIO · {colorName || 'ÉDITION ARCHIVE'}
      </span>
    </div>
  );
}

export function ProductVisual({
  imageUrl,
  blueprint,
  alt,
  colorName,
  className = '',
}: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  if (imageUrl && !imgError) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgError(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  if (blueprint) {
    return <BlueprintArtwork variant={blueprint} colorName={colorName} />;
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-zinc-900 p-6 text-center">
      <Package className="h-7 w-7 text-zinc-500" aria-hidden="true" />
      <span className="text-xs font-medium text-zinc-400">{alt}</span>
    </div>
  );
}
