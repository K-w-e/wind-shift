import { useCallback, useEffect, useRef, useState } from 'react';
import { DamageOverlay, type DamageOverlayHandle } from './components/DamageOverlay';
import { GameHud } from './components/GameHud';
import {
  ChestModal,
  EndRunModal,
  HangarModal,
  PauseModal,
  UpgradeModal,
} from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import { WindShiftEngine3D } from './game/engine3d';
import { DEFAULT_MAP_ID, MAP_MAP, createInitialMetaProgression } from './game/rules';
import type {
  BodyStateAttr,
  GamePhase,
  HudSnapshot,
  MapId,
  MetaUpgradeId,
  ShipId,
  WeatherKind,
} from './game/types';

const CONTROLS_SEEN_KEY = 'wind-shift.controls-seen';

function mapPhaseToBodyState(phase: GamePhase): BodyStateAttr {
  if (phase === 'title') return 'title';
  if (phase === 'paused' || phase === 'upgrading' || phase === 'chest') return 'paused';
  if (phase === 'gameover' || phase === 'victory') return 'gameover';
  return 'playing';
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  selectedShip: 'frigate',
  selectedMap: DEFAULT_MAP_ID,
  mapName: MAP_MAP[DEFAULT_MAP_ID].name,
  mapSubtitle: MAP_MAP[DEFAULT_MAP_ID].subtitle,
  difficulty: 'standard',
  meta: createInitialMetaProgression(),
  hp: 115,
  maxHp: 115,
  level: 1,
  xp: 0,
  xpToNext: 65,
  goldThisRun: 0,
  rerollsLeft: 2,
  dashReadyRatio: 1,
  wave: 1,
  totalWaves: 5,
  waveTitle: 'Scout Horizon',
  waveTimeLeft: 48,
  enemiesActive: 0,
  score: 0,
  bestScore: 0,
  kills: 0,
  killStreak: 0,
  muted: false,
  windAngle: -0.35,
  windNextAngle: 1.2,
  windStrength: 0.95,
  windTimer: 15,
  windCycleDuration: 15,
  windIsWarning: false,
  windShiftFlash: 0,
  windRelation: 'tailwind',
  windStratum: 'mid',
  windUpperAngle: null,
  windLowerAngle: null,
  speedKnots: 0,
  altitudeMeters: 38,
  altitudeRatio: 0.36,
  weather: 'clear',
  weatherLabel: 'Clear',
  weatherEffect: 'Clear Skies',
  weatherNotice: null,
  equippedWeapons: [],
  equippedPassives: [],
  bossName: null,
  bossHp: 0,
  bossMaxHp: 1,
  activeBosses: [],
  inCloud: false,
  isBurning: false,
  shiftBurstActive: false,
  levelUpChoices: [],
  selectedUpgradeIndex: 0,
  pendingLevelUps: 0,
  chestReward: null,
  runSummary: null,
  waveBanner: null,
  shiftNotice: null,
  markers: [],
  minimap: {
    range: 175,
    playerHeading: -0.35,
    windRelAngle: 0,
    blips: [],
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WindShiftEngine3D | null>(null);
  const damageOverlayRef = useRef<DamageOverlayHandle | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [hangarOpen, setHangarOpen] = useState(false);
  const [controlsPopupOpen, setControlsPopupOpen] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const engine = new WindShiftEngine3D(
      mount,
      (snapshot) => {
        setHud(snapshot);
      },
      (damageEvent) => {
        damageOverlayRef.current?.push(damageEvent);
      },
    );
    engineRef.current = engine;
    engine.start();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewRun();
      const startXp = Number(params.get('startxp') ?? '0');
      if (Number.isFinite(startXp) && startXp > 0) {
        engine.grantXpForTesting(startXp);
      }
    }
    const weatherParam = params.get('weather');
    if (
      weatherParam === 'clear' ||
      weatherParam === 'rain' ||
      weatherParam === 'storm' ||
      weatherParam === 'fog' ||
      weatherParam === 'snow'
    ) {
      engine.setWeather(weatherParam as WeatherKind, false);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    document.body.dataset.state = mapPhaseToBodyState(hud.phase);
  }, [hud.phase]);

  const focusCanvas = useCallback(() => {
    const canvas = mountRef.current?.querySelector('canvas');
    if (canvas instanceof HTMLElement) canvas.focus();
  }, []);

  const startRunNow = useCallback(() => {
    setHangarOpen(false);
    damageOverlayRef.current?.clear();
    engineRef.current?.startNewRun();
    focusCanvas();
  }, [focusCanvas]);

  const handleSelectShip = useCallback((id: ShipId) => {
    engineRef.current?.setSelectedShip(id);
  }, []);

  const handleSelectMap = useCallback((id: MapId) => {
    engineRef.current?.setSelectedMap(id);
  }, []);

  const handleUnlockMap = useCallback((id: MapId) => {
    engineRef.current?.unlockMap(id);
  }, []);

  const handleBuyMeta = useCallback((id: MetaUpgradeId) => {
    engineRef.current?.buyMetaUpgrade(id);
  }, []);

  const handleRefundMeta = useCallback(() => {
    engineRef.current?.refundMetaUpgrades();
  }, []);

  const handleStart = useCallback(() => {
    let seen = true;
    try {
      seen = window.localStorage.getItem(CONTROLS_SEEN_KEY) === '1';
    } catch {
      seen = true;
    }
    if (!seen) {
      setHangarOpen(false);
      setControlsPopupOpen(true);
      return;
    }
    startRunNow();
  }, [startRunNow]);

  const handleConfirmControls = useCallback(() => {
    setControlsPopupOpen(false);
    try {
      window.localStorage.setItem(CONTROLS_SEEN_KEY, '1');
    } catch {

    }
    startRunNow();
  }, [startRunNow]);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setHangarOpen(false);
    damageOverlayRef.current?.clear();
    engineRef.current?.returnToTitle();
  }, []);

  const handleSelectUpgrade = useCallback(
    (choiceId: string) => {
      engineRef.current?.selectUpgrade(choiceId);
      focusCanvas();
    },
    [focusCanvas],
  );

  const handleHighlightUpgrade = useCallback((index: number) => {
    engineRef.current?.setSelectedUpgradeIndex(index);
  }, []);

  const handleRerollUpgrades = useCallback(() => {
    engineRef.current?.rerollUpgrades();
  }, []);

  const handleClaimChest = useCallback(() => {
    engineRef.current?.claimChestReward();
    focusCanvas();
  }, [focusCanvas]);

  const handleContinueEndless = useCallback(() => {
    engineRef.current?.continueEndless();
    focusCanvas();
  }, [focusCanvas]);

  const showHud =
    hud.phase === 'playing' ||
    hud.phase === 'paused' ||
    hud.phase === 'upgrading' ||
    hud.phase === 'chest';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#5d7791]">

      <div ref={mountRef} className="fixed inset-0" />

      <DamageOverlay ref={damageOverlayRef} />

      {hud.phase === 'title' && (
        <TitleOverlay
          selectedShip={hud.selectedShip}
          selectedMap={hud.selectedMap}
          meta={hud.meta}
          onSelectShip={handleSelectShip}
          onSelectMap={handleSelectMap}
          onUnlockMap={handleUnlockMap}
          onOpenHangar={() => setHangarOpen(true)}
          onStart={handleStart}
        />
      )}

      {showHud && (
        <GameHud
          hud={hud}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onRestart={handleStart}
        />
      )}

      {controlsPopupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060d16]/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-[#09131f]/95 border border-[#f4c668]/45 rounded-2xl p-5 shadow-[0_18px_48px_rgba(0,0,0,0.6)] text-[#faf4e6]">
            <h2 className="font-display text-base font-bold text-[#f4c668] tracking-wide uppercase mb-3">
              Flight Controls
            </h2>
            <div className="flex flex-col gap-2 text-xs mb-4">
              <div className="flex items-center justify-between">
                <span className="text-[#cfe0f0]">Move / Steer</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">WASD</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">Arrows</kbd></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#cfe0f0]">Climb</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">Space</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">Q</kbd></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#cfe0f0]">Dive</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">Shift</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">C</kbd></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#cfe0f0]">Dash</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">E</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">F</kbd></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#cfe0f0]">Pause</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">Esc</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-[11px] text-[#f4c668]">P</kbd></span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleConfirmControls}
              className="w-full py-2 rounded-lg bg-[#f4c668] text-[#09131f] font-bold text-xs uppercase tracking-wider hover:bg-[#fde047] transition-colors cursor-pointer"
            >
              Got it, Start Flight
            </button>
          </div>
        </div>
      )}

      {hud.phase === 'upgrading' && hud.levelUpChoices.length > 0 && (
        <UpgradeModal
          level={hud.level}
          pendingCount={hud.pendingLevelUps}
          choices={hud.levelUpChoices}
          selectedIndex={hud.selectedUpgradeIndex}
          rerollsLeft={hud.rerollsLeft}
          onHighlight={handleHighlightUpgrade}
          onSelect={handleSelectUpgrade}
          onReroll={handleRerollUpgrades}
        />
      )}

      {hud.phase === 'chest' && hud.chestReward && (
        <ChestModal reward={hud.chestReward} onClaim={handleClaimChest} />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          level={hud.level}
          wave={hud.wave}
          score={hud.score}
          onResume={handleTogglePause}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {(hud.phase === 'victory' || hud.phase === 'gameover') && hud.runSummary && (
        <EndRunModal
          summary={hud.runSummary}
          onRestart={handleStart}
          onContinueEndless={hud.phase === 'victory' ? handleContinueEndless : undefined}
          onOpenHangar={() => setHangarOpen(true)}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {hangarOpen && (
        <HangarModal
          meta={hud.meta}
          onBuy={handleBuyMeta}
          onRefund={handleRefundMeta}
          onClose={() => setHangarOpen(false)}
        />
      )}
    </main>
  );
}
