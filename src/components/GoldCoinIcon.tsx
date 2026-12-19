import React from 'react';

interface GoldCoinIconProps {
  size?: number;
  className?: string;
}

export const GoldCoinIcon: React.FC<GoldCoinIconProps> = ({
  size = 28,
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)] ${className}`}
      aria-label="Thỏi vàng Boom"
    >
      <defs>
        <linearGradient id={`top-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="35%" stopColor="#fde047" />
          <stop offset="75%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id={`front-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id={`side-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id={`shine-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>

      {/* Bottom Shadow Base */}
      <polygon
        points="6,47 54,53 60,42 14,37"
        fill="rgba(15,23,42,0.45)"
      />

      {/* Right Angled Ingot Side */}
      <polygon
        points="47,20 59,36 53,49 41,33"
        fill={`url(#side-${uid})`}
        stroke="#78350f"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Front Trapezoid Bevel Face */}
      <polygon
        points="5,42 12,26 47,20 53,49"
        fill={`url(#front-${uid})`}
        stroke="#92400e"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Top Gleaming Gold Bullion Face */}
      <polygon
        points="12,26 24,13 55,18 47,33"
        fill={`url(#top-${uid})`}
        stroke="#fef08a"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      {/* Front Lip Highlight */}
      <polygon
        points="5,42 47,33 53,49 5,42"
        fill="#d97706"
        opacity="0.72"
      />
      <polygon
        points="5,42 12,26 47,33 53,49"
        fill="none"
        stroke="#fde047"
        strokeWidth="1"
        opacity="0.75"
      />

      {/* Specular Light Glint Streak Across Ingot Top */}
      <polygon
        points="22,15 31,16.5 23,29 14,27"
        fill={`url(#shine-${uid})`}
        opacity="0.7"
      />

      {/* Engraved Ingot Stamp */}
      <text
        x="33"
        y="26"
        textAnchor="middle"
        transform="rotate(8 33 24)"
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        fontWeight="800"
        fontSize="8.5"
        fill="#92400e"
      >
        GOLD
      </text>

      {/* Corner Sparkle Star */}
      <path
        d="M52 12 L53.4 16.2 L57.6 17.6 L53.4 19 L52 23.2 L50.6 19 L46.4 17.6 L50.6 16.2 Z"
        fill="#fef9c3"
      />
    </svg>
  );
};
