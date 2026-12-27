import React from 'react';

interface BrandLogoProps {
  /** Height of the logo mark in pixels (width scales proportionally at 64:50). */
  size?: number;
  className?: string;
  decorative?: boolean;
}

/**
 * Beatsketch emblem: an airy sketchbook page with a row of 4 step squares
 * (2 filled in Bubblegum Pink) and a Cool Sky waveform underline — driven 100% by CSS theme tokens.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 26,
  className = '',
  decorative = true,
}) => {
  const width = Math.round((size * 64) / 50);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 50"
      width={width}
      height={size}
      className={`brand-logo-svg ${className}`.trim()}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Beatsketch logo'}
    >
      {/* Subtle page edge / backing */}
      <rect x="11" y="6" width="46" height="40" rx="5" fill="var(--brand-paper-edge)" opacity="0.72" />

      {/* Main notebook page */}
      <rect x="8" y="3" width="46" height="40" rx="5" fill="var(--brand-paper)" stroke="var(--brand-step-stroke)" strokeWidth="1.4" />

      {/* Spiral / binding ticks on left edge */}
      <rect x="5" y="10" width="6" height="3.2" rx="1.6" fill="var(--brand-step-stroke)" />
      <rect x="5" y="21.4" width="6" height="3.2" rx="1.6" fill="var(--brand-step-stroke)" />
      <rect x="5" y="32.8" width="6" height="3.2" rx="1.6" fill="var(--brand-step-stroke)" />

      {/* Faint ruled notebook lines */}
      <line x1="16" y1="11.5" x2="47" y2="11.5" stroke="var(--brand-rule)" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="16" y1="30.5" x2="47" y2="30.5" stroke="var(--brand-rule)" strokeWidth="1.4" strokeLinecap="round" />

      {/* 4 step squares: 2 filled terracotta, 2 outlined */}
      <rect x="16" y="16.5" width="7" height="7" rx="1.6" fill="var(--brand-step-fill)" />
      <rect
        x="25.3"
        y="16.5"
        width="7"
        height="7"
        rx="1.6"
        fill="var(--brand-step-empty)"
        fillOpacity="0.28"
        stroke="var(--brand-step-stroke)"
        strokeWidth="1.2"
      />
      <rect x="34.6" y="16.5" width="7" height="7" rx="1.6" fill="var(--brand-step-fill)" />
      <rect
        x="43.9"
        y="16.5"
        width="7"
        height="7"
        rx="1.6"
        fill="var(--brand-step-empty)"
        fillOpacity="0.28"
        stroke="var(--brand-step-stroke)"
        strokeWidth="1.2"
      />

      {/* Pencil-line waveform underline */}
      <path
        d="M16 36.2 C20 36.2 21.5 32.8 24 32.8 C26.5 32.8 27.5 38.8 30 38.8 C32.5 38.8 34 32.2 36.5 32.2 C39 32.2 40.5 37.6 43 37.6 C45.2 37.6 46 35.8 49 35.8"
        fill="none"
        stroke="var(--brand-wave)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
