import React, { useEffect } from 'react';

interface TitleOverlayProps {
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onStart }) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onStart]);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-end items-start p-6 sm:p-10 gap-5">
      {/* Lower-left calm negative-space lockup */}
      <div className="max-w-md pointer-events-auto rounded-3xl px-7 py-6 bg-[rgba(250,246,238,0.94)] border border-[#d6cbb9] shadow-[0_14px_38px_rgba(74,64,53,0.16)]">
        {/* Bespoke inline SVG title emblem */}
        <svg
          viewBox="0 0 360 96"
          className="w-full max-w-[320px] h-auto mb-3"
          role="img"
          aria-label="Naptime Sweep"
        >
          {/* Soft sleeping crescent & folded diaper crest */}
          <g transform="translate(8, 12)">
            <circle cx="34" cy="34" r="30" fill="#e9e2d4" stroke="#8ea894" strokeWidth="2.5" />
            <path
              d="M38 15c-9 3-14 13-11 23 3 9 12 15 22 13-7 6-18 6-26-1-9-8-10-22-1-31 4-4 10-5 16-4z"
              fill="#8ea894"
            />
            {/* Tiny folded diaper silhouette */}
            <path
              d="M27 38c0-6 5-9 12-9s12 3 12 9c0 5-4 8-12 8s-12-3-12-8z"
              fill="#faf6ee"
              stroke="#5c5349"
              strokeWidth="2"
            />
            <path d="M31 36h16" stroke="#b7c7d4" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="48" cy="21" r="2.2" fill="#e2b4a2" />
            <circle cx="54" cy="28" r="1.5" fill="#e2b4a2" />
          </g>

          <text
            x="88"
            y="45"
            fill="#3d3832"
            fontFamily="'Fredoka', sans-serif"
            fontWeight="600"
            fontSize="32"
            letterSpacing="-0.5"
          >
            Naptime
          </text>
          <text
            x="89"
            y="78"
            fill="#68846f"
            fontFamily="'Fredoka', sans-serif"
            fontWeight="600"
            fontSize="31"
            letterSpacing="-0.3"
          >
            Sweep
          </text>
        </svg>

        <p className="text-[14px] leading-relaxed text-[#62594f] mb-5">
          Gather every folded diaper into the kitchen bin before baby wakes up.
          Keep footsteps soft near the crib.
        </p>

        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-2xl bg-[#6f8f76] hover:bg-[#5e7d65] active:translate-y-[1px] text-[#fcfaf5] font-display font-semibold text-lg tracking-wide shadow-[0_6px_18px_rgba(94,125,101,0.28)] transition-colors cursor-pointer"
        >
          Start Sweeping
          <span className="text-xs font-sans font-semibold opacity-85 px-2 py-0.5 rounded-md bg-[rgba(255,255,255,0.18)]">
            Enter
          </span>
        </button>
      </div>

      {/* Single flat borderless control hint line */}
      <div className="w-full text-center">
        <p className="inline-block px-4 py-1.5 rounded-full bg-[rgba(250,246,238,0.84)] text-xs sm:text-[13px] font-medium text-[#5c5349] tracking-wide shadow-sm">
          WASD / Stick Move · Shift Tiptoe · Space Kick · E Grab Bin / Cart · Q Soothe · Esc Pause
        </p>
      </div>
    </div>
  );
};
