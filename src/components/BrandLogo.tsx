import React from 'react';

interface BrandLogoProps {
  onClick?: () => void;
  hideWordmarkOnSmall?: boolean;
  tone?: 'dark' | 'light';
  showTagline?: boolean;
}

export const SONARA_LOGO_SRC =
  '/assets/aistudio/S_letter_logo_with_sound_wave_flow_72c371f8.jpg';

export const SonaraMark: React.FC<{
  size?: number;
  className?: string;
}> = ({ size = 34, className = '' }) => {
  return (
    <img
      src={SONARA_LOGO_SRC}
      alt="Cadenza logo"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`rounded-xl object-cover border border-[#D946EF]/35 bg-[#01003A] shrink-0 select-none ${className}`}
      draggable={false}
    />
  );
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  onClick,
  hideWordmarkOnSmall = false,
  tone = 'dark',
  showTagline = false,
}) => {
  const wordmarkClass =
    tone === 'light' ? 'text-[#080713]' : 'text-[#F8F9FF]';

  const content = (
    <>
      <span className="flex items-center justify-center group-hover:scale-105 transition-transform shrink-0 drop-shadow-[0_4px_14px_rgba(138,43,226,0.42)]">
        <SonaraMark size={36} />
      </span>
      <div className={`${hideWordmarkOnSmall ? 'hidden sm:flex' : 'flex'} flex-col leading-none`}>
        <span
          className={`font-display text-base sm:text-[18px] font-bold tracking-[0.14em] uppercase whitespace-nowrap ${wordmarkClass}`}
        >
          Cadenza
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] font-medium tracking-wide text-[#A9A5C7] whitespace-nowrap">
            Your sound. Your world.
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
      aria-label="Cadenza Home"
    >
      {content}
    </button>
  );
};
