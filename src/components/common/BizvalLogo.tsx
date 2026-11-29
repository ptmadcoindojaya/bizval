import React, { useId } from 'react';

interface BizvalLogoProps {
  /** 'sm' = 28px (sidebar header), 'md' = 36px (login header) */
  size?: 'sm' | 'md';
  /** Visual framing tone for dark vs light surfaces */
  surface?: 'dark' | 'light';
  className?: string;
}

/**
 * Custom geometric "441" mark for Bizval:
 * Crisp blue-to-indigo rounded square with vector-drawn 441 numerals
 * so edges stay razor-sharp across all browsers and small sizes (16px-36px).
 */
export const BizvalLogo: React.FC<BizvalLogoProps> = ({
  size = 'md',
  surface = 'dark',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `bizval-bg-${uid}`;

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
        </defs>

        {/* Rounded square base */}
        <rect width="32" height="32" rx="7" fill={`url(#${bgGradId})`} />

        {/* Subtle geometric sheen for depth */}
        <path
          d="M0 7C0 3.134 3.134 0 7 0H25L0 17V7Z"
          fill="#FFFFFF"
          fillOpacity="0.09"
        />

        {/* Crisp geometric vector numerals: 4 4 1 */}
        {/* Digit 4 (first) */}
        <path
          d="M9.0 9.8L4.4 17.8H10.4M9.0 9.8V22.2"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Digit 4 (second) */}
        <path
          d="M18.2 9.8L13.6 17.8H19.6M18.2 9.8V22.2"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Digit 1 */}
        <path
          d="M23.2 12.0L25.4 9.8V22.2M23.4 22.2H27.4"
          stroke="#E0F2FE"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};
