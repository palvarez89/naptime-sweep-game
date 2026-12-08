import React, { useState } from 'react';
import {
  getUpgradeCost,
  getUpgradeLockReason,
  UPGRADE_CATALOG,
} from '../game/logic';
import { EndRunSnapshot, UpgradeId, UpgradeLevels } from '../game/types';

export interface DebugModalCallbacks {
  upgrades: UpgradeLevels;
  stars: number;
  napLevel: number;
  onDebugGrantStars: (amount?: number) => void;
  onDebugSetUpgrade: (id: UpgradeId, level: number) => void;
  onDebugMaxAll: () => void;
  onDebugReset: () => void;
  onDebugJumpNap: (nap: number) => void;
}

const DebugToolsPanel: React.FC<DebugModalCallbacks> = ({
  upgrades,
  stars,
  napLevel,
  onDebugGrantStars,
  onDebugSetUpgrade,
  onDebugMaxAll,
  onDebugReset,
  onDebugJumpNap,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-4 pt-3 border-t border-[#e2d8c8] text-left">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="toggle-debug-tools"
          onClick={(e) => {
            e.currentTarget.blur();
            setOpen((prev) => !prev);
          }}
          className="px-3 py-1.5 rounded-xl bg-[#efe9dc] hover:bg-[#e5ddd0] border border-[#dcd2c3] text-xs font-semibold text-[#5b5247] cursor-pointer transition-colors"
        >
          {open ? 'Hide Debug Tools' : 'Debug Tools'}
        </button>
        <span className="text-[11px] font-medium text-[#8a7f72] tabular-nums">
          Nap #{napLevel} · ★ {stars}
        </span>
      </div>

      {open && (
        <div
          data-testid="debug-panel"
          className="mt-2.5 rounded-2xl bg-[#f3ede2] border border-[#ddd2c1] p-2.5 flex flex-col gap-2.5"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="debug-add-stars"
              onClick={(e) => {
                e.currentTarget.blur();
                onDebugGrantStars(500);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#f2e2c4] hover:bg-[#ead4ae] border border-[#dec79f] text-xs font-semibold text-[#7b521c] cursor-pointer"
            >
              +500 ★
            </button>
            <button
              type="button"
              data-testid="debug-max-upgrades"
              onClick={(e) => {
                e.currentTarget.blur();
                onDebugMaxAll();
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#dfe9e1] hover:bg-[#d1dfd4] border border-[#b8cbbd] text-xs font-semibold text-[#3c5942] cursor-pointer"
            >
              Max All
            </button>
            <button
              type="button"
              data-testid="debug-reset-upgrades"
              onClick={(e) => {
                e.currentTarget.blur();
                onDebugReset();
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#efe4dc] hover:bg-[#e7d6cb] border border-[#dac2b3] text-xs font-semibold text-[#7b4f3d] cursor-pointer"
            >
              Reset Upgrades
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#7d7265] mr-1">
              Jump Nap:
            </span>
            {[1, 4, 5, 15, 25].map((nap) => (
              <button
                key={nap}
                type="button"
                data-testid={`debug-nap-${nap}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDebugJumpNap(nap);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                  napLevel === nap
                    ? 'bg-[#6f8f76] text-[#fcfaf5] border-[#5d7b64]'
                    : 'bg-[#faf6ee] hover:bg-[#ebe3d4] text-[#554c42] border-[#d9cfbf]'
                }`}
              >
                #{nap}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {UPGRADE_CATALOG.map((def) => {
              const lvl = upgrades[def.id];
              return (
                <div
                  key={def.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#faf6ee] border border-[#dfd6c6] px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#3d3832] truncate">
                      {def.name}
                    </div>
                    <div className="text-[10px] font-bold text-[#7d7265] tabular-nums">
                      Lv {lvl}/{def.maxLevel}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-debug-dec={def.id}
                      disabled={lvl <= 0}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onDebugSetUpgrade(def.id, lvl - 1);
                      }}
                      className="w-6 h-6 rounded-lg bg-[#efe9dc] hover:bg-[#e2dacb] disabled:opacity-40 text-xs font-bold text-[#49423a] cursor-pointer disabled:cursor-default"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      data-debug-inc={def.id}
                      disabled={lvl >= def.maxLevel}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onDebugSetUpgrade(def.id, lvl + 1);
                      }}
                      className="w-6 h-6 rounded-lg bg-[#6f8f76] hover:bg-[#5e7d65] disabled:opacity-40 text-xs font-bold text-[#fcfaf5] cursor-pointer disabled:cursor-default"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface PauseModalProps extends DebugModalCallbacks {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onTitle,
  ...debugProps
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[rgba(61,56,50,0.34)] overflow-y-auto">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-[#faf6ee] border border-[#dcd2c3] p-5 sm:p-6 shadow-[0_20px_50px_rgba(48,40,32,0.2)] text-center my-auto">
        <h2 className="font-display font-semibold text-2xl text-[#3d3832] mb-1">
          Naptime Paused
        </h2>
        <p className="text-sm text-[#6b6156] mb-5">
          Take a breath — baby is still sleeping peacefully.
        </p>

        <div className="flex flex-col gap-2.5 max-w-xs mx-auto">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="w-full py-3 rounded-2xl bg-[#6f8f76] hover:bg-[#5e7d65] text-[#fcfaf5] font-display font-semibold text-base cursor-pointer transition-colors"
          >
            Resume Sweeping
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-full py-2.5 rounded-2xl bg-[#efe9dc] hover:bg-[#e5ddd0] text-[#49423a] font-semibold text-sm cursor-pointer transition-colors"
          >
            Restart Current Nap
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="w-full py-2.5 rounded-2xl text-[#786e62] hover:text-[#3d3832] font-semibold text-sm cursor-pointer transition-colors"
          >
            Back to Title
          </button>
        </div>

        <DebugToolsPanel {...debugProps} />
      </div>
    </div>
  );
};

interface EndNapModalProps extends DebugModalCallbacks {
  summary: EndRunSnapshot;
  onBuyUpgrade: (id: UpgradeId) => void;
  onContinue: () => void;
  onTitle: () => void;
}

export const EndNapModal: React.FC<EndNapModalProps> = ({
  summary,
  stars,
  upgrades,
  onBuyUpgrade,
  onContinue,
  onTitle,
  ...debugProps
}) => {
  const subtitle = summary.victory
    ? 'Every folded diaper made it to the kitchen bin without waking baby.'
    : summary.reason === 'noise'
      ? 'Too much noise near the crib — baby stirred awake!'
      : 'Naptime ran out before all diapers were cleared.';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[rgba(61,56,50,0.36)] overflow-y-auto">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#faf6ee] border border-[#dcd2c3] p-5 sm:p-6 shadow-[0_22px_56px_rgba(48,40,32,0.22)] my-auto">
        {/* Outcome Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#6e8a74] mb-0.5">
              Nap #{summary.napLevel} {summary.victory ? 'Complete' : 'Ended'}
            </div>
            <h2 className="font-display font-semibold text-2xl sm:text-3xl text-[#3d3832]">
              {summary.victory ? 'Spotless Floor!' : 'Baby Woke Up!'}
            </h2>
            <p className="text-sm text-[#665c52] mt-0.5">{subtitle}</p>
          </div>

          <div
            data-testid="shop-stars"
            className="px-4 py-2 rounded-2xl bg-[#f2e8d5] border border-[#e2d2b5] font-display font-semibold text-xl text-[#9b6625] tabular-nums"
          >
            ★ {stars}
          </div>
        </div>

        {/* 3 Run Summary Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5 mb-4">
          <div className="rounded-2xl bg-[#f3ede2] px-3 py-2 border border-[#e3dacb]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7d7265]">
              Load Binned
            </div>
            <div className="font-display font-semibold text-lg sm:text-xl text-[#3d3832] tabular-nums">
              {summary.binnedThisNap}/{summary.totalDiapersInNap}
            </div>
          </div>
          <div className="rounded-2xl bg-[#f3ede2] px-3 py-2 border border-[#e3dacb]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7d7265]">
              Stars Earned
            </div>
            <div className="font-display font-semibold text-lg sm:text-xl text-[#9b6625] tabular-nums">
              +{summary.starsEarned}
            </div>
          </div>
          <div className="rounded-2xl bg-[#f3ede2] px-3 py-2 border border-[#e3dacb]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7d7265]">
              Time Left
            </div>
            <div className="font-display font-semibold text-lg sm:text-xl text-[#55745c] tabular-nums">
              {summary.timeRemaining}s
            </div>
          </div>
        </div>

        {/* Dad Upgrade Workshop (10 upgrades, Nap #25+ scale) */}
        <div className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <h3 className="font-display font-semibold text-base text-[#3d3832]">
              Dad Upgrades
            </h3>
            <span className="text-xs text-[#786e62]">
              Spend Quiet Stars · Floor hazards & heavy blowouts deepen after Nap #3
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {UPGRADE_CATALOG.map((def) => {
              const lvl = upgrades[def.id];
              const isMax = lvl >= def.maxLevel;
              const lockReason = getUpgradeLockReason(def.id, upgrades);
              const isLocked = lockReason !== null;
              const cost = getUpgradeCost(def, lvl);
              const canAfford = !isMax && !isLocked && stars >= cost;
              const pct = Math.round((lvl / def.maxLevel) * 100);

              return (
                <div
                  key={def.id}
                  data-upgrade-card={def.id}
                  className={`flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 ${
                    isLocked
                      ? 'bg-[#efeae0] border-[#dcd3c4] opacity-85'
                      : 'bg-[#f4efe5] border-[#e0d7c7]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-semibold text-sm text-[#3d3832] truncate">
                        {def.name}
                      </span>
                      <span className="text-[11px] font-bold text-[#7d7265] tabular-nums shrink-0">
                        Lv {lvl}/{def.maxLevel}
                      </span>
                    </div>
                    <div
                      className={`text-[11px] font-semibold mt-0.5 ${
                        isLocked ? 'text-[#a86246]' : 'text-[#5e7b65]'
                      }`}
                    >
                      {isLocked ? lockReason : def.shortTag}
                    </div>
                    <p className="text-[11px] leading-snug text-[#6d6357] mt-0.5 line-clamp-2">
                      {def.description}
                    </p>
                    <div className="h-1.5 w-full rounded-full bg-[#dcd3c3] overflow-hidden mt-2">
                      <div
                        className="h-full rounded-full bg-[#6f8f76] transition-[width] duration-150"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    data-upgrade={def.id}
                    disabled={!canAfford}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onBuyUpgrade(def.id);
                    }}
                    className={`shrink-0 px-2.5 py-2 rounded-xl font-display font-semibold text-xs tabular-nums transition-colors ${
                      isMax
                        ? 'bg-[#e6dfd2] text-[#83796d] cursor-default'
                        : isLocked
                          ? 'bg-[#e5ddd0] text-[#8f7b6d] cursor-not-allowed'
                          : canAfford
                            ? 'bg-[#6f8f76] hover:bg-[#5e7d65] text-[#fcfaf5] cursor-pointer shadow-sm'
                            : 'bg-[#e8e1d5] text-[#9b9083] cursor-not-allowed'
                    }`}
                  >
                    {isMax ? 'Maxed' : isLocked ? 'Locked' : `★ ${cost}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Modal Footer CTAs */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="px-4 py-2.5 rounded-2xl text-sm font-semibold text-[#786e62] hover:text-[#3d3832] cursor-pointer"
          >
            Title Screen
          </button>

          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onContinue();
            }}
            className="px-7 py-3 rounded-2xl bg-[#6f8f76] hover:bg-[#5e7d65] text-[#fcfaf5] font-display font-semibold text-base shadow-[0_6px_18px_rgba(94,125,101,0.25)] cursor-pointer transition-colors"
          >
            {summary.victory
              ? `Start Nap #${summary.napLevel + 1}`
              : `Retry Nap #${summary.napLevel}`}
          </button>
        </div>

        <DebugToolsPanel
          {...debugProps}
          upgrades={upgrades}
          stars={stars}
        />
      </div>
    </div>
  );
};

