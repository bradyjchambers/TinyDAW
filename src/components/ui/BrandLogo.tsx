import React from 'react';

interface BrandLogoProps {
  /** Height of the logo mark in pixels (width scales proportionally at 64:50). */
  size?: number;
  className?: string;
  decorative?: boolean;
}

/**
 * Minimalist TinyDAW café-plate still-life emblem:
 * plain porcelain plate, folded golden crêpe, physical cigarette leaned on the rim,
 * and a single velvet-smoke curl — driven 100% by CSS theme tokens.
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
      aria-label={decorative ? undefined : 'TinyDAW logo'}
    >
      {/* Subtle tabletop shadow beneath plate */}
      <ellipse cx="36.5" cy="39.8" rx="22" ry="8.8" fill="var(--bg)" opacity="0.48" />

      {/* Plain round white porcelain café plate */}
      <ellipse cx="35.5" cy="36.8" rx="22.5" ry="9.6" fill="var(--brand-plate-edge)" />
      <ellipse cx="35.5" cy="35.1" rx="22.5" ry="9.3" fill="var(--brand-plate)" />
      <ellipse cx="35.5" cy="34.9" rx="15.2" ry="6.0" fill="var(--brand-plate-shade)" opacity="0.52" />

      {/* Soft shadow beneath folded crêpe */}
      <path d="M27.8 38.6 L50.6 35.1 L48.2 38.6 Z" fill="var(--brand-plate-edge)" opacity="0.4" />

      {/* Folded golden triangular crêpe seated on the plate */}
      <path
        d="M28.4 37.8 C27.4 37.7 27.2 36.2 28.6 35.0 L47.8 31.3 C49.6 31.0 50.4 32.9 49.0 34.3 C45.0 37.1 34.6 38.5 28.4 37.8 Z"
        fill="var(--brand-crepe-toast)"
      />
      <path
        d="M28.6 35.8 C27.6 35.2 27.8 33.6 29.0 32.0 L36.8 21.4 C37.8 20.0 39.6 20.1 40.8 21.2 L49.6 29.4 C50.7 30.4 50.3 31.9 48.8 32.5 C43.4 34.7 34.4 36.6 28.6 35.8 Z"
        fill="var(--brand-crepe)"
        stroke="var(--brand-crepe-toast)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M30.8 34.1 C35.8 33.6 42.6 32.0 47.6 30.2"
        fill="none"
        stroke="var(--brand-crepe-toast)"
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity="0.7"
      />
      <circle cx="38.5" cy="26.7" r="0.9" fill="var(--brand-crepe-toast)" opacity="0.55" />
      <circle cx="42.6" cy="28.9" r="0.75" fill="var(--brand-crepe-toast)" opacity="0.45" />

      {/* Subtle cast shadow on plate under the cigarette */}
      <path
        d="M17.2 39.2 L26.0 33.4"
        stroke="var(--brand-plate-edge)"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.42"
      />

      {/* Physical cigarette leaned casually against the plate's outer left rim */}
      <g transform="translate(16.8 36.2) rotate(-40)">
        <rect x="-11.5" y="-2.1" width="7.6" height="4.2" rx="1.6" fill="var(--brand-cig-filter)" />
        <rect x="-4.4" y="-2.1" width="14.2" height="4.2" rx="0.6" fill="var(--brand-cig-paper)" />
        <rect x="-4.5" y="-2.1" width="0.9" height="4.2" fill="var(--brand-plate-edge)" opacity="0.55" />
        <rect x="9.0" y="-2.1" width="2.5" height="4.2" rx="1.1" fill="var(--brand-ember)" />
      </g>

      {/* Single minimalist curl of velvet smoke rising from the ember */}
      <path
        d="M25.0 27.6 C26.8 23.0 21.2 20.2 22.4 14.8 C23.3 10.8 27.0 8.8 25.2 3.8 C26.9 8.0 25.6 11.4 24.6 14.8 C23.5 18.8 28.6 22.2 25.0 27.6 Z"
        fill="var(--brand-smoke)"
        opacity="0.92"
      />
      <path
        d="M23.7 18.4 C21.4 15.0 22.2 11.6 23.8 9.4"
        fill="none"
        stroke="var(--brand-smoke)"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
};
