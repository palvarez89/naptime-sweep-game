import React, { useRef, useState } from 'react';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  touchActivated: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onPacifierSoothe: () => void;
  onVirtualMove: (x: number, z: number, tiptoe: boolean) => void;
  onTouchAction: () => void;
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

const PacifierSvgIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <circle cx="12" cy="15" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <rect x="7.5" y="9.5" width="9" height="4" rx="2" fill="#e7efe9" stroke="currentColor" strokeWidth="1.6" />
    <path d="M9.5 9.5V7a2.5 2.5 0 0 1 5 0v2.5" fill="#f7e4d4" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

const BabySleepIcon: React.FC<{ wakeMeter: number; hushActive: boolean }> = ({
  wakeMeter,
  hushActive,
}) => {
  const stirring = wakeMeter >= 45 && wakeMeter < 78;
  const critical = wakeMeter >= 78;
  const ringColor = hushActive
    ? '#6f9c7b'
    : critical
      ? '#d97a63'
      : stirring
        ? '#d9a86c'
        : '#8ea894';

  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#f7e4d4" stroke={ringColor} strokeWidth="2" />
      {critical && !hushActive ? (
        <>
          <circle cx="9" cy="11" r="1.2" fill="#4b443c" />
          <circle cx="15" cy="11" r="1.2" fill="#4b443c" />
          <ellipse cx="12" cy="15.5" rx="2.2" ry="1.6" fill="#d97a63" />
        </>
      ) : stirring && !hushActive ? (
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
  touchActivated,
  onToggleMute,
  onPause,
  onRestart,
  onPacifierSoothe,
  onVirtualMove,
  onTouchAction,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number; tiptoe: boolean }>({
    x: 0,
    y: 0,
    tiptoe: false,
  });

  const maxRadius = 38;

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    const norm = Math.min(1, dist / maxRadius);
    const deadzone = 0.14;
    if (norm < deadzone) {
      setKnobOffset({ x: dx, y: dy, tiptoe: true });
      onVirtualMove(0, 0, false);
      return;
    }
    const tiptoe = norm <= 0.56;
    const nx = dx / maxRadius;
    const nz = dy / maxRadius;
    setKnobOffset({ x: dx, y: dy, tiptoe });
    onVirtualMove(nx, nz, tiptoe);
  };

  const resetJoystick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0, tiptoe: false });
    onVirtualMove(0, 0, false);
  };

  const hushActive = hud.hushRemaining > 0;
  const timerUrgent = hud.timeRemaining <= 10;
  const wakeColor = hushActive
    ? '#6f9c7b'
    : hud.wakeMeter >= 75
      ? '#d4745c'
      : hud.wakeMeter >= 45
        ? '#d8a566'
        : '#7fa186';

  let contextHint = '';
  if (hud.blockedBlowoutHint) {
    contextHint = 'Heavy blowout diaper needs 2 free arm slots!';
  } else if (hud.pushingCart) {
    contextHint = `Pushing Cart (${hud.rollingCartStored}/${hud.rollingCartCapacity}) — Park (E) to load nappies, or Kitchen Bin to Empty`;
  } else if (hud.carryingMiniBin) {
    contextHint = `Carrying Mini-Bin (${hud.miniBinStored}/${hud.miniBinCapacity}) — Drop (E) to load nappies, or Kitchen Bin to Empty`;
  } else if (hud.nearRollingCart) {
    contextHint = `Parked Cart (${hud.rollingCartStored}/${hud.rollingCartCapacity}) — Bring nappies here · E to Roll`;
  } else if (hud.nearMiniBin) {
    contextHint = `Mini-Bin (${hud.miniBinStored}/${hud.miniBinCapacity}) — Bring nappies here · E to Grab`;
  } else if (hushActive) {
    contextHint = `Pacifier Hush Active (${hud.hushRemaining.toFixed(1)}s)`;
  } else if (hud.throwUnlocked && hud.nextThrowIsBlowout && hud.carriedDiapers > 0) {
    contextHint = 'Heavy Blowout on top — DO NOT THROW! Walk to Bin';
  } else if (hud.carryingBlowout && hud.carriedDiapers > 0) {
    contextHint = 'Heavy Blowout in arms — Carry carefully to Bin';
  } else if (hud.carriedDiapers >= hud.carryCapacity) {
    if (hud.throwUnlocked && hud.kickUnlocked) {
      contextHint = 'Arms full — Take to Bin (F Throw or Space Kick)';
    } else if (hud.throwUnlocked) {
      contextHint = 'Arms full — Take to Bin (or Space / F to Throw)';
    } else if (hud.kickUnlocked) {
      contextHint = 'Arms full — Take to Bin (or walk / Space to kick!)';
    } else {
      contextHint = 'Arms full — Take to Kitchen Bin';
    }
  } else if (hud.isTiptoeing) {
    contextHint = 'Tiptoeing silently (safe over creaking boards)';
  }

  // Single smart phone action button state
  let actionLabel = 'Action';
  let actionSubLabel = 'Grab / Act';
  let actionEnabled = false;
  let actionColorClass = 'bg-[#d8d0c2] text-[#786e62] border-[#c4baa9]';

  if (hud.pushingCart) {
    actionLabel = 'Park';
    actionEnabled = true;
    actionColorClass = 'bg-[#5e7b91] active:bg-[#4c677b] text-[#fcfaf5] border-[#4b6478]';
  } else if (hud.carryingMiniBin) {
    actionLabel = 'Drop Bin';
    actionEnabled = true;
    actionColorClass = 'bg-[#5e7b91] active:bg-[#4c677b] text-[#fcfaf5] border-[#4b6478]';
  } else if (hud.nearRollingCart) {
    actionLabel = 'Roll Cart';
    actionEnabled = true;
    actionColorClass = 'bg-[#6f8f76] active:bg-[#5c7a62] text-[#fcfaf5] border-[#57755d]';
  } else if (hud.nearMiniBin) {
    actionLabel = 'Grab Bin';
    actionEnabled = true;
    actionColorClass = 'bg-[#5e7b91] active:bg-[#4c677b] text-[#fcfaf5] border-[#4b6478]';
  } else if (hud.throwUnlocked && hud.carriedDiapers > 0 && !hud.carryingMiniBin) {
    if (hud.nextThrowIsBlowout) {
      actionLabel = "Don't Throw";
      actionSubLabel = 'Carry to Bin';
      actionEnabled = true;
      actionColorClass = 'bg-[#b95742] active:bg-[#9b4432] text-[#fcfaf5] border-[#7c3526]';
    } else {
      actionLabel = 'Throw';
      actionEnabled = true;
      actionColorClass = 'bg-[#c87d55] active:bg-[#ad6742] text-[#fcfaf5] border-[#9e5b38]';
    }
  } else if (hud.kickUnlocked) {
    actionLabel = 'Kick';
    actionEnabled = true;
    actionColorClass = 'bg-[#b97e38] active:bg-[#9c6728] text-[#fcfaf5] border-[#986529]';
  } else if (hud.pacifierUnlocked && hud.pacifierCharges > 0) {
    actionLabel = 'Soothe';
    actionEnabled = true;
    actionColorClass = 'bg-[#6f8f76] active:bg-[#5c7a62] text-[#fcfaf5] border-[#57755d]';
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left Compact Status Cluster */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Nap Shift, Timer & Baby Stir */}
          <div className="flex items-center gap-2.5 sm:gap-3 px-3 sm:px-3.5 py-2 rounded-2xl bg-[rgba(250,246,238,0.92)] border border-[#dcd2c3] shadow-sm">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                Nap #{hud.napLevel}
              </div>
              <div
                data-testid="hud-timer"
                className={`font-display font-semibold text-xl sm:text-2xl leading-none tabular-nums ${
                  timerUrgent ? 'text-[#c96249]' : 'text-[#3d3832]'
                }`}
              >
                {hud.timeRemaining}s
              </div>
            </div>

            <div className="w-px h-8 bg-[#dfd6c7]" />

            <div className="min-w-[92px] sm:min-w-[104px]">
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                  <BabySleepIcon wakeMeter={hud.wakeMeter} hushActive={hushActive} />
                  {hushActive ? 'Hushed' : 'Baby Stir'}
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

            {hud.pacifierUnlocked && (
              <>
                <div className="w-px h-8 bg-[#dfd6c7]" />
                <button
                  type="button"
                  data-testid="hud-pacifier"
                  disabled={hud.pacifierCharges <= 0}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onPacifierSoothe();
                  }}
                  aria-label={`Soothe baby with pacifier (${hud.pacifierCharges} left, key Q)`}
                  title="Pacifier Soothe (Q)"
                  className={`pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 min-h-[40px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    hud.pacifierCharges > 0
                      ? 'bg-[#e6f0e8] hover:bg-[#d7e8da] text-[#3d5c45] border-[#a8c2ae]'
                      : 'bg-[#eee8dc] text-[#9b9083] border-[#dcd3c3] cursor-not-allowed'
                  }`}
                >
                  <PacifierSvgIcon />
                  <div className="text-left leading-tight">
                    <div className="text-[10px] font-bold uppercase tracking-wider">
                      Q
                    </div>
                    <div className="font-display text-sm tabular-nums leading-none">
                      {hud.pacifierCharges}/{hud.pacifierMaxCharges}
                    </div>
                  </div>
                </button>
              </>
            )}
          </div>

          {/* Diaper Carry, Containers & Stars */}
          <div className="flex items-center gap-2.5 sm:gap-3 px-3 sm:px-3.5 py-2 rounded-2xl bg-[rgba(250,246,238,0.92)] border border-[#dcd2c3] shadow-sm">
            <DiaperSvgIcon />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                Left
              </div>
              <div
                data-testid="hud-left"
                className="font-display font-semibold text-lg sm:text-xl leading-none tabular-nums text-[#3d3832]"
              >
                {hud.totalDiapersLeft}
              </div>
            </div>

            <div className="w-px h-7 bg-[#dfd6c7]" />

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                Arms
              </div>
              <div className="flex items-center gap-1.5">
                <div
                  data-testid="hud-arms"
                  className={`font-display font-semibold text-lg sm:text-xl leading-none tabular-nums ${
                    hud.carryingBlowout ? 'text-[#b95742]' : 'text-[#55745c]'
                  }`}
                >
                  {hud.carriedDiapers}/{hud.carryCapacity}
                </div>
                {hud.carryingBlowout && (
                  <span
                    data-testid="hud-blowout-warning"
                    className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#f4dfd9] text-[#9b3d28] border border-[#ddb3a6]"
                  >
                    No Throw
                  </span>
                )}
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
                    className="font-display font-semibold text-lg sm:text-xl leading-none tabular-nums text-[#5e7b91]"
                  >
                    {hud.miniBinStored}/{hud.miniBinCapacity}
                  </div>
                </div>
              </>
            )}

            {hud.rollingCartPurchased && (
              <>
                <div className="w-px h-7 bg-[#dfd6c7]" />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#7d7265]">
                    Cart
                  </div>
                  <div
                    data-testid="hud-cart"
                    className="font-display font-semibold text-lg sm:text-xl leading-none tabular-nums text-[#5d7a64]"
                  >
                    {hud.rollingCartStored}/{hud.rollingCartCapacity}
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
                className="font-display font-semibold text-lg sm:text-xl leading-none tabular-nums text-[#b97e38]"
              >
                ★ {hud.stars}
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right Compact Utility Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            title="Mute (M)"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-10 h-10 sm:w-10 sm:h-10 rounded-xl bg-[rgba(250,246,238,0.92)] hover:bg-[#f2ece0] border border-[#dcd2c3] flex items-center justify-center text-[#4c453d] shadow-sm cursor-pointer"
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
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-10 h-10 sm:w-10 sm:h-10 rounded-xl bg-[rgba(250,246,238,0.92)] hover:bg-[#f2ece0] border border-[#dcd2c3] flex items-center justify-center text-[#4c453d] shadow-sm cursor-pointer"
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
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              onPause();
            }}
            className="w-10 h-10 sm:w-10 sm:h-10 rounded-xl bg-[rgba(250,246,238,0.92)] hover:bg-[#f2ece0] border border-[#dcd2c3] flex items-center justify-center text-[#4c453d] shadow-sm cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1.2" />
              <rect x="14" y="5" width="4" height="14" rx="1.2" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom Zone: Mobile Touch Controls + Contextual Prompt */}
      <div className="flex flex-col gap-2.5">
        {/* Touch Joystick & Single Action Button (shown on phones/touch/narrow viewports) */}
        <div
          className={`items-end justify-between px-1 pb-1 ${
            touchActivated ? 'flex' : 'touch-controls-layer'
          }`}
        >
          {/* Left Virtual Thumb Joystick (inner ring = silent tiptoe!) */}
          <div className="flex flex-col items-center gap-1 pointer-events-auto">
            <div
              ref={padRef}
              data-testid="touch-joystick"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                activePointerId.current = e.pointerId;
                updateJoystickFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (activePointerId.current !== e.pointerId) return;
                e.stopPropagation();
                updateJoystickFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (activePointerId.current !== e.pointerId) return;
                e.stopPropagation();
                resetJoystick();
              }}
              onPointerCancel={() => resetJoystick()}
              className="relative w-28 h-28 rounded-full bg-[rgba(250,246,238,0.68)] border-2 border-[#cfc4b2] shadow-[0_6px_18px_rgba(48,40,32,0.16)] flex items-center justify-center touch-none"
            >
              {/* Inner tiptoe guide circle */}
              <div className="w-14 h-14 rounded-full border border-dashed border-[#a59b8c] pointer-events-none" />
              {/* Movable Thumb Knob */}
              <div
                className={`absolute w-11 h-11 rounded-full shadow-md border-2 pointer-events-none transition-colors ${
                  knobOffset.tiptoe
                    ? 'bg-[#89aac4] border-[#fcfaf5]'
                    : 'bg-[#6f8f76] border-[#fcfaf5]'
                }`}
                style={{
                  transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
                }}
              />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5c5349] bg-[rgba(250,246,238,0.78)] px-2 py-0.5 rounded-md">
              {knobOffset.tiptoe ? 'Tiptoe' : 'Move'}
            </span>
          </div>

          {/* Right Single Contextual Action Button (Grab Bin / Cart / Kick / Soothe) */}
          <div className="flex flex-col items-center gap-1 pointer-events-auto">
            <button
              type="button"
              data-testid="touch-action"
              disabled={!actionEnabled}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (actionEnabled) {
                  onTouchAction();
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
              }}
              aria-label={`Action: ${actionLabel}`}
              className={`w-18 h-18 rounded-full border-2 font-display font-semibold text-sm shadow-[0_6px_18px_rgba(48,40,32,0.2)] flex flex-col items-center justify-center leading-tight touch-none transition-transform active:scale-95 ${actionColorClass} ${
                actionEnabled ? 'cursor-pointer' : 'opacity-70 cursor-default'
              }`}
            >
              <span className="leading-tight px-1">{actionLabel}</span>
            </button>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5c5349] bg-[rgba(250,246,238,0.78)] px-2 py-0.5 rounded-md">
              {actionSubLabel}
            </span>
          </div>
        </div>

        {/* Bottom Contextual Prompt */}
        <div className="flex justify-center">
          {contextHint ? (
            <div
              className={`px-4 py-1.5 rounded-full border text-xs sm:text-sm font-semibold shadow-sm text-center ${
                hud.nextThrowIsBlowout && hud.throwUnlocked
                  ? 'bg-[#fae8e3] border-[#d8a194] text-[#8d3320]'
                  : 'bg-[rgba(250,246,238,0.92)] border-[#dcd2c3] text-[#4c453d]'
              }`}
            >
              {contextHint}
            </div>
          ) : (
            <div className="px-3.5 py-1 rounded-full bg-[rgba(250,246,238,0.78)] text-[11px] font-medium text-[#6f665b] text-center">
              Kitchen Bin (Right) · Shift / Gentle Stick to Tiptoe
              {hud.throwUnlocked && hud.carriedDiapers > 0 && !hud.carryingMiniBin
                ? hud.nextThrowIsBlowout
                  ? ' · Heavy Blowout: Carry to Bin (Don’t Throw!)'
                  : hud.kickUnlocked
                    ? ' · F Throw · Space Kick'
                    : ' · Space / F Throw'
                : hud.kickUnlocked
                  ? ' · Space Kick'
                  : ''}
              {hud.pacifierUnlocked ? ' · Q Soothe' : ''}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
