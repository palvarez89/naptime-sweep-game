import { useCallback, useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { EndNapModal, LevelIntroModal, PauseModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { createInitialUpgrades } from './game/logic';
import { NaptimeSceneController } from './game/SceneController';
import {
  EndRunSnapshot,
  HudSnapshot,
  MINI_BIN_CAPACITY,
  ROLLING_CART_BASE_CAPACITY,
  UpgradeId,
  UpgradeLevels,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  napLevel: 1,
  stars: 0,
  timeRemaining: 44,
  totalNapTime: 44,
  wakeMeter: 0,
  floorDiapers: 4,
  floorDiaperWeight: 4,
  carriedDiapers: 0,
  carryCapacity: 1,
  miniBinPurchased: false,
  miniBinStored: 0,
  miniBinCapacity: MINI_BIN_CAPACITY,
  carryingMiniBin: false,
  rollingCartPurchased: false,
  rollingCartStored: 0,
  rollingCartCapacity: ROLLING_CART_BASE_CAPACITY,
  pushingCart: false,
  nearRollingCart: false,
  pacifierUnlocked: false,
  pacifierCharges: 0,
  pacifierMaxCharges: 0,
  hushRemaining: 0,
  totalDiapersLeft: 4,
  totalDiapersInNap: 4,
  binnedThisNap: 0,
  nearMiniBin: false,
  nearKitchenBin: false,
  throwUnlocked: false,
  carryingBlowout: false,
  nextThrowIsBlowout: false,
  introFeatures: [],
  kickUnlocked: false,
  curvedKickUnlocked: false,
  isTiptoeing: false,
  blowoutInNap: 0,
  creakPlankCount: 0,
  squeakyToyCount: 0,
  blockedBlowoutHint: false,
  muted: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<NaptimeSceneController | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [endSummary, setEndSummary] = useState<EndRunSnapshot | null>(null);
  const [upgrades, setUpgrades] = useState<UpgradeLevels>(createInitialUpgrades);
  const [touchActivated, setTouchActivated] = useState(false);

  useEffect(() => {
    const onFirstTouch = () => setTouchActivated(true);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const controller = new NaptimeSceneController(mountEl, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onRunEnded: (summary) => {
        setEndSummary(summary);
        setUpgrades(controller.getUpgrades());
      },
      onUpgradesChange: (nextUpgrades) => {
        setUpgrades(nextUpgrades);
      },
    });
    controllerRef.current = controller;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      controller.startFreshGame();
    } else {
      document.body.dataset.state = 'title';
    }

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  const handleStartFromTitle = useCallback(() => {
    setEndSummary(null);
    controllerRef.current?.startFreshGame();
    setUpgrades(createInitialUpgrades());
  }, []);

  const handleContinueFromModal = useCallback(() => {
    if (!controllerRef.current || !endSummary) return;
    setEndSummary(null);
    if (endSummary.victory) {
      controllerRef.current.startNextNap();
    } else {
      controllerRef.current.retrySameNap();
    }
  }, [endSummary]);

  const handleBuyUpgrade = useCallback((id: UpgradeId) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    if (ctrl.buyUpgrade(id)) {
      setUpgrades(ctrl.getUpgrades());
    }
  }, []);

  const handleReturnTitle = useCallback(() => {
    setEndSummary(null);
    controllerRef.current?.returnToTitle();
  }, []);

  const handleVirtualMove = useCallback((x: number, z: number, tiptoe: boolean) => {
    controllerRef.current?.setVirtualInput(x, z, tiptoe);
  }, []);

  const handleTouchAction = useCallback(() => {
    controllerRef.current?.triggerContextAction();
  }, []);

  const handlePacifierSoothe = useCallback(() => {
    controllerRef.current?.triggerPacifierSoothe();
  }, []);

  const handleDebugGrantStars = useCallback((amount = 500) => {
    controllerRef.current?.debugGrantStars(amount);
  }, []);

  const handleDebugSetUpgrade = useCallback((id: UpgradeId, level: number) => {
    controllerRef.current?.debugSetUpgradeLevel(id, level);
  }, []);

  const handleDebugMaxAll = useCallback(() => {
    controllerRef.current?.debugMaxAllUpgrades();
  }, []);

  const handleDebugReset = useCallback(() => {
    controllerRef.current?.debugResetUpgrades();
  }, []);

  const handleDebugJumpNap = useCallback((nap: number) => {
    setEndSummary(null);
    controllerRef.current?.debugJumpToNap(nap);
  }, []);

  const debugProps = {
    upgrades,
    stars: hud.stars,
    napLevel: hud.napLevel,
    onDebugGrantStars: handleDebugGrantStars,
    onDebugSetUpgrade: handleDebugSetUpgrade,
    onDebugMaxAll: handleDebugMaxAll,
    onDebugReset: handleDebugReset,
    onDebugJumpNap: handleDebugJumpNap,
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#e6dfd3]">
      {/* Isolated WebGL canvas container */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas"
        className="absolute inset-0 w-full h-full"
      />

      {hud.screen === 'title' && (
        <TitleOverlay onStart={handleStartFromTitle} />
      )}

      {hud.screen === 'intro' && hud.introFeatures.length > 0 && (
        <LevelIntroModal
          napLevel={hud.napLevel}
          features={hud.introFeatures}
          onStart={() => controllerRef.current?.confirmLevelIntro()}
        />
      )}

      {(hud.screen === 'playing' || hud.screen === 'paused') && (
        <HudOverlay
          hud={hud}
          touchActivated={touchActivated}
          onToggleMute={() => controllerRef.current?.toggleMute()}
          onPause={() => controllerRef.current?.pauseGame()}
          onRestart={() => controllerRef.current?.retrySameNap()}
          onPacifierSoothe={handlePacifierSoothe}
          onVirtualMove={handleVirtualMove}
          onTouchAction={handleTouchAction}
        />
      )}

      {hud.screen === 'paused' && (
        <PauseModal
          {...debugProps}
          onResume={() => controllerRef.current?.resumeGame()}
          onRestart={() => controllerRef.current?.retrySameNap()}
          onTitle={handleReturnTitle}
        />
      )}

      {hud.screen === 'gameover' && endSummary && (
        <EndNapModal
          {...debugProps}
          summary={endSummary}
          onBuyUpgrade={handleBuyUpgrade}
          onContinue={handleContinueFromModal}
          onTitle={handleReturnTitle}
        />
      )}
    </main>
  );
}
