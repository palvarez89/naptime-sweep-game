import React from 'react';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
}

const DiaperSvgIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      d="M5 10.5C5 7.5 8 6 12 6s7 1.5 7 4.5c0 4-2.5 7-7 7s-7-3-7-7z"
      fill="#faf6ee"
      stroke="#4b443c"
      strokeWidth="1.6"
    />
    <path d="M7 10.2h10" stroke="#8ea894" strokeWidth="2" strokeLinecap="round" />
    <rect x="3.5" y="9.5" width="2.5" height="2.4" rx="0.8" fill="#b7c7d4" stroke="#4b443c" strokeWidth="1" />
    <rect x="18" y="9.5" width="2.5" height="2.4" rx="0.8" fill="#b7c7d4" stroke="#4b443c" strokeWidth="1" />
  </svg>
);

const BabySleepIcon: React.FC<{ wakeMeter: number }> = ({ wakeMeter }) => {
  const stirring = wakeMeter >= 45 && wakeMeter < 78;
  const critical = wakeMeter >= 78;
  const ringColor = critical ? '#d97a63' : stirring ? '#d9a86c' : '#8ea894';

  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#f7e4d4" stroke={ringColor} strokeWidth="2" />
      {critical ? (
        <>
          <circle cx="9" cy="11" r="1.2" fill="#4b443c" />
          <circle cx="15" cy="11" r="1.2" fill="#4b443c" />
          <ellipse cx="12" cy="15.5" rx="2.2" ry="1.6" fill="#d97a63" />
        </>
      ) : stirring ? (
        <>
          <path d="M7.5 11.2c.8-.8 2.2-.8 3 0" fill="none" stroke="#4b443c" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M13.5 11.2c.8-.8 2.2-.8 3 0" fill="none" stroke="#4b443c" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M10.5 15.2c1 .5 2 .5 3 0" fill="none" stroke="#4b443c" strokeWidth="1.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M7.5 11.5c.8.8 2.2.8 3 0" fill="none" stroke="#4b443c" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M13.5 11.5c.8.8 2.2.8 3 0" fill="none" stroke="#4b443c" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M10.5 15c1 .6 2 .6 3 0" fill="none" stroke="#4b443c" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onToggleMute,
  onPause,
  onRestart,
}) => {
  const timerUrgent = hud.timeRemaining <= 10;
  const wakeColor =
    hud.wakeMeter >= 75
      ? '#d4745c'
      : hud.wakeMeter >= 45
        ? '#d8a566'
        : '#7fa186';

  let contextHint = '';
  if (hud.carryingMiniBin) {
    contextHint = `Carrying Bathroom Bin (${hud.miniBinStored}) — Take to Kitchen Bin`;
  } else if (hud.nearMiniBin && hud.miniBinStored > 0) {
    contextHint = `Press E to pick up entire Mini-Bin (${hud.miniBinStored}/${hud.miniBinCapacity})`;
  } else if (hud.carriedDiapers >= hud.carryCapacity) {
    contextHint = hud.kickUnlocked
      ? 'Arms full — Take to Bin (or walk / Space to kick!)'
      : 'Arms full — Take to Kitchen Bin';
  } else if (hud.isTiptoeing) {
    contextHint = 'Tiptoeing silently';
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Compact Status Cluster */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Nap Shift & Timer */}
          <div className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-[rgba(250,246,238,0.92)] border border-[#dcd2c3] shadow-sm">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                Nap #{hud.napLevel}
              </div>
              <div
                data-testid="hud-timer"
                className={`font-display font-semibold text-2xl leading-none tabular-nums ${
                  timerUrgent ? 'text-[#c96249]' : 'text-[#3d3832]'
                }`}
              >
                {hud.timeRemaining}s
              </div>
            </div>

            <div className="w-px h-8 bg-[#dfd6c7]" />

            {/* Baby Wake / Noise Meter */}
            <div className="min-w-[104px]">
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                  <BabySleepIcon wakeMeter={hud.wakeMeter} />
                  Baby Stir
                </span>
                <span
                  data-testid="hud-wake"
                  className="text-xs font-bold tabular-nums text-[#4f473f]"
                >
                  {hud.wakeMeter}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#e4dcd0] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-100"
                  style={{
                    width: `${Math.min(100, Math.max(2, hud.wakeMeter))}%`,
                    backgroundColor: wakeColor,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Diaper Carry & Remaining Counter */}
          <div className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-[rgba(250,246,238,0.92)] border border-[#dcd2c3] shadow-sm">
            <DiaperSvgIcon />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                Left
              </div>
              <div
                data-testid="hud-left"
                className="font-display font-semibold text-xl leading-none tabular-nums text-[#3d3832]"
              >
                {hud.totalDiapersLeft}
              </div>
            </div>

            <div className="w-px h-7 bg-[#dfd6c7]" />

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                Arms
              </div>
              <div
                data-testid="hud-arms"
                className="font-display font-semibold text-xl leading-none tabular-nums text-[#55745c]"
              >
                {hud.carriedDiapers}/{hud.carryCapacity}
              </div>
            </div>

            {hud.miniBinPurchased && (
              <>
                <div className="w-px h-7 bg-[#dfd6c7]" />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                    Bath Bin
                  </div>
                  <div
                    data-testid="hud-minibin"
                    className="font-display font-semibold text-xl leading-none tabular-nums text-[#5e7b91]"
                  >
                    {hud.miniBinStored}/{hud.miniBinCapacity}
                  </div>
                </div>
              </>
            )}

            <div className="w-px h-7 bg-[#dfd6c7]" />

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                Stars
              </div>
              <div
                data-testid="hud-stars"
                className="font-display font-semibold text-xl leading-none tabular-nums text-[#b97e38]"
              >
                ★ {hud.stars}
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right Compact Utility Buttons */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            title="Mute (M)"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-10 h-10 rounded-xl bg-[rgba(250,246,238,0.92)] hover:bg-[#f2ece0] border border-[#dcd2c3] flex items-center justify-center text-[#4c453d] shadow-sm cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              {hud.muted ? (
                <>
                  <line x1="22" y1="9" x2="16" y2="15" />
                  <line x1="16" y1="9" x2="22" y2="15" />
                </>
              ) : (
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              )}
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart nap (R)"
            title="Restart (R)"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-10 h-10 rounded-xl bg-[rgba(250,246,238,0.92)] hover:bg-[#f2ece0] border border-[#dcd2c3] flex items-center justify-center text-[#4c453d] shadow-sm cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game (P)"
            title="Pause (P / Esc)"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-10 h-10 rounded-xl bg-[rgba(250,246,238,0.92)] hover:bg-[#f2ece0] border border-[#dcd2c3] flex items-center justify-center text-[#4c453d] shadow-sm cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1.2" />
              <rect x="14" y="5" width="4" height="14" rx="1.2" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom Contextual Prompt (non-blocking, unobtrusive) */}
      <div className="flex justify-center">
        {contextHint ? (
          <div className="px-4 py-1.5 rounded-full bg-[rgba(250,246,238,0.92)] border border-[#dcd2c3] text-xs sm:text-sm font-semibold text-[#4c453d] shadow-sm">
            {contextHint}
          </div>
        ) : (
          <div className="px-3.5 py-1 rounded-full bg-[rgba(250,246,238,0.75)] text-[11px] font-medium text-[#6f665b]">
            Kitchen Bin (Right) · Hold Shift to Tiptoe{hud.kickUnlocked ? ' · Space to Kick' : ''}
          </div>
        )}
      </div>
    </div>
  );
};
