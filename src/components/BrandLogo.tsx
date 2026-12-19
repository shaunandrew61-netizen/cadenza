import React from 'react';
import { BRAND_NAME, BRAND_TAGLINE, BRAND_WORDMARK } from '../constants/brand';

interface BrandLogoProps {
  onClick?: () => void;
  hideWordmarkOnSmall?: boolean;
  tone?: 'dark' | 'light';
  showTagline?: boolean;
}

export const VeloTuneMark: React.FC<{
  size?: number;
  className?: string;
}> = ({ size = 34, className = '' }) => {
  const gradientId = React.useId();
  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl bg-[#100D20] border border-white/12 shrink-0 select-none overflow-hidden ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.72)}
        height={Math.round(size * 0.72)}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={gradientId} x1="4" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8A2BE2" />
            <stop offset="100%" stopColor="#D946EF" />
          </linearGradient>
        </defs>
        <path
          d="M5.2 9.5L11.4 22.8C11.9 23.8 13.3 23.8 13.8 22.8L19.1 11.2"
          stroke={`url(#${gradientId})`}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="21.8" y="13.5" width="2.4" height="9" rx="1.2" fill="#D946EF" />
        <rect x="25.6" y="9.5" width="2.4" height="13" rx="1.2" fill="#F8F9FF" fillOpacity="0.92" />
      </svg>
    </span>
  );
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  onClick,
  hideWordmarkOnSmall = false,
  tone = 'dark',
  showTagline = false,
}) => {
  const wordmarkClass = tone === 'light' ? 'text-[#080713]' : 'text-[#F8F9FF]';

  const content = (
    <>
      <span className="flex items-center justify-center transition-transform duration-150 group-hover:scale-[1.03] shrink-0">
        <VeloTuneMark size={36} />
      </span>
      <div className={`${hideWordmarkOnSmall ? 'hidden sm:flex' : 'flex'} flex-col leading-none`}>
        <span
          className={`font-display text-[15px] sm:text-[17px] font-bold tracking-[0.14em] uppercase whitespace-nowrap ${wordmarkClass}`}
        >
          {BRAND_WORDMARK}
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] font-medium tracking-wide text-[#A9A5C7] whitespace-nowrap">
            {BRAND_TAGLINE}
          </span>
        )}
      </div>
    </>
  );

  if (!onClick) {
    return <div className="inline-flex items-center gap-2.5 shrink-0">{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2.5 text-left shrink-0 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D946EF] rounded-xl"
      aria-label={`${BRAND_NAME} Home`}
    >
      {content}
    </button>
  );
};
