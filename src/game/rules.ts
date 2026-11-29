import balanceConfig from './balanceConfig.json';
import bossConfig from './bossConfig.json';
import mapsConfig from './mapsConfig.json';
import rewardsConfig from './rewardsConfig.json';
import type {
  BossArchetypeDef,
  DifficultyMode,
  EnemyKind,
  FinalBossPhaseDef,
  LevelUpChoice,
  MapDef,
  MapId,
  MetaProgression,
  MetaUpgradeDef,
  MetaUpgradeId,
  PassiveDef,
  PassiveId,
  PickupKind,
  PlayerBuildState,
  ShipDef,
  ShipId,
  WaveConfig,
  WeaponDef,
  WeaponId,
  WeatherDef,
  WeatherKind,
  WindAlignmentResult,
  WindRelation,
  WindStanceModifiers,
  WindState,
  WindStratum,
  WindStratumSample,
} from './types';

export const MAP_CATALOG: MapDef[] = mapsConfig.maps as MapDef[];
export const MAP_MAP: Record<MapId, MapDef> = Object.fromEntries(
  MAP_CATALOG.map((m) => [m.id, m]),
) as Record<MapId, MapDef>;
export const DEFAULT_MAP_ID: MapId = mapsConfig.defaultMapId as MapId;
export const FINAL_BOSS_CONFIG = bossConfig;
export const FINAL_BOSS_PHASES: FinalBossPhaseDef[] = bossConfig.phases as FinalBossPhaseDef[];
export const TIER_MASTERIES = rewardsConfig.tierMasteries;

export const TOTAL_CAMPAIGN_WAVES = 5;
export const MAX_WEAPON_SLOTS = 6;
export const MAX_PASSIVE_SLOTS = 6;
export const WIND_WARNING_SECONDS = 4.0;
export const MIN_FLIGHT_ALTITUDE = 8;
export const MAX_FLIGHT_ALTITUDE = 92;

export const SHIP_CATALOG: ShipDef[] = [
  {
    id: 'frigate',
    spriteKey: 'player_frigate',
    name: 'Corsair Frigate',
    role: 'Balanced',
    perk: '+12% tailwind thrust · Weapon: Broadside Cannons',
    starterWeapon: 'broadside_cannons',
    baseHp: 115,
    speedMul: 1.0,
    turnMul: 1.0,
    damageMul: 1.0,
    areaMul: 1.0,
    critBonus: 0.06,
    tailwindExtra: 0.12,
  },
  {
    id: 'interceptor',
    spriteKey: 'player_interceptor',
    name: 'Storm Interceptor',
    role: 'Fast · Critical',
    perk: '+16% speed & turn, +12% crit · Weapon: Sky Gatling',
    starterWeapon: 'sky_turret',
    baseHp: 95,
    speedMul: 1.16,
    turnMul: 1.18,
    damageMul: 0.96,
    areaMul: 0.96,
    critBonus: 0.18,
    tailwindExtra: 0.08,
  },
  {
    id: 'galleon',
    spriteKey: 'player_galleon',
    name: 'Armored Galleon',
    role: 'Heavy · Area',
    perk: '150 HP, +15% damage & area · Weapon: Cyclone Blades',
    starterWeapon: 'blade_orbitals',
    baseHp: 150,
    speedMul: 0.9,
    turnMul: 0.88,
    damageMul: 1.15,
    areaMul: 1.16,
    critBonus: 0.04,
    tailwindExtra: 0.04,
  },
  {
    id: 'sky_lancer',
    spriteKey: 'player_lancer',
    name: 'Aegis Sky-Lancer',
    role: 'Piercing · Ace',
    perk: '+18% speed, +12% dmg, +14% crit · Weapon: Gale Harpoon',
    starterWeapon: 'gale_harpoon',
    baseHp: 120,
    speedMul: 1.18,
    turnMul: 1.15,
    damageMul: 1.12,
    areaMul: 1.04,
    critBonus: 0.14,
    tailwindExtra: 0.16,
    unlockMapId: rewardsConfig.shipUnlocks.sky_lancer.requiredClearedMapId as MapId,
  },
  {
    id: 'tempest_dreadnought',
    spriteKey: 'player_dreadnought',
    name: 'Tempest Dreadnought',
    role: 'Colossal · Storm',
    perk: '185 HP, +22% dmg & +24% area · Weapon: Lightning Coil',
    starterWeapon: 'tesla_spire',
    baseHp: 185,
    speedMul: 0.94,
    turnMul: 0.92,
    damageMul: 1.22,
    areaMul: 1.24,
    critBonus: 0.08,
    tailwindExtra: 0.1,
    unlockMapId: rewardsConfig.shipUnlocks.tempest_dreadnought.requiredClearedMapId as MapId,
  },
];

export const SHIP_MAP: Record<ShipId, ShipDef> = Object.fromEntries(
  SHIP_CATALOG.map((s) => [s.id, s]),
) as Record<ShipId, ShipDef>;

export const WEAPON_CATALOG: WeaponDef[] = [
  {
    id: 'broadside_cannons',
    name: 'Broadside Cannons',
    shortName: 'Broadside',
    evolvedName: 'Solar Broadsides',
    evolvedShortName: 'Solar',
    evolvedSummary: 'Evolved! Explosive incendiary salvos from BOTH broadsides with shockwaves.',
    synergyPassive: 'powder_keg',
    roleLabel: 'Weapon · Artillery',
    summary: 'Automatically fires heavy wind-drifting salvos from your broadsides.',
    upgradeSummary: '+1 cannon per broadside, +20% damage, and faster reload.',
    maxLevel: 6,
    accentColor: '#f4b94c',
  },
  {
    id: 'sky_turret',
    name: 'Sky Gatling',
    shortName: 'Gatling',
    evolvedName: 'Celestial Vulcan',
    evolvedShortName: 'Vulcan',
    evolvedSummary: 'Evolved! Hyper-rapid piercing barrage shredding swarms in full 3D.',
    synergyPassive: 'rapid_breech',
    roleLabel: 'Weapon · Auto-Fire',
    summary: 'Rotating bow turret that locks onto and shreds the nearest enemy in 3D.',
    upgradeSummary: '+1 round per burst, +18% damage, and higher fire rate.',
    maxLevel: 6,
    accentColor: '#7dd3fc',
  },
  {
    id: 'blade_orbitals',
    name: 'Cyclone Blades',
    shortName: 'Blades',
    evolvedName: 'Tempest Vortex',
    evolvedShortName: 'Vortex',
    evolvedSummary: 'Evolved! Blazing ring of 8 high-speed blades with heavy knockback.',
    synergyPassive: 'spinnaker_sails',
    roleLabel: 'Weapon · Orbital',
    summary: 'Spinning blades orbiting your hull in 3D that carve through nearby swarms.',
    upgradeSummary: '+1 orbiting blade, faster spin, and +22% damage.',
    maxLevel: 6,
    accentColor: '#cbd5e1',
  },
  {
    id: 'homing_rockets',
    name: 'Homing Rockets',
    shortName: 'Rockets',
    evolvedName: 'Meteor Swarm',
    evolvedShortName: 'Meteor',
    evolvedSummary: 'Evolved! Cluster salvos of incendiary micro-missiles with huge blasts.',
    synergyPassive: 'multishot_rack',
    roleLabel: 'Weapon · Guided',
    summary: 'Launches 3D self-guided rockets that chase targets at any altitude and detonate.',
    upgradeSummary: '+1 rocket per salvo, wider blast radius, and +24% damage.',
    maxLevel: 6,
    accentColor: '#f97316',
  },
  {
    id: 'tesla_spire',
    name: 'Lightning Coil',
    shortName: 'Tesla',
    evolvedName: 'Monsoon Arc',
    evolvedShortName: 'Monsoon',
    evolvedSummary: 'Evolved! Continuous storm arcs chaining up to 14 targets with crit strikes.',
    synergyPassive: 'shift_capacitor',
    roleLabel: 'Weapon · Chain',
    summary: 'Strikes nearby foes with 3D chain lightning that arcs across swarms.',
    upgradeSummary: '+1 lightning bounce, +24% damage, and faster discharges.',
    maxLevel: 6,
    accentColor: '#38bdf8',
  },
  {
    id: 'flak_mortar',
    name: 'Incendiary Mortar',
    shortName: 'Mortar',
    evolvedName: 'High-Altitude Inferno',
    evolvedShortName: 'Inferno',
    evolvedSummary: 'Evolved! Phosphorus bomb barrage blanketing the sky in drifting fire clouds.',
    synergyPassive: 'oak_plating',
    roleLabel: 'Weapon · Area',
    summary: 'Lobs fire shells into enemy packs, igniting wind-drifting clouds of flame.',
    upgradeSummary: '+22% flame radius, +1 shell on even levels, and +25% damage.',
    maxLevel: 6,
    accentColor: '#ef4444',
  },
  {
    id: 'wind_boomerang',
    name: 'Monsoon Scythes',
    shortName: 'Scythes',
    evolvedName: 'Golden Hurricane',
    evolvedShortName: 'Hurricane',
    evolvedSummary: 'Evolved! Colossal golden scythes that cleave across the sky and return.',
    synergyPassive: 'beating_rigging',
    roleLabel: 'Weapon · Piercing',
    summary: 'Hurls spinning scythes that pierce enemy formations and ride the wind back.',
    upgradeSummary: '+1 scythe per throw, wider sweep radius, and +22% damage.',
    maxLevel: 6,
    accentColor: '#fde047',
  },
  {
    id: 'escort_drone',
    name: 'Escort Biplanes',
    shortName: 'Escort',
    evolvedName: 'Royal Squadron',
    evolvedShortName: 'Royal',
    evolvedSummary: 'Evolved! Golden wingman aces firing high-crit twin piercing bursts.',
    synergyPassive: 'lucky_sextant',
    roleLabel: 'Weapon · 3D Drone',
    summary: 'Allied mini-biplanes fly in 3D formation around your ship, strafing enemies.',
    upgradeSummary: 'Adds escort wingmen and upgrades burst damage and accuracy.',
    maxLevel: 6,
    accentColor: '#34d399',
  },
  {
    id: 'gale_harpoon',
    name: 'Gale Harpoon',
    shortName: 'Harpoon',
    evolvedName: 'Tempest Lance',
    evolvedShortName: 'Lance',
    evolvedSummary: 'Evolved! Supersonic golden rail-harpoons piercing entire sky formations.',
    synergyPassive: 'chrono_gyro',
    roleLabel: 'Weapon · Piercing',
    summary: 'Fires high-velocity 3D harpoon lances that skewer multiple enemies in a line.',
    upgradeSummary: '+1 pierce target, faster bolt speed, and +24% damage.',
    maxLevel: 6,
    accentColor: '#2dd4bf',
  },
  {
    id: 'sky_mines',
    name: 'Aether Mines',
    shortName: 'Mines',
    evolvedName: 'Nova Barrage',
    evolvedShortName: 'Nova',
    evolvedSummary: 'Evolved! Volatile golden mines that detonate in twin shockwave blasts.',
    synergyPassive: 'aether_furnace',
    roleLabel: 'Weapon · Trap',
    summary: 'Deploys floating proximity sky-mines along your flight path that blast nearby foes.',
    upgradeSummary: '+1 deployed mine, wider trigger & blast radius, and +25% damage.',
    maxLevel: 6,
    accentColor: '#fb7185',
  },
];

export const WEAPON_MAP: Record<WeaponId, WeaponDef> = Object.fromEntries(
  WEAPON_CATALOG.map((w) => [w.id, w]),
) as Record<WeaponId, WeaponDef>;

export const PASSIVE_CATALOG: PassiveDef[] = [
  {
    id: 'magnet_compass',
    name: 'Magnetic Compass',
    shortName: 'Magnet',
    category: 'shift',
    categoryLabel: 'Passive · Pickup',
    summary: '+45% magnetic radius and pull speed for XP crystals and treasure chests.',
    maxLevel: 5,
    accentColor: '#38bdf8',
    synergyWeapon: 'tesla_spire',
  },
  {
    id: 'rapid_breech',
    name: 'Brass Clockwork',
    shortName: 'Fire Rate',
    category: 'cannons',
    categoryLabel: 'Passive · Fire Rate',
    summary: '+14% attack speed across all automatic weapons.',
    maxLevel: 5,
    accentColor: '#7dd3fc',
    synergyWeapon: 'sky_turret',
  },
  {
    id: 'powder_keg',
    name: 'Reinforced Magazine',
    shortName: 'Might',
    category: 'cannons',
    categoryLabel: 'Passive · Might',
    summary: '+16% global damage and +12% blast and orbital area.',
    maxLevel: 5,
    accentColor: '#f4b94c',
    synergyWeapon: 'broadside_cannons',
  },
  {
    id: 'multishot_rack',
    name: 'Multishot Rack',
    shortName: 'Multishot',
    category: 'cannons',
    categoryLabel: 'Passive · Volley',
    summary: '+1 extra projectile, orbital blade, or chain bounce on ALL weapons.',
    maxLevel: 3,
    accentColor: '#f97316',
    synergyWeapon: 'homing_rockets',
  },
  {
    id: 'spinnaker_sails',
    name: 'Spinnaker Sails',
    shortName: 'Sails',
    category: 'sails',
    categoryLabel: 'Passive · Speed',
    summary: '+14% flight speed, 3D climb speed, and tailwind boost.',
    maxLevel: 5,
    accentColor: '#6ee7b7',
    synergyWeapon: 'blade_orbitals',
  },
  {
    id: 'beating_rigging',
    name: 'Tacking Rigging',
    shortName: 'Rigging',
    category: 'sails',
    categoryLabel: 'Passive · Handling',
    summary: 'Reduces headwind drag and boosts turn speed (+18%).',
    maxLevel: 3,
    accentColor: '#fde047',
    synergyWeapon: 'wind_boomerang',
  },
  {
    id: 'oak_plating',
    name: 'Oak Plating',
    shortName: 'Armor',
    category: 'hull',
    categoryLabel: 'Passive · Hull',
    summary: '+28 maximum hull integrity and immediately repairs 32 HP.',
    maxLevel: 5,
    accentColor: '#ef4444',
    synergyWeapon: 'flak_mortar',
  },
  {
    id: 'repair_crew',
    name: 'Shipwright Crew',
    shortName: 'Repair',
    category: 'hull',
    categoryLabel: 'Passive · Regen',
    summary: 'Continuously repairs your hull (+2.2 HP per second per level).',
    maxLevel: 5,
    accentColor: '#34d399',
    synergyWeapon: 'oak_plating' as unknown as WeaponId,
  },
  {
    id: 'lucky_sextant',
    name: 'Golden Sextant',
    shortName: 'Sextant',
    category: 'shift',
    categoryLabel: 'Passive · Fortune',
    summary: '+14% XP, +20% Gold gained, and +9% critical strike chance (2x).',
    maxLevel: 5,
    accentColor: '#facc15',
    synergyWeapon: 'escort_drone',
  },
  {
    id: 'shift_capacitor',
    name: 'Shift Capacitor',
    shortName: 'Shift',
    category: 'shift',
    categoryLabel: 'Passive · Wind Synergy',
    summary: 'Every Wind Shift heals 14 HP, clears nearby enemy fire, and grants +40% fire rate.',
    maxLevel: 4,
    accentColor: '#38bdf8',
    synergyWeapon: 'tesla_spire',
  },
  {
    id: 'chrono_gyro',
    name: 'Aether Gyroscope',
    shortName: 'Gyro',
    category: 'shift',
    categoryLabel: 'Passive · Ballistics',
    summary: '+16% projectile velocity and +6% hull damage reduction per level.',
    maxLevel: 4,
    accentColor: '#2dd4bf',
    synergyWeapon: 'gale_harpoon',
  },
  {
    id: 'aether_furnace',
    name: 'Aether Furnace',
    shortName: 'Furnace',
    category: 'hull',
    categoryLabel: 'Passive · Blast & Crit',
    summary: '+14% blast & orbital area and +25% critical hit damage per level.',
    maxLevel: 4,
    accentColor: '#fb7185',
    synergyWeapon: 'sky_mines',
  },
];

export const PASSIVE_MAP: Record<PassiveId, PassiveDef> = Object.fromEntries(
  PASSIVE_CATALOG.map((p) => [p.id, p]),
) as Record<PassiveId, PassiveDef>;

export const META_UPGRADE_CATALOG: MetaUpgradeDef[] = [
  {
    id: 'meta_hull',
    name: 'Reinforced Hull',
    summary: '+15 starting max HP per level on all airships.',
    maxLevel: 5,
    baseCost: 80,
    costStep: 70,
    iconSpriteKey: 'passive:oak_plating',
    accentColor: '#e7c47a',
  },
  {
    id: 'meta_damage',
    name: 'Imperial Powder',
    summary: '+8% permanent global damage across all weapons.',
    maxLevel: 5,
    baseCost: 90,
    costStep: 85,
    iconSpriteKey: 'passive:powder_keg',
    accentColor: '#f97316',
  },
  {
    id: 'meta_speed',
    name: 'Silk Sails',
    summary: '+6% flight speed, climb rate, and agility per level.',
    maxLevel: 5,
    baseCost: 75,
    costStep: 65,
    iconSpriteKey: 'passive:spinnaker_sails',
    accentColor: '#6ee7b7',
  },
  {
    id: 'meta_magnet',
    name: 'Sky Magnet',
    summary: '+18% XP crystal and chest pickup radius per level.',
    maxLevel: 5,
    baseCost: 70,
    costStep: 60,
    iconSpriteKey: 'passive:magnet_compass',
    accentColor: '#38bdf8',
  },
  {
    id: 'meta_greed',
    name: 'Golden Compass',
    summary: '+15% Gold and +10% XP earned on every run.',
    maxLevel: 5,
    baseCost: 100,
    costStep: 90,
    iconSpriteKey: 'passive:lucky_sextant',
    accentColor: '#facc15',
  },
  {
    id: 'meta_reroll',
    name: "Captain's Dice",
    summary: '+1 extra upgrade Reroll per run during level-ups.',
    maxLevel: 3,
    baseCost: 120,
    costStep: 110,
    iconSpriteKey: 'passive:shift_capacitor',
    accentColor: '#a78bfa',
  },
];

export const META_UPGRADE_MAP: Record<MetaUpgradeId, MetaUpgradeDef> = Object.fromEntries(
  META_UPGRADE_CATALOG.map((m) => [m.id, m]),
) as Record<MetaUpgradeId, MetaUpgradeDef>;

export function createInitialMetaProgression(): MetaProgression {
  return {
    gold: 0,
    bestScore: 0,
    totalKills: 0,
    runsPlayed: 0,
    victories: 0,
    levels: {
      meta_hull: 0,
      meta_damage: 0,
      meta_speed: 0,
      meta_magnet: 0,
      meta_greed: 0,
      meta_reroll: 0,
    },
    unlockedMaps: [DEFAULT_MAP_ID],
    clearedMaps: [],
  };
}

export function isMapUnlocked(meta: MetaProgression, mapId: MapId): boolean {
  const def = MAP_MAP[mapId];
  if (!def) return false;
  if (def.unlockOrder === 0) return true;
  if (meta.unlockedMaps.includes(mapId)) return true;
  if (def.unlockPrevMapId && meta.clearedMaps.includes(def.unlockPrevMapId)) return true;
  return false;
}

export function unlockMapWithGold(meta: MetaProgression, mapId: MapId): MetaProgression {
  const def = MAP_MAP[mapId];
  if (!def || isMapUnlocked(meta, mapId)) return meta;
  if (meta.gold < def.unlockGoldCost) return meta;
  return {
    ...meta,
    gold: meta.gold - def.unlockGoldCost,
    unlockedMaps: Array.from(new Set([...meta.unlockedMaps, mapId])),
  };
}

export function isShipUnlocked(meta: MetaProgression, shipId: ShipId): boolean {
  const def = SHIP_MAP[shipId];
  if (!def) return false;
  if (!def.unlockMapId) return true;
  return meta.clearedMaps.includes(def.unlockMapId);
}

export function computeTierMasteryBonuses(meta?: MetaProgression): {
  speedBonus: number;
  goldBonus: number;
  damageBonus: number;
  rerollBonus: number;
} {
  let speedBonus = 0;
  let goldBonus = 0;
  let damageBonus = 0;
  let rerollBonus = 0;
  if (!meta) return { speedBonus, goldBonus, damageBonus, rerollBonus };
  for (const m of TIER_MASTERIES) {
    if (meta.clearedMaps.includes(m.requiredClearedMapId as MapId)) {
      speedBonus += m.speedBonus;
      goldBonus += m.goldBonus;
      damageBonus += m.damageBonus;
      rerollBonus += m.rerollBonus;
    }
  }
  return { speedBonus, goldBonus, damageBonus, rerollBonus };
}

export function recordMapVictory(
  meta: MetaProgression,
  mapId: MapId,
): { meta: MetaProgression; newlyUnlockedMap: MapDef | null; unlockedRewardLabel: string | null } {
  const alreadyCleared = meta.clearedMaps.includes(mapId);
  const clearedMaps = Array.from(new Set([...meta.clearedMaps, mapId]));
  const nextMap = MAP_CATALOG.find((m) => m.unlockPrevMapId === mapId) ?? null;
  let unlockedMaps = Array.from(new Set([...meta.unlockedMaps, mapId]));
  let newlyUnlockedMap: MapDef | null = null;
  let unlockedRewardLabel: string | null = null;

  if (nextMap && !isMapUnlocked(meta, nextMap.id)) {
    unlockedMaps = Array.from(new Set([...unlockedMaps, nextMap.id]));
    newlyUnlockedMap = nextMap;
  }

  if (!alreadyCleared) {
    const unlockedShip = SHIP_CATALOG.find((s) => s.unlockMapId === mapId);
    if (unlockedShip) {
      unlockedRewardLabel = `New Airship Unlocked: ${unlockedShip.name}`;
    } else {
      const mastery = TIER_MASTERIES.find((m) => m.requiredClearedMapId === mapId);
      if (mastery) {
        unlockedRewardLabel = `Tier Mastery Unlocked: ${mastery.name} (${mastery.summary})`;
      }
    }
  }

  return {
    meta: {
      ...meta,
      unlockedMaps,
      clearedMaps,
    },
    newlyUnlockedMap,
    unlockedRewardLabel,
  };
}

export function getMetaUpgradeCost(id: MetaUpgradeId, currentLevel: number): number {
  const def = META_UPGRADE_MAP[id];
  return def.baseCost + currentLevel * def.costStep;
}

export function buyMetaUpgrade(meta: MetaProgression, id: MetaUpgradeId): MetaProgression {
  const def = META_UPGRADE_MAP[id];
  const curLv = meta.levels[id] ?? 0;
  if (curLv >= def.maxLevel) return meta;
  const cost = getMetaUpgradeCost(id, curLv);
  if (meta.gold < cost) return meta;
  return {
    ...meta,
    gold: meta.gold - cost,
    levels: {
      ...meta.levels,
      [id]: curLv + 1,
    },
  };
}

export function refundAllMetaUpgrades(meta: MetaProgression): MetaProgression {
  let refunded = 0;
  const nextLevels = { ...meta.levels };
  for (const def of META_UPGRADE_CATALOG) {
    const lv = meta.levels[def.id] ?? 0;
    for (let i = 0; i < lv; i++) {
      refunded += getMetaUpgradeCost(def.id, i);
    }
    nextLevels[def.id] = 0;
  }
  return {
    ...meta,
    gold: meta.gold + refunded,
    levels: nextLevels,
  };
}

export function computeInitialMaxHp(shipId: ShipId, meta?: MetaProgression): number {
  const ship = SHIP_MAP[shipId] ?? SHIP_MAP.frigate;
  const hullLv = meta?.levels.meta_hull ?? 0;
  return ship.baseHp + hullLv * 15;
}

export function computeInitialRerolls(meta?: MetaProgression): number {
  const mastery = computeTierMasteryBonuses(meta);
  return 2 + (meta?.levels.meta_reroll ?? 0) + mastery.rerollBonus;
}

export function createInitialBuildState(
  shipId: ShipId = 'frigate',
  meta?: MetaProgression,
): PlayerBuildState {
  const ship = SHIP_MAP[shipId] ?? SHIP_MAP.frigate;
  const weapons: Record<WeaponId, number> = {
    broadside_cannons: 0,
    sky_turret: 0,
    blade_orbitals: 0,
    homing_rockets: 0,
    tesla_spire: 0,
    flak_mortar: 0,
    wind_boomerang: 0,
    escort_drone: 0,
    gale_harpoon: 0,
    sky_mines: 0,
  };
  weapons[ship.starterWeapon] = 1;

  const evolvedWeapons: Record<WeaponId, boolean> = {
    broadside_cannons: false,
    sky_turret: false,
    blade_orbitals: false,
    homing_rockets: false,
    tesla_spire: false,
    flak_mortar: false,
    wind_boomerang: false,
    escort_drone: false,
    gale_harpoon: false,
    sky_mines: false,
  };

  const passives: Record<PassiveId, number> = {
    magnet_compass: 0,
    spinnaker_sails: 0,
    beating_rigging: 0,
    rapid_breech: 0,
    powder_keg: 0,
    oak_plating: 0,
    repair_crew: 0,
    lucky_sextant: 0,
    shift_capacitor: 0,
    multishot_rack: 0,
    chrono_gyro: 0,
    aether_furnace: 0,
  };

  return recomputeBuildModifiers(
    {
      shipId,
      weapons,
      evolvedWeapons,
      weaponOrder: [ship.starterWeapon],
      passives,
      passiveOrder: [],
      tailwindBoost: 0,
      headwindResist: 0,
      speedBonus: 0,
      turnRateBonus: 0,
      attackSpeedMul: 1,
      damageMul: 1,
      areaMul: 1,
      extraProjectiles: 0,
      pickupRadiusMul: 1,
      xpGainMul: 1,
      goldGainMul: 1,
      critChance: 0.06,
      critDamageMul: 2.0,
      projectileSpeedMul: 1,
      damageReduction: 0,
      hpRegenPerSec: 0,
      shiftSynergyLevel: 0,
      appliedIds: [],
    },
    meta,
  );
}

export function recomputeBuildModifiers(
  state: PlayerBuildState,
  meta?: MetaProgression,
): PlayerBuildState {
  const ship = SHIP_MAP[state.shipId] ?? SHIP_MAP.frigate;
  const p = state.passives;
  const m = meta?.levels;

  const mastery = computeTierMasteryBonuses(meta);
  const metaDmg = (m?.meta_damage ?? 0) * 0.08 + mastery.damageBonus;
  const metaSpd = (m?.meta_speed ?? 0) * 0.06 + mastery.speedBonus;
  const metaMag = (m?.meta_magnet ?? 0) * 0.18;
  const metaGreed = m?.meta_greed ?? 0;

  return {
    ...state,
    tailwindBoost: ship.tailwindExtra + p.spinnaker_sails * 0.14,
    speedBonus: (ship.speedMul - 1) + p.spinnaker_sails * 0.11 + metaSpd,
    headwindResist: Math.min(0.85, p.beating_rigging * 0.34),
    turnRateBonus: (ship.turnMul - 1) + p.beating_rigging * 0.18 + p.spinnaker_sails * 0.07 + metaSpd * 0.7,
    attackSpeedMul: 1 + p.rapid_breech * 0.14,
    damageMul: ship.damageMul * (1 + p.powder_keg * 0.16 + metaDmg),
    areaMul: ship.areaMul * (1 + p.powder_keg * 0.12 + p.aether_furnace * 0.14),
    extraProjectiles: p.multishot_rack,
    pickupRadiusMul: 1 + p.magnet_compass * 0.45 + metaMag,
    xpGainMul: 1 + p.lucky_sextant * 0.14 + metaGreed * 0.1,
    goldGainMul: 1 + p.lucky_sextant * 0.2 + metaGreed * 0.15 + mastery.goldBonus,
    critChance: Math.min(0.75, ship.critBonus + p.lucky_sextant * 0.09),
    critDamageMul: 2.0 + p.aether_furnace * 0.25,
    projectileSpeedMul: 1 + p.chrono_gyro * 0.16,
    damageReduction: Math.min(0.45, p.chrono_gyro * 0.06),
    hpRegenPerSec: p.repair_crew * 2.2,
    shiftSynergyLevel: p.shift_capacitor,
  };
}

export function getEligibleEvolutions(build: PlayerBuildState): WeaponDef[] {
  const out: WeaponDef[] = [];
  for (const wId of build.weaponOrder) {
    if (build.evolvedWeapons[wId]) continue;
    const def = WEAPON_MAP[wId];
    if (!def) continue;
    const curLv = build.weapons[wId] ?? 0;
    const pasLv = build.passives[def.synergyPassive] ?? 0;
    if (curLv >= def.maxLevel && pasLv >= 1) {
      out.push(def);
    }
  }
  return out;
}

export function xpRequiredForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.round(65 + (lv - 1) * 56 + Math.pow(lv - 1, 1.58) * 24);
}

export function grantExperience(
  level: number,
  xp: number,
  gain: number,
): { level: number; xp: number; xpToNext: number; levelsGained: number } {
  let curLevel = Math.max(1, Math.floor(level));
  let curXp = Math.max(0, xp) + Math.max(0, gain);
  let levelsGained = 0;

  let needed = xpRequiredForLevel(curLevel);
  while (curXp >= needed) {
    curXp -= needed;
    curLevel += 1;
    levelsGained += 1;
    needed = xpRequiredForLevel(curLevel);
  }

  return {
    level: curLevel,
    xp: curXp,
    xpToNext: needed,
    levelsGained,
  };
}

function buildEvolutionChoice(w: WeaponDef): LevelUpChoice {
  const pas = PASSIVE_MAP[w.synergyPassive];
  return {
    choiceId: `evolve:${w.id}`,
    kind: 'weapon_evolution',
    weaponId: w.id,
    spriteKey: `weapon:${w.id}`,
    name: w.evolvedName,
    category: 'evolution',
    categoryLabel: 'SUPREME EVOLUTION',
    summary: w.evolvedSummary,
    synergyLabel: `Synergy: ${w.shortName} + ${pas.shortName}`,
    currentLevel: w.maxLevel,
    nextLevel: w.maxLevel + 1,
    maxLevel: w.maxLevel + 1,
    accentColor: '#fde047',
  };
}

export function pickLevelUpChoices(
  build: PlayerBuildState,
  count = 3,
  rng: () => number = Math.random,
  excludeChoiceIds?: ReadonlySet<string>,
): LevelUpChoice[] {
  const ownedWeaponCount = build.weaponOrder.length;
  const ownedPassiveCount = build.passiveOrder.length;

  const evoPool: LevelUpChoice[] = getEligibleEvolutions(build).map(buildEvolutionChoice);

  const weaponPool: LevelUpChoice[] = [];
  for (const w of WEAPON_CATALOG) {
    const curLv = build.weapons[w.id] ?? 0;
    const synPas = PASSIVE_MAP[w.synergyPassive];
    const hasSyn = (build.passives[w.synergyPassive] ?? 0) > 0;
    const synHint = hasSyn
      ? `Active synergy: ${synPas.name}`
      : `Evolves with: ${synPas.name}`;

    if (curLv === 0) {
      if (ownedWeaponCount < MAX_WEAPON_SLOTS) {
        weaponPool.push({
          choiceId: `weapon:${w.id}`,
          kind: 'weapon_new',
          weaponId: w.id,
          spriteKey: `weapon:${w.id}`,
          name: w.name,
          category: 'weapon',
          categoryLabel: `New ${w.roleLabel}`,
          summary: w.summary,
          synergyLabel: synHint,
          currentLevel: 0,
          nextLevel: 1,
          maxLevel: w.maxLevel,
          accentColor: w.accentColor,
        });
      }
    } else if (curLv < w.maxLevel) {
      weaponPool.push({
        choiceId: `weapon:${w.id}`,
        kind: 'weapon_upgrade',
        weaponId: w.id,
        spriteKey: `weapon:${w.id}`,
        name: w.name,
        category: 'weapon',
        categoryLabel: `${w.roleLabel} · Lv ${curLv} → ${curLv + 1}`,
        summary: w.upgradeSummary,
        synergyLabel: synHint,
        currentLevel: curLv,
        nextLevel: curLv + 1,
        maxLevel: w.maxLevel,
        accentColor: w.accentColor,
      });
    }
  }

  const passivePool: LevelUpChoice[] = [];
  for (const p of PASSIVE_CATALOG) {
    const curLv = build.passives[p.id] ?? 0;
    if (curLv === 0 && ownedPassiveCount >= MAX_PASSIVE_SLOTS) continue;
    if (curLv >= p.maxLevel) continue;

    const pairedWeapon = WEAPON_CATALOG.find((w) => w.synergyPassive === p.id);
    const synHint = pairedWeapon
      ? (build.weapons[pairedWeapon.id] ?? 0) > 0
        ? `Evolves: ${pairedWeapon.name}!`
        : `Synergy: ${pairedWeapon.shortName}`
      : undefined;

    passivePool.push({
      choiceId: `passive:${p.id}`,
      kind: 'passive',
      passiveId: p.id,
      spriteKey: `passive:${p.id}`,
      name: p.name,
      category: p.category,
      categoryLabel: curLv === 0 ? p.categoryLabel : `${p.categoryLabel} · Lv ${curLv} → ${curLv + 1}`,
      summary: p.summary,
      synergyLabel: synHint,
      currentLevel: curLv,
      nextLevel: curLv + 1,
      maxLevel: p.maxLevel,
      accentColor: p.accentColor,
    });
  }

  const filterFresh = (arr: LevelUpChoice[]) => {
    if (!excludeChoiceIds || excludeChoiceIds.size === 0) return arr;
    const fresh = arr.filter((c) => !excludeChoiceIds.has(c.choiceId));
    return fresh.length > 0 ? fresh : arr;
  };

  const activeEvoPool = [...evoPool];
  const activeWeaponPool = [...filterFresh(weaponPool)];
  const activePassivePool = [...filterFresh(passivePool)];

  const picked: LevelUpChoice[] = [];
  const pickedIds = new Set<string>();

  const pushChoice = (c: LevelUpChoice | null): boolean => {
    if (!c || pickedIds.has(c.choiceId)) return false;
    picked.push(c);
    pickedIds.add(c.choiceId);
    return true;
  };

  const takeRandom = (arr: LevelUpChoice[]): LevelUpChoice | null => {
    if (arr.length === 0) return null;
    const idx = Math.floor(rng() * arr.length);
    return arr.splice(idx, 1)[0];
  };

  if (activeEvoPool.length > 0) {
    pushChoice(takeRandom(activeEvoPool));
  }

  if (picked.length === 0 && activeWeaponPool.length > 0) {
    const newWeapons = activeWeaponPool.filter((c) => c.kind === 'weapon_new');
    const wantNew = newWeapons.length > 0 && (ownedWeaponCount < 3 || rng() < 0.55);
    if (wantNew) {
      const chosen = newWeapons[Math.floor(rng() * newWeapons.length)];
      pushChoice(chosen);
      const rmIdx = activeWeaponPool.findIndex((c) => c.choiceId === chosen.choiceId);
      if (rmIdx >= 0) activeWeaponPool.splice(rmIdx, 1);
    } else {
      pushChoice(takeRandom(activeWeaponPool));
    }
  }

  if (picked.length < count) {
    const hasWeapon = picked.some((c) => c.kind === 'weapon_new' || c.kind === 'weapon_upgrade' || c.kind === 'weapon_evolution');
    if ((!hasWeapon || rng() < 0.5) && activeWeaponPool.length > 0) {
      pushChoice(takeRandom(activeWeaponPool));
    } else if (activePassivePool.length > 0) {

      const synPassives = activePassivePool.filter(
        (c) => c.passiveId && WEAPON_CATALOG.some((w) => w.synergyPassive === c.passiveId && (build.weapons[w.id] ?? 0) > 0),
      );
      if (synPassives.length > 0 && rng() < 0.55) {
        const chosen = synPassives[Math.floor(rng() * synPassives.length)];
        pushChoice(chosen);
        const rmIdx = activePassivePool.findIndex((c) => c.choiceId === chosen.choiceId);
        if (rmIdx >= 0) activePassivePool.splice(rmIdx, 1);
      } else {
        pushChoice(takeRandom(activePassivePool));
      }
    }
  }

  const fallbackAll = [...evoPool, ...weaponPool, ...passivePool];
  while (picked.length < count) {
    const hasPassive = picked.some((c) => c.kind === 'passive');
    if (!hasPassive && activePassivePool.length > 0) {
      if (pushChoice(takeRandom(activePassivePool))) continue;
    }
    const combined = [...activeEvoPool, ...activeWeaponPool, ...activePassivePool];
    if (combined.length > 0) {
      const chosen = combined[Math.floor(rng() * combined.length)];
      pushChoice(chosen);
      for (const pool of [activeEvoPool, activeWeaponPool, activePassivePool]) {
        const idx = pool.findIndex((c) => c.choiceId === chosen.choiceId);
        if (idx >= 0) pool.splice(idx, 1);
      }
      continue;
    }
    const remainingFallback = fallbackAll.filter((c) => !pickedIds.has(c.choiceId));
    if (remainingFallback.length === 0) break;
    pushChoice(remainingFallback[Math.floor(rng() * remainingFallback.length)]);
  }

  return picked;
}

export function pickChestRewards(
  build: PlayerBuildState,
  fromBoss: boolean,
  rng: () => number = Math.random,
): LevelUpChoice[] {
  const wantCount = fromBoss ? 3 : 1;
  const evos = getEligibleEvolutions(build).map(buildEvolutionChoice);
  const results: LevelUpChoice[] = [];
  const used = new Set<string>();

  for (const e of evos) {
    if (results.length >= wantCount) break;
    results.push(e);
    used.add(e.choiceId);
  }

  if (results.length < wantCount) {

    const draft = pickLevelUpChoices(build, 4, rng, used);
    const ownedFirst = [
      ...draft.filter((c) => c.kind === 'weapon_upgrade' || (c.kind === 'passive' && c.currentLevel > 0)),
      ...draft.filter((c) => c.kind === 'weapon_new' || (c.kind === 'passive' && c.currentLevel === 0)),
    ];
    for (const c of ownedFirst) {
      if (results.length >= wantCount) break;
      if (!used.has(c.choiceId)) {
        results.push(c);
        used.add(c.choiceId);
      }
    }
  }

  return results;
}

export interface LevelUpApplyResult {
  build: PlayerBuildState;
  hpHeal: number;
  maxHpGain: number;
  unlockedWeapon?: WeaponId;
  evolvedWeapon?: WeaponId;
}

export function applyLevelUpChoice(
  current: PlayerBuildState,
  choiceId: string,
  meta?: MetaProgression,
): LevelUpApplyResult {
  const weapons = { ...current.weapons };
  const evolvedWeapons = { ...current.evolvedWeapons };
  const weaponOrder = [...current.weaponOrder];
  const passives = { ...current.passives };
  const passiveOrder = [...current.passiveOrder];
  const appliedIds = [...current.appliedIds, choiceId];

  let hpHeal = 0;
  let maxHpGain = 0;
  let unlockedWeapon: WeaponId | undefined;
  let evolvedWeapon: WeaponId | undefined;

  if (choiceId.startsWith('evolve:')) {
    const id = choiceId.slice('evolve:'.length) as WeaponId;
    const def = WEAPON_MAP[id];
    if (def) {
      weapons[id] = def.maxLevel;
      evolvedWeapons[id] = true;
      if (!weaponOrder.includes(id)) weaponOrder.push(id);
      evolvedWeapon = id;
      hpHeal = 25;
    }
  } else if (choiceId.startsWith('weapon:')) {
    const id = choiceId.slice('weapon:'.length) as WeaponId;
    const def = WEAPON_MAP[id];
    if (def) {
      const prev = weapons[id] ?? 0;
      if (prev === 0) {
        weapons[id] = 1;
        if (!weaponOrder.includes(id)) weaponOrder.push(id);
        unlockedWeapon = id;
      } else {
        weapons[id] = Math.min(def.maxLevel, prev + 1);
      }
    }
  } else if (choiceId.startsWith('passive:')) {
    const id = choiceId.slice('passive:'.length) as PassiveId;
    const def = PASSIVE_MAP[id];
    if (def) {
      const prev = passives[id] ?? 0;
      if (prev === 0 && !passiveOrder.includes(id)) {
        passiveOrder.push(id);
      }
      passives[id] = Math.min(def.maxLevel, prev + 1);
      if (id === 'oak_plating') {
        maxHpGain = 28;
        hpHeal = 32;
      } else if (id === 'repair_crew') {
        hpHeal = 18;
      }
    }
  }

  const next = recomputeBuildModifiers(
    {
      ...current,
      weapons,
      evolvedWeapons,
      weaponOrder,
      passives,
      passiveOrder,
      appliedIds,
    },
    meta,
  );

  return { build: next, hpHeal, maxHpGain, unlockedWeapon, evolvedWeapon };
}

export function normalizeAngle(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a <= -Math.PI) a += Math.PI * 2;
  if (a > Math.PI) a -= Math.PI * 2;
  return a;
}

export function lerpAngle(from: number, to: number, t: number): number {
  const diff = normalizeAngle(to - from);
  return normalizeAngle(from + diff * Math.min(1, Math.max(0, t)));
}

export function clampAltitude(y: number): number {
  return Math.max(MIN_FLIGHT_ALTITUDE, Math.min(MAX_FLIGHT_ALTITUDE, y));
}

export function computeAltitudeRatio(y: number): number {
  return Math.max(
    0,
    Math.min(1, (y - MIN_FLIGHT_ALTITUDE) / (MAX_FLIGHT_ALTITUDE - MIN_FLIGHT_ALTITUDE)),
  );
}

export function wrapCoordAround(value: number, anchor: number, halfSpan: number): number {
  const span = halfSpan * 2;
  let rel = value - anchor;
  rel = ((((rel + halfSpan) % span) + span) % span) - halfSpan;
  return anchor + rel;
}

export function computeEdgeFadeAlpha(
  dx: number,
  dz: number,
  fadeStart: number,
  fadeEnd: number,
): number {
  const dist = Math.hypot(dx, dz);
  if (dist <= fadeStart) return 1;
  if (dist >= fadeEnd) return 0;
  const t = (dist - fadeStart) / Math.max(1e-4, fadeEnd - fadeStart);
  return 1 - t * t * (3 - 2 * t);
}

export function computeWindAlignment(
  shipHeading: number,
  windAngle: number,
  windStrength: number,
  build?: Pick<PlayerBuildState, 'tailwindBoost' | 'headwindResist'>,
): WindAlignmentResult {
  const dot = Math.cos(normalizeAngle(shipHeading - windAngle));
  const clampedStrength = Math.max(0.5, Math.min(1.6, windStrength));
  const tailwindBonus = build?.tailwindBoost ?? 0;
  const headwindResist = Math.min(0.85, build?.headwindResist ?? 0);

  let relation: WindAlignmentResult['relation'];
  if (dot >= 0.35) {
    relation = 'tailwind';
  } else if (dot <= -0.35) {
    relation = 'headwind';
  } else {
    relation = 'crosswind';
  }

  let speedMultiplier: number;
  let turnMultiplier: number;

  if (dot >= 0) {
    speedMultiplier = 1 + dot * (0.34 + tailwindBonus) * clampedStrength;
    turnMultiplier = 1 + dot * (0.22 + tailwindBonus * 0.6) * clampedStrength;
  } else {
    const rawPenalty = -dot * 0.36 * clampedStrength;
    const effectivePenalty = rawPenalty * (1 - headwindResist);
    speedMultiplier = Math.max(0.5, 1 - effectivePenalty);
    turnMultiplier = Math.max(0.72, 1 - effectivePenalty * 0.45);
  }

  return {
    dot,
    relation,
    speedMultiplier,
    turnMultiplier,
  };
}

export function getWindStratumForAltitude(altitude: number): WindStratum {
  if (altitude < balanceConfig.windLayers.lowMaxAltitude) {
    return 'low';
  }
  if (altitude <= balanceConfig.windLayers.midMaxAltitude) {
    return 'mid';
  }
  return 'jet';
}

export function computeWindAtAltitude(
  baseAngle: number,
  baseStrength: number,
  altitude: number,
): WindStratumSample {
  const stratum = getWindStratumForAltitude(altitude);
  const spec = balanceConfig.windLayers.strata[stratum];
  const offsetRad = (spec.angleOffsetDeg * Math.PI) / 180;
  return {
    stratum,
    angle: normalizeAngle(baseAngle + offsetRad),
    strength: baseStrength * spec.strengthMul,
  };
}

export function computeAdjacentStrataAngles(
  baseAngle: number,
  stratum: WindStratum,
): { upperAngle: number | null; lowerAngle: number | null } {
  const toAngle = (target: WindStratum): number =>
    normalizeAngle(baseAngle + (balanceConfig.windLayers.strata[target].angleOffsetDeg * Math.PI) / 180);

  if (stratum === 'low') {
    return { upperAngle: toAngle('mid'), lowerAngle: null };
  }
  if (stratum === 'mid') {
    return { upperAngle: toAngle('jet'), lowerAngle: toAngle('low') };
  }
  return { upperAngle: null, lowerAngle: toAngle('mid') };
}

export function getWindStanceModifiers(relation: WindRelation): WindStanceModifiers {
  return balanceConfig.windStances[relation];
}

export function pickNextWindAngle(currentAngle: number, rng: () => number = Math.random): number {
  const sign = rng() < 0.5 ? -1 : 1;
  const delta = sign * (Math.PI * 0.42 + rng() * Math.PI * 0.52);
  return normalizeAngle(currentAngle + delta);
}

export function createInitialWindState(
  cycleDuration = 14,
  strength = 1.0,
  rng: () => number = Math.random,
): WindState {
  const initialAngle = normalizeAngle((rng() * 2 - 1) * Math.PI);
  const nextAngle = pickNextWindAngle(initialAngle, rng);
  return {
    angle: initialAngle,
    targetAngle: initialAngle,
    nextAngle,
    strength,
    nextStrength: Math.min(1.4, Math.max(0.8, strength + (rng() * 0.25 - 0.1))),
    timer: cycleDuration,
    cycleDuration,
    warningDuration: WIND_WARNING_SECONDS,
    isWarning: false,
    shiftFlash: 0,
    shiftCount: 0,
  };
}

export interface WindStepOutput {
  wind: WindState;
  didShift: boolean;
  justEnteredWarning: boolean;
}

export function advanceWindState(
  prev: WindState,
  dt: number,
  nextCycleDuration?: number,
  baseStrength?: number,
  rng: () => number = Math.random,
): WindStepOutput {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  let timer = prev.timer - safeDt;
  let angle = lerpAngle(prev.angle, prev.targetAngle, safeDt * 4.2);
  let targetAngle = prev.targetAngle;
  let nextAngle = prev.nextAngle;
  let strength = prev.strength;
  let nextStrength = prev.nextStrength;
  let cycleDuration = prev.cycleDuration;
  let shiftFlash = Math.max(0, prev.shiftFlash - safeDt * 1.6);
  let shiftCount = prev.shiftCount;
  let didShift = false;

  if (timer <= 0) {
    didShift = true;
    targetAngle = prev.nextAngle;
    angle = lerpAngle(prev.angle, targetAngle, 0.35);
    strength = prev.nextStrength;
    cycleDuration = nextCycleDuration ?? prev.cycleDuration;
    timer = cycleDuration;
    nextAngle = pickNextWindAngle(targetAngle, rng);
    const strengthAnchor = baseStrength ?? 1.0;
    nextStrength = Math.min(1.45, Math.max(0.75, strengthAnchor + (rng() * 0.3 - 0.12)));
    shiftFlash = 1;
    shiftCount += 1;
  }

  const isWarning = timer <= prev.warningDuration;
  const justEnteredWarning = !prev.isWarning && isWarning;

  return {
    wind: {
      ...prev,
      angle,
      targetAngle,
      nextAngle,
      strength,
      nextStrength,
      timer,
      cycleDuration,
      isWarning,
      shiftFlash,
      shiftCount,
    },
    didShift,
    justEnteredWarning,
  };
}

export function computeProjectileWindDrift(
  windAngle: number,
  windStrength: number,
  windSensitivity: number,
  dt: number,
): { dvx: number; dvz: number } {
  const accel = 26 * windStrength * windSensitivity;
  return {
    dvx: Math.cos(windAngle) * accel * dt,
    dvz: Math.sin(windAngle) * accel * dt,
  };
}

export function getCardinalLabel(angleRad: number): string {
  const deg = (((angleRad * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const idx = Math.round(deg / 45) % 8;
  return dirs[idx];
}

export const PERIODIC_BOSS_ROSTER: BossArchetypeDef[] = [
  {
    id: 'ironclad_raider',
    name: 'Ironclad Raider',
    title: 'Armored Gunship Boss',
    chassis: 'gunboat',
    scaleMul: 1.5,
    baseHp: 340,
    isFlagship: false,
  },
  {
    id: 'crimson_zephyr',
    name: 'Crimson Zephyr',
    title: 'Bombardier Dirigible Boss',
    chassis: 'dirigible',
    scaleMul: 1.42,
    baseHp: 520,
    isFlagship: false,
  },
  {
    id: 'gale_sovereign',
    name: 'Gale Sovereign',
    title: 'Crimson Ace Boss',
    chassis: 'biplane',
    scaleMul: 1.68,
    baseHp: 460,
    isFlagship: false,
  },
  {
    id: 'tempest_colossus',
    name: 'Tempest Colossus',
    title: 'Vanguard Dreadnought Boss',
    chassis: 'boss',
    scaleMul: 0.86,
    baseHp: 780,
    isFlagship: false,
  },
];

export const FLAGSHIP_BOSS_DEF: BossArchetypeDef = {
  id: 'wind_dreadnought',
  name: MAP_MAP[DEFAULT_MAP_ID].finalBossName,
  title: MAP_MAP[DEFAULT_MAP_ID].finalBossTitle,
  chassis: 'boss',
  scaleMul: bossConfig.scaleMul,
  baseHp: bossConfig.baseHp,
  isFlagship: true,
  isColossal: true,
  auraHex: MAP_MAP[DEFAULT_MAP_ID].finalBossAuraHex,
};

export function getFinalBossArchetypeForMap(mapId: MapId): BossArchetypeDef {
  const map = MAP_MAP[mapId] ?? MAP_MAP[DEFAULT_MAP_ID];
  return {
    id: 'wind_dreadnought',
    name: map.finalBossName,
    title: map.finalBossTitle,
    chassis: 'boss',
    scaleMul: bossConfig.scaleMul,
    baseHp: Math.round(bossConfig.baseHp * map.finalBossHpMul),
    isFlagship: true,
    isColossal: true,
    auraHex: map.finalBossAuraHex,
    combatStyle: map.finalBossStyle,
  };
}

export function getFinalBossPhaseForHp(hp: number, maxHp: number): FinalBossPhaseDef {
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  let active = FINAL_BOSS_PHASES[0];
  for (const phase of FINAL_BOSS_PHASES) {
    if (ratio <= phase.thresholdHpRatio) {
      active = phase;
    }
  }
  return active;
}

export function getFirstPeriodicBossDelay(_difficulty: DifficultyMode = 'standard'): number {
  return 42;
}

export function getPeriodicBossInterval(_difficulty: DifficultyMode = 'standard'): number {
  return 46;
}

export function pickPeriodicBoss(bossSpawnIndex: number, mapId?: MapId): BossArchetypeDef {
  if (mapId && MAP_MAP[mapId]?.periodicBosses.length > 0) {
    const roster = MAP_MAP[mapId].periodicBosses;
    const item = roster[Math.max(0, Math.floor(bossSpawnIndex)) % roster.length];
    return {
      id: item.id,
      name: item.name,
      title: item.title,
      chassis: item.chassis,
      scaleMul: item.scaleMul,
      baseHp: item.baseHp,
      isFlagship: false,
      auraHex: item.auraHex,
    };
  }
  const idx = Math.max(0, Math.floor(bossSpawnIndex)) % PERIODIC_BOSS_ROSTER.length;
  return PERIODIC_BOSS_ROSTER[idx];
}

export function computeBossMaxHp(
  archetype: BossArchetypeDef,
  bossSpawnIndex: number,
  waveNumber: number,
  difficulty: DifficultyMode = 'standard',
  mapId?: MapId,
): number {
  const diffMul = computeDifficultyMultipliers(difficulty).enemyHpMul;
  const mapMul = mapId ? (MAP_MAP[mapId]?.enemyHpMul ?? 1.0) : 1.0;
  if (archetype.isFlagship) {
    const endlessMul = 1 + Math.max(0, waveNumber - TOTAL_CAMPAIGN_WAVES) * 0.42;
    return Math.round(archetype.baseHp * diffMul * endlessMul);
  }
  const encounterScale = 1 + Math.max(0, bossSpawnIndex) * 0.28 + Math.max(0, waveNumber - 1) * 0.2;
  return Math.round(archetype.baseHp * encounterScale * diffMul * mapMul);
}

export function computeEnemyHpScale(
  waveNumber: number,
  runElapsedSec: number,
  difficulty: DifficultyMode = 'standard',
): number {
  const w = Math.max(1, waveNumber);
  const minutes = Math.max(0, runElapsedSec) / 60;
  const diffMul = computeDifficultyMultipliers(difficulty).enemyHpMul;
  const baseScale = 0.84 + (w - 1) * 0.34 + minutes * 0.18;
  return Number((baseScale * diffMul).toFixed(3));
}

export function computeEnemyDamageScale(
  waveNumber: number,
  runElapsedSec: number,
  _difficulty: DifficultyMode = 'standard',
): number {
  const w = Math.max(1, waveNumber);
  const minutes = Math.max(0, runElapsedSec) / 60;
  const baseScale = 0.74 + (w - 1) * 0.2 + minutes * 0.1;
  return Number(baseScale.toFixed(3));
}

export interface WaveSpawnState {
  maxActiveEnemies: number;
  spawnInterval: number;
  swarmSize: number;
}

export function computeWaveSpawnState(wave: WaveConfig, waveElapsed: number): WaveSpawnState {
  const progress = Math.max(0, Math.min(1, waveElapsed / Math.max(1, wave.durationSeconds)));
  const startRatio = wave.waveNumber === 1 ? 0.42 : wave.waveNumber === 2 ? 0.62 : 0.78;
  const densityFactor = startRatio + (1 - startRatio) * progress;

  const maxActiveEnemies = Math.max(4, Math.round(wave.maxActiveEnemies * densityFactor));
  const intervalScale = 1 + (1 - densityFactor) * 0.65;
  const spawnInterval = Math.max(0.42, Number((wave.spawnInterval * intervalScale).toFixed(2)));
  const swarmSize = Math.max(
    2,
    Math.min(wave.swarmSize, Math.round(wave.swarmSize * (0.6 + 0.4 * progress))),
  );

  return { maxActiveEnemies, spawnInterval, swarmSize };
}

export function generateWaveConfig(
  waveNumber: number,
  _difficulty: DifficultyMode = 'standard',
  mapId?: MapId,
): WaveConfig {
  const w = Math.max(1, Math.floor(waveNumber));
  const isBossWave = w % 5 === 0;
  const mapDef = mapId ? MAP_MAP[mapId] : undefined;

  let base: WaveConfig;

  if (w === 1) {
    base = {
      waveNumber: w,
      title: 'Scout Horizon',
      isBossWave: false,
      durationSeconds: 48,
      maxActiveEnemies: 12,
      spawnInterval: 1.95,
      swarmSize: 3,
      weights: { wasp: 0.72, biplane: 0.24, gunboat: 0.04 },
      cloudCount: 24,
      windStrengthBase: 0.92,
      windCycleSeconds: 15,
      eliteAtSeconds: 26,
    };
  } else if (w === 2) {
    base = {
      waveNumber: w,
      title: 'Fireships in the Mist',
      isBossWave: false,
      durationSeconds: 52,
      maxActiveEnemies: 20,
      spawnInterval: 1.38,
      swarmSize: 4,
      weights: { wasp: 0.46, biplane: 0.24, kamikaze: 0.14, gunboat: 0.12, dirigible: 0.04 },
      cloudCount: 26,
      windStrengthBase: 1.04,
      windCycleSeconds: 13.5,
      eliteAtSeconds: 24,
    };
  } else if (w === 3) {
    base = {
      waveNumber: w,
      title: 'Incendiary Armada',
      isBossWave: false,
      durationSeconds: 56,
      maxActiveEnemies: 28,
      spawnInterval: 1.08,
      swarmSize: 4,
      weights: { wasp: 0.34, biplane: 0.22, kamikaze: 0.18, gunboat: 0.15, dirigible: 0.11 },
      cloudCount: 26,
      windStrengthBase: 1.15,
      windCycleSeconds: 12,
      eliteAtSeconds: 25,
    };
  } else if (w === 4) {
    base = {
      waveNumber: w,
      title: 'High-Altitude Tempest',
      isBossWave: false,
      durationSeconds: 58,
      maxActiveEnemies: 36,
      spawnInterval: 0.9,
      swarmSize: 5,
      weights: { wasp: 0.3, biplane: 0.2, kamikaze: 0.2, gunboat: 0.17, dirigible: 0.13 },
      cloudCount: 28,
      windStrengthBase: 1.25,
      windCycleSeconds: 11,
      eliteAtSeconds: 24,
    };
  } else if (isBossWave) {
    base = {
      waveNumber: w,
      title: 'Wind Dreadnought',
      isBossWave: true,
      durationSeconds: 120,
      maxActiveEnemies: 30,
      spawnInterval: 1.25,
      swarmSize: 4,
      weights: { wasp: 0.4, biplane: 0.24, kamikaze: 0.18, gunboat: 0.11, dirigible: 0.07 },
      cloudCount: 26,
      windStrengthBase: 1.3,
      windCycleSeconds: 10.5,
      eliteAtSeconds: null,
    };
  } else {
    base = {
      waveNumber: w,
      title: `Endless Horde · Wave ${w}`,
      isBossWave: false,
      durationSeconds: 58,
      maxActiveEnemies: Math.min(50, 38 + (w - 5) * 3),
      spawnInterval: Math.max(0.58, 0.86 - (w - 5) * 0.04),
      swarmSize: Math.min(7, 5 + Math.floor((w - 5) / 2)),
      weights: { wasp: 0.28, biplane: 0.2, kamikaze: 0.22, gunboat: 0.17, dirigible: 0.13 },
      cloudCount: 28,
      windStrengthBase: Math.min(1.45, 1.25 + (w - 5) * 0.04),
      windCycleSeconds: Math.max(9.5, 11 - (w - 5) * 0.3),
      eliteAtSeconds: 24,
    };
  }

  if (mapDef && mapDef.difficultyTier > 1) {
    const blendedWeights: Partial<Record<EnemyKind, number>> = {};
    const kinds: EnemyKind[] = ['wasp', 'biplane', 'kamikaze', 'gunboat', 'dirigible'];
    const mapBias = w === 1 ? 0.55 : 0.78;
    for (const k of kinds) {
      const bw = base.weights[k] ?? 0;
      const mw = mapDef.enemyWeights[k] ?? 0;
      const val = bw * (1 - mapBias) + mw * mapBias;
      if (val > 0.005) blendedWeights[k] = Number(val.toFixed(3));
    }
    base = {
      ...base,
      maxActiveEnemies: base.maxActiveEnemies + mapDef.maxActiveBonus,
      spawnInterval: Math.max(0.45, Number((base.spawnInterval / mapDef.spawnRateMul).toFixed(2))),
      weights: blendedWeights,
      windStrengthBase: Number((base.windStrengthBase * mapDef.windStrengthMul).toFixed(2)),
    };
  }

  return base;
}

export function pickWeightedEnemyKind(
  weights: Partial<Record<EnemyKind, number>>,
  rng: () => number = Math.random,
): EnemyKind {
  const entries = Object.entries(weights).filter(([, w]) => (w ?? 0) > 0) as Array<[EnemyKind, number]>;
  if (entries.length === 0) return 'wasp';
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [kind, w] of entries) {
    roll -= w;
    if (roll <= 0) return kind;
  }
  return entries[entries.length - 1][0];
}

export function applyDamage(currentHp: number, amount: number): { hp: number; defeated: boolean } {
  const dmg = Math.max(0, amount);
  const hp = Math.max(0, currentHp - dmg);
  return { hp, defeated: hp <= 0 };
}

export function getEnemyScoreValue(kind: EnemyKind, isElite = false): number {
  const mul = isElite ? 3 : 1;
  switch (kind) {
    case 'wasp':
      return 45 * mul;
    case 'biplane':
      return 110 * mul;
    case 'kamikaze':
      return 140 * mul;
    case 'gunboat':
      return 240 * mul;
    case 'dirigible':
      return 360 * mul;
    case 'boss':
      return 2800;
  }
}

export function getEnemyXpValue(kind: EnemyKind, isElite = false): number {
  const mul = isElite ? 2.4 : 1;
  switch (kind) {
    case 'wasp':
      return Math.round(9 * mul);
    case 'biplane':
      return Math.round(16 * mul);
    case 'kamikaze':
      return Math.round(19 * mul);
    case 'gunboat':
      return Math.round(32 * mul);
    case 'dirigible':
      return Math.round(48 * mul);
    case 'boss':
      return 220;
  }
}

export function getEnemyGoldValue(kind: EnemyKind, isElite = false): number {
  if (isElite) return 18;
  switch (kind) {
    case 'wasp':
      return 1;
    case 'biplane':
      return 2;
    case 'kamikaze':
      return 3;
    case 'gunboat':
      return 5;
    case 'dirigible':
      return 8;
    case 'boss':
      return 95;
  }
}

export function computeDifficultyMultipliers(_difficulty: DifficultyMode): {
  enemyHpMul: number;
  enemySpeedMul: number;
  xpMul: number;
  goldMul: number;
} {
  return {
    enemyHpMul: 1.0,
    enemySpeedMul: 1.0,
    xpMul: 1.0,
    goldMul: 1.0,
  };
}

export interface RareCrateDropResult {
  kind: Extract<PickupKind, 'chest' | 'xp_crate'>;
  fromBoss: boolean;
}

export function computeWeaponBaseDamage(
  weaponId: WeaponId,
  level: number,
  evolved = false,
): number {
  const cfg = balanceConfig.weapons[weaponId];
  const lv = Math.max(1, level);
  return (cfg.baseDamage + (lv - 1) * cfg.perLevel) * (evolved ? cfg.evolvedMul : 1.0);
}

export function rollRareEnemyCrateDrop(
  kind: EnemyKind,
  isElite: boolean,
  isBoss: boolean,
  isFlagshipBoss: boolean,
  rng: () => number = Math.random,
): RareCrateDropResult | null {
  const drops = balanceConfig.crateDrops;
  if (isBoss) {
    return { kind: 'chest', fromBoss: isFlagshipBoss };
  }
  if (isElite) {
    const roll = rng();
    if (roll < drops.eliteDropChance) {
      return {
        kind: roll < drops.eliteChestChance ? 'chest' : 'xp_crate',
        fromBoss: false,
      };
    }
    return null;
  }
  if (kind === 'dirigible') {
    const roll = rng();
    if (roll < drops.dirigibleDropChance) {
      return { kind: roll < drops.dirigibleChestChance ? 'chest' : 'xp_crate', fromBoss: false };
    }
    return null;
  }
  if (kind === 'gunboat') {
    const roll = rng();
    if (roll < drops.gunboatDropChance) {
      return { kind: roll < drops.gunboatChestChance ? 'chest' : 'xp_crate', fromBoss: false };
    }
    return null;
  }
  return null;
}

export function computeXpCrateValue(
  waveNumber: number,
  difficulty: DifficultyMode = 'standard',
): number {
  const w = Math.max(1, Math.floor(waveNumber));
  const diffMul = computeDifficultyMultipliers(difficulty).xpMul;
  return Math.round((55 + (w - 1) * 34) * diffMul);
}

export interface KeyboardFlightKeys {
  turnLeft: boolean;
  turnRight: boolean;
  thrustFwd: boolean;
  thrustBack: boolean;
  climbUp: boolean;
  diveDown: boolean;
}

export interface KeyboardFlightInput {
  turn: number;
  climb: number;
  thrust: number;
}

export function computeKeyboardFlightInput(keys: KeyboardFlightKeys): KeyboardFlightInput {
  const turn = (keys.turnRight ? 1 : 0) - (keys.turnLeft ? 1 : 0);
  const climb = (keys.climbUp ? 1 : 0) - (keys.diveDown ? 1 : 0);
  let thrust = 0.62;
  if (keys.thrustFwd && !keys.thrustBack) thrust = 1.16;
  else if (keys.thrustBack && !keys.thrustFwd) thrust = -0.22;

  return { turn, climb, thrust };
}

export const WEATHER_CATALOG: WeatherDef[] = [
  {
    id: 'clear',
    label: 'Clear',
    effectHint: 'Clear Skies',
    windStrengthMul: 1.0,
    fogDensity: 0.0023,
    sunIntensity: 1.85,
    hemiIntensity: 1.2,
    burnDecayMul: 1.0,
    electricWindDmgMul: 1.0,
    precipIntensity: 0,
    lightningInterval: 0,
    zenithHex: 0x1a5c9e,
    midSkyHex: 0x5c9cd1,
    horizonHex: 0xbfd8ec,
    nadirHex: 0x7c9db8,
  },
  {
    id: 'rain',
    label: 'Rain',
    effectHint: '2x Fire Douse',
    windStrengthMul: 1.08,
    fogDensity: 0.0042,
    sunIntensity: 1.08,
    hemiIntensity: 0.9,
    burnDecayMul: 2.0,
    electricWindDmgMul: 1.05,
    precipIntensity: 0.78,
    lightningInterval: 0,
    zenithHex: 0x182b42,
    midSkyHex: 0x395570,
    horizonHex: 0x7c95aa,
    nadirHex: 0x455a6e,
  },
  {
    id: 'storm',
    label: 'Thunderstorm',
    effectHint: '+15% Lightning',
    windStrengthMul: 1.18,
    fogDensity: 0.0052,
    sunIntensity: 0.78,
    hemiIntensity: 0.72,
    burnDecayMul: 2.2,
    electricWindDmgMul: 1.15,
    precipIntensity: 1.0,
    lightningInterval: 5.5,
    zenithHex: 0x0d1528,
    midSkyHex: 0x1e2d48,
    horizonHex: 0x4b5c75,
    nadirHex: 0x202c40,
  },
  {
    id: 'fog',
    label: 'Fog',
    effectHint: 'Dense Mist',
    windStrengthMul: 0.88,
    fogDensity: 0.0085,
    sunIntensity: 1.25,
    hemiIntensity: 1.18,
    burnDecayMul: 1.15,
    electricWindDmgMul: 1.0,
    precipIntensity: 0.55,
    lightningInterval: 0,
    zenithHex: 0x6c8094,
    midSkyHex: 0xa4b6c6,
    horizonHex: 0xcbd8e3,
    nadirHex: 0x8ea0b0,
  },
  {
    id: 'snow',
    label: 'Sleet',
    effectHint: 'Freezing Squall',
    windStrengthMul: 1.06,
    fogDensity: 0.0042,
    sunIntensity: 1.5,
    hemiIntensity: 1.25,
    burnDecayMul: 1.6,
    electricWindDmgMul: 1.08,
    precipIntensity: 0.85,
    lightningInterval: 0,
    zenithHex: 0x284e7d,
    midSkyHex: 0x719ac2,
    horizonHex: 0xd9e8f5,
    nadirHex: 0x8daac4,
  },
];

export const WEATHER_MAP: Record<WeatherKind, WeatherDef> = Object.fromEntries(
  WEATHER_CATALOG.map((w) => [w.id, w]),
) as Record<WeatherKind, WeatherDef>;

export function pickWeatherForState(
  waveNumber: number,
  _difficulty: DifficultyMode,
  shiftCount: number,
  rng: () => number = Math.random,
  mapId?: MapId,
): WeatherKind {
  const mapDef = mapId ? MAP_MAP[mapId] : undefined;
  if (waveNumber === 1 && shiftCount === 0) {
    return 'clear';
  }
  if (waveNumber % 5 === 0) {
    return mapDef ? mapDef.environment.bossWaveWeather : 'storm';
  }

  if (mapDef) {
    const entries = Object.entries(mapDef.environment.weatherWeights).filter(
      ([, w]) => (w ?? 0) > 0,
    ) as Array<[WeatherKind, number]>;
    if (entries.length > 0) {
      const total = entries.reduce((s, [, w]) => s + w, 0);
      let r = rng() * total;
      for (const [kind, weight] of entries) {
        r -= weight;
        if (r <= 0) return kind;
      }
      return entries[0][0];
    }
  }

  const pool: Array<[WeatherKind, number]> =
    waveNumber === 1
      ? [
          ['clear', 0.32],
          ['rain', 0.38],
          ['fog', 0.2],
          ['snow', 0.1],
        ]
      : waveNumber === 2
      ? [
          ['rain', 0.34],
          ['fog', 0.28],
          ['clear', 0.2],
          ['storm', 0.18],
        ]
      : waveNumber === 3
      ? [
          ['storm', 0.32],
          ['rain', 0.28],
          ['snow', 0.24],
          ['fog', 0.16],
        ]
      : [
          ['storm', 0.34],
          ['snow', 0.3],
          ['rain', 0.22],
          ['fog', 0.14],
        ];

  const total = pool.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [kind, weight] of pool) {
    r -= weight;
    if (r <= 0) return kind;
  }
  return pool[0][0];
}

export interface SkyIslandCollisionConfig {
  baseHorizRadius: number;
  baseVertRadius: number;
  centerYOffset: number;
  playerRadius: number;
  playerHalfHeight: number;
  bounceHorizSpeed: number;
  bounceVertSpeed: number;
  impactDamage: number;
  surfacePushEpsilon: number;
}

export const SKY_ISLAND_COLLISION_CONFIG: SkyIslandCollisionConfig = {
  baseHorizRadius: 18.5,
  baseVertRadius: 12.5,
  centerYOffset: -2.0,
  playerRadius: 4.2,
  playerHalfHeight: 2.6,
  bounceHorizSpeed: 44,
  bounceVertSpeed: 18,
  impactDamage: 12,
  surfacePushEpsilon: 0.35,
};

export interface SkyIslandImpactInput {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerVx: number;
  playerVy: number;
  playerVz: number;
  islandX: number;
  islandY: number;
  islandZ: number;
  islandScale: number;
  config?: SkyIslandCollisionConfig;
}

export interface SkyIslandImpactResult {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  damage: number;
}

export function resolveSkyIslandImpact(input: SkyIslandImpactInput): SkyIslandImpactResult | null {
  const cfg = input.config ?? SKY_ISLAND_COLLISION_CONFIG;
  const rx = cfg.baseHorizRadius * input.islandScale + cfg.playerRadius;
  const ry = cfg.baseVertRadius * input.islandScale + cfg.playerHalfHeight;
  const centerY = input.islandY + cfg.centerYOffset * input.islandScale;

  const dx = input.playerX - input.islandX;
  const dy = input.playerY - centerY;
  const dz = input.playerZ - input.islandZ;

  const horizDistSq = dx * dx + dz * dz;
  const normDistSq = horizDistSq / (rx * rx) + (dy * dy) / (ry * ry);
  if (normDistSq >= 1) {
    return null;
  }

  let nx: number;
  let ny: number;
  let nz: number;
  if (normDistSq < 1e-6) {
    nx = 1;
    ny = 0;
    nz = 0;
  } else {
    const gx = dx / (rx * rx);
    const gy = dy / (ry * ry);
    const gz = dz / (rx * rx);
    const gLen = Math.hypot(gx, gy, gz) || 1;
    nx = gx / gLen;
    ny = gy / gLen;
    nz = gz / gLen;
  }

  let outX: number;
  let outY: number;
  let outZ: number;
  if (normDistSq < 1e-6) {
    outX = input.islandX + rx + cfg.surfacePushEpsilon;
    outY = clampAltitude(centerY);
    outZ = input.islandZ;
  } else {
    const invNorm = 1 / Math.sqrt(normDistSq);
    outX = input.islandX + dx * invNorm + nx * cfg.surfacePushEpsilon;
    outY = clampAltitude(centerY + dy * invNorm + ny * cfg.surfacePushEpsilon);
    outZ = input.islandZ + dz * invNorm + nz * cfg.surfacePushEpsilon;
  }

  const outwardDot = input.playerVx * nx + input.playerVy * ny + input.playerVz * nz;
  const pushVx = nx * cfg.bounceHorizSpeed;
  const pushVy = ny * cfg.bounceVertSpeed;
  const pushVz = nz * cfg.bounceHorizSpeed;

  const vx = outwardDot > 0 ? input.playerVx * 0.35 + pushVx : pushVx;
  const vy = outwardDot > 0 ? input.playerVy * 0.35 + pushVy : pushVy;
  const vz = outwardDot > 0 ? input.playerVz * 0.35 + pushVz : pushVz;

  return {
    x: outX,
    y: outY,
    z: outZ,
    vx,
    vy,
    vz,
    normalX: nx,
    normalY: ny,
    normalZ: nz,
    damage: cfg.impactDamage,
  };
}

export interface PillarImpactInput {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerVx: number;
  playerVy: number;
  playerVz: number;
  pillarX: number;
  pillarZ: number;
  pillarRadius: number;
  pillarTopY: number;
  config?: SkyIslandCollisionConfig;
}

export function resolvePillarImpact(input: PillarImpactInput): SkyIslandImpactResult | null {
  const cfg = input.config ?? SKY_ISLAND_COLLISION_CONFIG;
  const maxY = input.pillarTopY + cfg.playerHalfHeight;
  if (input.playerY > maxY) {
    return null;
  }

  const rx = input.pillarRadius + cfg.playerRadius;
  const dx = input.playerX - input.pillarX;
  const dz = input.playerZ - input.pillarZ;
  const horizDistSq = dx * dx + dz * dz;
  if (horizDistSq >= rx * rx) {
    return null;
  }

  const distFromTop = maxY - input.playerY;
  const horizDist = Math.sqrt(horizDistSq);
  const radialPen = rx - horizDist;

  if (distFromTop < radialPen && distFromTop < 5.0) {
    return {
      x: input.playerX,
      y: clampAltitude(maxY + cfg.surfacePushEpsilon),
      z: input.playerZ,
      vx: input.playerVx * 0.75,
      vy: Math.max(cfg.bounceVertSpeed, input.playerVy * 0.35 + cfg.bounceVertSpeed),
      vz: input.playerVz * 0.75,
      normalX: 0,
      normalY: 1,
      normalZ: 0,
      damage: cfg.impactDamage,
    };
  }

  const nx = horizDist > 1e-4 ? dx / horizDist : 1;
  const nz = horizDist > 1e-4 ? dz / horizDist : 0;
  const outX = input.pillarX + nx * (rx + cfg.surfacePushEpsilon);
  const outZ = input.pillarZ + nz * (rx + cfg.surfacePushEpsilon);
  const outwardDot = input.playerVx * nx + input.playerVz * nz;
  const pushVx = nx * cfg.bounceHorizSpeed;
  const pushVz = nz * cfg.bounceHorizSpeed;

  return {
    x: outX,
    y: input.playerY,
    z: outZ,
    vx: outwardDot > 0 ? input.playerVx * 0.35 + pushVx : pushVx,
    vy: input.playerVy * 0.8,
    vz: outwardDot > 0 ? input.playerVz * 0.35 + pushVz : pushVz,
    normalX: nx,
    normalY: 0,
    normalZ: nz,
    damage: cfg.impactDamage,
  };
}
