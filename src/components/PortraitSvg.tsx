import type { LifeStage, RaceId } from '../types/game';

interface PortraitProps {
  skinTone: string;
  hairColor: string;
  outfitColor: string;
  race: RaceId;
  stage?: LifeStage;
  threadColor?: string;
  size?: number;
  label?: string;
}

export function PortraitSvg({
  skinTone,
  hairColor,
  outfitColor,
  race,
  stage = 'adult',
  threadColor = '#d9a441',
  size = 56,
  label = 'Character portrait',
}: PortraitProps) {
  const hair = stage === 'elder' ? '#d4d0c8' : hairColor;
  const eyeY = stage === 'child' || stage === 'infant' ? 35 : 33;
  const beard = race === 'dwarf' && stage !== 'child' && stage !== 'infant';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
      className="shrink-0 rounded-md border border-[#d9a441]/30 bg-[#182236]"
    >
      <defs>
        <linearGradient id={`bg_${size}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e2a42" />
          <stop offset="100%" stopColor="#121a2b" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#bg_${size})`} />
      {/* Subtle luminous Thread behind head */}
      <path d="M12 6 Q 32 14, 52 8" stroke={threadColor} strokeOpacity="0.45" strokeWidth="1.5" fill="none" />
      <path d="M8 18 Q 32 28, 56 14" stroke={threadColor} strokeOpacity="0.25" strokeWidth="1" fill="none" />

      {/* Shoulders & cloak */}
      <path d="M10 64 C10 48, 54 48, 54 64 Z" fill={outfitColor} />
      <path d="M22 50 L32 60 L42 50" fill="#18202e" fillOpacity="0.45" />

      {/* Neck */}
      <rect x="27" y="42" width="10" height="8" fill={skinTone} />

      {/* Ears */}
      {race === 'elf' ? (
        <>
          <polygon points="14,32 20,28 20,37" fill={skinTone} />
          <polygon points="50,32 44,28 44,37" fill={skinTone} />
        </>
      ) : race === 'beastfolk' ? (
        <>
          <polygon points="18,22 22,8 28,18" fill={hair} />
          <polygon points="46,22 42,8 36,18" fill={hair} />
        </>
      ) : (
        <>
          <circle cx="19" cy="34" r="3.5" fill={skinTone} />
          <circle cx="45" cy="34" r="3.5" fill={skinTone} />
        </>
      )}

      {/* Back hair volume */}
      <path d="M16 29 C16 12, 48 12, 48 29 L48 42 C44 40, 42 36, 42 31 L22 31 C22 36, 20 40, 16 42 Z" fill={hair} />

      {/* Head */}
      <rect x="20" y="18" width="24" height="27" rx={stage === 'infant' ? 11 : 8} fill={skinTone} />

      {/* Front hair crown & swept bangs */}
      <path d="M18 27 C18 12, 46 12, 46 27 L44 25 C41 21, 35 20, 31 24 C27 21, 22 22, 18 27 Z" fill={hair} />
      <path d="M21 19 C26 15, 36 15, 42 19" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="2" fill="none" strokeLinecap="round" />
      {race === 'emberborn' && <circle cx="32" cy="20" r="2.2" fill="#f7a84f" />}

      {/* Dwarf beard */}
      {beard && <path d="M20 39 L44 39 L40 53 L32 56 L24 53 Z" fill={hair} />}

      {/* Eyes */}
      <rect x="25" y={eyeY} width="3.5" height="3.5" rx="1" fill="#1c1917" />
      <rect x="35.5" y={eyeY} width="3.5" height="3.5" rx="1" fill="#1c1917" />
      <rect x="26" y={eyeY + 0.5} width="1.2" height="1.2" fill="#fff8e6" />
      <rect x="36.5" y={eyeY + 0.5} width="1.2" height="1.2" fill="#fff8e6" />

      {/* Elder laugh lines */}
      {stage === 'elder' && (
        <>
          <line x1="22" y1="35" x2="24" y2="36" stroke="#857463" strokeWidth="1" />
          <line x1="40" y1="36" x2="42" y2="35" stroke="#857463" strokeWidth="1" />
        </>
      )}

      {/* Mouth */}
      {!beard && <path d="M29 40 Q32 42 35 40" stroke="#6e4b3a" strokeWidth="1.5" fill="none" strokeLinecap="round" />}
    </svg>
  );
}
