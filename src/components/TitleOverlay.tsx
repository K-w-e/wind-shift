import { MAP_CATALOG, MAP_MAP, SHIP_CATALOG, WEAPON_MAP, isMapUnlocked, isShipUnlocked } from '../game/rules';
import type { MapDef, MapId, MetaProgression, ShipId } from '../game/types';
import { CoinIcon, HangarWrenchIcon, TrophyCrestIcon } from './HudFrames';
import { SpriteStackTurntable } from './SpriteStackTurntable';

interface TitleOverlayProps {
  selectedShip: ShipId;
  selectedMap: MapId;
  meta: MetaProgression;
  onSelectShip: (id: ShipId) => void;
  onSelectMap: (id: MapId) => void;
  onUnlockMap: (id: MapId) => void;
  onOpenHangar: () => void;
  onStart: () => void;
}

export function TitleOverlay({
  selectedShip,
  selectedMap,
  meta,
  onSelectShip,
  onSelectMap,
  onUnlockMap,
  onOpenHangar,
  onStart,
}: TitleOverlayProps) {
  const activeShip = SHIP_CATALOG.find((s) => s.id === selectedShip) ?? SHIP_CATALOG[0];
  const activeMap = MAP_MAP[selectedMap] ?? MAP_CATALOG[0];
  const hpRatio = Math.min(1, activeShip.baseHp / 185);
  const speedRatio = Math.min(1, activeShip.speedMul / 1.25);
  const dmgRatio = Math.min(1, activeShip.damageMul / 1.25);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-10">
      <div
        className="fixed inset-y-0 left-0 w-[56%] max-w-[700px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(7, 13, 22, 0.72) 0%, rgba(8, 16, 26, 0.44) 55%, rgba(8, 16, 26, 0) 100%)',
        }}
      />

      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="h-[1px] w-7 bg-gradient-to-r from-[#e6be6c] to-transparent" />
          <span className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-[#e6c57a] hud-text-soft">
            3D Aerial Roguelike
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-4">
          {meta.bestScore > 0 && (
            <div className="flex items-center gap-1.5 font-mono-num text-xs font-bold text-[#fde68a] hud-text-soft">
              <TrophyCrestIcon className="w-3.5 h-3.5 text-[#facc15]" />
              <span>{meta.bestScore.toLocaleString()}</span>
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenHangar();
            }}
            className="pill-button flex items-center gap-2.5 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider text-[#f3ead6] cursor-pointer backdrop-blur-xs"
          >
            <HangarWrenchIcon className="w-3.5 h-3.5 text-[#f4c668]" />
            <span>Hangar</span>
            <span className="h-3 w-px bg-[#e4be73]/35" />
            <span className="inline-flex items-center gap-1 font-mono-num text-[#fde047]">
              <CoinIcon className="w-3.5 h-3.5" />
              {meta.gold}
            </span>
          </button>
        </div>
      </div>

      <div className="relative z-10 max-w-[640px] flex flex-col items-start gap-4 my-auto">
        <div className="flex flex-col items-start gap-2.5">
          <svg
            viewBox="0 0 390 116"
            className="w-[270px] sm:w-[335px] h-auto overflow-visible drop-shadow-[0_6px_18px_rgba(4,9,16,0.75)]"
            role="img"
            aria-label="Wind Shift"
          >
            <defs>
              <linearGradient id="title-brass-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="48%" stopColor="#d9a648" />
                <stop offset="100%" stopColor="#7a5216" />
              </linearGradient>
              <linearGradient id="title-word-wind" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#f4ead4" />
                <stop offset="100%" stopColor="#c7d5e2" />
              </linearGradient>
              <linearGradient id="title-word-shift" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="55%" stopColor="#f0b952" />
                <stop offset="100%" stopColor="#b87821" />
              </linearGradient>
              <radialGradient id="crest-bg" cx="50%" cy="40%" r="60%">
                <stop offset="0%" stopColor="rgba(35, 58, 84, 0.85)" />
                <stop offset="72%" stopColor="rgba(16, 27, 41, 0.9)" />
                <stop offset="100%" stopColor="rgba(8, 14, 22, 0.95)" />
              </radialGradient>
            </defs>

            <g transform="translate(50, 56)">
              <circle cx="0" cy="0" r="43" fill="none" stroke="rgba(244,198,104,0.24)" strokeWidth="1" strokeDasharray="4 4" className="animate-crest-orbit" />
              <circle cx="0" cy="0" r="38" fill="url(#title-brass-ring)" />
              <circle cx="0" cy="0" r="34.5" fill="url(#crest-bg)" />
              <circle cx="0" cy="0" r="28" fill="none" stroke="rgba(230,190,108,0.28)" strokeWidth="1" />
              <polygon points="0,-30 5.5,-5.5 30,0 5.5,5.5 0,30 -5.5,5.5 -30,0 -5.5,-5.5" fill="#d9a648" opacity="0.28" />
              <g transform="rotate(-24)">
                <line x1="-22" y1="0" x2="20" y2="0" stroke="#f8f2e4" strokeWidth="3" strokeLinecap="round" />
                <polygon points="29,0 12,-7.5 16.5,0 12,7.5" fill="#e54835" stroke="#0d1622" strokeWidth="1.2" />
                <polygon points="-26,0 -16,-5.5 -18.5,0 -16,5.5" fill="#7dd3fc" stroke="#0d1622" strokeWidth="0.9" />
              </g>
              <circle cx="0" cy="0" r="4.6" fill="url(#title-brass-ring)" stroke="#0d1622" strokeWidth="1.5" />
              <circle cx="-1" cy="-1" r="1.4" fill="#fffbeb" opacity="0.9" />
            </g>

            <text
              x="104"
              y="53"
              fill="url(#title-word-wind)"
              stroke="#0a131f"
              strokeWidth="4.5"
              paintOrder="stroke fill"
              fontFamily="var(--font-display)"
              fontSize="54"
              fontWeight="800"
              letterSpacing="2.5"
            >
              WIND
            </text>
            <text
              x="104"
              y="99"
              fill="url(#title-word-shift)"
              stroke="#0a131f"
              strokeWidth="4.5"
              paintOrder="stroke fill"
              fontFamily="var(--font-display)"
              fontSize="54"
              fontWeight="800"
              letterSpacing="4"
            >
              SHIFT
            </text>
          </svg>

          <p className="text-[13px] leading-relaxed text-[#dce8f5]/90 max-w-[44ch] hud-text-soft">
            Ride shifting sky currents, evolve your airship arsenal, and hunt roaming dreadnoughts.
          </p>
        </div>

        <div className="pointer-events-auto w-full flex flex-col gap-4">
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {SHIP_CATALOG.map((ship) => {
              const active = ship.id === selectedShip;
              const unlocked = isShipUnlocked(meta, ship.id);
              const starterName = WEAPON_MAP[ship.starterWeapon].shortName;
              const reqMapName = ship.unlockMapId ? MAP_MAP[ship.unlockMapId]?.name : null;

              return (
                <button
                  key={ship.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (unlocked) onSelectShip(ship.id);
                  }}
                  title={unlocked ? `${ship.name} · ${ship.perk}` : `Clear ${reqMapName ?? 'map'} to unlock`}
                  aria-pressed={active}
                  className={`group relative py-2.5 px-1.5 rounded-xl flex flex-col items-center gap-1 transition-all duration-150 focus:outline-none border backdrop-blur-xs ${
                    active
                      ? 'opacity-100 -translate-y-1 bg-gradient-to-b from-[#1a334e]/88 to-[#0b1726]/94 border-[#7dd3fc]/75 shadow-[0_0_22px_rgba(125,211,252,0.24)] cursor-pointer'
                      : unlocked
                      ? 'opacity-75 hover:opacity-95 bg-[#09131f]/50 hover:bg-[#102032]/75 border-white/12 hover:border-[#7dd3fc]/45 cursor-pointer'
                      : 'opacity-45 bg-[#070d16]/55 border-white/10 cursor-not-allowed'
                  }`}
                >
                  <div
                    className={`relative rounded-full p-0.5 transition-all ${
                      active
                        ? 'bg-[#0b1826]/70 shadow-[0_0_20px_rgba(125,211,252,0.22)]'
                        : 'bg-[#09131f]/40'
                    }`}
                  >
                    <svg
                      viewBox="0 0 88 88"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      aria-hidden="true"
                    >
                      <circle
                        cx="44"
                        cy="44"
                        r="42"
                        fill="none"
                        stroke={active ? '#7dd3fc' : 'rgba(214, 172, 96, 0.25)'}
                        strokeWidth={active ? '1.8' : '1'}
                        strokeDasharray={active ? 'none' : '4 4'}
                      />
                    </svg>
                    <SpriteStackTurntable
                      spriteKey={ship.spriteKey}
                      size={56}
                      spinSpeed={active ? 1.5 : unlocked ? 0.75 : 0.25}
                      glowColor={active ? '#7dd3fc' : '#94a3b8'}
                      evolved={active}
                    />
                    {!unlocked && (
                      <svg
                        viewBox="0 0 24 24"
                        className="absolute inset-0 m-auto w-5 h-5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                        aria-hidden="true"
                      >
                        <rect x="5" y="11" width="14" height="10" rx="2" fill="#0b131f" stroke="#fde047" strokeWidth="1.6" />
                        <path d="M8 11 V8 A4 4 0 0 1 16 8 V11" fill="none" stroke="#fde047" strokeWidth="1.8" />
                      </svg>
                    )}
                  </div>

                  <div className="text-center w-full min-w-0">
                    <div
                      className={`font-display text-xs font-bold leading-tight truncate hud-text-soft ${
                        active ? 'text-[#faf4e6]' : 'text-[#c2d2e2]'
                      }`}
                    >
                      {ship.name}
                    </div>
                    <div className="text-[9px] font-semibold uppercase tracking-wider text-[#e4be73] truncate hud-text-soft">
                      {unlocked ? starterName : reqMapName ?? 'Locked'}
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`h-[2px] w-8 rounded-full transition-all ${
                      active
                        ? 'bg-[#7dd3fc] shadow-[0_0_10px_#7dd3fc]'
                        : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 py-2.5 border-y border-[#e6be6c]/22">
            <div className="flex items-center justify-between gap-3 text-xs hud-text-soft">
              <span className="text-[#e6f0f8] truncate">{activeShip.perk}</span>
              <span className="font-mono-num text-[11px] font-bold text-[#6ee7b7] shrink-0">
                {activeShip.baseHp} HP
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <MiniStatSvg label="Hull" ratio={hpRatio} color="#34d399" />
              <MiniStatSvg label="Speed" ratio={speedRatio} color="#38bdf8" />
              <MiniStatSvg label="Power" ratio={dmgRatio} color="#f4b94c" />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#e6c57a] hud-text-soft">
              <span>
                {activeMap.name} · <span style={{ color: activeMap.accentColor }}>{activeMap.difficultyLabel}</span>
              </span>
              <span className="font-mono-num text-[10px] text-[#cfe0f0]">
                Boss: {activeMap.finalBossName}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {MAP_CATALOG.map((map) => {
                const unlocked = isMapUnlocked(meta, map.id);
                const cleared = meta.clearedMaps.includes(map.id);
                const active = map.id === selectedMap;
                const canBuy = !unlocked && meta.gold >= map.unlockGoldCost;
                const prevMapName = map.unlockPrevMapId ? MAP_MAP[map.unlockPrevMapId]?.name : null;

                return (
                  <button
                    key={map.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (unlocked) {
                        onSelectMap(map.id);
                      } else if (canBuy) {
                        onUnlockMap(map.id);
                      }
                    }}
                    title={
                      unlocked
                        ? `${map.name} (${map.difficultyLabel}) · ${map.description}`
                        : `Beat ${prevMapName ?? 'previous realm'} or unlock for ${map.unlockGoldCost} Gold`
                    }
                    className={`relative p-2 rounded-lg flex flex-col items-center gap-1 transition-all duration-150 border backdrop-blur-xs text-center ${
                      active
                        ? 'opacity-100 -translate-y-0.5 bg-[#12263c]/90 border-[#f4c668] shadow-[0_0_18px_rgba(244,198,104,0.28)] cursor-pointer'
                        : unlocked
                        ? 'opacity-80 hover:opacity-100 bg-[#09131f]/60 hover:bg-[#102032]/80 border-white/14 hover:border-[#e6be6c]/55 cursor-pointer'
                        : canBuy
                        ? 'opacity-90 hover:opacity-100 bg-[#1a1624]/75 hover:bg-[#271e36]/85 border-[#facc15]/55 cursor-pointer'
                        : 'opacity-55 bg-[#070e18]/65 border-white/10 cursor-not-allowed'
                    }`}
                  >
                    <MapBiomeEmblem map={map} locked={!unlocked} cleared={cleared} />
                    <div className="w-full min-w-0">
                      <div className="font-display text-[11px] font-bold text-[#faf4e6] leading-tight truncate hud-text-soft">
                        {map.name}
                      </div>
                      {unlocked ? (
                        <div
                          className="font-mono-num text-[9px] font-bold tracking-wider uppercase"
                          style={{ color: map.accentColor }}
                        >
                          T{map.difficultyTier}
                        </div>
                      ) : (
                        <div
                          className={`inline-flex items-center justify-center gap-0.5 font-mono-num text-[9px] font-bold ${
                            canBuy ? 'text-[#fde047]' : 'text-[#9db4c9]'
                          }`}
                        >
                          <CoinIcon className="w-2.5 h-2.5 shrink-0" />
                          <span>{map.unlockGoldCost}</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-3 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="crimson-cta shimmer-sweep px-12 py-3.5 font-display text-2xl font-extrabold tracking-[0.22em] uppercase cursor-pointer inline-flex items-center gap-3"
            >
              <span>Launch</span>
            </button>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex items-center flex-wrap gap-x-3 gap-y-1 font-mono-num text-[11px] text-[#c7d7e6]/80 hud-text-soft">
        <span>WASD Fly</span>
        <span className="opacity-40">·</span>
        <span>SPACE / SHIFT Altitude</span>
        <span className="opacity-40">·</span>
        <span>E Dash</span>
        <span className="opacity-40">·</span>
        <span>P Pause</span>
      </div>
    </div>
  );
}

function MapBiomeEmblem({
  map,
  locked,
  cleared,
}: {
  map: MapDef;
  locked: boolean;
  cleared: boolean;
}) {
  const pal = map.environment.skyPalettes[0];
  const gradId = `map-sky-${map.id}`;

  return (
    <div className="relative w-11 h-11 flex items-center justify-center">
      <svg viewBox="0 0 48 48" className="w-11 h-11 overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={pal.zenith} />
            <stop offset="55%" stopColor={pal.midSky} />
            <stop offset="100%" stopColor={pal.horizon} />
          </linearGradient>
        </defs>
        <circle
          cx="24"
          cy="24"
          r="21"
          fill={`url(#${gradId})`}
          stroke={locked ? 'rgba(148,163,184,0.45)' : map.accentColor}
          strokeWidth="1.6"
          opacity={locked ? 0.55 : 1}
        />
        {map.id === 'azure_archipelago' && (
          <g opacity={locked ? 0.45 : 0.95}>
            <circle cx="33" cy="14" r="4" fill="#fef08a" />
            <polygon points="12,30 24,22 36,30 28,36 18,36" fill="#5c7c48" stroke="#0d1826" strokeWidth="1" />
            <path d="M10 34 Q24 30 38 34" fill="none" stroke="#e8f6ff" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {map.id === 'iron_metropolis' && (
          <g opacity={locked ? 0.45 : 0.95}>
            <rect x="11" y="22" width="7" height="17" fill="#1e2d40" stroke="#7dd3fc" strokeWidth="0.9" />
            <rect x="20" y="13" width="9" height="26" fill="#273a52" stroke="#f59e0b" strokeWidth="1" />
            <line x1="24.5" y1="7" x2="24.5" y2="13" stroke="#fde047" strokeWidth="1.4" />
            <circle cx="24.5" cy="7" r="1.4" fill="#ff4d4d" />
            <rect x="31" y="20" width="6" height="19" fill="#1e2d40" stroke="#7dd3fc" strokeWidth="0.9" />
            <rect x="22" y="17" width="2" height="2" fill="#ffd480" />
            <rect x="25" y="17" width="2" height="2" fill="#7dd3fc" />
            <rect x="22" y="22" width="2" height="2" fill="#ffd480" />
            <rect x="25" y="22" width="2" height="2" fill="#ffd480" />
            <rect x="13" y="26" width="2" height="2" fill="#ffd480" />
            <rect x="33" y="24" width="2" height="2" fill="#7dd3fc" />
          </g>
        )}
        {map.id === 'crimson_caldera' && (
          <g opacity={locked ? 0.45 : 0.95}>
            <polygon points="10,34 20,17 26,24 31,14 39,34" fill="#451a17" stroke="#fb923c" strokeWidth="1" />
            <path d="M19 20 L22 28 L25 22 L29 29" fill="none" stroke="#ff9e52" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}
        {map.id === 'frostbite_spire' && (
          <g opacity={locked ? 0.45 : 0.95}>
            <path d="M10 15 Q24 9 38 16" fill="none" stroke="#6ee7b7" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
            <polygon points="24,13 31,27 24,37 17,27" fill="#cffafe" stroke="#0e7490" strokeWidth="1.2" />
            <line x1="24" y1="15" x2="24" y2="35" stroke="#38bdf8" strokeWidth="1" />
          </g>
        )}
        {map.id === 'aether_maelstrom' && (
          <g opacity={locked ? 0.45 : 0.95}>
            <circle cx="24" cy="24" r="11" fill="none" stroke="#c084fc" strokeWidth="1.6" strokeDasharray="5 3" />
            <polygon points="26,11 18,24 24,24 21,37 31,22 25,22" fill="#e9d5ff" stroke="#7e22ce" strokeWidth="1" />
          </g>
        )}
        {locked && (
          <g transform="translate(17, 16)">
            <rect x="2" y="7" width="10" height="8" rx="1.5" fill="#0b131f" stroke="#fde047" strokeWidth="1.3" />
            <path d="M4.5 7 V4.8 A2.5 2.5 0 0 1 9.5 4.8 V7" fill="none" stroke="#fde047" strokeWidth="1.4" />
          </g>
        )}
        {!locked && cleared && (
          <polygon
            points="39,6 40.6,9.4 44.3,9.9 41.6,12.5 42.3,16.2 39,14.4 35.7,16.2 36.4,12.5 33.7,9.9 37.4,9.4"
            fill="#facc15"
            stroke="#0b131f"
            strokeWidth="1"
          />
        )}
      </svg>
    </div>
  );
}

function MiniStatSvg({
  label,
  ratio,
  color,
}: {
  label: string;
  ratio: number;
  color: string;
}) {
  const clamped = Math.max(0.1, Math.min(1, ratio));
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] font-bold uppercase tracking-wider text-[#9db4c9] hud-text-soft shrink-0">
        {label}
      </span>
      <svg viewBox="0 0 80 5" className="w-full h-1.5 overflow-visible" aria-hidden="true">
        <polygon points="0,0 80,0 77,5 0,5" fill="rgba(7, 14, 23, 0.72)" />
        <polygon points={`0,0 ${80 * clamped},0 ${Math.max(0, 80 * clamped - 3)},5 0,5`} fill={color} />
      </svg>
    </div>
  );
}
