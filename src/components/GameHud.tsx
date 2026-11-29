import { useEffect, useState } from 'react';
import balanceConfig from '../game/balanceConfig.json';
import hudConfig from '../game/hudConfig.json';
import { computeAltitudeRatio } from '../game/rules';
import { getPassivePreviewUrl, getWeaponPreviewUrl } from '../game/sprites';
import type { BossHudEntry, EquippedPassiveHud, EquippedWeaponHud, HudSnapshot, WindStratum } from '../game/types';
import { CoinIcon, DashThrusterIcon, FlameIcon } from './HudFrames';
import { Minimap3D } from './Minimap3D';
import { WindCompass } from './WindCompass';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function GameHud({ hud, onToggleMute, onTogglePause, onRestart }: GameHudProps) {
  const [ghostHpPct, setGhostHpPct] = useState(100);
  const [hpGrowPulse, setHpGrowPulse] = useState(false);
  const [prevHpState, setPrevHpState] = useState({ hp: hud.hp, maxHp: hud.maxHp });

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const dashRatio = Math.max(0, Math.min(1, hud.dashReadyRatio));
  const dashReady = dashRatio >= 0.995;

  const hpBarWidthPx = Math.round(
    Math.max(
      hudConfig.hp.minBarWidthPx,
      Math.min(hudConfig.hp.maxBarWidthPx, hudConfig.hp.widthBasePx + hud.maxHp * hudConfig.hp.widthPerMaxHpPx),
    ),
  );
  const hpSegmentCount = Math.max(1, Math.floor(hud.maxHp / hudConfig.hp.segmentStep));
  const isLowHp = hpPct <= hudConfig.hp.lowThresholdPct;
  const isMidHp = hpPct <= hudConfig.hp.midThresholdPct;

  useEffect(() => {
    if (hpPct < ghostHpPct) {
      const t = window.setTimeout(() => setGhostHpPct(hpPct), hudConfig.hp.ghostDelayMs);
      return () => window.clearTimeout(t);
    }
    setGhostHpPct(hpPct);
  }, [hpPct, ghostHpPct]);

  useEffect(() => {
    if (hud.maxHp > prevHpState.maxHp || hud.hp > prevHpState.hp) {
      setHpGrowPulse(true);
      const t = window.setTimeout(() => setHpGrowPulse(false), hudConfig.hp.growPulseMs);
      setPrevHpState({ hp: hud.hp, maxHp: hud.maxHp });
      return () => window.clearTimeout(t);
    }
    if (hud.hp !== prevHpState.hp || hud.maxHp !== prevHpState.maxHp) {
      setPrevHpState({ hp: hud.hp, maxHp: hud.maxHp });
    }
  }, [hud.hp, hud.maxHp, prevHpState]);

  const showBottomArsenal = hud.phase !== 'upgrading';
  const showBossCountdown = hud.waveTimeLeft <= 0 && hud.activeBosses.length > 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {hud.inCloud && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(235, 245, 252, 0.04) 32%, rgba(216, 232, 245, 0.32) 100%)',
          }}
        />
      )}

      {hud.shiftBurstActive && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0) 56%, rgba(56, 189, 248, 0.2) 100%)',
          }}
        />
      )}

      {hud.isBurning && (
        <div
          className="fixed inset-0 pointer-events-none animate-danger-edge"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(234, 88, 12, 0) 58%, rgba(234, 88, 12, 0.24) 100%)',
          }}
        />
      )}

      {isLowHp && (
        <div
          className="fixed inset-0 pointer-events-none animate-danger-edge"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(185, 28, 28, 0) 46%, rgba(165, 20, 18, 0.36) 100%)',
          }}
        />
      )}

      <div
        className="fixed top-0 inset-x-0 h-[3px] z-20 bg-[#07101a]/70"
        aria-label={`Experience ${Math.round(xpPct)} percent`}
      >
        <div
          className="relative h-full animate-aether-flow bg-gradient-to-r from-[#0284c7] via-[#38bdf8] via-[#fde047] to-[#38bdf8] transition-[width] duration-150 shadow-[0_0_10px_rgba(56,189,248,0.65)]"
          style={{ width: `${xpPct}%` }}
        >
          {xpPct > 1 && (
            <span className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#fef08a] shadow-[0_0_8px_#fde047]" />
          )}
        </div>
      </div>

      {hud.phase === 'playing' &&
        hud.markers.map((m) => (
          <div
            key={m.id}
            className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center gap-0.5"
            style={{ left: `${m.xPct}%`, top: `${m.yPct}%` }}
          >
            {m.offscreen ? (
              <div className="flex items-center gap-0.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
                  {m.isBoss ? (
                    <polygon
                      points="8,1 10.2,5.6 15,6.2 11.4,9.6 12.4,14.5 8,12 3.6,14.5 4.6,9.6 1,6.2 5.8,5.6"
                      fill="#facc15"
                      stroke="#0a121c"
                      strokeWidth="1.2"
                    />
                  ) : (
                    <polygon
                      points="8,2 14,8 8,14 2,8"
                      fill="#ff6a59"
                      stroke="#0a121c"
                      strokeWidth="1.2"
                    />
                  )}
                </svg>
                {m.altitudeDelta !== 'level' && (
                  <svg viewBox="0 0 10 10" className="w-2.5 h-2.5" aria-hidden="true">
                    <polygon
                      points={m.altitudeDelta === 'above' ? '5,1 9,8 1,8' : '5,9 9,2 1,2'}
                      fill={m.isBoss ? '#fde68a' : '#ffd8c2'}
                      stroke="#0a121c"
                      strokeWidth="1"
                    />
                  </svg>
                )}
              </div>
            ) : (
              <>
                {m.locked && (
                  <svg
                    viewBox="0 0 36 36"
                    aria-hidden="true"
                    className="w-8 h-8 drop-shadow-[0_0_8px_rgba(250,204,21,0.65)]"
                  >
                    <path
                      d="M5 12V5h7M24 5h7v7M31 24v7h-7M12 31H5v-7"
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="1.8"
                      strokeLinecap="square"
                    />
                  </svg>
                )}
                {m.isBoss && (
                  <div className="w-14 h-1 bg-[#08101a]/80 overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.75)]">
                    <div
                      className="h-full bg-gradient-to-r from-[#dc2626] via-[#f97316] to-[#facc15] transition-[width] duration-150"
                      style={{ width: `${Math.round(m.hpRatio * 100)}%` }}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        ))}

      {hud.phase === 'playing' && (
        <div className="fixed right-4 bottom-4 sm:right-5 sm:bottom-5 z-10 pointer-events-none">
          <Minimap3D minimap={hud.minimap} />
        </div>
      )}

      <div className="flex-1 px-4 pt-4 pb-4 sm:px-6 sm:pt-5 sm:pb-5 flex flex-col justify-between">
        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AltimeterScale ratio={hud.altitudeRatio} meters={hud.altitudeMeters} stratum={hud.windStratum} />

            <div className="flex flex-col gap-2 pt-0.5">
              <div className="flex items-center gap-2.5">
                <LevelCrest level={hud.level} />

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2.5">
                    <HullBarSvg
                      widthPx={hpBarWidthPx}
                      hpPct={hpPct}
                      ghostHpPct={ghostHpPct}
                      segmentCount={hpSegmentCount}
                      maxHp={hud.maxHp}
                      isLow={isLowHp}
                      isMid={isMidHp}
                      growPulse={hpGrowPulse}
                    />
                    <span
                      className={`font-mono-num text-xs font-bold hud-text-soft ${
                        isLowHp ? 'text-[#fca5a5]' : 'text-[#faf4e6]'
                      }`}
                    >
                      {hud.hp}
                      <span className="text-[#a8bdd0]/70 font-medium">/{hud.maxHp}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-1.5">
                      <DashThrusterIcon
                        className={`w-3.5 h-3.5 transition-colors ${
                          dashReady
                            ? 'text-[#6ee7b7] drop-shadow-[0_0_6px_rgba(52,211,153,0.75)]'
                            : 'text-[#7dd3fc]/70'
                        }`}
                      />
                      <svg
                        width="82"
                        height="6"
                        viewBox="0 0 82 6"
                        className="overflow-visible drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]"
                        aria-label={`Dash ${Math.round(dashRatio * 100)} percent`}
                      >
                        <polygon points="0,0 82,0 78,6 0,6" fill="rgba(7, 14, 23, 0.78)" stroke="rgba(214, 172, 96, 0.35)" strokeWidth="0.9" />
                        <polygon
                          points={`1,1 ${Math.max(1, 80 * dashRatio)},1 ${Math.max(1, 77 * dashRatio)},5 1,5`}
                          fill={dashReady ? '#34d399' : '#38bdf8'}
                        />
                      </svg>
                    </div>

                    {(hud.inCloud || hud.isBurning || hud.shiftBurstActive) && (
                      <div className="flex items-center gap-1.5">
                        {hud.inCloud && (
                          <svg
                            viewBox="0 0 24 24"
                            className="w-3.5 h-3.5 text-[#e0f2fe] drop-shadow-[0_0_6px_rgba(186,230,253,0.7)]"
                            fill="currentColor"
                            aria-label="Cloud Cover"
                          >
                            <path d="M18 15a4 4 0 0 0-1-7.87 5.5 5.5 0 0 0-10.6 1.2A3.5 3.5 0 0 0 7 15h11z" />
                          </svg>
                        )}
                        {hud.isBurning && (
                          <FlameIcon className="w-3.5 h-3.5 text-[#fb923c] animate-pulse drop-shadow-[0_0_6px_rgba(251,146,60,0.8)]" />
                        )}
                        {hud.shiftBurstActive && (
                          <DashThrusterIcon className="w-3.5 h-3.5 text-[#7dd3fc] drop-shadow-[0_0_8px_rgba(56,189,248,0.85)]" />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center gap-2 max-w-lg mx-auto pt-0.5">
            <div className="flex items-center gap-3 font-mono-num text-xs font-bold hud-text-soft">
              <span className="hidden sm:inline text-[10.5px] uppercase tracking-[0.16em] text-[#b9d0e4]">
                {hud.mapName}
              </span>
              <span className="hidden sm:inline text-[#8ba2b8]/55">·</span>
              <span className="font-display text-sm tracking-[0.18em] uppercase text-[#f3cf7a]">
                W{hud.wave}
              </span>
              <span className={showBossCountdown ? 'text-[#fde047] tracking-wider' : 'text-[#f8f3e6]'}>
                {showBossCountdown ? 'BOSS' : formatTimer(hud.waveTimeLeft)}
              </span>
              <span className="text-[#8ba2b8]/55">·</span>
              <span className="text-[#e6eef6]">{hud.score.toLocaleString()}</span>
              <span className="inline-flex items-center gap-1 text-[#fde047]">
                <CoinIcon className="w-3.5 h-3.5 shrink-0" />
                {hud.goldThisRun}
              </span>
              {hud.killStreak >= hudConfig.streak.minVisible && (
                <span className="inline-flex items-center gap-0.5 text-[#fdba74]">
                  <FlameIcon className="w-3 h-3 text-[#fb923c]" />
                  {hud.killStreak}
                </span>
              )}
            </div>

            {hud.activeBosses.slice(0, hudConfig.boss.maxDisplayed).map((boss) => (
              <BossRibbon key={boss.id} boss={boss} />
            ))}

            {hud.waveBanner && <EventBanner text={hud.waveBanner} accent="gold" />}
            {hud.shiftNotice && !hud.waveBanner && <EventBanner text={hud.shiftNotice} accent="amber" />}
            {hud.weatherNotice && !hud.waveBanner && !hud.shiftNotice && (
              <EventBanner text={hud.weatherNotice} accent="sky" />
            )}
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="pointer-events-auto flex items-center gap-1">
              <UtilityIconButton
                onClick={onToggleMute}
                label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              >
                {hud.muted ? (
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                )}
              </UtilityIconButton>

              <UtilityIconButton onClick={onTogglePause} label="Pause (P)">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              </UtilityIconButton>

              <UtilityIconButton onClick={onRestart} label="Restart run (R)">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </UtilityIconButton>
            </div>

            <WindCompass
              angle={hud.windAngle}
              nextAngle={hud.windNextAngle}
              strength={hud.windStrength}
              timer={hud.windTimer}
              cycleDuration={hud.windCycleDuration}
              isWarning={hud.windIsWarning}
              shiftFlash={hud.windShiftFlash}
              relation={hud.windRelation}
              stratum={hud.windStratum}
              upperAngle={hud.windUpperAngle}
              lowerAngle={hud.windLowerAngle}
              speedKnots={hud.speedKnots}
              weather={hud.weather}
              weatherLabel={hud.weatherLabel}
              weatherEffect={hud.weatherEffect}
            />
          </div>
        </div>

        {showBottomArsenal && (hud.equippedWeapons.length > 0 || hud.equippedPassives.length > 0) && (
          <div className="relative z-10 flex flex-col items-center gap-2">
            {hud.equippedPassives.length > 0 && (
              <div className="flex items-center justify-center gap-2">
                {hud.equippedPassives.map((pas) => (
                  <PassiveGlyph key={pas.id} passive={pas} />
                ))}
              </div>
            )}

            {hud.equippedWeapons.length > 0 && (
              <div className="flex items-center justify-center gap-2.5">
                {hud.equippedWeapons.map((weapon) => (
                  <WeaponMedallion key={weapon.id} weapon={weapon} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function LevelCrest({ level }: { level: number }) {
  return (
    <div className="relative w-9 h-9 flex items-center justify-center shrink-0 drop-shadow-[0_4px_10px_rgba(4,10,18,0.75)]">
      <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="crest-brass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#cf9b42" />
            <stop offset="100%" stopColor="#6b4a16" />
          </linearGradient>
        </defs>
        <polygon
          points="20,2 36,11 36,29 20,38 4,29 4,11"
          fill="rgba(10, 19, 31, 0.84)"
          stroke="url(#crest-brass)"
          strokeWidth="2"
        />
        <polygon
          points="20,6 32,13 32,27 20,34 8,27 8,13"
          fill="none"
          stroke="rgba(244, 198, 104, 0.28)"
          strokeWidth="1"
        />
      </svg>
      <span className="relative z-10 font-display text-base font-extrabold leading-none font-mono-num text-[#fbf5e8]">
        {level}
      </span>
    </div>
  );
}

function HullBarSvg({
  widthPx,
  hpPct,
  ghostHpPct,
  segmentCount,
  maxHp,
  isLow,
  isMid,
  growPulse,
}: {
  widthPx: number;
  hpPct: number;
  ghostHpPct: number;
  segmentCount: number;
  maxHp: number;
  isLow: boolean;
  isMid: boolean;
  growPulse: boolean;
}) {
  const height = 12;
  const bevel = 6;
  const innerW = widthPx - 2;
  const fillW = Math.max(0, (innerW * hpPct) / 100);
  const ghostW = Math.max(0, (innerW * ghostHpPct) / 100);
  const strokeColor = growPulse
    ? '#6ee7b7'
    : isLow
    ? '#ef4444'
    : 'rgba(226, 186, 108, 0.72)';

  const fillGradId = isLow ? 'hull-low' : isMid ? 'hull-mid' : 'hull-high';

  return (
    <svg
      width={widthPx}
      height={height}
      viewBox={`0 0 ${widthPx} ${height}`}
      className="overflow-visible transition-[width] duration-300 drop-shadow-[0_3px_8px_rgba(4,10,18,0.72)]"
      aria-label={`Hull ${Math.round(hpPct)} percent`}
    >
      <defs>
        <clipPath id="hull-clip">
          <polygon points={`1,1 ${widthPx - 1},1 ${widthPx - bevel},11 1,11`} />
        </clipPath>
        <linearGradient id="hull-high" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#157a4f" />
          <stop offset="60%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#6ee7b7" />
        </linearGradient>
        <linearGradient id="hull-mid" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="60%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id="hull-low" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#991b1b" />
          <stop offset="60%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#f87171" />
        </linearGradient>
      </defs>

      <polygon
        points={`0,0 ${widthPx},0 ${widthPx - bevel},${height} 0,${height}`}
        fill="rgba(7, 13, 22, 0.8)"
      />

      <g clipPath="url(#hull-clip)">
        <rect x="1" y="1" width={ghostW} height="10" fill="rgba(246, 190, 97, 0.78)" />
        <rect x="1" y="1" width={fillW} height="10" fill={`url(#${fillGradId})`} />
        <rect x="1" y="1" width={innerW} height="4" fill="rgba(255, 255, 255, 0.16)" />

        {segmentCount > 1 &&
          Array.from({ length: segmentCount - 1 }).map((_, idx) => {
            const x = (((idx + 1) * hudConfig.hp.segmentStep) / Math.max(1, maxHp)) * innerW;
            if (x >= innerW - 4) return null;
            return (
              <line
                key={idx}
                x1={x}
                y1="1"
                x2={x}
                y2="11"
                stroke="rgba(6, 11, 18, 0.65)"
                strokeWidth="1.2"
              />
            );
          })}
      </g>

      <polygon
        points={`0.6,0.6 ${widthPx - 0.6},0.6 ${widthPx - bevel},${height - 0.6} 0.6,${height - 0.6}`}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.2"
      />
    </svg>
  );
}

function AltimeterScale({
  ratio,
  meters,
  stratum,
}: {
  ratio: number;
  meters: number;
  stratum: WindStratum;
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const pointerY = 58 - clamped * 52;
  const tickCount = hudConfig.altimeter.tickCount;
  const lowBandY = 58 - computeAltitudeRatio(balanceConfig.windLayers.lowMaxAltitude) * 52;
  const midBandY = 58 - computeAltitudeRatio(balanceConfig.windLayers.midMaxAltitude) * 52;
  const stratumMeta = hudConfig.windStrata[stratum];

  return (
    <div className="flex flex-col items-center gap-0.5 pt-0.5 select-none">
      <svg
        width="18"
        height="64"
        viewBox="0 0 18 64"
        className="overflow-visible drop-shadow-[0_2px_6px_rgba(4,10,18,0.75)]"
        aria-label={`Altitude ${meters} meters, ${stratumMeta.label}`}
      >
        <line x1="11" y1="6" x2="11" y2={midBandY} stroke={hudConfig.windStrata.jet.color} strokeWidth="1.6" opacity={stratum === 'jet' ? 0.95 : 0.32} />
        <line x1="11" y1={midBandY} x2="11" y2={lowBandY} stroke={hudConfig.windStrata.mid.color} strokeWidth="1.6" opacity={stratum === 'mid' ? 0.95 : 0.32} />
        <line x1="11" y1={lowBandY} x2="11" y2="58" stroke={hudConfig.windStrata.low.color} strokeWidth="1.6" opacity={stratum === 'low' ? 0.95 : 0.32} />
        {Array.from({ length: tickCount }).map((_, idx) => {
          const y = 6 + (idx / Math.max(1, tickCount - 1)) * 52;
          const major = idx === 0 || idx === tickCount - 1 || idx === Math.floor(tickCount / 2);
          return (
            <line
              key={idx}
              x1={major ? 7 : 9}
              y1={y}
              x2="11"
              y2={y}
              stroke={major ? 'rgba(230, 190, 108, 0.72)' : 'rgba(186, 230, 253, 0.35)'}
              strokeWidth={major ? 1.2 : 0.9}
            />
          );
        })}
        <polygon
          points={`12,${pointerY} 17,${pointerY - 3.2} 17,${pointerY + 3.2}`}
          fill={stratumMeta.color}
          stroke="#07101a"
          strokeWidth="0.9"
        />
      </svg>
      <span className="font-mono-num text-[10px] font-bold hud-text-soft leading-none" style={{ color: stratumMeta.color }}>
        {meters}m
      </span>
    </div>
  );
}

function BossRibbon({ boss }: { boss: BossHudEntry }) {
  const pct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
  const isColossal = boss.isFlagship && typeof boss.phase === 'number';
  const phase = boss.phase ?? 1;
  const barStroke =
    phase >= 3
      ? '#f43f5e'
      : phase === 2
      ? '#fb923c'
      : boss.isFlagship
      ? '#facc15'
      : 'rgba(248, 113, 113, 0.85)';
  const gradMid = phase >= 3 ? '#db2777' : phase === 2 ? '#ea580c' : boss.isFlagship ? '#f97316' : '#dc2626';
  const gradEnd = phase >= 3 ? '#e879f9' : phase === 2 ? '#fbbf24' : boss.isFlagship ? '#facc15' : '#ef4444';

  return (
    <div
      className={`w-full ${
        isColossal ? 'max-w-lg' : 'max-w-sm'
      } animate-modal-pop flex flex-col items-center gap-1 pt-0.5`}
    >
      <div className="w-full flex items-baseline justify-between gap-2 px-1">
        <div className="flex items-baseline gap-2 min-w-0">
          <span
            className={`font-display ${
              isColossal ? 'text-base' : 'text-sm'
            } font-extrabold uppercase tracking-[0.16em] text-[#fde68a] hud-text-soft truncate`}
          >
            {boss.name}
          </span>
          {isColossal && boss.phaseLabel && (
            <span
              className="font-mono-num text-[10px] font-extrabold uppercase tracking-widest px-1.5 py-0.5 rounded-xs shrink-0"
              style={{
                backgroundColor: 'rgba(9, 14, 22, 0.82)',
                color: gradEnd,
                border: `1px solid ${barStroke}`,
              }}
            >
              {boss.phaseLabel}
            </span>
          )}
        </div>
        <span className="font-mono-num text-[11px] font-bold text-[#f3ebe0] hud-text-soft shrink-0">
          {boss.hp.toLocaleString()}
          {isColossal ? ` / ${boss.maxHp.toLocaleString()}` : ''}
        </span>
      </div>
      <svg
        viewBox="0 0 320 12"
        className={`w-full ${isColossal ? 'h-3.5' : 'h-2.5'} drop-shadow-[0_3px_10px_rgba(4,10,18,0.85)]`}
        preserveAspectRatio="none"
      >
        <defs>
          <clipPath id={`boss-clip-${boss.id}`}>
            <polygon points="5,1 315,1 319,6 315,11 5,11 1,6" />
          </clipPath>
          <linearGradient id={`boss-fill-${boss.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#991b1b" />
            <stop offset="55%" stopColor={gradMid} />
            <stop offset="100%" stopColor={gradEnd} />
          </linearGradient>
        </defs>
        <polygon points="5,0 315,0 320,6 315,12 5,12 0,6" fill="rgba(9, 14, 22, 0.88)" />
        <g clipPath={`url(#boss-clip-${boss.id})`}>
          <rect x="0" y="0" width={3.2 * pct} height="12" fill={`url(#boss-fill-${boss.id})`} />
          <rect x="0" y="1" width="320" height="3.5" fill="rgba(255, 255, 255, 0.14)" />
          {boss.phaseThresholds?.map((th) => {
            const x = Math.round(320 * th);
            return (
              <line
                key={th}
                x1={x}
                y1="1"
                x2={x}
                y2="11"
                stroke="#070d16"
                strokeWidth="2"
              />
            );
          })}
        </g>
        <polygon
          points="5,0.6 315,0.6 319.4,6 315,11.4 5,11.4 0.6,6"
          fill="none"
          stroke={barStroke}
          strokeWidth={isColossal ? '1.5' : '1.2'}
        />
      </svg>
    </div>
  );
}

function EventBanner({
  text,
  accent,
}: {
  text: string;
  accent: 'gold' | 'amber' | 'sky';
}) {
  const stroke = accent === 'sky' ? '#7dd3fc' : accent === 'amber' ? '#fbbf24' : '#f4c668';
  const textColor =
    accent === 'sky'
      ? 'text-[#e0f2fe]'
      : accent === 'amber'
      ? 'text-[#fde68a]'
      : 'text-[#fbf5e6]';

  return (
    <div className="animate-banner-flare flex items-center gap-3 pt-1">
      <svg viewBox="0 0 36 10" className="w-8 h-2.5 shrink-0 opacity-85" aria-hidden="true">
        <path d="M0 5h26l4-3 4 3-4 3-4-3" fill="none" stroke={stroke} strokeWidth="1.4" />
      </svg>
      <span
        className={`font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wider hud-text-stroke text-center ${textColor}`}
      >
        {text}
      </span>
      <svg viewBox="0 0 36 10" className="w-8 h-2.5 shrink-0 -scale-x-100 opacity-85" aria-hidden="true">
        <path d="M0 5h26l4-3 4 3-4 3-4-3" fill="none" stroke={stroke} strokeWidth="1.4" />
      </svg>
    </div>
  );
}

function UtilityIconButton({
  onClick,
  label,
  children,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      aria-label={label}
      title={label}
      className="w-7 h-7 rounded-full flex items-center justify-center bg-[#09131f]/45 hover:bg-[#13253b]/80 text-[#e8eff6]/75 hover:text-[#fde68a] border border-[#d6ab5c]/25 hover:border-[#f4c668]/70 transition-all cursor-pointer backdrop-blur-[2px]"
    >
      {children}
    </button>
  );
}

function PassiveGlyph({ passive }: { passive: EquippedPassiveHud }) {
  const iconUrl = getPassivePreviewUrl(passive.id);
  return (
    <div
      className="relative w-7 h-7 flex items-center justify-center pointer-events-auto"
      title={`${passive.name} Lv ${passive.level}`}
    >
      <svg viewBox="0 0 28 28" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <polygon
          points="14,1 27,14 14,27 1,14"
          fill="rgba(9, 17, 27, 0.72)"
          stroke="rgba(214, 172, 96, 0.55)"
          strokeWidth="1.2"
        />
      </svg>
      {iconUrl && (
        <img
          src={iconUrl}
          alt={passive.name}
          className="relative z-10 w-3.5 h-3.5 object-contain"
          style={{ imageRendering: 'pixelated' }}
        />
      )}
      <span className="absolute -bottom-1 -right-0.5 z-20 font-mono-num text-[9px] font-bold text-[#fde68a] hud-text-soft leading-none">
        {passive.level}
      </span>
    </div>
  );
}

function WeaponMedallion({ weapon }: { weapon: EquippedWeaponHud }) {
  const previewUrl = getWeaponPreviewUrl(weapon.id);
  const ratio = Math.max(0, Math.min(1, weapon.cooldownRatio));
  const ready = ratio >= 0.98;
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);
  const ringColor = weapon.evolved ? '#facc15' : weapon.accentColor;

  return (
    <div
      className="relative w-12 h-12 flex items-center justify-center pointer-events-auto drop-shadow-[0_6px_14px_rgba(4,10,18,0.72)]"
      title={`${weapon.name} ${weapon.evolved ? '★' : `Lv ${weapon.level}`}`}
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
        <circle
          cx="24"
          cy="24"
          r="21"
          fill={weapon.evolved ? 'rgba(42, 29, 9, 0.82)' : 'rgba(9, 17, 27, 0.72)'}
          stroke={weapon.evolved ? 'rgba(250, 204, 21, 0.45)' : 'rgba(214, 172, 96, 0.28)'}
          strokeWidth="1.2"
        />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={ready ? 2.4 : 1.8}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(-90 24 24)"
          opacity={ready ? 1 : 0.72}
        />
      </svg>

      {previewUrl && (
        <img
          src={previewUrl}
          alt={weapon.name}
          className={`relative z-10 w-7 h-7 object-contain transition-opacity duration-100 ${
            ready ? 'opacity-100' : 'opacity-70'
          }`}
          style={{ imageRendering: 'pixelated' }}
        />
      )}

      <span
        className={`absolute -bottom-0.5 right-0 z-20 font-mono-num text-[10px] font-extrabold leading-none hud-text-soft ${
          weapon.evolved ? 'text-[#fde047]' : 'text-[#f6e4ba]'
        }`}
      >
        {weapon.evolved ? '★' : weapon.level}
      </span>
    </div>
  );
}
