import React from 'react';

interface BrandLogoProps {
  tone?: 'dark' | 'light';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ tone = 'dark' }) => {
  const textColor = tone === 'light' ? 'text-white' : 'text-[#102A43]';
  const markBg = tone === 'light' ? '#2563EB' : '#102A43';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="6" fill={markBg} />
        <path
          d="M7 9.5H17.5M7 14H15M7 18.5H17.5"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M19.5 9.5L21.5 18.5L17.5 14"
          stroke="#93C5FD"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`font-display text-[17px] font-bold tracking-tight ${textColor}`}>
        EXAM ARENA
      </span>
    </span>
  );
};
