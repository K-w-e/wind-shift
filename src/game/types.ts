export type GamePhase =
  | 'title'
  | 'playing'
  | 'upgrading'
  | 'chest'
  | 'paused'
  | 'victory'
  | 'gameover';

export type BodyStateAttr = 'title' | 'playing' | 'paused' | 'gameover';

export type ShipId =
  | 'frigate'
  | 'interceptor'
  | 'galleon'
  | 'sky_lancer'
  | 'tempest_dreadnought';

export type MapId =
  | 'azure_archipelago'
  | 'iron_metropolis'
  | 'crimson_caldera'
  | 'frostbite_spire'
  | 'aether_maelstrom';

export type LandmarkStyle =
  | 'floating_islands'
  | 'skyscrapers'
  | 'volcanic_spires'
  | 'glacial_spires'
  | 'void_monoliths';

export type FinalBossCombatStyle =
  | 'balanced'
  | 'carrier'
  | 'artillery'
  | 'lancer'
  | 'cataclysm';

export interface MapPeriodicBossConfig {
  id: string;
  name: string;
  title: string;
  chassis: Exclude<EnemyKind, 'wasp' | 'kamikaze'>;
  scaleMul: number;
  baseHp: number;
  auraHex: string;
}

export interface MapSkyPaletteConfig {
  zenith: string;
  midSky: string;
  horizon: string;
  nadir: string;
}

export interface MapEnemyVisualsConfig {
  hullTintHex: string;
  emissiveHex: string;
  emissiveIntensity: number;
  accentGlowHex: string;
}

export interface MapEnvironmentConfig {
  skyPalettes: MapSkyPaletteConfig[];
  sunColors: string[];
  rimColors: string[];
  cloudSeaShadowTint: [number, number, number];
  cloudSeaLitTint: [number, number, number];
  passThroughCloudHex: string;
  islandTintHex: string;
  islandEmissiveHex: string;
  islandEmissiveIntensity: number;
  islandScaleMul: number;
  moteColorHex: string;
  moteGoldHex: string;
  sunbeamColorHex: string;
  sunbeamVisibilityMul: number;
  weatherWeights: Partial<Record<WeatherKind, number>>;
  bossWaveWeather: WeatherKind;
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  description: string;
  difficultyTier: number;
  difficultyLabel: string;
  landmarkStyle: LandmarkStyle;
  accentColor: string;
  badgeColor: string;
  unlockOrder: number;
  unlockPrevMapId: MapId | null;
  unlockGoldCost: number;
  enemyHpMul: number;
  enemyDamageMul: number;
  enemySpeedMul: number;
  spawnRateMul: number;
  maxActiveBonus: number;
  eliteChanceBonus: number;
  windStrengthMul: number;
  goldMul: number;
  xpMul: number;
  enemyWeights: Partial<Record<EnemyKind, number>>;
  periodicBosses: MapPeriodicBossConfig[];
  finalBossName: string;
  finalBossTitle: string;
  finalBossAuraHex: string;
  finalBossHpMul: number;
  finalBossStyle: FinalBossCombatStyle;
  enemyVisuals: MapEnemyVisualsConfig;
  environment: MapEnvironmentConfig;
}

export interface FinalBossPhaseDef {
  phase: number;
  thresholdHpRatio: number;
  label: string;
  banner: string;
  fireCooldown: number;
  broadsideCount: number;
  broadsideDamage: number;
  broadsideSpeed: number;
  mortarCount: number;
  mortarRadius: number;
  mortarDamage: number;
  spiralCount: number;
  spiralDamage: number;
  spiralSpeed: number;
  lanceCount: number;
  lanceDamage: number;
  lanceSpeed: number;
  twinBroadside: boolean;
  escortInterval: number;
  escortCount: number;
  auraHex: string;
  coreHex: string;
}

export type DifficultyMode = 'standard';

export type EnemyKind = 'wasp' | 'biplane' | 'kamikaze' | 'gunboat' | 'dirigible' | 'boss';

export type WeaponId =
  | 'broadside_cannons'
  | 'sky_turret'
  | 'blade_orbitals'
  | 'homing_rockets'
  | 'tesla_spire'
  | 'flak_mortar'
  | 'wind_boomerang'
  | 'escort_drone'
  | 'gale_harpoon'
  | 'sky_mines';

export type PassiveId =
  | 'magnet_compass'
  | 'spinnaker_sails'
  | 'beating_rigging'
  | 'rapid_breech'
  | 'powder_keg'
  | 'oak_plating'
  | 'repair_crew'
  | 'lucky_sextant'
  | 'shift_capacitor'
  | 'multishot_rack'
  | 'chrono_gyro'
  | 'aether_furnace';

export type MetaUpgradeId =
  | 'meta_hull'
  | 'meta_damage'
  | 'meta_speed'
  | 'meta_magnet'
  | 'meta_greed'
  | 'meta_reroll';

export type PickupKind = 'heal' | 'magnet' | 'chest' | 'xp_crate';

export type MinimapBlipKind =
  | 'chest'
  | 'xp_crate'
  | 'heal'
  | 'magnet'
  | 'xp'
  | 'boss'
  | 'rare'
  | 'enemy';

export interface MinimapBlip {

  x: number;

  z: number;

  dy: number;
  kind: MinimapBlipKind;
  tier?: 0 | 1 | 2;
  clamped?: boolean;
}

export interface MinimapSnapshot {
  range: number;
  playerHeading: number;
  windRelAngle: number;
  blips: MinimapBlip[];
}

export type WindRelation = 'tailwind' | 'crosswind' | 'headwind';

export type WindStratum = 'low' | 'mid' | 'jet';

export interface WindStratumSample {
  stratum: WindStratum;
  angle: number;
  strength: number;
}

export interface WindStanceModifiers {
  projectileSpeedMul: number;
  fireRateMul: number;
  damageMul: number;
  areaMul: number;
  critBonus: number;
  pierceBonus: number;
  knockbackForce: number;
}

export type WeatherKind = 'clear' | 'rain' | 'storm' | 'fog' | 'snow';

export interface WeatherDef {
  id: WeatherKind;
  label: string;
  effectHint: string;
  windStrengthMul: number;
  fogDensity: number;
  sunIntensity: number;
  hemiIntensity: number;
  burnDecayMul: number;
  electricWindDmgMul: number;
  precipIntensity: number;
  lightningInterval: number;
  zenithHex: number;
  midSkyHex: number;
  horizonHex: number;
  nadirHex: number;
}

export type UpgradeCategory = 'weapon' | 'evolution' | 'sails' | 'cannons' | 'hull' | 'shift';

export type BossArchetypeId =
  | 'ironclad_raider'
  | 'crimson_zephyr'
  | 'gale_sovereign'
  | 'tempest_colossus'
  | 'wind_dreadnought'
  | (string & {});

export interface BossArchetypeDef {
  id: BossArchetypeId;
  name: string;
  title: string;
  chassis: Exclude<EnemyKind, 'wasp' | 'kamikaze'>;
  scaleMul: number;
  baseHp: number;
  isFlagship: boolean;
  isColossal?: boolean;
  auraHex?: string;
  combatStyle?: FinalBossCombatStyle;
}

export interface BossHudEntry {
  id: number;
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  isFlagship: boolean;
  phase?: number;
  maxPhases?: number;
  phaseLabel?: string;
  phaseThresholds?: number[];
}

export interface ShipDef {
  id: ShipId;
  spriteKey:
    | 'player_frigate'
    | 'player_interceptor'
    | 'player_galleon'
    | 'player_lancer'
    | 'player_dreadnought';
  name: string;
  role: string;
  perk: string;
  starterWeapon: WeaponId;
  baseHp: number;
  speedMul: number;
  turnMul: number;
  damageMul: number;
  areaMul: number;
  critBonus: number;
  tailwindExtra: number;
  unlockMapId?: MapId;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  evolvedName: string;
  evolvedShortName: string;
  evolvedSummary: string;
  synergyPassive: PassiveId;
  roleLabel: string;
  summary: string;
  upgradeSummary: string;
  maxLevel: number;
  accentColor: string;
}

export interface PassiveDef {
  id: PassiveId;
  name: string;
  shortName: string;
  category: Exclude<UpgradeCategory, 'weapon' | 'evolution'>;
  categoryLabel: string;
  summary: string;
  maxLevel: number;
  accentColor: string;
  synergyWeapon: WeaponId;
}

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  name: string;
  summary: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  iconSpriteKey: string;
  accentColor: string;
}

export interface MetaProgression {
  gold: number;
  bestScore: number;
  totalKills: number;
  runsPlayed: number;
  victories: number;
  levels: Record<MetaUpgradeId, number>;
  unlockedMaps: MapId[];
  clearedMaps: MapId[];
}

export interface LevelUpChoice {
  choiceId: string;
  kind: 'weapon_new' | 'weapon_upgrade' | 'weapon_evolution' | 'passive';
  weaponId?: WeaponId;
  passiveId?: PassiveId;
  spriteKey: string;
  name: string;
  category: UpgradeCategory;
  categoryLabel: string;
  summary: string;
  synergyLabel?: string;
  currentLevel: number;
  nextLevel: number;
  maxLevel: number;
  accentColor: string;
}

export interface ChestRewardSnapshot {
  goldBonus: number;
  healAmount: number;
  items: LevelUpChoice[];
  fromBoss: boolean;
}

export interface EquippedWeaponHud {
  id: WeaponId;
  name: string;
  shortName: string;
  level: number;
  maxLevel: number;
  evolved: boolean;
  cooldownRatio: number;
  accentColor: string;
}

export interface EquippedPassiveHud {
  id: PassiveId;
  name: string;
  shortName: string;
  level: number;
  maxLevel: number;
  category: Exclude<UpgradeCategory, 'weapon' | 'evolution'>;
  accentColor: string;
}

export interface WeaponDpsEntry {
  id: WeaponId;
  name: string;
  evolved: boolean;
  totalDamage: number;
  dps: number;
  accentColor: string;
}

export interface PlayerBuildState {
  shipId: ShipId;
  weapons: Record<WeaponId, number>;
  evolvedWeapons: Record<WeaponId, boolean>;
  weaponOrder: WeaponId[];
  passives: Record<PassiveId, number>;
  passiveOrder: PassiveId[];

  tailwindBoost: number;
  headwindResist: number;
  speedBonus: number;
  turnRateBonus: number;
  attackSpeedMul: number;
  damageMul: number;
  areaMul: number;
  extraProjectiles: number;
  pickupRadiusMul: number;
  xpGainMul: number;
  goldGainMul: number;
  critChance: number;
  critDamageMul: number;
  projectileSpeedMul: number;
  damageReduction: number;
  hpRegenPerSec: number;
  shiftSynergyLevel: number;
  appliedIds: string[];
}

export interface WindState {
  angle: number;
  targetAngle: number;
  nextAngle: number;
  strength: number;
  nextStrength: number;
  timer: number;
  cycleDuration: number;
  warningDuration: number;
  isWarning: boolean;
  shiftFlash: number;
  shiftCount: number;
}

export interface WindAlignmentResult {
  dot: number;
  relation: WindRelation;
  speedMultiplier: number;
  turnMultiplier: number;
}

export interface WaveConfig {
  waveNumber: number;
  title: string;
  isBossWave: boolean;
  durationSeconds: number;
  maxActiveEnemies: number;
  spawnInterval: number;
  swarmSize: number;
  weights: Partial<Record<EnemyKind, number>>;
  cloudCount: number;
  windStrengthBase: number;
  windCycleSeconds: number;
  eliteAtSeconds: number | null;
}

export interface RunSummarySnapshot {
  outcome: 'victory' | 'gameover';
  shipId: ShipId;
  mapId: MapId;
  mapName: string;
  unlockedMapName?: string;
  unlockedRewardLabel?: string;
  difficulty: DifficultyMode;
  levelReached: number;
  waveReached: number;
  totalWaves: number;
  score: number;
  bestScore: number;
  kills: number;
  goldEarned: number;
  totalGold: number;
  windShifts: number;
  elapsedSeconds: number;
  weaponsCount: number;
  evolutionsCount: number;
  upgradesCount: number;
  weaponBreakdown: WeaponDpsEntry[];
  bossName?: string;
  bossHpPercent?: number;
}

export interface TargetMarker {
  id: number;
  xPct: number;
  yPct: number;
  offscreen: boolean;
  altitudeDelta: 'above' | 'level' | 'below';
  isBoss: boolean;
  isElite: boolean;
  hpRatio: number;
  locked: boolean;
}

export interface DamageNumberEvent {
  xPct: number;
  yPct: number;
  text: string;
  kind: 'normal' | 'crit' | 'heal' | 'gold' | 'shift';
}

export interface HudSnapshot {
  phase: GamePhase;
  selectedShip: ShipId;
  selectedMap: MapId;
  mapName: string;
  mapSubtitle: string;
  difficulty: DifficultyMode;
  meta: MetaProgression;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  goldThisRun: number;
  rerollsLeft: number;
  dashReadyRatio: number;
  wave: number;
  totalWaves: number;
  waveTitle: string;
  waveTimeLeft: number;
  enemiesActive: number;
  score: number;
  bestScore: number;
  kills: number;
  killStreak: number;
  muted: boolean;
  windAngle: number;
  windNextAngle: number;
  windStrength: number;
  windTimer: number;
  windCycleDuration: number;
  windIsWarning: boolean;
  windShiftFlash: number;
  windRelation: WindRelation;
  windStratum: WindStratum;
  windUpperAngle: number | null;
  windLowerAngle: number | null;
  speedKnots: number;
  altitudeMeters: number;
  altitudeRatio: number;
  weather: WeatherKind;
  weatherLabel: string;
  weatherEffect: string;
  weatherNotice: string | null;
  minimap: MinimapSnapshot;
  equippedWeapons: EquippedWeaponHud[];
  equippedPassives: EquippedPassiveHud[];
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  activeBosses: BossHudEntry[];
  inCloud: boolean;
  isBurning: boolean;
  shiftBurstActive: boolean;
  levelUpChoices: LevelUpChoice[];
  selectedUpgradeIndex: number;
  pendingLevelUps: number;
  chestReward: ChestRewardSnapshot | null;
  runSummary: RunSummarySnapshot | null;
  waveBanner: string | null;
  shiftNotice: string | null;
  markers: TargetMarker[];
}
