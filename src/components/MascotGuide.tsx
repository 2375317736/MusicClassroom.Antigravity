import React from 'react';

interface MascotGuideProps {
  x: number;
  y: number;
  beatProgress: number;
  isError: boolean;
}

/**
 * Minimalist Gemini four-pointed star visual metronome.
 * Hovers cleanly above the staff and ripples on every beat landing with zero text bubbles.
 */
export const MascotGuide: React.FC<MascotGuideProps> = ({
  x,
  y,
  beatProgress,
  isError,
}) => {
  const frac = beatProgress - Math.floor(beatProgress);
  const hopHeight = 36;
  const arcOffsetY = -Math.pow(Math.sin(Math.PI * frac), 0.78) * hopHeight;
  const isLanding = frac < 0.15 || frac > 0.87;

  return (
    <div
      className="mascot-layer"
      style={{
        left: `${x}px`,
        top: `${y}px`,
      }}
      data-testid="mascot-guide"
    >
      <div
        className="mascot-wrap"
        style={{
          transform: `translate(-50%, calc(-100% + ${arcOffsetY.toFixed(1)}px))`,
        }}
      >
        <svg
          viewBox="0 0 64 64"
          className={`gemini-star-svg ${isLanding ? 'landing' : ''}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="geminiGrad" x1="12%" y1="10%" x2="88%" y2="90%">
              <stop offset="0%" stopColor={isError ? '#b91c1c' : '#1b6b63'} />
              <stop offset="55%" stopColor={isError ? '#dc2626' : '#8d6528'} />
              <stop offset="100%" stopColor={isError ? '#f87171' : '#d4a64a'} />
            </linearGradient>
          </defs>
          {/* Iconic Gemini 4-pointed star */}
          <path
            d="M32 4 C34.5 21 43 29.5 60 32 C43 34.5 34.5 43 32 60 C29.5 43 21 34.5 4 32 C21 29.5 29.5 21 32 4 Z"
            fill="url(#geminiGrad)"
          />
          <circle cx="32" cy="32" r="3.2" fill="#fff9ea" opacity="0.85" />
        </svg>
      </div>

      {/* Luminous ink-gold beat ripple right on the staff ceiling at each beat landing */}
      <div className={`gemini-beat-ripple ${isLanding ? 'pulse' : ''}`} />
    </div>
  );
};
