import { useState } from 'react';
import { META_UPGRADE_CATALOG, SHIP_MAP, getMetaUpgradeCost } from '../game/rules';
import { getWeaponPreviewUrl } from '../game/sprites';
import type {
  ChestRewardSnapshot,
  LevelUpChoice,
  MetaProgression,
  MetaUpgradeId,
  RunSummarySnapshot,
} from '../game/types';
import {
  BrassPanel,
  CoinIcon,
  CrystalIcon,
  HangarWrenchIcon,
  KeycapBadge,
  OrnamentalDivider,
  OrnateButton,
  RerollIcon,
  TrophyCrestIcon,
} from './HudFrames';
import { SpriteStackTurntable } from './SpriteStackTurntable';

interface UpgradeModalProps {
  level: number;
  pendingCount: number;
  choices: LevelUpChoice[];
  selectedIndex: number;
  rerollsLeft: number;
  onHighlight?: (index: number) => void;
  onSelect: (choiceId: string) => void;
  onReroll: () => void;
}

export function UpgradeModal({
  level,
  pendingCount,
  choices,
  selectedIndex,
  rerollsLeft,
  onHighlight,
  onSelect,
  onReroll,
}: UpgradeModalProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none flex flex-col items-center justify-end px-4 pb-5 pt-16 sm:px-6 sm:pb-6"
      style={{
        background:
          'linear-gradient(180deg, rgba(6, 12, 20, 0) 0%, rgba(6, 12, 20, 0.72) 48%, rgba(5, 10, 18, 0.92) 100%)',
      }}
      role="dialog"
      aria-modal="false"
      aria-labelledby="upgrade-heading"
    >
      <div className="pointer-events-auto w-full max-w-4xl animate-modal-pop flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono-num text-xs font-bold uppercase tracking-[0.18em] text-[#7dd3fc] hud-text-soft">
              <CrystalIcon className="w-4 h-4 shrink-0" />
              Lv {level}
              {pendingCount > 1 ? ` (+${pendingCount - 1})` : ''}
            </span>
            <span className="h-3.5 w-px bg-[#e4be73]/35" />
            <h2
              id="upgrade-heading"
              className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider uppercase text-[#faf4e6] hud-text-soft"
            >
              Select Upgrade
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline-flex items-center gap-2 text-[11px] font-mono-num text-[#b8cade]/85 hud-text-soft mr-1">
              <span>[A/D] Move</span>
              <span className="opacity-45">·</span>
              <span>[ENTER] Pick</span>
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setCollapsed((prev) => !prev);
              }}
              className="pill-button px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider text-[#d8e5f2] cursor-pointer"
            >
              {collapsed ? 'Show' : 'Peek'}
            </button>

            <button
              type="button"
              disabled={rerollsLeft <= 0}
              onClick={(e) => {
                e.currentTarget.blur();
                onReroll();
              }}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                rerollsLeft > 0
                  ? 'pill-button text-[#f4ead4] cursor-pointer'
                  : 'bg-[#09111b]/45 border border-white/10 text-[#607488] cursor-not-allowed'
              }`}
            >
              <RerollIcon className="w-3.5 h-3.5" />
              <span>Reroll [R]</span>
              <span className="font-mono-num text-[#fde047]">{rerollsLeft}</span>
            </button>
          </div>
        </div>

        {!collapsed && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {choices.map((c, idx) => {
              const isEvo = c.kind === 'weapon_evolution';
              const isSelected = idx === selectedIndex;

              return (
                <div
                  key={c.choiceId}
                  className={`relative transition-all duration-150 ${
                    isSelected ? '-translate-y-2 scale-[1.02] z-10' : 'opacity-65 hover:opacity-90'
                  }`}
                >
                  {isSelected && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 flex flex-col items-center"
                    >
                      <svg viewBox="0 0 18 10" className="w-4 h-2.5 drop-shadow-[0_0_8px_rgba(125,211,252,0.95)]">
                        <polygon points="9,10 1,1 17,1" fill="#7dd3fc" />
                      </svg>
                    </div>
                  )}

                  {isSelected && (
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] overflow-visible"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M 1 14 L 1 1 L 14 1 M 86 1 L 99 1 L 99 14 M 99 86 L 99 99 L 86 99 M 14 99 L 1 99 L 1 86"
                        fill="none"
                        stroke="#7dd3fc"
                        strokeWidth="1.8"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                  )}

                  <button
                    type="button"
                    onMouseEnter={() => onHighlight?.(idx)}
                    onFocus={() => onHighlight?.(idx)}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelect(c.choiceId);
                    }}
                    aria-pressed={isSelected}
                    className={`group relative w-full h-full overflow-hidden rounded-sm text-left p-4 transition-all duration-150 flex flex-col justify-between gap-3 cursor-pointer focus:outline-none backdrop-blur-md ${
                      isEvo ? 'shimmer-sweep ' : ''
                    }${
                      isSelected
                        ? isEvo
                          ? 'bg-gradient-to-b from-[#35260e]/95 via-[#1f1608]/95 to-[#120d05]/98 border-2 border-[#7dd3fc] shadow-[0_0_28px_rgba(125,211,252,0.34),0_14px_30px_rgba(0,0,0,0.65)]'
                          : 'bg-gradient-to-b from-[#1a3047]/95 via-[#101f30]/95 to-[#0a1420]/98 border-2 border-[#7dd3fc] shadow-[0_0_28px_rgba(125,211,252,0.32),0_14px_30px_rgba(0,0,0,0.65)]'
                        : isEvo
                        ? 'bg-gradient-to-b from-[#2a1e0c]/85 via-[#191207]/88 to-[#100b04]/92 border border-white/15'
                        : 'bg-gradient-to-b from-[#122030]/82 via-[#0c1623]/88 to-[#08101a]/92 border border-white/12'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                      style={{
                        background: isSelected
                          ? 'linear-gradient(90deg, transparent, #7dd3fc, transparent)'
                          : isEvo
                          ? 'linear-gradient(90deg, transparent, rgba(250, 204, 21, 0.7), transparent)'
                          : `linear-gradient(90deg, transparent, ${c.accentColor}66, transparent)`,
                      }}
                    />

                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-wider">
                        <span
                          className={`font-mono-num px-1.5 py-0.5 rounded-xs leading-none ${
                            isSelected
                              ? 'bg-[#7dd3fc] text-[#07121e]'
                              : 'bg-white/8 text-[#9cb0c4]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className={
                            isEvo
                              ? 'text-[#fde047]'
                              : c.kind === 'weapon_new'
                              ? 'text-[#ff9c8a]'
                              : c.kind === 'weapon_upgrade'
                              ? 'text-[#f6d379]'
                              : 'text-[#7dd3fc]'
                          }
                        >
                          {isEvo
                            ? '★ Evolution'
                            : c.kind === 'weapon_new'
                            ? 'New Weapon'
                            : `Lv ${c.currentLevel} → ${c.nextLevel}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="p-1 rounded-sm shrink-0 bg-[#08101a]/80 border border-white/10">
                          <SpriteStackTurntable
                            spriteKey={c.spriteKey}
                            size={58}
                            spinSpeed={isSelected ? 1.9 : 1.0}
                            glowColor={isEvo ? '#facc15' : c.accentColor}
                            evolved={isEvo}
                          />
                        </div>

                        <div className="min-w-0">
                          <div
                            className={`text-[10px] font-bold uppercase tracking-wider truncate ${
                              isEvo ? 'text-[#fde047]' : 'text-[#9eb4c9]'
                            }`}
                          >
                            {c.categoryLabel}
                          </div>
                          <h3 className="font-display text-xl font-bold text-[#fbf5e8] leading-tight truncate">
                            {c.name}
                          </h3>
                        </div>
                      </div>

                      <p className="text-xs leading-snug text-[#cddae6] line-clamp-2">{c.summary}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      {c.synergyLabel ? (
                        <span
                          className={`text-[10px] font-semibold tracking-wide truncate ${
                            isEvo ? 'text-[#fde68a]' : 'text-[#8ecbf5]'
                          }`}
                        >
                          {c.synergyLabel}
                        </span>
                      ) : (
                        <span />
                      )}
                      <span
                        className={`text-[10.5px] font-mono-num font-extrabold uppercase tracking-wider shrink-0 transition-colors ${
                          isSelected ? 'text-[#7dd3fc]' : 'text-[#7f94a8]'
                        }`}
                      >
                        {isSelected ? 'ENTER ↵' : isEvo ? 'Evolve' : c.kind === 'weapon_new' ? 'Mount' : 'Upgrade'}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface ChestModalProps {
  reward: ChestRewardSnapshot;
  onClaim: () => void;
}

export function ChestModal({ reward, onClaim }: ChestModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 modal-backdrop-vignette"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chest-heading"
    >
      <div className="w-full max-w-2xl animate-modal-pop">
        <BrassPanel chamfer="md" highlight tone="gold">
          <div className="p-6 sm:p-7 flex flex-col items-center gap-5">
            <div className="flex flex-col items-center text-center gap-1.5">
              <SpriteStackTurntable
                spriteKey="prop:pickup_chest"
                size={90}
                spinSpeed={1.65}
                glowColor="#facc15"
                evolved
              />
              <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#fde047]">
                {reward.fromBoss ? 'Flagship Dreadnought Spoils' : 'Boss Treasure Chest'}
              </span>
              <h2
                id="chest-heading"
                className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide uppercase text-[#faf4e6]"
              >
                Sky Treasure
              </h2>
              <div className="flex items-center gap-3 text-sm font-mono-num pt-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 brass-chamfer-sm bg-[#29200e] border border-[#facc15]/55 text-[#fde047] font-bold">
                  <CoinIcon className="w-3.5 h-3.5" />
                  +{reward.goldBonus} Gold
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 brass-chamfer-sm bg-[#0f2e22] border border-[#34d399]/55 text-[#6ee7b7] font-bold">
                  +{reward.healAmount} HP Repaired
                </span>
              </div>
            </div>

            <OrnamentalDivider />

            {reward.items.length > 0 && (
              <div
                className={`w-full grid gap-3 ${
                  reward.items.length === 1
                    ? 'grid-cols-1 max-w-xs'
                    : reward.items.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-3'
                }`}
              >
                {reward.items.map((item) => {
                  const isEvo = item.kind === 'weapon_evolution';
                  return (
                    <div
                      key={item.choiceId}
                      className={`brass-chamfer-sm p-3.5 flex flex-col items-center text-center gap-2 border ${
                        isEvo
                          ? 'bg-gradient-to-b from-[#3b2c12] to-[#1c1408] border-[#facc15] shadow-[0_0_16px_rgba(250,204,21,0.22)] shimmer-sweep relative overflow-hidden'
                          : 'bg-gradient-to-b from-[#1a2b3f] to-[#0f1a27] border-[#d6ab5c]/55'
                      }`}
                    >
                      <SpriteStackTurntable
                        spriteKey={item.spriteKey}
                        size={84}
                        spinSpeed={isEvo ? 1.9 : 1.4}
                        glowColor={item.accentColor}
                        evolved={isEvo}
                      />
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#f4c668]">
                        {isEvo
                          ? '★ Evolution'
                          : item.kind === 'weapon_new'
                          ? 'New Weapon'
                          : `Lv ${item.currentLevel} → ${item.nextLevel}`}
                      </div>
                      <div className="font-display text-xl font-bold text-[#faf4e6] leading-tight">
                        {item.name}
                      </div>
                      <p className="text-xs text-[#c7d5e2] leading-snug">{item.summary}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <OrnateButton
              variant="crimson"
              shimmer
              chamfer="md"
              onClick={(e) => {
                e.currentTarget.blur();
                onClaim();
              }}
              className="px-11 py-3 font-display text-2xl font-extrabold uppercase tracking-widest"
            >
              Claim [Enter]
            </OrnateButton>
          </div>
        </BrassPanel>
      </div>
    </div>
  );
}

interface HangarModalProps {
  meta: MetaProgression;
  onBuy: (id: MetaUpgradeId) => void;
  onRefund: () => void;
  onClose: () => void;
}

export function HangarModal({ meta, onBuy, onRefund, onClose }: HangarModalProps) {
  const hasAnyUpgrade = META_UPGRADE_CATALOG.some((u) => (meta.levels[u.id] ?? 0) > 0);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 modal-backdrop-vignette"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hangar-heading"
    >
      <div className="w-full max-w-4xl max-h-[92vh] animate-modal-pop">
        <BrassPanel chamfer="md" highlight>
          <div className="p-5 sm:p-7 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#e4be73]">
                  <HangarWrenchIcon className="w-3.5 h-3.5" />
                  <span>
                    Permanent Upgrades · {meta.runsPlayed} runs · {meta.victories} victories · {meta.totalKills} kills
                  </span>
                </div>
                <h2
                  id="hangar-heading"
                  className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide uppercase text-[#faf4e6] mt-0.5"
                >
                  Airship Hangar
                </h2>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="px-3.5 py-2 brass-chamfer-sm bg-[#0c1520] border border-[#facc15]/50 flex items-center gap-2.5">
                  <CoinIcon className="w-5 h-5" />
                  <div className="flex flex-col">
                    <span className="text-[9.5px] uppercase tracking-widest text-[#9fb3c6] leading-none">
                      Treasury
                    </span>
                    <span className="font-mono-num text-xl font-bold leading-tight text-[#fde047]">
                      {meta.gold} Gold
                    </span>
                  </div>
                </div>
                <OrnateButton
                  variant="brass"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onClose();
                  }}
                  aria-label="Close Hangar"
                  className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider"
                >
                  Close
                </OrnateButton>
              </div>
            </div>

            <OrnamentalDivider />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {META_UPGRADE_CATALOG.map((up) => {
                const curLv = meta.levels[up.id] ?? 0;
                const maxed = curLv >= up.maxLevel;
                const cost = getMetaUpgradeCost(up.id, curLv);
                const canAfford = !maxed && meta.gold >= cost;

                return (
                  <div
                    key={up.id}
                    className={`brass-chamfer-sm p-4 flex flex-col justify-between gap-3 border transition-colors ${
                      maxed
                        ? 'bg-gradient-to-b from-[#172b24] to-[#0d1915] border-[#34d399]/55'
                        : canAfford
                        ? 'bg-gradient-to-b from-[#1b2c40] to-[#0f1926] border-[#d8ad5c]/60'
                        : 'bg-gradient-to-b from-[#13202f] to-[#0b131e] border-[#7c9bb8]/28'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="brass-chamfer-sm bg-[#09111b] border border-[#d6ab5c]/30 p-1 shrink-0">
                        <SpriteStackTurntable
                          spriteKey={up.iconSpriteKey}
                          size={66}
                          spinSpeed={1.25}
                          glowColor={up.accentColor}
                          evolved={maxed}
                        />
                      </div>
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="font-display text-xl font-bold text-[#faf4e6] leading-tight">
                          {up.name}
                        </div>
                        <p className="text-xs text-[#c5d4e3] leading-snug">{up.summary}</p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          {Array.from({ length: up.maxLevel }).map((_, i) => (
                            <span
                              key={i}
                              className={`h-1.5 w-4 rounded-xs ${
                                i < curLv
                                  ? maxed
                                    ? 'bg-[#34d399] shadow-[0_0_6px_rgba(52,211,153,0.6)]'
                                    : 'bg-[#f4c668] shadow-[0_0_6px_rgba(244,198,104,0.45)]'
                                  : 'bg-[#0a121c] border border-white/15'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="font-mono-num text-[11px] font-bold text-[#b8cade]">
                          Lv {curLv}/{up.maxLevel}
                        </span>
                      </div>

                      <OrnateButton
                        variant={maxed ? 'ghost' : canAfford ? 'crimson' : 'brass'}
                        disabled={!canAfford}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onBuy(up.id);
                        }}
                        className={`w-full py-2 px-3 text-xs font-bold uppercase tracking-wider ${
                          maxed ? '!bg-[#152b23] !text-[#6ee7b7] !border-[#34d399]/50 !cursor-default' : ''
                        }`}
                      >
                        {maxed ? '★ Max Level' : `Upgrade · ${cost} Gold`}
                      </OrnateButton>
                    </div>
                  </div>
                );
              })}
            </div>

            <OrnamentalDivider />

            <div className="flex items-center justify-between gap-4">
              <OrnateButton
                variant="ghost"
                disabled={!hasAnyUpgrade}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRefund();
                }}
                className="px-4 py-2 text-xs font-bold uppercase tracking-wider"
              >
                Refund All (100% Gold)
              </OrnateButton>

              <OrnateButton
                variant="brass"
                chamfer="md"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onClose();
                }}
                className="px-6 py-2.5 font-display text-lg font-bold uppercase tracking-wider"
              >
                Back to Deck
              </OrnateButton>
            </div>
          </div>
        </BrassPanel>
      </div>
    </div>
  );
}

interface PauseModalProps {
  level: number;
  wave: number;
  score: number;
  onResume: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  level,
  wave,
  score,
  onResume,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-6 modal-backdrop-vignette"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-heading"
    >
      <div className="w-full max-w-sm animate-modal-pop">
        <BrassPanel chamfer="md" highlight>
          <div className="p-6 sm:p-7 flex flex-col gap-5">
            <div className="flex flex-col items-center text-center gap-1.5">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e4be73]">
                Sortie Halted
              </span>
              <h2
                id="pause-heading"
                className="font-display text-4xl font-extrabold tracking-wider uppercase text-[#faf4e6]"
              >
                Paused
              </h2>
              <div className="flex items-center gap-2 text-xs text-[#bfd0e0] font-mono-num pt-1">
                <span className="px-2 py-0.5 brass-chamfer-sm bg-[#0d1724] border border-[#d6ab5c]/30">
                  Lv {level}
                </span>
                <span className="px-2 py-0.5 brass-chamfer-sm bg-[#0d1724] border border-[#d6ab5c]/30">
                  Wave {wave}
                </span>
                <span className="px-2 py-0.5 brass-chamfer-sm bg-[#0d1724] border border-[#d6ab5c]/30 text-[#fde68a]">
                  {score.toLocaleString()} pts
                </span>
              </div>
            </div>

            <OrnamentalDivider />

            <div className="flex flex-col gap-2.5">
              <OrnateButton
                variant="crimson"
                shimmer
                chamfer="md"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onResume();
                }}
                className="w-full py-3 px-5 font-display text-2xl font-extrabold uppercase tracking-widest"
              >
                Resume
              </OrnateButton>
              <OrnateButton
                variant="ghost"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReturnTitle();
                }}
                className="w-full py-2.5 px-5 text-xs font-bold uppercase tracking-wider"
              >
                Return to Title
              </OrnateButton>
            </div>
          </div>
        </BrassPanel>
      </div>
    </div>
  );
}

interface EndRunModalProps {
  summary: RunSummarySnapshot;
  onRestart: () => void;
  onContinueEndless?: () => void;
  onOpenHangar: () => void;
  onReturnTitle: () => void;
}

export function EndRunModal({
  summary,
  onRestart,
  onContinueEndless,
  onOpenHangar,
  onReturnTitle,
}: EndRunModalProps) {
  const isVictory = summary.outcome === 'victory';
  const mins = Math.floor(summary.elapsedSeconds / 60);
  const secs = summary.elapsedSeconds % 60;
  const formattedTime = `${mins}:${String(secs).padStart(2, '0')}`;
  const shipName = SHIP_MAP[summary.shipId]?.name ?? 'Corsair Frigate';
  const topWeapons = summary.weaponBreakdown.slice(0, 4);
  const maxWeaponDmg = Math.max(1, ...topWeapons.map((w) => w.totalDamage));

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 modal-backdrop-vignette"
      role="dialog"
      aria-modal="true"
      aria-labelledby="endrun-heading"
    >
      <div className="w-full max-w-lg max-h-[92vh] animate-modal-pop">
        <BrassPanel chamfer="md" highlight tone={isVictory ? 'gold' : 'crimson'}>
          <div className="p-6 sm:p-7 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                {isVictory && <TrophyCrestIcon className="w-4 h-4 text-[#fde047]" />}
                <span
                  className={`text-[11px] font-extrabold uppercase tracking-[0.2em] ${
                    isVictory ? 'text-[#6ee7b7]' : 'text-[#fca5a5]'
                  }`}
                >
                  {isVictory ? 'Colossal Boss defeated' : 'Airship downed'} · {shipName} · {summary.mapName}
                </span>
              </div>
              <h2
                id="endrun-heading"
                className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide uppercase text-[#faf4e6]"
              >
                {isVictory ? 'Victory of the Winds' : 'Run Over'}
              </h2>
              {isVictory && summary.unlockedMapName && (
                <div className="mt-1 inline-flex items-center gap-2 px-3 py-1.5 brass-chamfer-sm bg-[#29200e] border border-[#facc15]/65 text-xs font-bold uppercase tracking-wider text-[#fde047]">
                  <TrophyCrestIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>New Realm Unlocked: {summary.unlockedMapName}</span>
                </div>
              )}
              {isVictory && summary.unlockedRewardLabel && (
                <div className="mt-1 inline-flex items-center gap-2 px-3 py-1.5 brass-chamfer-sm bg-[#102836] border border-[#38bdf8]/65 text-xs font-bold uppercase tracking-wider text-[#7dd3fc]">
                  <CrystalIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{summary.unlockedRewardLabel}</span>
                </div>
              )}
              {!isVictory && summary.bossHpPercent !== undefined && (
                <p className="text-xs text-[#e2c99e]">
                  {summary.bossName ?? 'Final Boss'} remained at {summary.bossHpPercent}% hull.
                </p>
              )}
            </div>

            <OrnamentalDivider />

            <div className="grid grid-cols-3 gap-2.5">
              <StatTile label="Score" value={summary.score.toLocaleString()} highlight />
              <StatTile label="Gold Earned" value={`+${summary.goldEarned}`} gold />
              <StatTile label="Level" value={`Lv ${summary.levelReached}`} />
              <StatTile label="Kills" value={String(summary.kills)} />
              <StatTile
                label="Weapons / Evo"
                value={`${summary.weaponsCount}/6${summary.evolutionsCount > 0 ? ` · ${summary.evolutionsCount}★` : ''}`}
              />
              <StatTile label="Duration" value={formattedTime} />
            </div>

            {topWeapons.length > 0 && (
              <div className="flex flex-col gap-2 pt-1">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#d9b873]">
                  Damage by Weapon (DPS)
                </span>
                <div className="flex flex-col gap-2">
                  {topWeapons.map((w) => {
                    const pct = Math.max(6, Math.round((w.totalDamage / maxWeaponDmg) * 100));
                    const iconUrl = getWeaponPreviewUrl(w.id);
                    return (
                      <div key={w.id} className="flex items-center gap-2.5">
                        {iconUrl && (
                          <div className="w-8 h-8 brass-chamfer-sm bg-[#0b131e] border border-[#d6ab5c]/30 flex items-center justify-center shrink-0">
                            <img
                              src={iconUrl}
                              alt={w.name}
                              className="w-6 h-6 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          </div>
                        )}
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-bold text-[#f3ece0] truncate">
                              {w.evolved ? `★ ${w.name}` : w.name}
                            </span>
                            <span className="font-mono-num text-[#d8e3ee] shrink-0 font-bold">
                              {w.dps} DPS
                            </span>
                          </div>
                          <div className="relative h-2 w-full rounded-xs gauge-glass-track border border-white/10 overflow-hidden">
                            <div
                              className="h-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: w.evolved ? '#facc15' : w.accentColor,
                              }}
                            />
                            <div aria-hidden="true" className="pointer-events-none absolute inset-0 gauge-glass-sheen" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <OrnamentalDivider />

            <div className="flex flex-col gap-2.5">
              <OrnateButton
                variant="crimson"
                shimmer
                chamfer="md"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="w-full py-3 px-6 font-display text-2xl font-extrabold uppercase tracking-widest"
              >
                {isVictory ? 'Play Again' : 'Try Again'}
              </OrnateButton>

              <div className="grid grid-cols-2 gap-2.5">
                <OrnateButton
                  variant="brass"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenHangar();
                  }}
                  className="py-2.5 px-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 text-[#fde047]"
                >
                  <CoinIcon className="w-3.5 h-3.5" />
                  <span>Hangar ({summary.totalGold})</span>
                </OrnateButton>

                {isVictory && onContinueEndless ? (
                  <OrnateButton
                    variant="aether"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onContinueEndless();
                    }}
                    className="py-2.5 px-4 text-xs font-bold uppercase tracking-wider"
                  >
                    Endless Mode
                  </OrnateButton>
                ) : (
                  <OrnateButton
                    variant="ghost"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onReturnTitle();
                    }}
                    className="py-2.5 px-4 text-xs font-bold uppercase tracking-wider"
                  >
                    Main Menu
                  </OrnateButton>
                )}
              </div>

              {isVictory && onContinueEndless && (
                <OrnateButton
                  variant="ghost"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onReturnTitle();
                  }}
                  className="w-full py-2 px-5 text-xs font-bold uppercase tracking-wider"
                >
                  Main Menu
                </OrnateButton>
              )}
            </div>
          </div>
        </BrassPanel>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  highlight = false,
  gold = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  gold?: boolean;
}) {
  return (
    <div className="brass-chamfer-sm bg-[#0c1522]/85 border border-[#d6ab5c]/28 px-3 py-2 flex flex-col gap-0.5">
      <span className="text-[10px] font-bold uppercase tracking-wider text-[#9db0c2]">{label}</span>
      <span
        className={`font-mono-num text-lg font-bold leading-tight ${
          gold ? 'text-[#fde047]' : highlight ? 'text-[#f4c668]' : 'text-[#f5efe2]'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
