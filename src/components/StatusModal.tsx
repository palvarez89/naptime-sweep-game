import React from 'react';
import { getUpgradeCost, UPGRADE_CATALOG } from '../game/logic';
import { EndRunSnapshot, UpgradeId, UpgradeLevels } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onTitle,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[rgba(61,56,50,0.34)]">
      <div className="w-full max-w-sm rounded-3xl bg-[#faf6ee] border border-[#dcd2c3] p-7 shadow-[0_20px_50px_rgba(48,40,32,0.2)] text-center">
        <h2 className="font-display font-semibold text-2xl text-[#3d3832] mb-1">
          Naptime Paused
        </h2>
        <p className="text-sm text-[#6b6156] mb-6">
          Take a breath — baby is still sleeping peacefully.
        </p>

        <div className="flex flex-col gap-2.5">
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
      </div>
    </div>
  );
};

interface EndNapModalProps {
  summary: EndRunSnapshot;
  stars: number;
  upgrades: UpgradeLevels;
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
}) => {
  const subtitle = summary.victory
    ? 'Every folded diaper made it to the kitchen bin without waking baby.'
    : summary.reason === 'noise'
      ? 'Too much noise near the crib — baby stirred awake!'
      : 'Naptime ran out before all diapers were cleared.';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[rgba(61,56,50,0.36)] overflow-y-auto">
      <div className="w-full max-w-4xl rounded-3xl bg-[#faf6ee] border border-[#dcd2c3] p-5 sm:p-6 shadow-[0_22px_56px_rgba(48,40,32,0.22)] my-auto">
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

        {/* Dad Upgrade Workshop (9 upgrades, Nap #25+ scale) */}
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
              const cost = getUpgradeCost(def, lvl);
              const canAfford = !isMax && stars >= cost;
              const pct = Math.round((lvl / def.maxLevel) * 100);

              return (
                <div
                  key={def.id}
                  className="flex items-center justify-between gap-2.5 rounded-2xl bg-[#f4efe5] border border-[#e0d7c7] px-3 py-2.5"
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
                    <div className="text-[11px] font-semibold text-[#5e7b65] mt-0.5">
                      {def.shortTag}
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
                        : canAfford
                          ? 'bg-[#6f8f76] hover:bg-[#5e7d65] text-[#fcfaf5] cursor-pointer shadow-sm'
                          : 'bg-[#e8e1d5] text-[#9b9083] cursor-not-allowed'
                    }`}
                  >
                    {isMax ? 'Maxed' : `★ ${cost}`}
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
      </div>
    </div>
  );
};
