import React, { useId } from 'react';

interface BizvalLogoProps {
  /** 'sm' = 28px (sidebar header), 'md' = 36px (login header) */
  size?: 'sm' | 'md';
  /** Visual framing tone for dark vs light surfaces */
  surface?: 'dark' | 'light';
  className?: string;
}

/**
 * Custom geometric valuation mark for Bizval:
 * Crisp blue-to-indigo rounded square with rising valuation bars & precision trend chevron.
 * Drawn on a clean 32x32 grid so edges remain sharp at small sizes (28px-36px).
 */
export const BizvalLogo: React.FC<BizvalLogoProps> = ({
  size = 'md',
  surface = 'dark',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `bizval-bg-${uid}`;
  const accentGradId = `bizval-accent-${uid}`;

  const dimensionClass = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';
  const ringClass =
    surface === 'dark'
      ? 'ring-1 ring-white/20 shadow-sm shadow-blue-950/40'
      : 'ring-1 ring-indigo-900/10 shadow-xs';

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 rounded-lg overflow-hidden ${dimensionClass} ${ringClass} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id={bgGradId} x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="52%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#4338CA" />
          </linearGradient>
          <linearGradient id={accentGradId} x1="7" y1="23" x2="25" y2="8" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#FFFFFF" />
          </linearGradient>
        </defs>

        {/* Rounded square base */}
        <rect width="32" height="32" rx="7" fill={`url(#${bgGradId})`} />

        {/* Subtle geometric corner sheen for depth */}
        <path
          d="M0 7C0 3.134 3.134 0 7 0H25L0 17V7Z"
          fill="#FFFFFF"
          fillOpacity="0.09"
        />

        {/* Three geometric valuation pillars */}
        <rect x="7" y="18" width="4" height="7" rx="1.2" fill="#BFDBFE" fillOpacity="0.92" />
        <rect x="14" y="14" width="4" height="11" rx="1.2" fill="#E0F2FE" />
        <rect x="21" y="10" width="4" height="15" rx="1.2" fill="#FFFFFF" />

        {/* Ascending valuation vector + apex mark */}
        <path
          d="M8.5 14.5L15.5 9.5L23.5 6.5"
          stroke={`url(#${accentGradId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20.2 6.1L24 6.3L22.7 9.8"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};
