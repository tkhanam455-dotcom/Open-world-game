import React, { useId } from 'react';

interface StreetverseMarkProps {
  className?: string;
}

export const StreetverseMark: React.FC<StreetverseMarkProps> = ({ className = 'h-10 w-10' }) => {
  const uid = useId();
  const frameId = `${uid}-frame`;
  const goldId = `${uid}-gold`;

  return (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={frameId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="50%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#10b981" />
      </linearGradient>
      <linearGradient id={goldId} x1="16" y1="12" x2="50" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef3c7" />
        <stop offset="55%" stopColor="#fbbf24" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
    </defs>
    {/* Angled shield badge */}
    <polygon
      points="14,6 58,6 50,58 6,58"
      fill="#0b1016"
      stroke={`url(#${frameId})`}
      strokeWidth="2.8"
      strokeLinejoin="miter"
    />
    {/* Upper geometric S-bar (street) */}
    <path d="M20 17H47L45 24H25L23.5 29H43L40 47H17L19 40H34.5L35.8 35H16.5L20 17Z" fill="#f8fafc" />
    {/* Converging emerald/amber lane slash forming V horizon accent */}
    <path d="M48.5 17H53.5L46 47H41L48.5 17Z" fill={`url(#${goldId})`} />
    <path d="M12.5 51H36.5L35.5 54H11.5L12.5 51Z" fill="#10b981" />
    <path d="M40 51H46.5L45.5 54H39L40 51Z" fill="#fbbf24" />
  </svg>
  );
};

interface StreetverseWordmarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<StreetverseWordmarkProps['size']>, string> = {
  xs: 'text-xs tracking-[0.06em]',
  sm: 'text-sm tracking-[0.05em]',
  md: 'text-base sm:text-lg tracking-[0.04em]',
  lg: 'text-3xl sm:text-4xl tracking-[0.03em]',
  xl: 'text-4xl sm:text-6xl tracking-[0.03em]',
};

export const StreetverseWordmark: React.FC<StreetverseWordmarkProps> = ({
  size = 'md',
  className = '',
}) => (
  <span
    className={`font-display inline-flex items-baseline font-black italic uppercase leading-none select-none ${SIZE_CLASSES[size]} ${className}`}
  >
    <span className="bg-gradient-to-b from-white via-stone-100 to-stone-300 bg-clip-text pr-[1px] text-transparent drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
      STREET
    </span>
    <span className="bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 bg-clip-text pr-1 text-transparent drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
      VERSE
    </span>
  </span>
);
