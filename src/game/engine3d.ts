import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { DynamicLightingRig } from './lightingFx';
import {
  buildLandmarksForStyle,
  type LandmarkSetHandle,
  type WorldLandmark3D,
} from './mapLandmarks';
import { PostFxPipeline } from './postFx';
import {
  createAetherMotes,
  createAtmosphericSkyDome,
  createLayeredCloudSea,
  createSunbeamCluster,
  type AetherMotesRig,
  type SunbeamRig,
} from './shaders';
import balanceConfig from './balanceConfig.json';
import visualConfig from './visualConfig.json';
import {
  DEFAULT_MAP_ID,
  FINAL_BOSS_CONFIG,
  FINAL_BOSS_PHASES,
  FLAGSHIP_BOSS_DEF,
  MAP_MAP,
  MAX_FLIGHT_ALTITUDE,
  MIN_FLIGHT_ALTITUDE,
  PASSIVE_MAP,
  SHIP_MAP,
  TOTAL_CAMPAIGN_WAVES,
  WEAPON_MAP,
  WEATHER_MAP,
  advanceWindState,
  applyDamage,
  applyLevelUpChoice,
  buyMetaUpgrade as buyMetaUpgradeRule,
  clampAltitude,
  computeAdjacentStrataAngles,
  computeAltitudeRatio,
  computeBossMaxHp,
  computeDifficultyMultipliers,
  computeEdgeFadeAlpha,
  computeEnemyDamageScale,
  computeEnemyHpScale,
  computeInitialMaxHp,
  computeInitialRerolls,
  computeKeyboardFlightInput,
  computeProjectileWindDrift,
  computeWaveSpawnState,
  computeWeaponBaseDamage,
  computeWindAlignment,
  computeWindAtAltitude,
  computeXpCrateValue,
  createInitialBuildState,
  createInitialMetaProgression,
  createInitialWindState,
  generateWaveConfig,
  getCardinalLabel,
  getEnemyGoldValue,
  getEnemyScoreValue,
  getEnemyXpValue,
  getFinalBossArchetypeForMap,
  getFinalBossPhaseForHp,
  getFirstPeriodicBossDelay,
  getPeriodicBossInterval,
  getWindStanceModifiers,
  grantExperience,
  isMapUnlocked,
  isShipUnlocked,
  normalizeAngle,
  pickChestRewards,
  pickLevelUpChoices,
  pickPeriodicBoss,
  pickWeatherForState,
  pickWeightedEnemyKind,
  recordMapVictory,
  refundAllMetaUpgrades,
  resolvePillarImpact,
  resolveSkyIslandImpact,
  rollRareEnemyCrateDrop,
  unlockMapWithGold,
  wrapCoordAround,
  xpRequiredForLevel,
} from './rules';
import {
  animateShipRig,
  createPlayerArsenalRig,
  createVoxelModelLibrary,
  instantiateVoxelShip,
  shipIdToSpriteKind,
  type CloudVariant,
  type PlayerArsenalVisualRig,
  type ShipVisualRig,
  type VoxelModelLibrary,
} from './voxelStack';
import type {
  BossArchetypeDef,
  BossHudEntry,
  ChestRewardSnapshot,
  DamageNumberEvent,
  DifficultyMode,
  EnemyKind,
  EquippedPassiveHud,
  EquippedWeaponHud,
  FinalBossCombatStyle,
  GamePhase,
  HudSnapshot,
  LandmarkStyle,
  LevelUpChoice,
  MapId,
  MetaProgression,
  MetaUpgradeId,
  MinimapBlip,
  MinimapSnapshot,
  PickupKind,
  PlayerBuildState,
  RunSummarySnapshot,
  ShipId,
  TargetMarker,
  WaveConfig,
  WeaponDpsEntry,
  WeaponId,
  WeatherKind,
  WindRelation,
  WindStanceModifiers,
  WindState,
  WindStratum,
  WindStratumSample,
} from './types';

const CLOUD_WRAP_HALF = 265;
const ISLAND_WRAP_HALF = 290;
const HORIZON_FOG_HEX = '#b9cfe2';
const META_STORAGE_KEY = 'wind_shift_meta_v3';
const LEGACY_BEST_SCORE_KEY = 'wind_shift_best_score_v2';
const MAX_PARTICLES = 760;
const MAX_SPARKS = 480;
const MAX_SHOCKWAVES = 28;
const MAX_WIND_STREAKS = 92;
const MAX_WARN_STREAKS = 30;
const MAX_WEATHER_DROPS = 340;
const MAX_PROJECTILES = 220;
const MAX_XP_GEMS = 180;
const MAX_BOOMERANGS = 20;
const MAX_LIGHTNING_SEGS = 64;
const DASH_COOLDOWN_SEC = 4.5;
const MINIMAP_RANGE = 175;

type ProjectileKind = 'cannon' | 'turret' | 'rocket' | 'mortar' | 'drone' | 'harpoon' | 'mine' | 'enemy';
type ProjMeshPoolKey = 'proj_cannon' | 'proj_turret' | 'proj_rocket' | 'proj_mortar' | 'proj_harpoon' | 'proj_mine' | 'proj_enemy';

interface SkyPalette {
  zenith: THREE.Color;
  midSky: THREE.Color;
  horizon: THREE.Color;
  nadir: THREE.Color;
}

const WAVE_SKY_PALETTES: SkyPalette[] = [
  {
    zenith: new THREE.Color('#3b73a8'),
    midSky: new THREE.Color('#7ca8ce'),
    horizon: new THREE.Color('#b9cfe2'),
    nadir: new THREE.Color('#95b2cc'),
  },
  {
    zenith: new THREE.Color('#2c669e'),
    midSky: new THREE.Color('#6b9fc9'),
    horizon: new THREE.Color('#bfd6e4'),
    nadir: new THREE.Color('#8baac7'),
  },
  {
    zenith: new THREE.Color('#3d5f8d'),
    midSky: new THREE.Color('#9c8ea8'),
    horizon: new THREE.Color('#e0c3a4'),
    nadir: new THREE.Color('#9ea2b8'),
  },
  {
    zenith: new THREE.Color('#2e4266'),
    midSky: new THREE.Color('#7d677c'),
    horizon: new THREE.Color('#d49b76'),
    nadir: new THREE.Color('#6e7289'),
  },
  {
    zenith: new THREE.Color('#252f4f'),
    midSky: new THREE.Color('#6c485e'),
    horizon: new THREE.Color('#c67b63'),
    nadir: new THREE.Color('#5a546d'),
  },
];

interface PlayerShip3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  angularVel: number;
  pitch: number;
  bankRoll: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUps: number;
  hitFlash: number;
  invulnTimer: number;
  burnTimer: number;
  burnTickAccum: number;
  shiftBurstTimer: number;
  dashCooldown: number;
  dashBurstTimer: number;
  weaponCooldowns: Record<WeaponId, number>;
  weaponCooldownMax: Record<WeaponId, number>;
  build: PlayerBuildState;
  rig: ShipVisualRig;
}

interface WeatherDrop3D {
  x: number;
  y: number;
  z: number;
  speedMul: number;
  phase: number;
  size: number;
}

interface EnemyShip3D {
  id: number;
  kind: EnemyKind;
  isElite: boolean;
  isBoss: boolean;
  isFlagshipBoss: boolean;
  bossName?: string;
  bossTitle?: string;
  bossPhase?: number;
  bossCombatStyle?: FinalBossCombatStyle;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  pitch: number;
  bankRoll: number;
  hp: number;
  maxHp: number;
  radius: number;
  fireCooldown: number;
  telegraphTimer: number;
  telegraphDuration: number;
  telegraphType: 'none' | 'broadside' | 'mortar' | 'burst' | 'spiral' | 'lance';
  telegraphTargetX: number;
  telegraphTargetY: number;
  telegraphTargetZ: number;
  telegraphSide: 1 | -1;
  orbitDir: 1 | -1;
  hitFlash: number;
  burnTimer: number;
  burnTickAccum: number;
  bladeHitCd: number;
  dyingTimer: number;
  smokeAccum: number;
  escortCooldown: number;
  ambient: boolean;
  rig: ShipVisualRig;
  telegraphMesh?: THREE.Mesh;
}

interface Projectile3D {
  active: boolean;
  kind: ProjectileKind;
  sourceWeapon: WeaponId | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fromPlayer: boolean;
  damage: number;
  radius: number;
  aoeRadius: number;
  life: number;
  maxLife: number;
  windSensitivity: number;
  incendiary: boolean;
  heavy: boolean;
  isCrit: boolean;
  pierceLeft: number;
  hitIds: Set<number>;
  targetEnemyId: number | null;
  trailAccum: number;
  stance: WindRelation;
  knockbackForce: number;
}

interface Boomerang3D {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  returning: boolean;
  damage: number;
  radius: number;
  isCrit: boolean;
  hitIds: Set<number>;
  mesh: THREE.Mesh;
}

interface LightningSeg3D {
  active: boolean;
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  life: number;
  maxLife: number;
}

interface XpGem3D {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  value: number;
  tier: 0 | 1 | 2;
  age: number;
  magnetized: boolean;
}

interface WorldPickup3D {
  kind: PickupKind;
  fromBoss: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  mesh: THREE.Mesh;
  beacon?: THREE.Mesh;
}

interface FireCloud3D {
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  fromPlayer: boolean;
  emberAccum: number;
  mesh: THREE.Mesh;
}

interface PassThroughCloud3D {
  x: number;
  y: number;
  baseY: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  baseOpacity: number;
  bobPhase: number;
  driftMul: number;
  isLowerDeck: boolean;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
}

interface SkyIsland3D {
  x: number;
  y: number;
  baseY: number;
  z: number;
  scale: number;
  bobPhase: number;
  group: THREE.Group;
  windmill: THREE.Mesh;
}

interface Particle3D {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
  windCarry: number;
  drag: number;
}

interface Spark3D {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  endSize: number;
  streak: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
  drag: number;
}

interface ShockwaveRing3D {
  active: boolean;
  x: number;
  y: number;
  z: number;
  startRadius: number;
  endRadius: number;
  life: number;
  maxLife: number;
  tiltX: number;
  tiltZ: number;
  mesh: THREE.Mesh;
}

interface WindStreak3D {
  x: number;
  y: number;
  z: number;
  len: number;
  speedMul: number;
}

const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecUp = new THREE.Vector3(0, 1, 0);
const _vecFwd = new THREE.Vector3(1, 0, 0);
const _vecProj = new THREE.Vector3();
const _quatTmp = new THREE.Quaternion();
const _colorTmp = new THREE.Color();

function createZeroWeaponRecord(val = 0): Record<WeaponId, number> {
  return {
    broadside_cannons: val,
    sky_turret: val,
    blade_orbitals: val,
    homing_rockets: val,
    tesla_spire: val,
    flak_mortar: val,
    wind_boomerang: val,
    escort_drone: val,
    gale_harpoon: val,
    sky_mines: val,
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createCloudSeaDeckTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9bb6ce';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 48; i++) {
    const x = (i * 73) % size;
    const y = (i * 47) % size;
    const r = 24 + (i % 6) * 9;
    const bright = i % 3 !== 0;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const grad = ctx.createRadialGradient(x + dx, y + dy, r * 0.12, x + dx, y + dy, r);
        grad.addColorStop(0, bright ? 'rgba(238, 245, 252, 0.56)' : 'rgba(124, 152, 180, 0.34)');
        grad.addColorStop(0.65, bright ? 'rgba(218, 232, 244, 0.22)' : 'rgba(138, 164, 190, 0.14)');
        grad.addColorStop(1, 'rgba(175, 198, 218, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export class WindShiftEngine3D {
  private container: HTMLDivElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onDamageNumber?: (ev: DamageNumberEvent) => void;
  private sound = new SoundEngine();

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private models: VoxelModelLibrary;
  private arsenal: PlayerArsenalVisualRig;
  private skyDomeMesh: THREE.Mesh;
  private skyDomeUniforms: Record<string, THREE.IUniform>;
  private cloudDeckTex: THREE.CanvasTexture;
  private cloudDeckMesh: THREE.Mesh;
  private cloudDeckUniforms: Record<string, THREE.IUniform>;
  private lowerMistMesh: THREE.Mesh;
  private lowerMistUniforms: Record<string, THREE.IUniform>;
  private windScrollX = 0;
  private windScrollZ = 0;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private sunbeams: SunbeamRig;
  private aetherMotes: AetherMotesRig;
  private lightingRig: DynamicLightingRig;
  private postFx: PostFxPipeline;
  private sunDir = new THREE.Vector3(80, 145, -60).normalize();
  private sunScreenPos = new THREE.Vector2(0.75, 0.78);
  private targetSunColor = new THREE.Color('#fff4da');
  private targetRimColor = new THREE.Color('#9fd3ff');
  private lockedEnemyId: number | null = null;
  private cloudWispAccum = 0;

  private particleMesh: THREE.InstancedMesh;
  private sparkMesh: THREE.InstancedMesh;
  private projectileMeshes: Record<ProjMeshPoolKey, THREE.InstancedMesh>;
  private xpGemMeshes: [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh];
  private windStreakMesh: THREE.InstancedMesh;
  private warnStreakMesh: THREE.InstancedMesh;
  private weatherMesh: THREE.InstancedMesh;
  private lightningMesh: THREE.InstancedMesh;

  private telegraphConeGeo: THREE.RingGeometry;
  private mortarBeamGeo: THREE.CylinderGeometry;
  private chestBeaconGeo: THREE.CylinderGeometry;
  private shockwaveGeo: THREE.RingGeometry;

  private frameId: number | null = null;
  private timeoutId: number | null = null;
  private destroyed = false;
  private lastTimestamp = 0;
  private resizeObserver: ResizeObserver | null = null;

  private selectedShip: ShipId = 'frigate';
  private selectedMap: MapId = DEFAULT_MAP_ID;
  private difficulty: DifficultyMode = 'standard';
  private meta: MetaProgression;
  private islandMaterial: THREE.MeshStandardMaterial;
  private enemyBiomeMaterial: THREE.MeshStandardMaterial;

  private phase: GamePhase = 'title';
  private waveConfig: WaveConfig = generateWaveConfig(1, 'standard');
  private waveElapsed = 0;
  private spawnTimer = 0;
  private eliteSpawnedThisWave = false;
  private bossSpawnCount = 0;
  private nextPeriodicBossTime = 42;
  private bossSpawnedThisWave = false;
  private defeatBeatTimer = 0;
  private runElapsed = 0;
  private score = 0;
  private goldThisRun = 0;
  private rerollsLeft = 1;
  private kills = 0;
  private killStreak = 0;
  private killStreakTimer = 0;
  private nextEnemyId = 1;
  private xpComboCount = 0;
  private xpComboResetTimer = 0;
  private weaponDamageTotals: Record<WeaponId, number> = createZeroWeaponRecord(0);
  private damageNumberThrottle = 0;

  private wind: WindState = createInitialWindState(14, 0.95);
  private player: PlayerShip3D;
  private enemies: EnemyShip3D[] = [];
  private projectiles: Projectile3D[] = [];
  private boomerangs: Boomerang3D[] = [];
  private lightningSegs: LightningSeg3D[] = [];
  private xpGems: XpGem3D[] = [];
  private worldPickups: WorldPickup3D[] = [];
  private fireClouds: FireCloud3D[] = [];
  private clouds: PassThroughCloud3D[] = [];
  private landmarks: WorldLandmark3D[] = [];
  private landmarkSet: LandmarkSetHandle | null = null;
  private activeLandmarkStyle: LandmarkStyle | null = null;
  private particles: Particle3D[] = [];
  private particleCursor = 0;
  private sparks: Spark3D[] = [];
  private sparkCursor = 0;
  private shockwaves: ShockwaveRing3D[] = [];
  private windStreaks: WindStreak3D[] = [];
  private warnStreaks: WindStreak3D[] = [];
  private weatherDrops: WeatherDrop3D[] = [];

  private weather: WeatherKind = 'clear';
  private weatherNoticeText: string | null = null;
  private weatherNoticeTimer = 0;
  private weatherLightningTimer = 4.2;
  private weatherFlash = 0;

  private camPos = new THREE.Vector3(-26, 48, 28);
  private camLook = new THREE.Vector3(0, 38, 0);
  private shakeTrauma = 0;
  private hitstopTimer = 0;
  private worldTime = 0;
  private playerInCloud = false;

  private waveBannerText: string | null = null;
  private waveBannerTimer = 0;
  private shiftNoticeText: string | null = null;
  private shiftNoticeTimer = 0;
  private currentWindStratum: WindStratum = 'mid';
  private currentWindRelation: WindRelation = 'crosswind';
  private stancePulseCooldown = 0;
  private levelUpChoices: LevelUpChoice[] = [];
  private selectedUpgradeIndex = 0;
  private chestReward: ChestRewardSnapshot | null = null;
  private runSummary: RunSummarySnapshot | null = null;
  private hudThrottleAccum = 0;
  private lastHudKey = '';

  private keys = new Set<string>();

  constructor(
    container: HTMLDivElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onDamageNumber?: (ev: DamageNumberEvent) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onDamageNumber = onDamageNumber;
    this.meta = this.loadMetaProgression();
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = visualConfig.lighting.baseExposure;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.dataset.testid = 'game-canvas';
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.className = 'block w-full h-full outline-none cursor-default';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(HORIZON_FOG_HEX);
    this.scene.fog = new THREE.FogExp2(HORIZON_FOG_HEX, 0.0028);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const skyDome = createAtmosphericSkyDome(
      WAVE_SKY_PALETTES[0].zenith,
      WAVE_SKY_PALETTES[0].midSky,
      WAVE_SKY_PALETTES[0].horizon,
      WAVE_SKY_PALETTES[0].nadir,
    );
    this.skyDomeMesh = skyDome.mesh;
    this.skyDomeUniforms = skyDome.uniforms;
    this.scene.add(this.skyDomeMesh);

    this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.5, 1100);

    this.hemiLight = new THREE.HemisphereLight(0xe4f3ff, 0x526e8a, 1.32);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d4, 1.95);
    this.sunLight.position.set(80, 145, -60);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 20;
      this.sunLight.shadow.camera.far = 360;
      const d = 110;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xa3cff5, 0.68);
    this.rimLight.position.set(-90, 45, 95);
    this.scene.add(this.rimLight);

    this.models = createVoxelModelLibrary();
    this.islandMaterial = this.models.baseMaterial.clone();
    this.enemyBiomeMaterial = this.models.baseMaterial.clone();
    this.cloudDeckTex = createCloudSeaDeckTexture();
    this.cloudDeckTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const upperSea = createLayeredCloudSea(
      this.cloudDeckTex,
      visualConfig.cloudSea.upperRadius,
      visualConfig.cloudSea.upperUvScale,
      visualConfig.cloudSea.upperAlpha,
      HORIZON_FOG_HEX,
    );
    this.cloudDeckMesh = upperSea.mesh;
    this.cloudDeckUniforms = upperSea.uniforms;
    this.cloudDeckMesh.position.y = -18;
    this.scene.add(this.cloudDeckMesh);

    const lowerMist = createLayeredCloudSea(
      this.cloudDeckTex,
      visualConfig.cloudSea.lowerRadius,
      visualConfig.cloudSea.lowerUvScale,
      visualConfig.cloudSea.lowerAlpha,
      HORIZON_FOG_HEX,
    );
    this.lowerMistMesh = lowerMist.mesh;
    this.lowerMistUniforms = lowerMist.uniforms;
    this.lowerMistMesh.position.y = -32;
    this.scene.add(this.lowerMistMesh);

    this.sunbeams = createSunbeamCluster();
    this.scene.add(this.sunbeams.group);

    this.aetherMotes = createAetherMotes();
    this.scene.add(this.aetherMotes.points);

    this.lightingRig = new DynamicLightingRig(this.scene, !this.isSoftwareGl);
    this.postFx = new PostFxPipeline(this.renderer, this.scene, this.camera, !this.isSoftwareGl);

    const particleGeo = new THREE.BoxGeometry(1, 1, 1);
    const particleMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
    });
    this.particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);

    const sparkGeo = new THREE.BoxGeometry(1, 1, 1);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.scene.add(this.sparkMesh);

    const createPropInstanced = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      cap: number,
    ): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(geo, mat, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      this.scene.add(m);
      return m;
    };

    this.projectileMeshes = {
      proj_cannon: createPropInstanced(
        this.models.propTemplates.proj_cannon.geometry,
        this.models.propMaterial,
        120,
      ),
      proj_turret: createPropInstanced(
        this.models.propTemplates.proj_turret.geometry,
        this.models.propBasicMaterial,
        120,
      ),
      proj_rocket: createPropInstanced(
        this.models.propTemplates.proj_rocket.geometry,
        this.models.propMaterial,
        70,
      ),
      proj_mortar: createPropInstanced(
        this.models.propTemplates.proj_mortar.geometry,
        this.models.propMaterial,
        45,
      ),
      proj_harpoon: createPropInstanced(
        this.models.propTemplates.proj_harpoon.geometry,
        this.models.propBasicMaterial,
        60,
      ),
      proj_mine: createPropInstanced(
        this.models.propTemplates.proj_mine.geometry,
        this.models.propMaterial,
        45,
      ),
      proj_enemy: createPropInstanced(
        this.models.propTemplates.proj_enemy.geometry,
        this.models.propBasicMaterial,
        110,
      ),
    };

    this.xpGemMeshes = [
      createPropInstanced(this.models.propTemplates.xp_cyan.geometry, this.models.propBasicMaterial, MAX_XP_GEMS),
      createPropInstanced(this.models.propTemplates.xp_emerald.geometry, this.models.propBasicMaterial, MAX_XP_GEMS),
      createPropInstanced(this.models.propTemplates.xp_gold.geometry, this.models.propBasicMaterial, MAX_XP_GEMS),
    ];

    const streakGeo = new THREE.BoxGeometry(1, 0.14, 0.14);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xf0f6fc,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.windStreakMesh = new THREE.InstancedMesh(streakGeo, streakMat, MAX_WIND_STREAKS);
    this.windStreakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.windStreakMesh.frustumCulled = false;
    this.scene.add(this.windStreakMesh);

    const warnMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.warnStreakMesh = new THREE.InstancedMesh(streakGeo, warnMat, MAX_WARN_STREAKS);
    this.warnStreakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.warnStreakMesh.frustumCulled = false;
    this.warnStreakMesh.visible = false;
    this.scene.add(this.warnStreakMesh);

    const boltGeo = new THREE.BoxGeometry(0.42, 1.0, 0.42);
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.94,
    });
    this.lightningMesh = new THREE.InstancedMesh(boltGeo, boltMat, MAX_LIGHTNING_SEGS);
    this.lightningMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.lightningMesh.frustumCulled = false;
    this.scene.add(this.lightningMesh);

    this.telegraphConeGeo = new THREE.RingGeometry(4.5, 22, 16, 1, -0.32, 0.64);
    this.telegraphConeGeo.rotateX(-Math.PI / 2);
    this.mortarBeamGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
    this.chestBeaconGeo = new THREE.CylinderGeometry(1.1, 2.2, 62, 12, 1, true);
    this.shockwaveGeo = new THREE.RingGeometry(0.72, 1.0, 24);
    this.shockwaveGeo.rotateX(-Math.PI / 2);

    const weatherGeo = new THREE.BoxGeometry(1, 1, 1);
    const weatherMat = new THREE.MeshBasicMaterial({
      color: 0xd8ecff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.weatherMesh = new THREE.InstancedMesh(weatherGeo, weatherMat, MAX_WEATHER_DROPS);
    this.weatherMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.weatherMesh.frustumCulled = false;
    this.weatherMesh.visible = false;
    this.scene.add(this.weatherMesh);
    this.initWeatherDrops();

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1,
        endSize: 2,
        life: 0,
        maxLife: 1,
        r: 1,
        g: 1,
        b: 1,
        windCarry: 0,
        drag: 0.94,
      });
    }
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0.5,
        endSize: 0.05,
        streak: 1,
        life: 0,
        maxLife: 0.3,
        r: 1,
        g: 0.9,
        b: 0.5,
        drag: 0.92,
      });
    }
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffc864,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        startRadius: 1,
        endRadius: 12,
        life: 0,
        maxLife: 0.35,
        tiltX: 0,
        tiltZ: 0,
        mesh,
      });
    }
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        active: false,
        kind: 'cannon',
        sourceWeapon: null,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        fromPlayer: true,
        damage: 10,
        radius: 1.1,
        aoeRadius: 0,
        life: 0,
        maxLife: 1,
        windSensitivity: 0.5,
        incendiary: false,
        heavy: false,
        isCrit: false,
        pierceLeft: 0,
        hitIds: new Set<number>(),
        targetEnemyId: null,
        trailAccum: 0,
        stance: 'crosswind',
        knockbackForce: 0,
      });
    }
    for (let i = 0; i < MAX_XP_GEMS; i++) {
      this.xpGems.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        value: 10,
        tier: 0,
        age: 0,
        magnetized: false,
      });
    }
    for (let i = 0; i < MAX_LIGHTNING_SEGS; i++) {
      this.lightningSegs.push({
        active: false,
        x1: 0,
        y1: -999,
        z1: 0,
        x2: 0,
        y2: -999,
        z2: 0,
        life: 0,
        maxLife: 0.2,
      });
    }
    for (let i = 0; i < MAX_BOOMERANGS; i++) {
      const mesh = new THREE.Mesh(
        this.models.weaponTemplates.wind_boomerang.geometry,
        this.models.baseMaterial,
      );
      mesh.visible = false;
      this.scene.add(mesh);
      this.boomerangs.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        returning: false,
        damage: 20,
        radius: 3.4,
        isCrit: false,
        hitIds: new Set<number>(),
        mesh,
      });
    }
    this.initWindStreaks();
    this.spawnSkyIslands();

    const playerRig = instantiateVoxelShip(
      this.models,
      shipIdToSpriteKind(this.selectedShip),
      !this.isSoftwareGl,
    );
    this.scene.add(playerRig.root);
    this.arsenal = createPlayerArsenalRig(this.models, playerRig.bodyGroup, this.scene);
    this.player = this.createFreshPlayer(playerRig);
    this.arsenal.syncFromBuild(this.player.build);

    this.setupTitleStage();
    this.bindEvents();
    this.handleResize();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHudSnapshot(true);
  }

  private loadMetaProgression(): MetaProgression {
    const base = createInitialMetaProgression();
    try {
      const raw = window.localStorage.getItem(META_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MetaProgression>;
        return {
          gold: typeof parsed.gold === 'number' && Number.isFinite(parsed.gold) ? Math.max(0, Math.floor(parsed.gold)) : 0,
          bestScore:
            typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore)
              ? Math.max(0, Math.floor(parsed.bestScore))
              : 0,
          totalKills:
            typeof parsed.totalKills === 'number' && Number.isFinite(parsed.totalKills)
              ? Math.max(0, Math.floor(parsed.totalKills))
              : 0,
          runsPlayed:
            typeof parsed.runsPlayed === 'number' && Number.isFinite(parsed.runsPlayed)
              ? Math.max(0, Math.floor(parsed.runsPlayed))
              : 0,
          victories:
            typeof parsed.victories === 'number' && Number.isFinite(parsed.victories)
              ? Math.max(0, Math.floor(parsed.victories))
              : 0,
          levels: {
            ...base.levels,
            ...(parsed.levels ?? {}),
          },
          unlockedMaps: Array.isArray(parsed.unlockedMaps) && parsed.unlockedMaps.length > 0
            ? Array.from(new Set([DEFAULT_MAP_ID, ...(parsed.unlockedMaps as MapId[])]))
            : [...base.unlockedMaps],
          clearedMaps: Array.isArray(parsed.clearedMaps)
            ? Array.from(new Set(parsed.clearedMaps as MapId[]))
            : [],
        };
      }
      const legacy = window.localStorage.getItem(LEGACY_BEST_SCORE_KEY);
      if (legacy) {
        const score = parseInt(legacy, 10);
        if (Number.isFinite(score) && score > 0) base.bestScore = score;
      }
    } catch {

    }
    return base;
  }

  private saveMetaProgression(): void {
    try {
      window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(this.meta));
    } catch {

    }
  }

  private rebuildPlayerShipRig(): void {
    const oldRig = this.player.rig;
    this.arsenal.dispose();
    oldRig.disposeInstance();
    this.scene.remove(oldRig.root);

    const newRig = instantiateVoxelShip(
      this.models,
      shipIdToSpriteKind(this.selectedShip),
      !this.isSoftwareGl,
    );
    this.scene.add(newRig.root);
    this.arsenal = createPlayerArsenalRig(this.models, newRig.bodyGroup, this.scene);
    this.player.rig = newRig;
  }

  private createFreshPlayer(rig: ShipVisualRig): PlayerShip3D {
    const build = createInitialBuildState(this.selectedShip, this.meta);
    const maxHp = computeInitialMaxHp(this.selectedShip, this.meta);
    return {
      x: 0,
      y: 38,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      heading: -Math.PI * 0.25,
      angularVel: 0,
      pitch: 0,
      bankRoll: 0,
      hp: maxHp,
      maxHp,
      level: 1,
      xp: 0,
      xpToNext: xpRequiredForLevel(1),
      pendingLevelUps: 0,
      hitFlash: 0,
      invulnTimer: 0,
      burnTimer: 0,
      burnTickAccum: 0,
      shiftBurstTimer: 0,
      dashCooldown: 0,
      dashBurstTimer: 0,
      weaponCooldowns: createZeroWeaponRecord(0.22),
      weaponCooldownMax: createZeroWeaponRecord(1.0),
      build,
      rig,
    };
  }

  private initWeatherDrops(): void {
    this.weatherDrops = [];
    for (let i = 0; i < MAX_WEATHER_DROPS; i++) {
      this.weatherDrops.push({
        x: (Math.random() - 0.5) * 145,
        y: (Math.random() - 0.5) * 90 + 40,
        z: (Math.random() - 0.5) * 145,
        speedMul: 0.78 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        size: 0.75 + Math.random() * 0.65,
      });
    }
  }

  private initWindStreaks(): void {
    this.windStreaks = [];
    for (let i = 0; i < MAX_WIND_STREAKS; i++) {
      this.windStreaks.push({
        x: (Math.random() - 0.5) * 190,
        y: 8 + Math.random() * 88,
        z: (Math.random() - 0.5) * 190,
        len: 7 + Math.random() * 10,
        speedMul: 0.75 + Math.random() * 0.65,
      });
    }
    this.warnStreaks = [];
    for (let i = 0; i < MAX_WARN_STREAKS; i++) {
      this.warnStreaks.push({
        x: (Math.random() - 0.5) * 160,
        y: 12 + Math.random() * 76,
        z: (Math.random() - 0.5) * 160,
        len: 10 + Math.random() * 8,
        speedMul: 0.9 + Math.random() * 0.5,
      });
    }
  }

  private clearLandmarks(): void {
    for (const lm of this.landmarks) {
      this.scene.remove(lm.group);
    }
    if (this.landmarkSet?.traffic) {
      this.scene.remove(this.landmarkSet.traffic.mesh);
    }
    this.landmarks = [];
    this.landmarkSet?.dispose();
    this.landmarkSet = null;
    this.activeLandmarkStyle = null;
  }

  private spawnSkyIslands(): void {
    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const desiredStyle = mapDef.landmarkStyle;
    if (this.activeLandmarkStyle === desiredStyle && this.landmarks.length > 0) {
      return;
    }
    this.clearLandmarks();
    const built = buildLandmarksForStyle(
      desiredStyle,
      this.models,
      this.islandMaterial,
      mapDef.environment.islandScaleMul,
    );
    this.landmarkSet = built;
    this.landmarks = built.landmarks;
    this.activeLandmarkStyle = desiredStyle;
    for (const lm of this.landmarks) {
      this.scene.add(lm.group);
    }
    if (built.traffic) {
      this.scene.add(built.traffic.mesh);
    }
  }

  private updateSkyIslands(dt: number): void {
    const anchorX = this.player.x;
    const anchorZ = this.player.z;
    for (const lm of this.landmarks) {
      lm.x = wrapCoordAround(lm.x, anchorX, ISLAND_WRAP_HALF);
      lm.z = wrapCoordAround(lm.z, anchorZ, ISLAND_WRAP_HALF);
      if (lm.collisionKind === 'island') {
        const y = lm.baseY + Math.sin(this.worldTime * 0.45 + lm.bobPhase) * 1.6;
        lm.y = y;
        lm.group.position.set(lm.x, y, lm.z);
        if (lm.spinner) {
          lm.spinner.rotation.x += dt * (1.8 + this.wind.strength * 2.2);
        }
      } else {
        lm.group.position.set(lm.x, 0, lm.z);
        if (lm.spinner) {
          lm.spinner.rotation.y += dt * (0.9 + this.wind.strength * 0.65);
          lm.spinner.rotation.z += dt * 0.45;
        }
        if (lm.mistRing) {
          lm.mistRing.rotation.y += dt * 0.22;
        }
        if (lm.searchlight) {
          lm.searchlight.rotation.y += dt * 0.52;
        }
        if (lm.beaconMat) {
          const pulse = 0.55 + 0.45 * Math.sin(this.worldTime * 3.8 + lm.beaconPhase);
          lm.beaconMat.opacity = 0.6 + pulse * 0.4;
        }
      }
    }
    if (this.landmarkSet?.traffic) {
      this.landmarkSet.traffic.update(dt, this.worldTime, anchorX, anchorZ);
    }
    this.landmarkSet?.setAtmosphereColor(
      this.skyDomeUniforms.uHorizon.value as THREE.Color,
      this.worldTime,
    );
  }

  private clearPassThroughClouds(): void {
    for (const c of this.clouds) {
      c.material.dispose();
      this.scene.remove(c.mesh);
    }
    this.clouds = [];
  }

  private spawnPassThroughClouds(navigableCount: number, keepCenterClear = false): void {
    this.clearPassThroughClouds();

    const variants: CloudVariant[] = ['small', 'wide', 'cumulus', 'anvil'];
    const totalNav = Math.max(28, navigableCount + 12);
    const totalLower = 18;

    const addCloud = (
      cx: number,
      cy: number,
      cz: number,
      variant: CloudVariant,
      isLowerDeck: boolean,
    ) => {
      const tpl = this.models.cloudTemplates[variant];
      const scaleX = (isLowerDeck ? 1.25 : 0.88) + Math.random() * 0.45;
      const scaleY = (isLowerDeck ? 0.72 : 0.85) + Math.random() * 0.34;
      const scaleZ = (isLowerDeck ? 1.25 : 0.88) + Math.random() * 0.45;
      const baseOpacity = isLowerDeck ? 0.72 : 0.76;

      const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(mapDef.environment.passThroughCloudHex),
        vertexColors: true,
        roughness: 0.94,
        metalness: 0.0,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
        side: THREE.FrontSide,
      });

      const mesh = new THREE.Mesh(tpl.geometry, material);
      mesh.position.set(cx, cy, cz);
      mesh.scale.set(scaleX, scaleY, scaleZ);
      mesh.rotation.y = Math.floor(Math.random() * 4) * (Math.PI / 2) + (Math.random() - 0.5) * 0.35;
      this.scene.add(mesh);

      this.clouds.push({
        x: cx,
        y: cy,
        baseY: cy,
        z: cz,
        rx: tpl.halfX * scaleX,
        ry: tpl.halfY * scaleY,
        rz: tpl.halfZ * scaleZ,
        scaleX,
        scaleY,
        scaleZ,
        baseOpacity,
        bobPhase: Math.random() * Math.PI * 2,
        driftMul: isLowerDeck ? 0.55 + Math.random() * 0.25 : 0.8 + Math.random() * 0.45,
        isLowerDeck,
        mesh,
        material,
      });
    };

    for (let i = 0; i < totalNav; i++) {
      const angle = (i / totalNav) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const minDist = keepCenterClear ? 34 : 26;
      const dist = minDist + Math.sqrt((i + 0.5) / totalNav) * (CLOUD_WRAP_HALF - 32);
      const cx = this.player.x + Math.cos(angle) * dist;
      const cz = this.player.z + Math.sin(angle) * dist;
      const cy = 14 + Math.random() * 72;
      addCloud(cx, cy, cz, variants[i % variants.length], false);
    }

    for (let i = 0; i < totalLower; i++) {
      const angle = (i / totalLower) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 35 + Math.sqrt((i + 0.5) / totalLower) * (CLOUD_WRAP_HALF - 20);
      const cx = this.player.x + Math.cos(angle) * dist;
      const cz = this.player.z + Math.sin(angle) * dist;
      const cy = -11 + Math.random() * 17;
      addCloud(cx, cy, cz, variants[(i + 1) % variants.length], true);
    }
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      e.rig.disposeInstance();
      this.scene.remove(e.rig.root);
      if (e.telegraphMesh) {
        this.scene.remove(e.telegraphMesh);
        (e.telegraphMesh.material as THREE.Material).dispose();
      }
    }
    this.enemies = [];
  }

  private clearFireClouds(): void {
    for (const f of this.fireClouds) {
      this.scene.remove(f.mesh);
      (f.mesh.material as THREE.Material).dispose();
    }
    this.fireClouds = [];
  }

  private clearWorldPickups(): void {
    for (const pk of this.worldPickups) {
      this.scene.remove(pk.mesh);
      if (pk.beacon) {
        this.scene.remove(pk.beacon);
        (pk.beacon.material as THREE.Material).dispose();
      }
    }
    this.worldPickups = [];
  }

  private clearDynamicPools(): void {
    for (const p of this.projectiles) {
      p.active = false;
      p.hitIds.clear();
    }
    for (const pt of this.particles) pt.active = false;
    for (const sp of this.sparks) sp.active = false;
    for (const sw of this.shockwaves) {
      sw.active = false;
      sw.mesh.visible = false;
    }
    for (const g of this.xpGems) g.active = false;
    for (const s of this.lightningSegs) s.active = false;
    for (const b of this.boomerangs) {
      b.active = false;
      b.mesh.visible = false;
      b.hitIds.clear();
    }
    this.clearWorldPickups();
  }

  private setupTitleStage(): void {
    this.phase = 'title';
    this.clearEnemies();
    this.clearFireClouds();
    this.clearDynamicPools();

    this.rebuildPlayerShipRig();
    this.player = this.createFreshPlayer(this.player.rig);

    const starter = SHIP_MAP[this.selectedShip].starterWeapon;
    this.player.build.weapons[starter] = 2;
    this.player.build.weapons.blade_orbitals = 2;
    this.player.build.weapons.escort_drone = 2;
    this.arsenal.syncFromBuild(this.player.build);
    this.arsenal.setVisible(true);

    this.player.x = 0;
    this.player.y = 42;
    this.player.z = 0;
    this.player.heading = -0.35;
    this.player.rig.root.visible = true;

    this.wind = createInitialWindState(15, 0.95);
    this.wind.angle = -0.35;
    this.wind.targetAngle = -0.35;

    this.weather = 'clear';
    this.weatherFlash = 0;
    this.weatherNoticeText = null;
    this.weatherNoticeTimer = 0;
    this.weatherMesh.visible = false;

    this.applyMapEnvironment(0);
    this.spawnPassThroughClouds(24, false);
    if (this.clouds[0]) {
      this.clouds[0].x = 34;
      this.clouds[0].y = 45;
      this.clouds[0].baseY = 45;
      this.clouds[0].z = -28;
      this.clouds[0].mesh.position.set(34, 45, -28);
    }
    if (this.clouds[1]) {
      this.clouds[1].x = -22;
      this.clouds[1].y = 32;
      this.clouds[1].baseY = 32;
      this.clouds[1].z = 22;
      this.clouds[1].mesh.position.set(-22, 32, 22);
    }
    if (this.clouds[2]) {
      this.clouds[2].x = 58;
      this.clouds[2].y = 58;
      this.clouds[2].baseY = 58;
      this.clouds[2].z = 12;
      this.clouds[2].mesh.position.set(58, 58, 12);
    }

    const ambientSpecs: Array<[EnemyKind, number, number, number, number]> = [
      ['dirigible', 34, 60, -24, 0.25],
      ['biplane', 22, 48, 16, -0.5],
      ['wasp', 16, 44, -18, -0.8],
      ['kamikaze', -14, 40, -28, 0.4],
      ['gunboat', -20, 30, -36, 0.6],
      ['wasp', -28, 54, 22, 1.1],
    ];
    for (const [kind, x, y, z, h] of ambientSpecs) {
      const e = this.createEnemyEntity(kind, x, y, z, false);
      e.heading = h;
      e.ambient = true;
      this.enemies.push(e);
    }
  }

  private getActiveMapWavePalette(waveIndex: number): SkyPalette {
    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const palettes = mapDef.environment.skyPalettes;
    const clamped = Math.min(palettes.length - 1, Math.max(0, waveIndex));
    const p = palettes[clamped];
    return {
      zenith: new THREE.Color(p.zenith),
      midSky: new THREE.Color(p.midSky),
      horizon: new THREE.Color(p.horizon),
      nadir: new THREE.Color(p.nadir),
    };
  }

  private applyMapEnvironment(waveIndex: number): void {
    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const env = mapDef.environment;

    const shadowVec = this.cloudDeckUniforms.uShadowTint.value as THREE.Vector3;
    const litVec = this.cloudDeckUniforms.uLitTint.value as THREE.Vector3;
    shadowVec.set(env.cloudSeaShadowTint[0], env.cloudSeaShadowTint[1], env.cloudSeaShadowTint[2]);
    litVec.set(env.cloudSeaLitTint[0], env.cloudSeaLitTint[1], env.cloudSeaLitTint[2]);

    const lowerShadowVec = this.lowerMistUniforms.uShadowTint.value as THREE.Vector3;
    const lowerLitVec = this.lowerMistUniforms.uLitTint.value as THREE.Vector3;
    lowerShadowVec.copy(shadowVec);
    lowerLitVec.copy(litVec);

    this.islandMaterial.color.set(env.islandTintHex);
    this.islandMaterial.emissive.set(env.islandEmissiveHex);
    this.islandMaterial.emissiveIntensity = env.islandEmissiveIntensity;

    this.enemyBiomeMaterial.color.set(mapDef.enemyVisuals.hullTintHex);
    this.enemyBiomeMaterial.emissive.set(mapDef.enemyVisuals.emissiveHex);
    this.enemyBiomeMaterial.emissiveIntensity = mapDef.enemyVisuals.emissiveIntensity;
    this.spawnSkyIslands();

    const cloudTint = new THREE.Color(env.passThroughCloudHex);
    for (const c of this.clouds) {
      c.material.color.copy(cloudTint);
    }

    (this.aetherMotes.uniforms.uColor.value as THREE.Color).set(env.moteColorHex);
    (this.aetherMotes.uniforms.uGoldColor.value as THREE.Color).set(env.moteGoldHex);
    (this.sunbeams.uniforms.uColor.value as THREE.Color).set(env.sunbeamColorHex);

    this.applySkyPaletteImmediate(waveIndex);
  }

  private computeTargetSkyColors(): {
    zenith: THREE.Color;
    midSky: THREE.Color;
    horizon: THREE.Color;
    nadir: THREE.Color;
  } {
    const idx = Math.max(0, this.waveConfig.waveNumber - 1);
    const wavePal = this.getActiveMapWavePalette(idx);
    const wDef = WEATHER_MAP[this.weather];
    const mixAmt = this.weather === 'clear' ? 0.14 : 0.62;

    const zenith = wavePal.zenith.clone().lerp(new THREE.Color(wDef.zenithHex), mixAmt);
    const midSky = wavePal.midSky.clone().lerp(new THREE.Color(wDef.midSkyHex), mixAmt);
    const horizon = wavePal.horizon.clone().lerp(new THREE.Color(wDef.horizonHex), mixAmt);
    const nadir = wavePal.nadir.clone().lerp(new THREE.Color(wDef.nadirHex), mixAmt);

    if (this.weatherFlash > 0.01) {
      const flashCol = new THREE.Color(0xeef6ff);
      const f = Math.min(0.85, this.weatherFlash * 0.78);
      zenith.lerp(flashCol, f);
      midSky.lerp(flashCol, f * 0.85);
      horizon.lerp(flashCol, f * 0.65);
    }

    return { zenith, midSky, horizon, nadir };
  }

  private applySkyPaletteImmediate(waveIndex: number): void {
    const pal =
      this.weather === 'clear'
        ? this.getActiveMapWavePalette(waveIndex)
        : this.computeTargetSkyColors();
    const wDef = WEATHER_MAP[this.weather];
    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const colorIdx = Math.min(mapDef.environment.sunColors.length - 1, Math.max(0, waveIndex));
    this.sunLight.color.set(mapDef.environment.sunColors[colorIdx]);
    this.rimLight.color.set(mapDef.environment.rimColors[colorIdx]);
    (this.skyDomeUniforms.uSunColor.value as THREE.Color).copy(this.sunLight.color);
    (this.cloudDeckUniforms.uSunColor.value as THREE.Color).copy(this.sunLight.color);
    (this.lowerMistUniforms.uSunColor.value as THREE.Color).copy(this.sunLight.color);
    (this.skyDomeUniforms.uZenith.value as THREE.Color).copy(pal.zenith);
    (this.skyDomeUniforms.uMidSky.value as THREE.Color).copy(pal.midSky);
    (this.skyDomeUniforms.uHorizon.value as THREE.Color).copy(pal.horizon);
    (this.skyDomeUniforms.uNadir.value as THREE.Color).copy(pal.nadir);
    (this.cloudDeckUniforms.uHorizon.value as THREE.Color).copy(pal.horizon);
    (this.lowerMistUniforms.uHorizon.value as THREE.Color).copy(pal.horizon);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(pal.horizon);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(pal.horizon);
      this.scene.fog.density = wDef.fogDensity;
    }
    this.sunLight.intensity = wDef.sunIntensity;
    this.hemiLight.intensity = wDef.hemiIntensity;
  }

  private updateSkyPaletteLerp(dt: number): void {
    const target = this.computeTargetSkyColors();
    const wDef = WEATHER_MAP[this.weather];
    const k = Math.min(1, dt * (this.weatherFlash > 0.02 ? 12.0 : 0.75));
    (this.skyDomeUniforms.uZenith.value as THREE.Color).lerp(target.zenith, k);
    (this.skyDomeUniforms.uMidSky.value as THREE.Color).lerp(target.midSky, k);
    (this.skyDomeUniforms.uHorizon.value as THREE.Color).lerp(target.horizon, k);
    (this.skyDomeUniforms.uNadir.value as THREE.Color).lerp(target.nadir, k);
    (this.cloudDeckUniforms.uHorizon.value as THREE.Color).lerp(target.horizon, k);
    (this.lowerMistUniforms.uHorizon.value as THREE.Color).lerp(target.horizon, k);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(target.horizon, k);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(target.horizon, k);
      this.scene.fog.density += (wDef.fogDensity - this.scene.fog.density) * Math.min(1, dt * 0.9);
    }

    const flashBoost = this.weatherFlash * 2.1;
    const targetSun = wDef.sunIntensity + flashBoost;
    const targetHemi = wDef.hemiIntensity + flashBoost * 0.7;
    this.sunLight.intensity += (targetSun - this.sunLight.intensity) * Math.min(1, dt * 3.5);
    this.hemiLight.intensity += (targetHemi - this.hemiLight.intensity) * Math.min(1, dt * 3.5);

    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const waveIdx = Math.min(
      mapDef.environment.sunColors.length - 1,
      Math.max(0, this.waveConfig.waveNumber - 1),
    );
    this.targetSunColor.set(mapDef.environment.sunColors[waveIdx]);
    this.targetRimColor.set(mapDef.environment.rimColors[waveIdx]);
    if (this.weatherFlash > 0.04) {
      _colorTmp.set(visualConfig.lighting.stormFlashColor);
      this.targetSunColor.lerp(_colorTmp, Math.min(1, this.weatherFlash * 0.85));
    }
    this.sunLight.color.lerp(this.targetSunColor, Math.min(1, dt * 2.4));
    this.rimLight.color.lerp(this.targetRimColor, Math.min(1, dt * 2.4));

    (this.skyDomeUniforms.uSunColor.value as THREE.Color).copy(this.sunLight.color);
    this.skyDomeUniforms.uTime.value = this.worldTime;
    (this.skyDomeUniforms.uWindDir.value as THREE.Vector2).set(
      Math.cos(this.wind.angle),
      Math.sin(this.wind.angle),
    );
    this.skyDomeUniforms.uFlash.value = this.weatherFlash;
    const starVis =
      this.weather === 'clear' && waveIdx >= 3
        ? Math.min(1, (waveIdx - 2) * 0.45)
        : 0;
    this.skyDomeUniforms.uStarVisibility.value = starVis;

    (this.cloudDeckUniforms.uSunColor.value as THREE.Color).copy(this.sunLight.color);
    this.cloudDeckUniforms.uTime.value = this.worldTime;
    (this.lowerMistUniforms.uSunColor.value as THREE.Color).copy(this.sunLight.color);
    this.lowerMistUniforms.uTime.value = this.worldTime;

    const beamVis =
      this.weather === 'clear'
        ? 1.0
        : this.weather === 'snow'
        ? 0.52
        : this.weather === 'fog'
        ? 0.25
        : 0.14;
    this.sunbeams.update(
      this.worldTime,
      this.player.x,
      this.player.y,
      this.player.z,
      this.sunDir,
      this.sunLight.color,
      beamVis * mapDef.environment.sunbeamVisibilityMul,
    );
  }

  public setWeather(kind: WeatherKind, announce = true): void {
    const changed = this.weather !== kind;
    this.weather = kind;
    const wDef = WEATHER_MAP[kind];
    if (wDef.lightningInterval > 0) {
      this.weatherLightningTimer = 1.6 + Math.random() * 2.2;
    }
    const mat = this.weatherMesh.material as THREE.MeshBasicMaterial;
    if (kind === 'snow') {
      mat.color.setHex(0xf4f9ff);
      mat.opacity = 0.88;
    } else if (kind === 'fog') {
      mat.color.setHex(0xe2ebf2);
      mat.opacity = 0.32;
    } else if (kind === 'storm') {
      mat.color.setHex(0xc8e4ff);
      mat.opacity = 0.82;
    } else {
      mat.color.setHex(0xd6ecff);
      mat.opacity = 0.72;
    }
    if (announce && changed && this.phase === 'playing') {
      this.weatherNoticeText = `Weather: ${wDef.label} · ${wDef.effectHint}`;
      this.weatherNoticeTimer = 2.8;
    } else if (!announce) {
      this.applySkyPaletteImmediate(this.waveConfig.waveNumber - 1);
    }
    this.emitHudSnapshot(true);
  }

  public setSelectedShip(shipId: ShipId): void {
    if (!isShipUnlocked(this.meta, shipId)) return;
    if (this.selectedShip === shipId) return;
    this.selectedShip = shipId;
    if (this.phase === 'title') {
      const prevX = this.player.x;
      const prevY = this.player.y;
      const prevZ = this.player.z;
      const prevH = this.player.heading;
      this.rebuildPlayerShipRig();
      this.player = this.createFreshPlayer(this.player.rig);
      const starter = SHIP_MAP[shipId].starterWeapon;
      this.player.build.weapons[starter] = 2;
      this.player.build.weapons.blade_orbitals = 2;
      this.player.build.weapons.escort_drone = 2;
      this.arsenal.syncFromBuild(this.player.build);
      this.player.x = prevX;
      this.player.y = prevY;
      this.player.z = prevZ;
      this.player.heading = prevH;
      this.syncShipTransform(this.player.rig, prevX, prevY, prevZ, prevH, 0, 0);
    }
    this.emitHudSnapshot(true);
  }

  public setSelectedMap(mapId: MapId): void {
    if (!MAP_MAP[mapId] || !isMapUnlocked(this.meta, mapId)) return;
    this.selectedMap = mapId;
    if (this.phase === 'title') {
      this.applyMapEnvironment(0);
    }
    this.emitHudSnapshot(true);
  }

  public unlockMap(mapId: MapId): boolean {
    const next = unlockMapWithGold(this.meta, mapId);
    if (next === this.meta) return false;
    this.meta = next;
    this.selectedMap = mapId;
    this.saveMetaProgression();
    this.sound.unlock();
    this.sound.playUpgrade();
    if (this.phase === 'title') {
      this.applyMapEnvironment(0);
    }
    this.emitHudSnapshot(true);
    return true;
  }

  public setDifficulty(mode: DifficultyMode): void {
    this.difficulty = mode;
    this.emitHudSnapshot(true);
  }

  public buyMetaUpgrade(id: MetaUpgradeId): boolean {
    const next = buyMetaUpgradeRule(this.meta, id);
    if (next === this.meta) return false;
    this.meta = next;
    this.saveMetaProgression();
    this.sound.unlock();
    this.sound.playUpgrade();
    this.emitHudSnapshot(true);
    return true;
  }

  public refundMetaUpgrades(): void {
    this.meta = refundAllMetaUpgrades(this.meta);
    this.saveMetaProgression();
    this.sound.unlock();
    this.sound.playReroll();
    this.emitHudSnapshot(true);
  }

  public start(): void {
    if (this.frameId !== null || this.timeoutId !== null) return;
    this.lastTimestamp = performance.now();

    const tick = () => {
      if (this.destroyed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt);
      this.syncInstancedMeshes();

      _vecProj
        .copy(this.sunDir)
        .multiplyScalar(420)
        .add(this.camera.position)
        .project(this.camera);
      const sunInFront = _vecProj.z < 1;
      this.sunScreenPos.set(_vecProj.x * 0.5 + 0.5, _vecProj.y * 0.5 + 0.5);
      const sunWeatherVis =
        this.weather === 'clear' ? 1.0 : this.weather === 'snow' ? 0.45 : 0.15;
      const sunVisible =
        sunInFront && Math.abs(_vecProj.x) < 1.35 && Math.abs(_vecProj.y) < 1.35
          ? sunWeatherVis
          : 0;

      const hpRatio = this.player.hp / Math.max(1, this.player.maxHp);
      const lowHpRatio = this.phase === 'playing' && hpRatio < 0.35 ? (0.35 - hpRatio) / 0.35 : 0;

      this.postFx.render(this.renderer, this.scene, this.camera, {
        lowHpRatio,
        dashBoost: Math.min(1, this.player.dashBurstTimer * 2.4),
        shiftFlash: this.wind.shiftFlash,
        hitFlash: Math.min(1, this.player.hitFlash),
        stormIntensity: this.weather === 'storm' ? 0.65 + this.weatherFlash * 0.6 : 0,
        sunScreenPos: this.sunScreenPos,
        sunVisible,
        sunColor: this.sunLight.color,
      });

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.timeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timeoutId = window.setTimeout(cb, 80);
      }
    };
    this.timeoutId = window.setTimeout(poll, 5);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    if (this.timeoutId !== null) clearTimeout(this.timeoutId);
    this.unbindEvents();
    this.resizeObserver?.disconnect();
    this.clearEnemies();
    this.clearFireClouds();
    this.clearWorldPickups();
    this.clearPassThroughClouds();
    this.clearLandmarks();
    this.arsenal.dispose();
    this.player.rig.disposeInstance();
    this.islandMaterial.dispose();
    this.enemyBiomeMaterial.dispose();
    this.models.dispose();
    this.cloudDeckTex.dispose();
    (this.skyDomeMesh.geometry as THREE.BufferGeometry).dispose();
    (this.skyDomeMesh.material as THREE.Material).dispose();
    (this.cloudDeckMesh.geometry as THREE.BufferGeometry).dispose();
    (this.cloudDeckMesh.material as THREE.Material).dispose();
    (this.lowerMistMesh.geometry as THREE.BufferGeometry).dispose();
    (this.lowerMistMesh.material as THREE.Material).dispose();
    this.sunbeams.dispose();
    this.aetherMotes.dispose();
    this.lightingRig.dispose();
    this.postFx.dispose();
    this.telegraphConeGeo.dispose();
    this.mortarBeamGeo.dispose();
    this.chestBeaconGeo.dispose();
    this.shockwaveGeo.dispose();
    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      (sw.mesh.material as THREE.Material).dispose();
    }
    (this.sparkMesh.geometry as THREE.BufferGeometry).dispose();
    (this.sparkMesh.material as THREE.Material).dispose();
    (this.weatherMesh.geometry as THREE.BufferGeometry).dispose();
    (this.weatherMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  public startNewRun(): void {
    this.sound.unlock();
    this.sound.setPaused(false);
    this.keys.clear();

    this.phase = 'playing';
    this.score = 0;
    this.goldThisRun = 0;
    this.rerollsLeft = computeInitialRerolls(this.meta);
    this.kills = 0;
    this.killStreak = 0;
    this.killStreakTimer = 0;
    this.runElapsed = 0;
    this.bossSpawnCount = 0;
    this.nextPeriodicBossTime = getFirstPeriodicBossDelay(this.difficulty);
    this.defeatBeatTimer = 0;
    this.runSummary = null;
    this.levelUpChoices = [];
    this.selectedUpgradeIndex = 0;
    this.chestReward = null;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.xpComboCount = 0;
    this.xpComboResetTimer = 0;
    this.weaponDamageTotals = createZeroWeaponRecord(0);
    this.weatherFlash = 0;
    this.weatherNoticeText = null;
    this.weatherNoticeTimer = 0;

    this.clearEnemies();
    this.clearFireClouds();
    this.clearDynamicPools();

    this.rebuildPlayerShipRig();
    this.player = this.createFreshPlayer(this.player.rig);
    this.player.invulnTimer = 2.0;
    this.player.rig.root.visible = true;
    this.arsenal.syncFromBuild(this.player.build);
    this.arsenal.setVisible(true);

    const fwdX = Math.cos(this.player.heading);
    const fwdZ = Math.sin(this.player.heading);
    this.camPos.set(
      this.player.x - fwdX * 29,
      this.player.y + 13.5,
      this.player.z - fwdZ * 29,
    );
    this.camLook.set(
      this.player.x + fwdX * 16,
      this.player.y + 2,
      this.player.z + fwdZ * 16,
    );

    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    this.wind = createInitialWindState(14, 0.95 * mapDef.windStrengthMul);
    const initialLocalWind = this.getPlayerLocalWind();
    this.currentWindStratum = initialLocalWind.stratum;
    this.currentWindRelation = computeWindAlignment(
      this.player.heading,
      initialLocalWind.angle,
      initialLocalWind.strength,
      this.player.build,
    ).relation;
    this.stancePulseCooldown = 0;
    const initialWeather = pickWeatherForState(1, this.difficulty, 0, Math.random, this.selectedMap);
    this.setWeather(initialWeather, false);
    this.applyMapEnvironment(0);
    this.beginWave(1);
    this.emitHudSnapshot(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keys.clear();
      this.sound.setPaused(true);
      this.emitHudSnapshot(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.sound.setPaused(false);
      this.emitHudSnapshot(true);
    }
  }

  public returnToTitle(): void {
    this.keys.clear();
    this.sound.setPaused(false);
    this.setupTitleStage();
    this.emitHudSnapshot(true);
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.setMuted(!this.sound.isMuted());
    this.emitHudSnapshot(true);
  }

  public setSelectedUpgradeIndex(index: number): void {
    if (this.phase !== 'upgrading') return;
    const len = this.levelUpChoices.length;
    if (len === 0) return;
    const next = Math.max(0, Math.min(len - 1, index));
    if (next === this.selectedUpgradeIndex) return;
    this.selectedUpgradeIndex = next;
    this.emitHudSnapshot(true);
  }

  public rerollUpgrades(): void {
    if (this.phase !== 'upgrading' || this.rerollsLeft <= 0) return;
    const currentIds = new Set(this.levelUpChoices.map((c) => c.choiceId));
    const fresh = pickLevelUpChoices(this.player.build, 3, Math.random, currentIds);
    if (fresh.length === 0) return;
    this.rerollsLeft -= 1;
    this.levelUpChoices = fresh;
    this.selectedUpgradeIndex = 0;
    this.sound.unlock();
    this.sound.playReroll();
    this.emitHudSnapshot(true);
  }

  public selectUpgrade(choiceId: string): void {
    if (this.phase !== 'upgrading') return;
    this.sound.unlock();
    const res = applyLevelUpChoice(this.player.build, choiceId, this.meta);
    this.player.build = res.build;
    if (res.maxHpGain > 0) this.player.maxHp += res.maxHpGain;
    if (res.hpHeal > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + res.hpHeal);
    }
    if (res.unlockedWeapon) {
      this.player.weaponCooldowns[res.unlockedWeapon] = 0.08;
    }

    this.arsenal.syncFromBuild(this.player.build);
    if (res.evolvedWeapon) {
      this.sound.playEvolution();
      const def = WEAPON_MAP[res.evolvedWeapon];
      this.waveBannerText = `Evolution · ${def.evolvedName}!`;
      this.waveBannerTimer = 2.8;
    } else {
      this.sound.playUpgrade();
    }

    this.player.pendingLevelUps = Math.max(0, this.player.pendingLevelUps - 1);
    if (this.player.pendingLevelUps > 0) {
      this.levelUpChoices = pickLevelUpChoices(this.player.build, 3);
      if (this.levelUpChoices.length > 0) {
        this.selectedUpgradeIndex = 0;
        this.emitHudSnapshot(true);
        return;
      }
      this.player.pendingLevelUps = 0;
    }

    this.levelUpChoices = [];
    this.selectedUpgradeIndex = 0;
    this.phase = 'playing';
    this.emitHudSnapshot(true);
  }

  public claimChestReward(): void {
    if (this.phase !== 'chest' || !this.chestReward) return;
    this.sound.unlock();
    const reward = this.chestReward;
    this.goldThisRun += reward.goldBonus;
    if (reward.healAmount > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + reward.healAmount);
    }

    let evolvedAny = false;
    for (const item of reward.items) {
      const res = applyLevelUpChoice(this.player.build, item.choiceId, this.meta);
      this.player.build = res.build;
      if (res.maxHpGain > 0) this.player.maxHp += res.maxHpGain;
      if (res.hpHeal > 0) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + res.hpHeal);
      }
      if (res.unlockedWeapon) {
        this.player.weaponCooldowns[res.unlockedWeapon] = 0.08;
      }
      if (res.evolvedWeapon) {
        evolvedAny = true;
      }
    }

    this.arsenal.syncFromBuild(this.player.build);
    if (evolvedAny) {
      this.sound.playEvolution();
    } else {
      this.sound.playUpgrade();
    }

    this.chestReward = null;
    if (this.player.pendingLevelUps > 0) {
      this.triggerLevelUpModal();
    } else {
      this.phase = 'playing';
      this.emitHudSnapshot(true);
    }
  }

  public grantXpForTesting(amount: number): void {
    if (this.phase !== 'playing') return;
    const p = this.player;
    const res = grantExperience(p.level, p.xp, amount);
    p.level = res.level;
    p.xp = res.xp;
    p.xpToNext = res.xpToNext;
    if (res.levelsGained > 0) {
      p.pendingLevelUps += res.levelsGained;
      this.triggerLevelUpModal();
    }
    this.emitHudSnapshot(true);
  }

  public continueEndless(): void {
    if (this.phase !== 'victory') return;
    this.sound.unlock();
    this.runSummary = null;
    this.phase = 'playing';
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 55);
    this.beginWave(this.waveConfig.waveNumber + 1);
    this.emitHudSnapshot(true);
  }

  private triggerAirDash(): void {
    const p = this.player;
    if (p.dashCooldown > 0) return;

    p.dashCooldown = DASH_COOLDOWN_SEC;
    p.dashBurstTimer = 0.3;
    p.invulnTimer = Math.max(p.invulnTimer, 0.34);

    const fwdX = Math.cos(p.heading);
    const fwdZ = Math.sin(p.heading);
    const dashSpeed = 112 * (1 + p.build.speedBonus * 0.5);
    p.vx = fwdX * dashSpeed;
    p.vz = fwdZ * dashSpeed;

    for (const e of this.enemies) {
      if (e.ambient || e.dyingTimer > 0) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dz = e.z - p.z;
      const dist = Math.max(1, Math.hypot(dx, dy, dz));
      if (dist <= 26) {
        const push = (26 - dist) * 0.65;
        e.x += (dx / dist) * push;
        e.z += (dz / dist) * push;
      }
    }

    this.spawnSmokeBurst(p.x - fwdX * 3, p.y, p.z - fwdZ * 3, 14, 0.84, 0.94, 1.0, 0.45);
    this.spawnSparkBurst(p.x - fwdX * 3.5, p.y, p.z - fwdZ * 3.5, 16, 0.45, 0.92, 1.0, 24, 0.34, 1.8, 0.5);
    this.spawnShockwave(p.x, p.y, p.z, 2.5, 22, 0.34, 0x7dd3fc);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.22);
    this.sound.playDash();
    this.emitDamageNumber(p.x, p.y + 3, p.z, 'DASH!', 'shift');
  }

  private beginWave(waveNumber: number): void {
    this.waveConfig = generateWaveConfig(waveNumber, this.difficulty, this.selectedMap);
    this.waveElapsed = 0;
    this.spawnTimer = waveNumber === 1 ? 1.4 : 0.45;
    this.eliteSpawnedThisWave = false;
    this.bossSpawnedThisWave = false;
    this.wind.cycleDuration = this.waveConfig.windCycleSeconds;
    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    if (waveNumber === 1) {
      this.spawnPassThroughClouds(this.waveConfig.cloudCount, true);
      this.spawnEnemySwarm(3, 78, true);
    } else if (this.waveConfig.isBossWave) {
      const finalBoss = getFinalBossArchetypeForMap(this.selectedMap);
      this.spawnBossEntity(finalBoss, FINAL_BOSS_CONFIG.spawnDistance, this.bossSpawnCount);
      this.bossSpawnedThisWave = true;
      this.spawnEnemySwarm(4, 108);
      this.setWeather(mapDef.environment.bossWaveWeather, true);
    } else {
      const initialSpawn = Math.max(2, Math.round(this.waveConfig.swarmSize * 0.75));
      this.spawnEnemySwarm(initialSpawn, 94);
      const nextW = pickWeatherForState(
        waveNumber,
        this.difficulty,
        this.wind.shiftCount,
        Math.random,
        this.selectedMap,
      );
      this.setWeather(nextW, true);
    }

    if (!this.waveConfig.isBossWave) {
      this.waveBannerText = `Wave ${waveNumber} · ${this.waveConfig.title}`;
      this.waveBannerTimer = 2.6;
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      (code === 'Enter' && this.phase === 'upgrading')
    ) {
      e.preventDefault();
    }
    if (e.repeat) return;

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewRun();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.phase === 'chest') {
      if (code === 'Enter' || code === 'Space' || code === 'Digit1') {
        this.claimChestReward();
      }
      return;
    }

    if (this.phase === 'upgrading') {
      const len = this.levelUpChoices.length;
      if (len > 0) {
        if (code === 'KeyA' || code === 'ArrowLeft') {
          this.selectedUpgradeIndex = (this.selectedUpgradeIndex - 1 + len) % len;
          this.emitHudSnapshot(true);
          return;
        }
        if (code === 'KeyD' || code === 'ArrowRight') {
          this.selectedUpgradeIndex = (this.selectedUpgradeIndex + 1) % len;
          this.emitHudSnapshot(true);
          return;
        }
        if (code === 'Space' || code === 'Enter') {
          const chosen = this.levelUpChoices[this.selectedUpgradeIndex];
          if (chosen) this.selectUpgrade(chosen.choiceId);
          return;
        }
      }
      if (code === 'Digit1' && this.levelUpChoices[0]) this.selectUpgrade(this.levelUpChoices[0].choiceId);
      if (code === 'Digit2' && this.levelUpChoices[1]) this.selectUpgrade(this.levelUpChoices[1].choiceId);
      if (code === 'Digit3' && this.levelUpChoices[2]) this.selectUpgrade(this.levelUpChoices[2].choiceId);
      if (code === 'KeyR' && this.rerollsLeft > 0) this.rerollUpgrades();
      return;
    }

    if (
      code === 'KeyR' &&
      (this.phase === 'playing' ||
        this.phase === 'paused' ||
        this.phase === 'gameover' ||
        this.phase === 'victory')
    ) {
      this.startNewRun();
      return;
    }

    this.keys.add(code);
    if (this.phase === 'playing') {
      this.sound.unlock();
      if (code === 'KeyE' || code === 'KeyF') {
        this.triggerAirDash();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleBlur = () => {
    this.keys.clear();
  };

  private handleVisibility = () => {
    if (document.hidden) {
      this.keys.clear();
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.postFx.setSize(w, h);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    window.removeEventListener('resize', this.handleResize);
  }

  private update(dt: number): void {
    this.worldTime += dt;
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    this.damageNumberThrottle = Math.max(0, this.damageNumberThrottle - dt);

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
      if (this.waveBannerTimer === 0) this.waveBannerText = null;
    }
    if (this.shiftNoticeTimer > 0) {
      this.shiftNoticeTimer = Math.max(0, this.shiftNoticeTimer - dt);
      if (this.shiftNoticeTimer === 0) this.shiftNoticeText = null;
    }
    if (this.weatherNoticeTimer > 0) {
      this.weatherNoticeTimer = Math.max(0, this.weatherNoticeTimer - dt);
      if (this.weatherNoticeTimer === 0) this.weatherNoticeText = null;
    }
    if (this.weatherFlash > 0) {
      this.weatherFlash = Math.max(0, this.weatherFlash - dt * 2.8);
    }

    this.aetherMotes.update(
      dt,
      this.worldTime,
      this.player.x,
      this.player.y,
      this.player.z,
      this.wind.angle,
      this.wind.strength,
      this.wind.shiftFlash,
    );
    this.lightingRig.update(
      dt,
      this.worldTime,
      this.player.x,
      this.player.y,
      this.player.z,
      this.player.dashBurstTimer > 0,
      this.player.burnTimer > 0,
      this.player.shiftBurstTimer > 0,
    );

    if (this.phase === 'paused' || this.phase === 'upgrading' || this.phase === 'chest') {
      this.sound.updateWind(this.wind.strength, 0, false);
      return;
    }

    if (this.phase === 'title') {
      this.updateTitleStage(dt);
      this.sound.updateWind(this.wind.strength, 0, false);
      return;
    }

    if (this.phase === 'gameover' || this.phase === 'victory') {
      this.updateWindStreaks(dt);
      this.updateWeather3D(dt);
      this.updatePassThroughClouds(dt);
      this.updateSkyIslands(dt);
      this.updateParticles(dt * 0.5);
      this.updateSkyPaletteLerp(dt);
      this.sound.updateWind(this.wind.strength, 0, false);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.player.hitFlash = Math.max(0, this.player.hitFlash - dt);
      this.syncShipMaterial(this.player.rig, this.player.hitFlash);
      for (const e of this.enemies) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        this.syncShipMaterial(e.rig, e.hitFlash);
      }
      this.updateCamera3D(dt);
      return;
    }

    if (this.defeatBeatTimer > 0) {
      this.defeatBeatTimer -= dt;
      this.updateParticles(dt);
      this.updateWindStreaks(dt);
      this.updateWeather3D(dt);
      this.updatePassThroughClouds(dt);
      this.updateCamera3D(dt);
      if (this.defeatBeatTimer <= 0) {
        this.finalizeEndScreen('gameover');
      }
      return;
    }

    this.runElapsed += dt;
    if (this.xpComboResetTimer > 0) {
      this.xpComboResetTimer -= dt;
      if (this.xpComboResetTimer <= 0) this.xpComboCount = 0;
    }
    if (this.killStreakTimer > 0) {
      this.killStreakTimer -= dt;
      if (this.killStreakTimer <= 0) this.killStreak = 0;
    }

    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const windStep = advanceWindState(
      this.wind,
      dt,
      this.waveConfig.windCycleSeconds,
      this.waveConfig.windStrengthBase * mapDef.windStrengthMul,
    );
    this.wind = windStep.wind;
    if (windStep.didShift) {
      this.onWindShifted();
    }
    this.updateSkyPaletteLerp(dt);

    const warnProgress = this.wind.isWarning
      ? 1 - Math.max(0, this.wind.timer / Math.max(0.01, this.wind.warningDuration))
      : 0;
    this.sound.updateWind(this.wind.strength, warnProgress, true);

    this.windScrollX -= Math.cos(this.wind.angle) * (0.015 + this.wind.strength * 0.015) * dt;
    this.windScrollZ -= Math.sin(this.wind.angle) * (0.015 + this.wind.strength * 0.015) * dt;

    this.updatePlayer3D(dt);
    this.updateAutoWeapons3D(dt);

    this.updateHordeSpawner(dt);
    this.updateEnemies3D(dt);

    this.updateProjectiles3D(dt);
    this.updateBoomerangs3D(dt);
    this.updateLightningSegs(dt);
    this.updateFireClouds3D(dt);
    this.updateWorldPickups3D(dt);
    this.updateXpGems3D(dt);
    this.updatePassThroughClouds(dt);
    this.updateSkyIslands(dt);
    this.updateWindStreaks(dt);
    this.updateWeather3D(dt);
    this.updateParticles(dt);
    this.syncInfiniteBackdrop();
    this.updateCamera3D(dt);

    this.hudThrottleAccum += dt;
    if (this.hudThrottleAccum >= 0.085) {
      this.hudThrottleAccum = 0;
      this.emitHudSnapshot(false);
    }
  }

  private syncInfiniteBackdrop(): void {
    const px = this.player.x;
    const pz = this.player.z;
    this.skyDomeMesh.position.set(px, this.player.y * 0.15, pz);
    this.cloudDeckMesh.position.x = px;
    this.cloudDeckMesh.position.z = pz;
    (this.cloudDeckUniforms.uAnchor.value as THREE.Vector2).set(px, pz);
    (this.cloudDeckUniforms.uWindOffset.value as THREE.Vector2).set(this.windScrollX, this.windScrollZ);

    this.lowerMistMesh.position.x = px;
    this.lowerMistMesh.position.z = pz;
    (this.lowerMistUniforms.uAnchor.value as THREE.Vector2).set(px, pz);
    (this.lowerMistUniforms.uWindOffset.value as THREE.Vector2).set(
      this.windScrollX * 0.55,
      this.windScrollZ * 0.55,
    );
  }

  private updateTitleStage(dt: number): void {
    const t = this.worldTime * 0.38;
    this.player.heading = -0.35 + Math.sin(t) * 0.22;
    this.player.pitch = Math.sin(t * 1.4) * 0.06;
    this.player.bankRoll = Math.cos(t) * 0.12;
    this.player.y = 42 + Math.sin(t * 1.1) * 2.2;
    this.player.x += Math.cos(this.player.heading) * 7.5 * dt;
    this.player.z += Math.sin(this.player.heading) * 7.5 * dt;

    this.syncShipTransform(
      this.player.rig,
      this.player.x,
      this.player.y,
      this.player.z,
      this.player.heading,
      this.player.pitch,
      this.player.bankRoll,
    );
    animateShipRig(this.player.rig, {
      dt,
      time: this.worldTime,
      speedNorm: 0.72,
      windRelAngle: normalizeAngle(this.wind.angle - this.player.heading),
      windStrength: this.wind.strength,
      tailwindDot: Math.cos(normalizeAngle(this.player.heading - this.wind.angle)),
      turnRate: Math.cos(t) * 0.4,
      hpRatio: 1,
    });
    this.arsenal.update(
      dt,
      this.worldTime,
      this.player.x,
      this.player.y,
      this.player.z,
      this.player.heading,
      Math.sin(t * 1.6) * 0.5,
      this.player.build,
    );

    for (const e of this.enemies) {
      const turn = e.kind === 'wasp' || e.kind === 'biplane' ? 0.42 : 0.14;
      e.heading = normalizeAngle(e.heading + turn * dt);
      e.bankRoll = e.kind === 'wasp' || e.kind === 'biplane' ? 0.44 : 0.12;
      e.y += Math.sin(this.worldTime * 1.3 + e.id) * 2.2 * dt;
      const spd = e.kind === 'wasp' ? 24 : e.kind === 'biplane' ? 20 : 10;
      e.x += Math.cos(e.heading) * spd * dt;
      e.z += Math.sin(e.heading) * spd * dt;
      if (Math.hypot(e.x - this.player.x, e.z - this.player.z) > 95) {
        e.heading = Math.atan2(this.player.z - e.z, this.player.x - e.x);
      }
      this.syncShipTransform(e.rig, e.x, e.y, e.z, e.heading, 0, e.bankRoll);
      animateShipRig(e.rig, {
        dt,
        time: this.worldTime,
        speedNorm: 0.9,
        windRelAngle: normalizeAngle(this.wind.angle - e.heading),
        windStrength: this.wind.strength,
        tailwindDot: Math.cos(normalizeAngle(e.heading - this.wind.angle)),
        turnRate: turn,
        hpRatio: 1,
      });
    }

    const fwdX = Math.cos(this.player.heading);
    const fwdZ = Math.sin(this.player.heading);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    this.camPos.set(
      this.player.x - fwdX * 26 - rightX * 8,
      this.player.y + 10,
      this.player.z - fwdZ * 26 - rightZ * 8,
    );
    this.camLook.set(
      this.player.x - rightX * 7 + fwdX * 8,
      this.player.y + 1.5,
      this.player.z - rightZ * 7 + fwdZ * 8,
    );
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.windScrollX -= Math.cos(this.wind.angle) * 0.018 * dt;
    this.windScrollZ -= Math.sin(this.wind.angle) * 0.018 * dt;
    this.syncInfiniteBackdrop();

    this.updatePassThroughClouds(dt);
    this.updateSkyIslands(dt);
    this.updateWindStreaks(dt);
    this.updateWeather3D(dt);
    this.updateParticles(dt);
  }

  private onWindShifted(): void {
    this.sound.playWindShift();
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.32);
    const cardinal = getCardinalLabel(this.wind.targetAngle);
    this.shiftNoticeText = `Wind Shift → ${cardinal}`;
    this.shiftNoticeTimer = 2.0;

    const syn = this.player.build.shiftSynergyLevel;
    this.player.shiftBurstTimer = Math.max(this.player.shiftBurstTimer, 2.0 + syn * 1.4);

    if (syn > 0) {
      const healAmt = 14 * syn;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
      this.emitDamageNumber(this.player.x, this.player.y + 3, this.player.z, `+${healAmt} HP`, 'heal');
      const clearR = 46 + syn * 12;
      for (const proj of this.projectiles) {
        if (!proj.active || proj.fromPlayer) continue;
        const d = Math.hypot(proj.x - this.player.x, proj.y - this.player.y, proj.z - this.player.z);
        if (d <= clearR) {
          proj.active = false;
          this.spawnSmokeBurst(proj.x, proj.y, proj.z, 3, 0.85, 0.94, 1.0);
        }
      }
      for (const wId of this.player.build.weaponOrder) {
        this.player.weaponCooldowns[wId] = Math.min(this.player.weaponCooldowns[wId], 0.05);
      }
    }

    if (this.wind.shiftCount > 0 && this.wind.shiftCount % 2 === 0 && !this.waveConfig.isBossWave) {
      const nextWeather = pickWeatherForState(
        this.waveConfig.waveNumber,
        this.difficulty,
        this.wind.shiftCount,
        Math.random,
        this.selectedMap,
      );
      if (nextWeather !== this.weather) {
        this.setWeather(nextWeather, true);
      }
    }

    this.emitHudSnapshot(true);
  }

  private getPlayerLocalWind(): WindStratumSample {
    return computeWindAtAltitude(this.wind.angle, this.wind.strength, this.player.y);
  }

  private getPlayerStance(): WindStanceModifiers {
    return getWindStanceModifiers(this.currentWindRelation);
  }

  private triggerStanceShiftVisual(relation: WindRelation, crossedStratum: boolean): void {
    const p = this.player;
    const fx = visualConfig.windStanceFx;
    const palette = fx[relation];
    const colorHex = Number.parseInt(palette.hex.replace('#', ''), 16);

    this.spawnShockwave(
      p.x,
      p.y,
      p.z,
      fx.pulseStartRadius,
      crossedStratum ? fx.pulseEndRadius : fx.pulseEndRadius * 0.72,
      fx.pulseDuration,
      colorHex,
    );
    this.spawnSparkBurst(
      p.x,
      p.y,
      p.z,
      crossedStratum ? fx.pulseSparkCount : Math.round(fx.pulseSparkCount * 0.6),
      palette.r,
      palette.g,
      palette.b,
      crossedStratum ? 26 : 18,
      fx.pulseDuration * 0.85,
      2.6,
      0.55,
    );
    if (crossedStratum) {
      this.sound.playWindShift();
    }
  }

  private updatePlayer3D(dt: number): void {
    const p = this.player;
    const wDef = WEATHER_MAP[this.weather];
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.shiftBurstTimer = Math.max(0, p.shiftBurstTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.dashBurstTimer = Math.max(0, p.dashBurstTimer - dt);
    this.stancePulseCooldown = Math.max(0, this.stancePulseCooldown - dt);

    if (p.build.hpRegenPerSec > 0 && p.hp > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.build.hpRegenPerSec * dt);
    }

    const localWind = this.getPlayerLocalWind();
    const effectiveWindStrength = localWind.strength * wDef.windStrengthMul;
    const align = computeWindAlignment(p.heading, localWind.angle, effectiveWindStrength, p.build);
    const crossedStratum = localWind.stratum !== this.currentWindStratum;
    const changedRelation = align.relation !== this.currentWindRelation;
    this.currentWindStratum = localWind.stratum;
    this.currentWindRelation = align.relation;
    if (this.phase === 'playing' && (crossedStratum || (changedRelation && this.stancePulseCooldown <= 0))) {
      this.triggerStanceShiftVisual(align.relation, crossedStratum);
      this.stancePulseCooldown = balanceConfig.windLayers.transitionPulseCooldown;
    }
    const burstMul = p.shiftBurstTimer > 0 ? 1.24 : 1.0;

    const flightInput = computeKeyboardFlightInput({
      turnLeft: this.keys.has('KeyA') || this.keys.has('ArrowLeft'),
      turnRight: this.keys.has('KeyD') || this.keys.has('ArrowRight'),
      thrustFwd: this.keys.has('KeyW') || this.keys.has('ArrowUp'),
      thrustBack: this.keys.has('KeyS') || this.keys.has('ArrowDown'),
      climbUp: this.keys.has('Space') || this.keys.has('KeyQ') || this.keys.has('PageUp'),
      diveDown:
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.keys.has('KeyC') ||
        this.keys.has('ControlLeft') ||
        this.keys.has('PageDown'),
    });

    const baseTurnRate = balanceConfig.player.baseTurnRate * (1 + p.build.turnRateBonus) * align.turnMultiplier * burstMul;
    const targetAngVel = flightInput.turn * baseTurnRate;
    p.angularVel += (targetAngVel - p.angularVel) * (1 - Math.exp(-balanceConfig.player.turnResponse * dt));
    p.heading = normalizeAngle(p.heading + p.angularVel * dt);

    const targetBank = Math.max(-0.62, Math.min(0.62, p.angularVel * 0.28));
    p.bankRoll += (targetBank - p.bankRoll) * (1 - Math.exp(-10.5 * dt));

    const climbAccel = 106 * (1 + p.build.speedBonus * 0.8) * align.turnMultiplier * burstMul;
    const maxVerticalSpeed = 42 * (1 + p.build.speedBonus * 0.65) * align.turnMultiplier * burstMul;
    p.vy += flightInput.climb * climbAccel * dt;
    p.vy *= Math.exp(-5.4 * dt);
    p.vy = Math.max(-maxVerticalSpeed, Math.min(maxVerticalSpeed, p.vy));

    const targetPitch = Math.max(-0.46, Math.min(0.46, p.vy / 46));
    p.pitch += (targetPitch - p.pitch) * (1 - Math.exp(-10 * dt));

    const thrustInput = flightInput.thrust;

    const maxSpeed =
      54 * (1 + p.build.speedBonus) * align.speedMultiplier * burstMul * (p.dashBurstTimer > 0 ? 2.1 : 1.0);
    const thrustAccel = 88 * (1 + p.build.speedBonus) * align.speedMultiplier * burstMul;
    const fwdX = Math.cos(p.heading);
    const fwdZ = Math.sin(p.heading);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    const fwdComp = p.vx * fwdX + p.vz * fwdZ;
    const latComp = p.vx * rightX + p.vz * rightZ;
    const dampedLat = latComp * Math.exp(-4.6 * dt);
    p.vx = fwdX * fwdComp + rightX * dampedLat;
    p.vz = fwdZ * fwdComp + rightZ * dampedLat;

    p.vx += fwdX * thrustInput * thrustAccel * dt;
    p.vz += fwdZ * thrustInput * thrustAccel * dt;
    p.vx += Math.cos(localWind.angle) * 5.0 * effectiveWindStrength * dt;
    p.vz += Math.sin(localWind.angle) * 5.0 * effectiveWindStrength * dt;

    const drag = Math.exp(-1.75 * dt);
    p.vx *= drag;
    p.vz *= drag;
    const horizSpd = Math.hypot(p.vx, p.vz);
    if (horizSpd > maxSpeed) {
      p.vx = (p.vx / horizSpd) * maxSpeed;
      p.vz = (p.vz / horizSpd) * maxSpeed;
    }

    p.x += p.vx * dt;
    p.y = clampAltitude(p.y + p.vy * dt);
    p.z += p.vz * dt;
    if (p.y <= MIN_FLIGHT_ALTITUDE + 0.05 && p.vy < 0) p.vy = 0;
    if (p.y >= MAX_FLIGHT_ALTITUDE - 0.05 && p.vy > 0) p.vy = 0;

    this.resolveSkyIslandCollisions();

    this.syncShipTransform(p.rig, p.x, p.y, p.z, p.heading, p.pitch, p.bankRoll);
    this.syncShipMaterial(p.rig, p.hitFlash);
    animateShipRig(p.rig, {
      dt,
      time: this.worldTime,
      speedNorm: Math.min(1.8, horizSpd / 36),
      windRelAngle: normalizeAngle(localWind.angle - p.heading),
      windStrength: localWind.strength,
      tailwindDot: align.dot,
      turnRate: p.angularVel,
      hpRatio: p.hp / Math.max(1, p.maxHp),
    });

    const nearest = this.findNearestEnemy(p.x, p.y, p.z, 160);
    this.lockedEnemyId = nearest ? nearest.id : null;
    let turretLocalYaw = 0;
    if (nearest) {
      const worldAng = Math.atan2(nearest.z - p.z, nearest.x - p.x);
      turretLocalYaw = -normalizeAngle(worldAng - p.heading);
    }

    this.arsenal.update(
      dt,
      this.worldTime,
      p.x,
      p.y,
      p.z,
      p.heading,
      turretLocalYaw,
      p.build,
    );

    if (!this.isSoftwareGl) {
      this.sunLight.position.set(p.x + 80, 145, p.z - 60);
      this.sunLight.target.position.set(p.x, p.y, p.z);
      this.sunLight.target.updateMatrixWorld();
    }

    if (horizSpd > 14 && Math.random() < dt * (align.relation === 'tailwind' || p.dashBurstTimer > 0 ? 26 : 10)) {
      const isTail = align.relation === 'tailwind' || p.dashBurstTimer > 0;
      this.spawnParticle({
        x: p.x - fwdX * 5.2 + (Math.random() - 0.5) * 2.4,
        y: p.y + (Math.random() - 0.5) * 1.4,
        z: p.z - fwdZ * 5.2 + (Math.random() - 0.5) * 2.4,
        vx: -p.vx * 0.18,
        vy: 0.3,
        vz: -p.vz * 0.18,
        size: isTail ? 0.24 : 0.18,
        endSize: isTail ? 0.44 : 0.3,
        life: 0.32,
        r: p.dashBurstTimer > 0 ? 0.52 : isTail ? 1.0 : 0.88,
        g: p.dashBurstTimer > 0 ? 0.92 : isTail ? 0.97 : 0.92,
        b: p.dashBurstTimer > 0 ? 1.0 : isTail ? 0.86 : 0.97,
        windCarry: 0.4,
        drag: 0.94,
      });
    }

    this.playerInCloud = this.isPointInCloud(p.x, p.y, p.z);
    if (this.playerInCloud) {
      this.cloudWispAccum += dt;
      if (this.cloudWispAccum >= 0.065) {
        this.cloudWispAccum = 0;
        const sideSign = Math.random() < 0.5 ? -1 : 1;
        this.spawnParticle({
          x: p.x + rightX * sideSign * (2.5 + Math.random() * 2.5),
          y: p.y + (Math.random() - 0.5) * 2.6,
          z: p.z + rightZ * sideSign * (2.5 + Math.random() * 2.5),
          vx: rightX * sideSign * 6 - fwdX * 4,
          vy: (Math.random() - 0.3) * 2.4,
          vz: rightZ * sideSign * 6 - fwdZ * 4,
          size: 0.32,
          endSize: 0.72,
          life: 0.38,
          r: 0.96,
          g: 0.98,
          b: 1.0,
          windCarry: 0.85,
          drag: 0.92,
        });
      }
    }

    if (p.burnTimer > 0) {
      p.burnTimer = Math.max(0, p.burnTimer - dt * wDef.burnDecayMul);
      p.burnTickAccum += dt;
      if (Math.random() < dt * 14) {
        this.spawnFireParticle(
          p.x + (Math.random() - 0.5) * 3.5,
          p.y + (Math.random() - 0.5) * 2,
          p.z + (Math.random() - 0.5) * 3.5,
          0.45,
        );
      }
      if (p.burnTickAccum >= 0.45) {
        p.burnTickAccum = 0;
        this.damagePlayer(4, false);
      }
    }
  }

  private getEffectiveAttackSpeed(): number {
    const shiftMul =
      this.player.shiftBurstTimer > 0 ? 1 + 0.18 + this.player.build.shiftSynergyLevel * 0.25 : 1.0;
    return this.player.build.attackSpeedMul * shiftMul * this.getPlayerStance().fireRateMul;
  }

  private rollCrit(baseDmg: number, extraCrit = 0): { damage: number; isCrit: boolean } {
    const stance = this.getPlayerStance();
    const isCrit = Math.random() < this.player.build.critChance + extraCrit + stance.critBonus;
    return {
      damage: Math.round(
        baseDmg * this.player.build.damageMul * stance.damageMul * (isCrit ? this.player.build.critDamageMul : 1.0),
      ),
      isCrit,
    };
  }

  private findNearestEnemy(x: number, y: number, z: number, maxRange: number): EnemyShip3D | null {
    let best: EnemyShip3D | null = null;
    let bestD2 = maxRange * maxRange;
    for (const e of this.enemies) {
      if (e.ambient || e.dyingTimer > 0) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dz = e.z - z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private updateAutoWeapons3D(dt: number): void {
    const p = this.player;
    const w = p.build.weapons;
    const ev = p.build.evolvedWeapons;
    const atkSpd = this.getEffectiveAttackSpeed();

    if (w.broadside_cannons > 0) {
      const lv = w.broadside_cannons;
      const isEvo = ev.broadside_cannons;
      const cdMax = Math.max(0.32, ((isEvo ? 0.72 : 1.18 - (lv - 1) * 0.1)) / atkSpd);
      p.weaponCooldownMax.broadside_cannons = cdMax;
      p.weaponCooldowns.broadside_cannons = Math.max(0, p.weaponCooldowns.broadside_cannons - dt);
      if (p.weaponCooldowns.broadside_cannons <= 0) {
        const target = this.findNearestEnemy(p.x, p.y, p.z, 148);
        if (target) {
          const dx = target.x - p.x;
          const dz = target.z - p.z;
          const cross = Math.cos(p.heading) * dz - Math.sin(p.heading) * dx;
          const side: 'port' | 'starboard' = cross >= 0 ? 'starboard' : 'port';
          this.fireBroadsideVolley(side, lv, false, target, isEvo);
          if (lv >= 4 || isEvo) {
            this.fireBroadsideVolley(
              side === 'starboard' ? 'port' : 'starboard',
              isEvo ? lv : Math.max(1, lv - 2),
              false,
              undefined,
              isEvo,
            );
          }
          p.weaponCooldowns.broadside_cannons = cdMax;
        }
      }
    }

    if (w.sky_turret > 0) {
      const lv = w.sky_turret;
      const isEvo = ev.sky_turret;
      const cdMax = Math.max(0.14, ((isEvo ? 0.24 : 0.6 - (lv - 1) * 0.06)) / atkSpd);
      p.weaponCooldownMax.sky_turret = cdMax;
      p.weaponCooldowns.sky_turret = Math.max(0, p.weaponCooldowns.sky_turret - dt);
      if (p.weaponCooldowns.sky_turret <= 0) {
        const target = this.findNearestEnemy(p.x, p.y, p.z, 158);
        if (target) {
          this.fireSkyTurret(lv, target, isEvo);
          p.weaponCooldowns.sky_turret = cdMax;
        }
      }
    }

    if (w.blade_orbitals > 0) {
      p.weaponCooldownMax.blade_orbitals = 1;
      p.weaponCooldowns.blade_orbitals = 0;
      const lv = w.blade_orbitals;
      const isEvo = ev.blade_orbitals;
      const blades = this.arsenal.getBladeWorldPositions();
      const hitRadius = (isEvo ? 5.0 : 3.8) * p.build.areaMul;
      const baseDmg = computeWeaponBaseDamage('blade_orbitals', lv, isEvo);

      if (Math.random() < dt * (isEvo ? 36 : 22)) {
        const bl = blades[Math.floor(Math.random() * blades.length)];
        if (bl) {
          this.spawnSpark({
            x: bl.x + (Math.random() - 0.5) * 0.7,
            y: bl.y + (Math.random() - 0.5) * 0.4,
            z: bl.z + (Math.random() - 0.5) * 0.7,
            vx: (Math.random() - 0.5) * 5,
            vy: (Math.random() - 0.5) * 3,
            vz: (Math.random() - 0.5) * 5,
            size: isEvo ? 0.26 : 0.18,
            endSize: 0.03,
            streak: 1.4,
            life: 0.24,
            r: isEvo ? 1.0 : 0.78,
            g: isEvo ? 0.85 : 0.94,
            b: isEvo ? 0.32 : 1.0,
            drag: 0.9,
          });
        }
      }

      for (const e of this.enemies) {
        if (e.ambient || e.dyingTimer > 0 || e.bladeHitCd > 0) continue;
        for (let b = 0; b < blades.length; b++) {
          const bl = blades[b];
          const d = Math.hypot(e.x - bl.x, e.y - bl.y, e.z - bl.z);
          if (d <= e.radius + hitRadius) {
            e.bladeHitCd = isEvo ? 0.16 : 0.24;
            const { damage, isCrit } = this.rollCrit(baseDmg, isEvo ? 0.12 : 0);
            this.damageEnemy(e, damage, isCrit, 'blade_orbitals');
            const kdx = e.x - p.x;
            const kdz = e.z - p.z;
            const kd = Math.max(1, Math.hypot(kdx, kdz));
            const kb = isEvo ? 4.4 : 2.8;
            e.x += (kdx / kd) * kb;
            e.z += (kdz / kd) * kb;
            this.spawnSmokeBurst(bl.x, bl.y, bl.z, 3, isEvo ? 1.0 : 0.72, isEvo ? 0.88 : 0.92, isEvo ? 0.35 : 1.0);
            this.spawnSparkBurst(
              bl.x,
              bl.y,
              bl.z,
              isEvo ? 10 : 6,
              isEvo ? 1.0 : 0.82,
              isEvo ? 0.86 : 0.96,
              isEvo ? 0.35 : 1.0,
              22,
              0.26,
              2.6,
            );
            break;
          }
        }
      }
    }

    if (w.homing_rockets > 0) {
      const lv = w.homing_rockets;
      const isEvo = ev.homing_rockets;
      const cdMax = Math.max(0.55, ((isEvo ? 1.15 : 2.05 - (lv - 1) * 0.16)) / atkSpd);
      p.weaponCooldownMax.homing_rockets = cdMax;
      p.weaponCooldowns.homing_rockets = Math.max(0, p.weaponCooldowns.homing_rockets - dt);
      if (p.weaponCooldowns.homing_rockets <= 0) {
        const target = this.findNearestEnemy(p.x, p.y, p.z, 180);
        if (target) {
          this.fireHomingRockets(lv, isEvo);
          p.weaponCooldowns.homing_rockets = cdMax;
        }
      }
    }

    if (w.tesla_spire > 0) {
      const lv = w.tesla_spire;
      const isEvo = ev.tesla_spire;
      const cdMax = Math.max(0.42, ((isEvo ? 0.88 : 1.8 - (lv - 1) * 0.15)) / atkSpd);
      p.weaponCooldownMax.tesla_spire = cdMax;
      p.weaponCooldowns.tesla_spire = Math.max(0, p.weaponCooldowns.tesla_spire - dt);
      if (p.weaponCooldowns.tesla_spire <= 0) {
        const first = this.findNearestEnemy(p.x, p.y, p.z, (isEvo ? 132 : 105) * p.build.areaMul);
        if (first) {
          this.fireTeslaChain(lv, first, isEvo);
          p.weaponCooldowns.tesla_spire = cdMax;
        }
      }
    }

    if (w.flak_mortar > 0) {
      const lv = w.flak_mortar;
      const isEvo = ev.flak_mortar;
      const cdMax = Math.max(0.7, ((isEvo ? 1.35 : 2.45 - (lv - 1) * 0.2)) / atkSpd);
      p.weaponCooldownMax.flak_mortar = cdMax;
      p.weaponCooldowns.flak_mortar = Math.max(0, p.weaponCooldowns.flak_mortar - dt);
      if (p.weaponCooldowns.flak_mortar <= 0) {
        const target = this.findNearestEnemy(p.x, p.y, p.z, 152);
        if (target) {
          this.fireFlakMortar(lv, target, isEvo);
          p.weaponCooldowns.flak_mortar = cdMax;
        }
      }
    }

    if (w.wind_boomerang > 0) {
      const lv = w.wind_boomerang;
      const isEvo = ev.wind_boomerang;
      const cdMax = Math.max(0.5, ((isEvo ? 1.0 : 1.85 - (lv - 1) * 0.15)) / atkSpd);
      p.weaponCooldownMax.wind_boomerang = cdMax;
      p.weaponCooldowns.wind_boomerang = Math.max(0, p.weaponCooldowns.wind_boomerang - dt);
      if (p.weaponCooldowns.wind_boomerang <= 0) {
        const target = this.findNearestEnemy(p.x, p.y, p.z, 165);
        if (target) {
          this.fireWindBoomerangs(lv, target, isEvo);
          p.weaponCooldowns.wind_boomerang = cdMax;
        }
      }
    }

    if (w.escort_drone > 0) {
      const lv = w.escort_drone;
      const isEvo = ev.escort_drone;
      const cdMax = Math.max(0.24, ((isEvo ? 0.44 : 0.82 - (lv - 1) * 0.08)) / atkSpd);
      p.weaponCooldownMax.escort_drone = cdMax;
      p.weaponCooldowns.escort_drone = Math.max(0, p.weaponCooldowns.escort_drone - dt);
      if (p.weaponCooldowns.escort_drone <= 0) {
        const drones = this.arsenal.getDroneWorldPositions();
        let firedAny = false;
        for (const d of drones) {
          const target = this.findNearestEnemy(d.x, d.y, d.z, 145);
          if (!target) continue;
          firedAny = true;
          const dx = target.x - d.x;
          const dy = target.y - d.y;
          const dz = target.z - d.z;
          const spd = isEvo ? 148 : 128;
          const shots = isEvo ? 2 : 1;
          for (let s = 0; s < shots; s++) {
            const spread = shots === 2 ? (s === 0 ? -0.05 : 0.05) : 0;
            const yaw = Math.atan2(dz, dx) + spread;
            const horiz = Math.max(1, Math.hypot(dx, dz));
            const elev = Math.atan2(dy, horiz);
            const { damage, isCrit } = this.rollCrit(
              computeWeaponBaseDamage('escort_drone', lv, isEvo),
              isEvo ? 0.22 : 0,
            );
            this.spawnProjectile({
              kind: 'drone',
              sourceWeapon: 'escort_drone',
              x: d.x,
              y: d.y,
              z: d.z,
              vx: Math.cos(yaw) * Math.cos(elev) * spd,
              vy: Math.sin(elev) * spd,
              vz: Math.sin(yaw) * Math.cos(elev) * spd,
              fromPlayer: true,
              damage,
              radius: 1.05,
              aoeRadius: 0,
              life: 1.35,
              windSensitivity: 0.16,
              incendiary: false,
              heavy: false,
              isCrit,
              pierceLeft: isEvo ? 1 : 0,
              targetEnemyId: null,
            });
          }

          this.spawnSparkBurst(
            d.x,
            d.y,
            d.z,
            4,
            isEvo ? 1.0 : 0.4,
            isEvo ? 0.9 : 0.96,
            isEvo ? 0.4 : 0.72,
            16,
            0.16,
            1.4,
            0.48,
          );
          this.spawnSmokeBurst(d.x, d.y, d.z, 2, 0.9, 0.94, 0.96, 0.42);
        }
        if (firedAny) {
          this.sound.playBroadside(false);
          p.weaponCooldowns.escort_drone = cdMax;
        }
      }
      if (Math.random() < dt * 16) {
        const drones = this.arsenal.getDroneWorldPositions();
        const d = drones[Math.floor(Math.random() * drones.length)];
        if (d) {
          this.spawnParticle({
            x: d.x,
            y: d.y,
            z: d.z,
            vx: -p.vx * 0.15,
            vy: 0.2,
            vz: -p.vz * 0.15,
            size: 0.16,
            endSize: 0.36,
            life: 0.34,
            r: isEvo ? 1.0 : 0.86,
            g: isEvo ? 0.94 : 0.97,
            b: isEvo ? 0.72 : 0.94,
            windCarry: 0.55,
            drag: 0.93,
          });
        }
      }
    }

    if (w.gale_harpoon > 0) {
      const lv = w.gale_harpoon;
      const isEvo = ev.gale_harpoon;
      const cdMax = Math.max(0.45, (isEvo ? 0.78 : 1.55 - (lv - 1) * 0.14) / atkSpd);
      p.weaponCooldownMax.gale_harpoon = cdMax;
      p.weaponCooldowns.gale_harpoon = Math.max(0, p.weaponCooldowns.gale_harpoon - dt);
      if (p.weaponCooldowns.gale_harpoon <= 0) {
        const target = this.findNearestEnemy(p.x, p.y, p.z, 175);
        if (target) {
          this.fireGaleHarpoon(lv, target, isEvo);
          p.weaponCooldowns.gale_harpoon = cdMax;
        }
      }
    }

    if (w.sky_mines > 0) {
      const lv = w.sky_mines;
      const isEvo = ev.sky_mines;
      const cdMax = Math.max(0.85, (isEvo ? 1.4 : 2.6 - (lv - 1) * 0.22) / atkSpd);
      p.weaponCooldownMax.sky_mines = cdMax;
      p.weaponCooldowns.sky_mines = Math.max(0, p.weaponCooldowns.sky_mines - dt);
      if (p.weaponCooldowns.sky_mines <= 0) {
        this.fireSkyMines(lv, isEvo);
        p.weaponCooldowns.sky_mines = cdMax;
      }
    }
  }

  private fireGaleHarpoon(lv: number, target: EnemyShip3D, evolved: boolean): void {
    const p = this.player;
    const count = 1 + Math.floor(lv / 3) + p.build.extraProjectiles + (evolved ? 1 : 0);
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const dz = target.z - p.z;
    const baseYaw = Math.atan2(dz, dx);
    const horiz = Math.max(1, Math.hypot(dx, dz));
    const elev = Math.atan2(dy, horiz);
    const spd = evolved ? 195 : 155;
    const pierce = 2 + Math.floor(lv / 2) + (evolved ? 4 : 0);

    for (let i = 0; i < count; i++) {
      const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.08;
      const yaw = baseYaw + spread;
      const { damage, isCrit } = this.rollCrit(
        computeWeaponBaseDamage('gale_harpoon', lv, evolved),
        evolved ? 0.25 : 0.08,
      );
      this.spawnProjectile({
        kind: 'harpoon',
        sourceWeapon: 'gale_harpoon',
        x: p.x + Math.cos(p.heading) * 4.5,
        y: p.y + 0.6,
        z: p.z + Math.sin(p.heading) * 4.5,
        vx: Math.cos(yaw) * Math.cos(elev) * spd,
        vy: Math.sin(elev) * spd,
        vz: Math.sin(yaw) * Math.cos(elev) * spd,
        fromPlayer: true,
        damage,
        radius: evolved ? 1.45 : 1.15,
        aoeRadius: 0,
        life: 1.5,
        windSensitivity: 0.08,
        incendiary: false,
        heavy: false,
        isCrit,
        pierceLeft: pierce,
        targetEnemyId: null,
      });
    }
    this.arsenal.triggerRecoil('gale_harpoon');
    this.sound.playBroadside(false);
  }

  private fireSkyMines(lv: number, evolved: boolean): void {
    const p = this.player;
    const count = 1 + Math.floor(lv / 2) + p.build.extraProjectiles + (evolved ? 1 : 0);
    const blastRadius = (13 + lv * 2.2) * p.build.areaMul * (evolved ? 1.35 : 1.0);
    const aftAngle = p.heading + Math.PI;

    for (let i = 0; i < count; i++) {
      const offsetAngle = aftAngle + (count === 1 ? 0 : (i - (count - 1) / 2) * 0.55);
      const dist = 5.5 + (i % 2) * 2.5;
      const mx = p.x + Math.cos(offsetAngle) * dist;
      const mz = p.z + Math.sin(offsetAngle) * dist;
      const my = p.y + (Math.random() - 0.5) * 4;
      const { damage, isCrit } = this.rollCrit(
        computeWeaponBaseDamage('sky_mines', lv, evolved),
        evolved ? 0.2 : 0.05,
      );
      this.spawnProjectile({
        kind: 'mine',
        sourceWeapon: 'sky_mines',
        x: mx,
        y: my,
        z: mz,
        vx: Math.cos(offsetAngle) * 10,
        vy: (Math.random() - 0.5) * 2,
        vz: Math.sin(offsetAngle) * 10,
        fromPlayer: true,
        damage,
        radius: evolved ? 3.2 : 2.5,
        aoeRadius: blastRadius,
        life: evolved ? 9.5 : 8.0,
        windSensitivity: 0.25,
        incendiary: evolved,
        heavy: false,
        isCrit,
        pierceLeft: 0,
        targetEnemyId: null,
      });
    }
    this.arsenal.triggerRecoil('sky_mines');
    this.sound.playBroadside(false);
  }

  private fireBroadsideVolley(
    side: 'port' | 'starboard',
    lv: number,
    manual: boolean,
    explicitTarget?: EnemyShip3D,
    evolved = false,
  ): void {
    const p = this.player;
    const sign = side === 'starboard' ? 1 : -1;
    const fwdX = Math.cos(p.heading);
    const fwdZ = Math.sin(p.heading);

    let fireAngle = normalizeAngle(p.heading + sign * (Math.PI / 2));
    let elevAngle = 0;
    if (explicitTarget) {
      const dx = explicitTarget.x - p.x;
      const dy = explicitTarget.y - p.y;
      const dz = explicitTarget.z - p.z;
      const hDist = Math.max(1, Math.hypot(dx, dz));
      fireAngle = Math.atan2(dz, dx);
      elevAngle = Math.max(-0.6, Math.min(0.6, Math.atan2(dy, hDist)));
    } else {
      const sideX = Math.cos(fireAngle);
      const sideZ = Math.sin(fireAngle);
      const near = this.findNearestEnemy(p.x + sideX * 40, p.y, p.z + sideZ * 40, 125);
      if (near) {
        const dy = near.y - p.y;
        const hDist = Math.max(1, Math.hypot(near.x - p.x, near.z - p.z));
        elevAngle = Math.max(-0.55, Math.min(0.55, Math.atan2(dy, hDist)));
      }
    }

    const sideX = Math.cos(fireAngle);
    const sideZ = Math.sin(fireAngle);
    const cosElev = Math.cos(elevAngle);
    const sinElev = Math.sin(elevAngle);

    const barrels = Math.min(11, 2 + lv + p.build.extraProjectiles + (evolved ? 2 : 0));
    const baseDamage = computeWeaponBaseDamage('broadside_cannons', lv, evolved);

    for (let i = 0; i < barrels; i++) {
      const t = barrels === 1 ? 0 : (i / (barrels - 1)) * 2 - 1;
      const alongHull = t * 2.8;
      const spread = t * (evolved ? 0.24 : 0.16) + (Math.random() - 0.5) * 0.03;
      const shotAngle = fireAngle + spread;
      const speed = (evolved ? 120 : 106) + (Math.random() - 0.5) * 6;
      const mx = p.x + fwdX * alongHull + sideX * 3.4;
      const my = p.y;
      const mz = p.z + fwdZ * alongHull + sideZ * 3.4;
      const { damage, isCrit } = this.rollCrit(baseDamage, evolved ? 0.12 : 0);

      this.spawnProjectile({
        kind: 'cannon',
        sourceWeapon: 'broadside_cannons',
        x: mx,
        y: my,
        z: mz,
        vx: Math.cos(shotAngle) * cosElev * speed + p.vx * 0.2,
        vy: sinElev * speed + p.vy * 0.15,
        vz: Math.sin(shotAngle) * cosElev * speed + p.vz * 0.2,
        fromPlayer: true,
        damage,
        radius: (evolved ? 1.75 : 1.45) * Math.min(1.4, p.build.areaMul),
        aoeRadius: evolved ? 7.5 * p.build.areaMul : 0,
        life: 1.55,
        windSensitivity: 0.7,
        incendiary: lv >= 5 || evolved,
        heavy: true,
        isCrit,
        pierceLeft: evolved ? 2 : 0,
        targetEnemyId: null,
      });

      this.spawnSpark({
        x: mx + sideX * 0.9,
        y: my,
        z: mz + sideZ * 0.9,
        vx: Math.cos(shotAngle) * 26 + (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 6,
        vz: Math.sin(shotAngle) * 26 + (Math.random() - 0.5) * 8,
        size: evolved ? 0.48 : 0.36,
        endSize: 0.05,
        streak: 1.6,
        life: 0.16,
        r: 1.0,
        g: evolved ? 0.72 : 0.82,
        b: evolved ? 0.18 : 0.34,
        drag: 0.84,
      });
      this.spawnParticle({
        x: mx + sideX * 1.1,
        y: my + (Math.random() - 0.5) * 0.6,
        z: mz + sideZ * 1.1,
        vx: sideX * (10 + Math.random() * 8) + p.vx * 0.2,
        vy: 1.4 + Math.random() * 2.5,
        vz: sideZ * (10 + Math.random() * 8) + p.vz * 0.2,
        size: 0.42,
        endSize: 1.25,
        life: 0.52 + Math.random() * 0.2,
        r: evolved ? 0.96 : 0.86,
        g: evolved ? 0.82 : 0.87,
        b: evolved ? 0.66 : 0.9,
        windCarry: 1.25,
        drag: 0.9,
      });
    }

    this.spawnSmokeBurst(p.x + sideX * 4.4, p.y, p.z + sideZ * 4.4, 7, 0.86, 0.87, 0.9, 0.45);
    this.spawnSparkBurst(
      p.x + sideX * 4.2,
      p.y,
      p.z + sideZ * 4.2,
      evolved ? 12 : 7,
      1.0,
      evolved ? 0.65 : 0.8,
      0.24,
      24,
      0.24,
      1.6,
      0.48,
    );
    this.arsenal.triggerRecoil('broadside_cannons');
    if (manual) {
      p.vx -= sideX * 10;
      p.vz -= sideZ * 10;
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.16);
    }
    this.sound.playBroadside(true);
  }

  private fireSkyTurret(lv: number, target: EnemyShip3D, evolved = false): void {
    const p = this.player;
    const count = Math.min(8, 1 + Math.floor(lv / 2) + p.build.extraProjectiles + (evolved ? 2 : 0));
    const dx = target.x + target.vx * 0.14 - p.x;
    const dy = target.y + target.vy * 0.14 - p.y;
    const dz = target.z + target.vz * 0.14 - p.z;
    const baseYaw = Math.atan2(dz, dx);
    const hDist = Math.max(1, Math.hypot(dx, dz));
    const elev = Math.max(-0.7, Math.min(0.7, Math.atan2(dy, hDist)));
    const cosE = Math.cos(elev);
    const sinE = Math.sin(elev);

    const mx = p.x + Math.cos(p.heading) * 3.4;
    const my = p.y + 1.1;
    const mz = p.z + Math.sin(p.heading) * 3.4;

    for (let i = 0; i < count; i++) {
      const spread = count === 1 ? 0 : (i / (count - 1) - 0.5) * (evolved ? 0.18 : 0.14);
      const ang = baseYaw + spread;
      const spd = evolved ? 170 : 150;
      const { damage, isCrit } = this.rollCrit(
        computeWeaponBaseDamage('sky_turret', lv, evolved),
        evolved ? 0.15 : 0,
      );

      this.spawnProjectile({
        kind: 'turret',
        sourceWeapon: 'sky_turret',
        x: mx,
        y: my,
        z: mz,
        vx: Math.cos(ang) * cosE * spd,
        vy: sinE * spd,
        vz: Math.sin(ang) * cosE * spd,
        fromPlayer: true,
        damage,
        radius: evolved ? 1.25 : 1.0,
        aoeRadius: 0,
        life: 1.3,
        windSensitivity: 0.14,
        incendiary: false,
        heavy: false,
        isCrit,
        pierceLeft: evolved ? 2 : 0,
        targetEnemyId: null,
      });
    }

    this.spawnSparkBurst(
      mx + Math.cos(baseYaw) * 1.2,
      my,
      mz + Math.sin(baseYaw) * 1.2,
      evolved ? 7 : 4,
      evolved ? 1.0 : 0.65,
      evolved ? 0.92 : 0.92,
      evolved ? 0.42 : 1.0,
      20,
      0.14,
      1.5,
      0.45,
    );
    this.spawnParticle({
      x: mx,
      y: my + 0.3,
      z: mz,
      vx: Math.cos(baseYaw) * 6,
      vy: 2.2,
      vz: Math.sin(baseYaw) * 6,
      size: 0.22,
      endSize: 0.65,
      life: 0.32,
      r: 0.92,
      g: 0.94,
      b: 0.97,
      windCarry: 0.9,
      drag: 0.9,
    });

    this.arsenal.triggerRecoil('sky_turret');
    this.sound.playBroadside(false);
  }

  private fireHomingRockets(lv: number, evolved = false): void {
    const p = this.player;
    const count = Math.min(12, 1 + lv + p.build.extraProjectiles + (evolved ? 3 : 0));
    const liveEnemies = this.enemies.filter((e) => !e.ambient && e.dyingTimer <= 0);
    if (liveEnemies.length === 0) return;

    liveEnemies.sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z),
    );

    const fwdX = Math.cos(p.heading);
    const fwdZ = Math.sin(p.heading);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    for (let i = 0; i < count; i++) {
      const target = liveEnemies[i % liveEnemies.length];
      const side = i % 2 === 0 ? 1 : -1;
      const mx = p.x - fwdX * 2.2 + rightX * side * 2.4;
      const my = p.y + 1.3;
      const mz = p.z - fwdZ * 2.2 + rightZ * side * 2.4;
      const launchAng = p.heading + side * (0.45 + (i % 3) * 0.16);
      const { damage, isCrit } = this.rollCrit(computeWeaponBaseDamage('homing_rockets', lv, evolved));

      this.spawnProjectile({
        kind: 'rocket',
        sourceWeapon: 'homing_rockets',
        x: mx,
        y: my,
        z: mz,
        vx: Math.cos(launchAng) * 62,
        vy: 14 + Math.random() * 8,
        vz: Math.sin(launchAng) * 62,
        fromPlayer: true,
        damage,
        radius: evolved ? 1.65 : 1.35,
        aoeRadius: (11 + lv * 1.6 + (evolved ? 6.5 : 0)) * p.build.areaMul,
        life: 3.1,
        windSensitivity: 0.2,
        incendiary: evolved,
        heavy: true,
        isCrit,
        pierceLeft: 0,
        targetEnemyId: target.id,
      });

      this.spawnParticle({
        x: mx - Math.cos(launchAng) * 1.1,
        y: my,
        z: mz - Math.sin(launchAng) * 1.1,
        vx: -Math.cos(launchAng) * 10,
        vy: -2,
        vz: -Math.sin(launchAng) * 10,
        size: 0.42,
        endSize: 1.15,
        life: 0.45,
        r: 0.82,
        g: 0.84,
        b: 0.88,
        windCarry: 1.1,
        drag: 0.9,
      });
      this.spawnSparkBurst(mx, my, mz, 4, 1.0, 0.62, 0.16, 16, 0.22, 1.5, 0.48);
    }

    this.arsenal.triggerRecoil('homing_rockets');
    this.sound.playRocket();
  }

  private fireTeslaChain(lv: number, firstTarget: EnemyShip3D, evolved = false): void {
    const p = this.player;
    const maxJumps = Math.min(14, 2 + lv + p.build.extraProjectiles + (evolved ? 5 : 0));
    const jumpRange = (evolved ? 68 : 54) * p.build.areaMul;
    const visited = new Set<number>();

    let fromX = p.x - Math.cos(p.heading) * 3.0;
    let fromY = p.y + 3.2;
    let fromZ = p.z - Math.sin(p.heading) * 3.0;
    let current: EnemyShip3D | null = firstTarget;

    this.spawnSparkBurst(
      fromX,
      fromY,
      fromZ,
      evolved ? 14 : 9,
      evolved ? 1.0 : 0.45,
      evolved ? 0.94 : 0.88,
      evolved ? 0.42 : 1.0,
      18,
      0.28,
      2.6,
    );

    for (let j = 0; j < maxJumps && current; j++) {
      visited.add(current.id);
      this.spawnJaggedLightning(fromX, fromY, fromZ, current.x, current.y + 0.5, current.z);

      const midX = (fromX + current.x) * 0.5;
      const midY = (fromY + current.y) * 0.5;
      const midZ = (fromZ + current.z) * 0.5;
      this.spawnSparkBurst(
        midX,
        midY,
        midZ,
        3,
        evolved ? 1.0 : 0.55,
        evolved ? 0.92 : 0.9,
        evolved ? 0.4 : 1.0,
        14,
        0.22,
        2.2,
      );

      const weatherBonus = WEATHER_MAP[this.weather].electricWindDmgMul;
      const { damage, isCrit } = this.rollCrit(
        computeWeaponBaseDamage('tesla_spire', lv, evolved) * weatherBonus * Math.pow(0.94, j),
        evolved ? 0.25 : 0,
      );
      this.damageEnemy(current, damage, isCrit, 'tesla_spire');
      this.spawnSmokeBurst(
        current.x,
        current.y,
        current.z,
        3,
        evolved ? 1.0 : 0.45,
        evolved ? 0.92 : 0.88,
        evolved ? 0.38 : 1.0,
      );
      this.spawnSparkBurst(
        current.x,
        current.y,
        current.z,
        evolved ? 9 : 6,
        evolved ? 1.0 : 0.48,
        evolved ? 0.94 : 0.9,
        evolved ? 0.4 : 1.0,
        22,
        0.26,
        2.4,
      );
      if (j < 3) {
        this.spawnShockwave(
          current.x,
          current.y,
          current.z,
          1.2,
          evolved ? 9.5 : 6.8,
          0.26,
          evolved ? 0xfde047 : 0x38bdf8,
        );
      }

      fromX = current.x;
      fromY = current.y + 0.5;
      fromZ = current.z;

      let next: EnemyShip3D | null = null;
      let bestD = jumpRange;
      for (const cand of this.enemies) {
        if (cand.ambient || cand.dyingTimer > 0 || visited.has(cand.id)) continue;
        const d = Math.hypot(cand.x - fromX, cand.y - fromY, cand.z - fromZ);
        if (d < bestD) {
          bestD = d;
          next = cand;
        }
      }
      current = next;
    }

    this.arsenal.triggerRecoil('tesla_spire');
    this.sound.playLightning();
  }

  private spawnJaggedLightning(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
  ): void {
    const steps = 3;
    let px = x1;
    let py = y1;
    let pz = z1;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const jitter = s < steps ? 2.4 : 0;
      const nx = x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter;
      const ny = y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter;
      const nz = z1 + (z2 - z1) * t + (Math.random() - 0.5) * jitter;

      for (let i = 0; i < MAX_LIGHTNING_SEGS; i++) {
        const seg = this.lightningSegs[i];
        if (!seg.active) {
          seg.active = true;
          seg.x1 = px;
          seg.y1 = py;
          seg.z1 = pz;
          seg.x2 = nx;
          seg.y2 = ny;
          seg.z2 = nz;
          seg.life = 0.2;
          seg.maxLife = 0.2;
          break;
        }
      }
      px = nx;
      py = ny;
      pz = nz;
    }
  }

  private fireFlakMortar(lv: number, target: EnemyShip3D, evolved = false): void {
    const p = this.player;
    const shells = Math.min(7, 1 + Math.floor(lv / 2) + p.build.extraProjectiles + (evolved ? 2 : 0));
    const liveEnemies = this.enemies.filter((e) => !e.ambient && e.dyingTimer <= 0);

    const mx = p.x - Math.cos(p.heading) * 1.2;
    const my = p.y + 2.0;
    const mz = p.z - Math.sin(p.heading) * 1.2;

    for (let i = 0; i < shells; i++) {
      const tEnemy = liveEnemies.length > 0 ? liveEnemies[i % liveEnemies.length] : target;
      const dx = tEnemy.x + tEnemy.vx * 0.35 - p.x;
      const dy = tEnemy.y - p.y;
      const dz = tEnemy.z + tEnemy.vz * 0.35 - p.z;
      const dist = Math.max(1, Math.hypot(dx, dy, dz));
      const spd = 88;
      const { damage, isCrit } = this.rollCrit(computeWeaponBaseDamage('flak_mortar', lv, evolved));

      this.spawnProjectile({
        kind: 'mortar',
        sourceWeapon: 'flak_mortar',
        x: mx,
        y: my,
        z: mz,
        vx: (dx / dist) * spd,
        vy: (dy / dist) * spd + 6,
        vz: (dz / dist) * spd,
        fromPlayer: true,
        damage,
        radius: evolved ? 2.1 : 1.75,
        aoeRadius: (12 + lv * 2.2 + (evolved ? 6.5 : 0)) * p.build.areaMul,
        life: 1.9,
        windSensitivity: 0.92,
        incendiary: true,
        heavy: true,
        isCrit,
        pierceLeft: 0,
        targetEnemyId: null,
      });
    }

    this.spawnSmokeBurst(mx, my + 0.8, mz, 8, 0.38, 0.36, 0.38, 0.48);
    this.spawnSparkBurst(mx, my + 0.8, mz, 10, 1.0, 0.52, 0.14, 22, 0.28, 1.5, 0.5);
    this.spawnShockwave(mx, my + 0.5, mz, 1.2, 7.5, 0.24, 0xf97316);

    this.arsenal.triggerRecoil('flak_mortar');
    this.sound.playBroadside(true);
  }

  private fireWindBoomerangs(lv: number, target: EnemyShip3D, evolved = false): void {
    const p = this.player;
    const count = Math.min(8, 1 + Math.floor((lv + 1) / 2) + p.build.extraProjectiles + (evolved ? 2 : 0));
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const dz = target.z - p.z;
    const baseYaw = Math.atan2(dz, dx);
    const hDist = Math.max(1, Math.hypot(dx, dz));
    const elev = Math.max(-0.5, Math.min(0.5, Math.atan2(dy, hDist)));

    for (let i = 0; i < count; i++) {
      const slot = this.boomerangs.find((b) => !b.active);
      if (!slot) break;
      const spread = count === 1 ? 0 : (i / (count - 1) - 0.5) * (evolved ? 0.65 : 0.45);
      const ang = baseYaw + spread;
      const spd = evolved ? 108 : 94;
      const weatherBonus = WEATHER_MAP[this.weather].electricWindDmgMul;
      const { damage, isCrit } = this.rollCrit(
        computeWeaponBaseDamage('wind_boomerang', lv, evolved) * weatherBonus,
        evolved ? 0.16 : 0,
      );

      slot.active = true;
      slot.x = p.x + Math.cos(ang) * 4.5;
      slot.y = p.y + 0.4;
      slot.z = p.z + Math.sin(ang) * 4.5;
      slot.vx = Math.cos(ang) * Math.cos(elev) * spd;
      slot.vy = Math.sin(elev) * spd;
      slot.vz = Math.sin(ang) * Math.cos(elev) * spd;
      slot.life = evolved ? 3.1 : 2.6;
      slot.maxLife = slot.life;
      slot.returning = false;
      slot.damage = damage;
      slot.radius = (evolved ? 5.2 : 3.8) * p.build.areaMul;
      slot.isCrit = isCrit;
      slot.hitIds.clear();
      slot.mesh.visible = true;
      slot.mesh.scale.setScalar(
        (0.95 + lv * 0.08) * Math.min(1.5, p.build.areaMul) * (evolved ? 1.38 : 1.0),
      );
      this.spawnSparkBurst(slot.x, slot.y, slot.z, 5, 1.0, 0.94, 0.45, 16, 0.22, 2.2);
    }

    this.arsenal.triggerRecoil('wind_boomerang');
    this.sound.playBoomerang();
  }

  private updateBoomerangs3D(dt: number): void {
    const p = this.player;
    const wx = Math.cos(this.wind.angle) * 28 * this.wind.strength;
    const wz = Math.sin(this.wind.angle) * 28 * this.wind.strength;

    for (const b of this.boomerangs) {
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }

      const elapsed = b.maxLife - b.life;
      if (!b.returning && elapsed >= 0.72) {
        b.returning = true;
        b.hitIds.clear();
      }

      if (b.returning) {
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const dz = p.z - b.z;
        const dist = Math.max(1, Math.hypot(dx, dy, dz));
        if (dist < 6.5) {
          b.active = false;
          b.mesh.visible = false;
          continue;
        }
        const returnSpd = 112;
        b.vx += ((dx / dist) * returnSpd - b.vx) * Math.min(1, dt * 6.5);
        b.vy += ((dy / dist) * returnSpd - b.vy) * Math.min(1, dt * 6.5);
        b.vz += ((dz / dist) * returnSpd - b.vz) * Math.min(1, dt * 6.5);
      } else {
        b.vx += wx * dt;
        b.vz += wz * dt;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.set(0.15, b.mesh.rotation.y + dt * 18, 0);

      if (Math.random() < dt * 28) {
        const ang = this.worldTime * 16 + b.life * 8;
        this.spawnSpark({
          x: b.x + Math.cos(ang) * 1.4,
          y: b.y + (Math.random() - 0.5) * 0.6,
          z: b.z + Math.sin(ang) * 1.4,
          vx: -b.vx * 0.12 + (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 3,
          vz: -b.vz * 0.12 + (Math.random() - 0.5) * 4,
          size: 0.22,
          endSize: 0.03,
          streak: 1.3,
          life: 0.24,
          r: 1.0,
          g: 0.92,
          b: 0.44,
          drag: 0.9,
        });
      }

      for (const e of this.enemies) {
        if (e.ambient || e.dyingTimer > 0 || b.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y, e.z - b.z) <= e.radius + b.radius) {
          b.hitIds.add(e.id);
          this.damageEnemy(e, b.damage, b.isCrit, 'wind_boomerang');
          this.spawnSmokeBurst(e.x, e.y, e.z, 3, 1.0, 0.92, 0.42);
          this.spawnSparkBurst(e.x, e.y, e.z, 7, 1.0, 0.9, 0.36, 20, 0.25, 2.5);
        }
      }
    }
  }

  private updateLightningSegs(dt: number): void {
    for (let i = 0; i < MAX_LIGHTNING_SEGS; i++) {
      const s = this.lightningSegs[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) s.active = false;
    }
  }

  private resolveSkyIslandCollisions(): void {
    const p = this.player;
    for (const lm of this.landmarks) {
      const impact =
        lm.collisionKind === 'pillar'
          ? resolvePillarImpact({
              playerX: p.x,
              playerY: p.y,
              playerZ: p.z,
              playerVx: p.vx,
              playerVy: p.vy,
              playerVz: p.vz,
              pillarX: lm.x,
              pillarZ: lm.z,
              pillarRadius: lm.pillarRadius,
              pillarTopY: lm.pillarTopY,
            })
          : resolveSkyIslandImpact({
              playerX: p.x,
              playerY: p.y,
              playerZ: p.z,
              playerVx: p.vx,
              playerVy: p.vy,
              playerVz: p.vz,
              islandX: lm.x,
              islandY: lm.y,
              islandZ: lm.z,
              islandScale: lm.scale,
            });
      if (!impact) continue;

      p.x = impact.x;
      p.y = impact.y;
      p.z = impact.z;
      p.vx = impact.vx;
      p.vy = impact.vy;
      p.vz = impact.vz;

      this.spawnSparkBurst(p.x, p.y, p.z, 12, 1.0, 0.78, 0.25, 24, 0.32);
      this.spawnShockwave(p.x, p.y, p.z, 1.5, 9.5, 0.28, 0xf59e0b);
      this.damagePlayer(impact.damage, true);
    }
  }

  private damagePlayer(amount: number, grantInvuln = true): void {
    const p = this.player;
    if (grantInvuln && p.invulnTimer > 0) return;

    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const dmgScale =
      computeEnemyDamageScale(
        this.waveConfig.waveNumber,
        this.runElapsed,
        this.difficulty,
      ) * mapDef.enemyDamageMul;
    const scaled = Math.max(1, Math.round(amount * dmgScale * (1 - p.build.damageReduction)));
    const res = applyDamage(p.hp, scaled);
    p.hp = res.hp;
    p.hitFlash = 0.085;
    if (grantInvuln) p.invulnTimer = 0.36;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + (scaled >= 12 ? 0.45 : 0.2));
    this.sound.playHit(scaled >= 12);

    if (res.defeated) {
      p.rig.root.visible = false;
      this.arsenal.setVisible(false);
      this.sound.playExplosion(true);
      this.spawnExplosion(p.x, p.y, p.z, 26, true);
      this.hitstopTimer = 0.07;
      this.defeatBeatTimer = 0.65;
    }
    this.emitHudSnapshot(true);
  }

  private updateHordeSpawner(dt: number): void {
    this.waveElapsed += dt;
    this.spawnTimer -= dt;

    const activeCount = this.enemies.filter((e) => !e.ambient && e.dyingTimer <= 0).length;
    const spawnState = computeWaveSpawnState(this.waveConfig, this.waveElapsed);

    if (this.spawnTimer <= 0 && activeCount < spawnState.maxActiveEnemies) {
      const room = spawnState.maxActiveEnemies - activeCount;
      const count = Math.min(room, spawnState.swarmSize);
      const earlyGentle = this.waveConfig.waveNumber === 1 && this.waveElapsed < 18;
      this.spawnEnemySwarm(count, 106, earlyGentle);
      this.spawnTimer = spawnState.spawnInterval;
    }

    if (
      !this.eliteSpawnedThisWave &&
      this.waveConfig.eliteAtSeconds !== null &&
      this.waveElapsed >= this.waveConfig.eliteAtSeconds
    ) {
      this.eliteSpawnedThisWave = true;
      const eliteKind: EnemyKind =
        this.waveConfig.waveNumber === 1
          ? 'biplane'
          : this.waveConfig.waveNumber === 2
          ? 'gunboat'
          : Math.random() < 0.55
          ? 'dirigible'
          : 'gunboat';
      const angle = this.player.heading + (Math.random() - 0.5) * 1.4;
      const ex = this.player.x + Math.cos(angle) * 92;
      const ez = this.player.z + Math.sin(angle) * 92;
      const ey =
        eliteKind === 'dirigible'
          ? clampAltitude(Math.max(58, this.player.y + 12))
          : clampAltitude(this.player.y + (Math.random() - 0.5) * 10);
      const rare = this.createEnemyEntity(eliteKind, ex, ey, ez, true);
      rare.heading = Math.atan2(this.player.z - ez, this.player.x - ex);
      this.enemies.push(rare);
      this.waveBannerText = 'Rare Vanguard Spotted · Crate Carrier!';
      this.waveBannerTimer = 2.4;
    }

    const activeBossCount = this.enemies.filter(
      (e) => !e.ambient && e.dyingTimer <= 0 && e.isBoss,
    ).length;
    if (
      !this.waveConfig.isBossWave &&
      this.runElapsed >= this.nextPeriodicBossTime &&
      activeBossCount < 2
    ) {
      const archetype = pickPeriodicBoss(this.bossSpawnCount, this.selectedMap);
      this.spawnBossEntity(archetype, 96, this.bossSpawnCount);
      this.bossSpawnCount += 1;
      this.nextPeriodicBossTime = this.runElapsed + getPeriodicBossInterval(this.difficulty);
    }

    if (this.waveConfig.isBossWave) {
      const flagshipAlive = this.enemies.some((e) => e.isFlagshipBoss && e.dyingTimer <= 0);
      if (this.bossSpawnedThisWave && !flagshipAlive) {
        if (this.waveConfig.waveNumber === TOTAL_CAMPAIGN_WAVES) {
          this.finalizeEndScreen('victory');
        } else {
          this.nextPeriodicBossTime = this.runElapsed + getPeriodicBossInterval(this.difficulty) * 0.75;
          this.beginWave(this.waveConfig.waveNumber + 1);
          this.emitHudSnapshot(true);
        }
      }
      return;
    }

    if (this.waveElapsed >= this.waveConfig.durationSeconds) {
      this.beginWave(this.waveConfig.waveNumber + 1);
      this.emitHudSnapshot(true);
    }
  }

  private spawnEnemySwarm(count: number, baseDist: number, lightOnly = false): void {
    const clusterAngle = this.player.heading + (Math.random() - 0.5) * 3.8;
    const anchorX = this.player.x + Math.cos(clusterAngle) * baseDist;
    const anchorZ = this.player.z + Math.sin(clusterAngle) * baseDist;
    const anchorY = clampAltitude(this.player.y + (Math.random() - 0.5) * 18);

    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const rareChance =
      lightOnly
        ? 0
        : Math.min(
            balanceConfig.rareSpawn.maxChance + mapDef.eliteChanceBonus,
            (this.waveConfig.waveNumber === 1 ? 0 : balanceConfig.rareSpawn.baseChance) +
              Math.max(0, this.waveConfig.waveNumber - 2) * balanceConfig.rareSpawn.perWaveChance +
              mapDef.eliteChanceBonus,
          );

    for (let i = 0; i < count; i++) {
      const kind: EnemyKind = lightOnly
        ? Math.random() < 0.78
          ? 'wasp'
          : 'biplane'
        : pickWeightedEnemyKind(this.waveConfig.weights);
      const isRare =
        rareChance > 0 &&
        (kind === 'biplane' || kind === 'gunboat' || kind === 'dirigible') &&
        Math.random() < rareChance;
      const spreadX = (Math.random() - 0.5) * 26;
      const spreadY = (Math.random() - 0.5) * 12;
      const spreadZ = (Math.random() - 0.5) * 26;
      const sy =
        kind === 'dirigible'
          ? 64 + Math.random() * 18
          : clampAltitude(anchorY + spreadY);
      const e = this.createEnemyEntity(kind, anchorX + spreadX, sy, anchorZ + spreadZ, isRare);
      e.heading = Math.atan2(this.player.z - e.z, this.player.x - e.x);
      this.enemies.push(e);
    }
  }

  private spawnBossEntity(
    archetype: BossArchetypeDef,
    dist: number,
    encounterIdx = 0,
  ): void {
    const a = this.player.heading + (Math.random() - 0.5) * 1.15;
    const sx = this.player.x + Math.cos(a) * dist;
    const sz = this.player.z + Math.sin(a) * dist;
    const sy =
      archetype.chassis === 'dirigible'
        ? clampAltitude(Math.max(58, this.player.y + 14))
        : clampAltitude(this.player.y + (archetype.isFlagship ? 8 : 4));

    const id = this.nextEnemyId++;
    const orbitDir: 1 | -1 = id % 2 === 0 ? 1 : -1;
    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const rig = instantiateVoxelShip(
      this.models,
      archetype.chassis,
      !this.isSoftwareGl,
      true,
      archetype.scaleMul,
      Boolean(archetype.isColossal),
      archetype.auraHex,
      this.enemyBiomeMaterial,
      mapDef.enemyVisuals.accentGlowHex,
    );
    this.scene.add(rig.root);

    const radiusMap: Record<EnemyKind, number> = {
      wasp: 3.1,
      biplane: 4.4,
      kamikaze: 4.2,
      gunboat: 6.2,
      dirigible: 8.6,
      boss: FINAL_BOSS_CONFIG.hitRadiusBase,
    };
    const maxHp = computeBossMaxHp(
      archetype,
      encounterIdx,
      this.waveConfig.waveNumber,
      this.difficulty,
      this.selectedMap,
    );
    const heading = Math.atan2(this.player.z - sz, this.player.x - sx);

    const bossEntity: EnemyShip3D = {
      id,
      kind: archetype.chassis,
      isElite: !archetype.isFlagship,
      isBoss: true,
      isFlagshipBoss: archetype.isFlagship,
      bossName: archetype.name,
      bossTitle: archetype.title,
      bossPhase: archetype.isFlagship ? 1 : undefined,
      bossCombatStyle: archetype.combatStyle,
      x: sx,
      y: sy,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      heading,
      pitch: 0,
      bankRoll: 0,
      hp: maxHp,
      maxHp,
      radius: radiusMap[archetype.chassis] * archetype.scaleMul,
      fireCooldown: 1.5,
      telegraphTimer: 0,
      telegraphDuration: archetype.chassis === 'dirigible' ? 0.85 : 0.62,
      telegraphType: 'none',
      telegraphTargetX: 0,
      telegraphTargetY: 0,
      telegraphTargetZ: 0,
      telegraphSide: orbitDir,
      orbitDir,
      hitFlash: 0,
      burnTimer: 0,
      burnTickAccum: 0,
      bladeHitCd: 0,
      dyingTimer: 0,
      smokeAccum: 0,
      escortCooldown: archetype.isFlagship ? FINAL_BOSS_PHASES[0].escortInterval : 10,
      ambient: false,
      rig,
    };

    this.syncShipTransform(rig, sx, sy, sz, heading, 0, 0);
    this.enemies.push(bossEntity);
    this.sound.playBossHorn();
    this.shakeTrauma = Math.min(1, this.shakeTrauma + (archetype.isFlagship ? 0.55 : 0.28));
    if (archetype.isFlagship) {
      this.spawnShockwave(sx, sy, sz, 10, 68, 0.7, new THREE.Color(archetype.auraHex ?? '#facc15').getHex());
    }
    this.waveBannerText = archetype.isFlagship
      ? `FINAL BOSS · ${archetype.name}`
      : `BOSS APPROACHING · ${archetype.name}`;
    this.waveBannerTimer = archetype.isFlagship ? 4.2 : 3.0;
    this.emitHudSnapshot(true);
  }

  private createEnemyEntity(
    kind: EnemyKind,
    x: number,
    y: number,
    z: number,
    isElite: boolean,
  ): EnemyShip3D {
    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    const diffMul = computeDifficultyMultipliers(this.difficulty).enemyHpMul;
    const waveScale =
      computeEnemyHpScale(
        this.waveConfig.waveNumber,
        this.runElapsed,
        this.difficulty,
      ) * mapDef.enemyHpMul;
    const eliteScale = isElite ? 2.4 : 1.0;
    const id = this.nextEnemyId++;
    const orbitDir: 1 | -1 = id % 2 === 0 ? 1 : -1;
    const rig = instantiateVoxelShip(
      this.models,
      kind,
      !this.isSoftwareGl && kind !== 'wasp',
      isElite,
      1.0,
      false,
      undefined,
      this.enemyBiomeMaterial,
      mapDef.enemyVisuals.accentGlowHex,
    );
    this.scene.add(rig.root);

    const hpMap: Record<EnemyKind, number> = {
      wasp: Math.round(16 * waveScale * eliteScale),
      biplane: Math.round(34 * waveScale * eliteScale),
      kamikaze: Math.round(30 * waveScale * eliteScale),
      gunboat: Math.round(86 * waveScale * eliteScale),
      dirigible: Math.round(145 * waveScale * eliteScale),
      boss: Math.round(1350 * diffMul * (1 + Math.max(0, this.waveConfig.waveNumber - 5) * 0.42)),
    };
    const radiusMap: Record<EnemyKind, number> = {
      wasp: 3.1,
      biplane: 4.4,
      kamikaze: 4.2,
      gunboat: 6.2,
      dirigible: 8.6,
      boss: 13.5,
    };

    const maxHp = hpMap[kind];
    const entity: EnemyShip3D = {
      id,
      kind,
      isElite,
      isBoss: kind === 'boss',
      isFlagshipBoss: kind === 'boss',
      bossName: kind === 'boss' ? FLAGSHIP_BOSS_DEF.name : undefined,
      bossTitle: kind === 'boss' ? FLAGSHIP_BOSS_DEF.title : undefined,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      heading: 0,
      pitch: 0,
      bankRoll: 0,
      hp: maxHp,
      maxHp,
      radius: radiusMap[kind] * (isElite ? 1.24 : 1.0),
      fireCooldown: kind === 'biplane' ? 1.6 + Math.random() * 0.9 : 2.3 + Math.random() * 1.1,
      telegraphTimer: 0,
      telegraphDuration: kind === 'dirigible' ? 0.85 : 0.6,
      telegraphType: 'none',
      telegraphTargetX: 0,
      telegraphTargetY: 0,
      telegraphTargetZ: 0,
      telegraphSide: orbitDir,
      orbitDir,
      hitFlash: 0,
      burnTimer: 0,
      burnTickAccum: 0,
      bladeHitCd: 0,
      dyingTimer: 0,
      smokeAccum: 0,
      escortCooldown: 10,
      ambient: false,
      rig,
    };

    this.syncShipTransform(rig, x, y, z, 0, 0, 0);
    return entity;
  }

  private updateEnemies3D(dt: number): void {
    let activeTelegraphs = 0;
    for (const e of this.enemies) {
      if (e.telegraphTimer > 0 && e.dyingTimer <= 0) activeTelegraphs++;
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.ambient) continue;

      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.bladeHitCd = Math.max(0, e.bladeHitCd - dt);
      this.syncShipMaterial(e.rig, e.hitFlash);

      if (e.dyingTimer > 0) {
        e.dyingTimer -= dt;
        e.heading = normalizeAngle(e.heading + e.orbitDir * 4.2 * dt);
        e.bankRoll = e.orbitDir * 1.1;
        e.pitch = -0.55;
        e.vy -= 18 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        this.syncShipTransform(e.rig, e.x, e.y, e.z, e.heading, e.pitch, e.bankRoll);
        if (Math.random() < dt * 20) {
          this.spawnFireParticle(e.x, e.y, e.z);
        }
        if (e.dyingTimer <= 0) {
          this.spawnExplosion(
            e.x,
            e.y,
            e.z,
            e.isFlagshipBoss ? 36 : e.isBoss || e.isElite || e.kind === 'dirigible' ? 24 : e.kind === 'wasp' ? 8 : 13,
            e.isBoss || (e.kind !== 'wasp' && e.kind !== 'biplane'),
          );
          this.sound.playExplosion(e.isBoss || e.kind === 'dirigible' || e.isElite);
          e.rig.disposeInstance();
          this.scene.remove(e.rig.root);
          if (e.telegraphMesh) {
            this.scene.remove(e.telegraphMesh);
            (e.telegraphMesh.material as THREE.Material).dispose();
          }
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnTickAccum += dt;
        if (Math.random() < dt * 10) {
          this.spawnFireParticle(e.x, e.y, e.z);
        }
        if (e.burnTickAccum >= 0.4) {
          e.burnTickAccum = 0;
          this.damageEnemy(e, Math.round(9 * this.player.build.damageMul), false, 'flak_mortar');
          if (e.dyingTimer > 0) continue;
        }
      }

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dz = this.player.z - e.z;
      const horizDist = Math.max(1, Math.hypot(dx, dz));
      const dist3d = Math.max(1, Math.hypot(dx, dy, dz));
      const toPlayerAngle = Math.atan2(dz, dx);
      const windAlign = computeWindAlignment(e.heading, this.wind.angle, this.wind.strength);
      const cloudNoise = this.playerInCloud ? Math.sin(this.worldTime * 1.9 + e.id) * 0.4 : 0;

      if (e.kind === 'wasp') {
        const swarmOffset = Math.sin(this.worldTime * 3.0 + e.id * 1.3) * 0.36 + cloudNoise;
        const desiredHeading = normalizeAngle(toPlayerAngle + swarmOffset);
        const turnDelta = normalizeAngle(desiredHeading - e.heading);
        const stepTurn = Math.max(-3.6, Math.min(3.6, turnDelta * 4.0));
        e.heading = normalizeAngle(e.heading + stepTurn * dt);
        e.bankRoll += (Math.max(-0.85, Math.min(0.85, stepTurn * 0.3)) - e.bankRoll) * (1 - Math.exp(-9 * dt));

        const targetY = clampAltitude(this.player.y + Math.sin(this.worldTime * 2.4 + e.id) * 5);
        e.vy += (Math.max(-22, Math.min(22, (targetY - e.y) * 1.4)) - e.vy) * (1 - Math.exp(-5 * dt));
        e.pitch = Math.max(-0.42, Math.min(0.42, e.vy / 34));

        const spd = 34 * (0.85 + windAlign.speedMultiplier * 0.25);
        e.vx = Math.cos(e.heading) * spd + Math.cos(this.wind.angle) * 4 * this.wind.strength;
        e.vz = Math.sin(e.heading) * spd + Math.sin(this.wind.angle) * 4 * this.wind.strength;

        if (dist3d < 6.4) {
          this.damagePlayer(7, true);
          e.vx = (-dx / dist3d) * 28;
          e.vz = (-dz / dist3d) * 28;
        }
      } else if (e.kind === 'kamikaze') {
        const turnDelta = normalizeAngle(toPlayerAngle - e.heading);
        const stepTurn = Math.max(-2.6, Math.min(2.6, turnDelta * 3.4));
        e.heading = normalizeAngle(e.heading + stepTurn * dt);
        e.bankRoll += (Math.max(-0.65, Math.min(0.65, stepTurn * 0.3)) - e.bankRoll) * (1 - Math.exp(-8 * dt));
        e.vy += (Math.max(-24, Math.min(24, dy * 1.6)) - e.vy) * (1 - Math.exp(-5 * dt));
        e.pitch = Math.max(-0.48, Math.min(0.48, e.vy / 32));

        const spd = 43 * (0.88 + windAlign.speedMultiplier * 0.22);
        e.vx = Math.cos(e.heading) * spd;
        e.vz = Math.sin(e.heading) * spd;

        if (Math.random() < dt * 18) {
          this.spawnFireParticle(
            e.x - Math.cos(e.heading) * 3.2,
            e.y,
            e.z - Math.sin(e.heading) * 3.2,
          );
        }

        if (dist3d < 8.6) {
          this.damagePlayer(15, true);
          this.player.burnTimer = Math.max(this.player.burnTimer, 1.8);
          this.spawnExplosion(e.x, e.y, e.z, 20, true);
          this.sound.playExplosion(false);
          e.dyingTimer = 0.01;
          continue;
        }
      } else if (e.kind === 'biplane') {
        const weave = Math.sin(this.worldTime * 2.1 + e.id * 1.7) * 0.5 + cloudNoise;
        const desiredHeading =
          horizDist < 34
            ? normalizeAngle(toPlayerAngle + e.orbitDir * 1.35)
            : normalizeAngle(toPlayerAngle + weave);
        const turnDelta = normalizeAngle(desiredHeading - e.heading);
        const maxTurn = 2.8 * windAlign.turnMultiplier;
        const stepTurn = Math.max(-maxTurn, Math.min(maxTurn, turnDelta * 3.2));
        e.heading = normalizeAngle(e.heading + stepTurn * dt);
        e.bankRoll += (Math.max(-0.75, Math.min(0.75, stepTurn * 0.35)) - e.bankRoll) * (1 - Math.exp(-8 * dt));

        const targetY = clampAltitude(this.player.y + Math.sin(this.worldTime * 1.7 + e.id) * 9);
        const desiredVy = Math.max(-18, Math.min(18, (targetY - e.y) * 1.1));
        e.vy += (desiredVy - e.vy) * (1 - Math.exp(-4 * dt));
        e.pitch = Math.max(-0.4, Math.min(0.4, e.vy / 36));

        const speed = (e.isBoss ? 41 : 36) * windAlign.speedMultiplier * (MAP_MAP[this.selectedMap]?.enemySpeedMul ?? 1.0);
        e.vx = Math.cos(e.heading) * speed + Math.cos(this.wind.angle) * 4.5 * this.wind.strength;
        e.vz = Math.sin(e.heading) * speed + Math.sin(this.wind.angle) * 4.5 * this.wind.strength;
      } else if (e.kind === 'gunboat') {
        const idealDist = 54;
        const radialAdjust = Math.max(-0.55, Math.min(0.55, (horizDist - idealDist) / 48));
        const tangentAngle = normalizeAngle(
          toPlayerAngle + e.orbitDir * (Math.PI / 2 - radialAdjust) + cloudNoise * 0.6,
        );
        const turnDelta = normalizeAngle(tangentAngle - e.heading);
        const stepTurn = Math.max(-1.45, Math.min(1.45, turnDelta * 2.2));
        e.heading = normalizeAngle(e.heading + stepTurn * dt);
        e.bankRoll += (Math.max(-0.35, Math.min(0.35, stepTurn * 0.25)) - e.bankRoll) * (1 - Math.exp(-6 * dt));

        const desiredVy = Math.max(-11, Math.min(11, (this.player.y - e.y) * 0.65));
        e.vy += (desiredVy - e.vy) * (1 - Math.exp(-3 * dt));
        e.pitch = Math.max(-0.2, Math.min(0.2, e.vy / 48));

        const speed = (e.isBoss || e.isElite ? 27 : 22) * windAlign.speedMultiplier * (MAP_MAP[this.selectedMap]?.enemySpeedMul ?? 1.0);
        e.vx = Math.cos(e.heading) * speed + Math.cos(this.wind.angle) * 5 * this.wind.strength;
        e.vz = Math.sin(e.heading) * speed + Math.sin(this.wind.angle) * 5 * this.wind.strength;
      } else if (e.kind === 'dirigible') {
        const upwindX = this.player.x - Math.cos(this.wind.angle) * 42;
        const upwindZ = this.player.z - Math.sin(this.wind.angle) * 42;
        const desiredHeading = Math.atan2(upwindZ - e.z, upwindX - e.x);
        const turnDelta = normalizeAngle(desiredHeading - e.heading);
        const stepTurn = Math.max(-0.75, Math.min(0.75, turnDelta * 1.4));
        e.heading = normalizeAngle(e.heading + stepTurn * dt);
        e.bankRoll *= Math.exp(-4 * dt);

        const targetY = clampAltitude(Math.max(58, this.player.y + 22));
        e.vy = Math.max(-7, Math.min(7, (targetY - e.y) * 0.6));
        e.pitch = 0;

        const speed = (e.isBoss || e.isElite ? 20 : 15) * (0.8 + windAlign.speedMultiplier * 0.25);
        e.vx = Math.cos(e.heading) * speed + Math.cos(this.wind.angle) * 6.5 * this.wind.strength;
        e.vz = Math.sin(e.heading) * speed + Math.sin(this.wind.angle) * 6.5 * this.wind.strength;
      } else {
        const idealDist = e.isFlagshipBoss ? FINAL_BOSS_CONFIG.orbitRangeMax : 68;
        const radialAdjust = Math.max(-0.45, Math.min(0.45, (horizDist - idealDist) / 56));
        const tangentAngle = normalizeAngle(
          toPlayerAngle + e.orbitDir * (Math.PI / 2 - radialAdjust),
        );
        const turnDelta = normalizeAngle(tangentAngle - e.heading);
        const turnCap = e.isFlagshipBoss ? FINAL_BOSS_CONFIG.turnSpeed : 0.85;
        const stepTurn = Math.max(-turnCap, Math.min(turnCap, turnDelta * 1.6));
        e.heading = normalizeAngle(e.heading + stepTurn * dt);
        e.bankRoll += (Math.max(-0.18, Math.min(0.18, stepTurn * 0.22)) - e.bankRoll) * (1 - Math.exp(-4 * dt));

        const targetY = clampAltitude(this.player.y + (e.isFlagshipBoss ? 14 : 10));
        e.vy = Math.max(-9, Math.min(9, (targetY - e.y) * 0.55));
        e.pitch = 0;

        const baseSpeed = e.isFlagshipBoss
          ? FINAL_BOSS_CONFIG.cruiseSpeed + ((e.bossPhase ?? 1) - 1) * 2.5
          : e.hp < e.maxHp * 0.5
          ? 21
          : 17;
        const speed = baseSpeed * windAlign.speedMultiplier;
        e.vx = Math.cos(e.heading) * speed + Math.cos(this.wind.angle) * 4 * this.wind.strength;
        e.vz = Math.sin(e.heading) * speed + Math.sin(this.wind.angle) * 4 * this.wind.strength;

        if (e.isFlagshipBoss) {
          e.escortCooldown -= dt;
          if (e.escortCooldown <= 0) {
            const phaseDef = getFinalBossPhaseForHp(e.hp, e.maxHp);
            const isCarrier = e.bossCombatStyle === 'carrier';
            e.escortCooldown = phaseDef.escortInterval * (isCarrier ? 0.72 : 1.0);
            const escortNum = phaseDef.escortCount + (isCarrier ? 2 : 0);
            const activeMinions = this.enemies.filter((m) => !m.ambient && !m.isBoss && m.dyingTimer <= 0).length;
            if (activeMinions < 18) {
              for (let k = 0; k < escortNum; k++) {
                const ea = e.heading + ((k - (escortNum - 1) / 2) * 0.65);
                const ex = e.x + Math.cos(ea) * (e.radius + 10);
                const ez = e.z + Math.sin(ea) * (e.radius + 10);
                const ey = clampAltitude(e.y + (Math.random() - 0.5) * 12);
                const kind: EnemyKind =
                  phaseDef.phase >= 3 && k === 0
                    ? 'gunboat'
                    : isCarrier || k % 2 === 0
                    ? 'biplane'
                    : 'wasp';
                const minion = this.createEnemyEntity(kind, ex, ey, ez, phaseDef.phase >= 3 && k === 0);
                minion.heading = Math.atan2(this.player.z - ez, this.player.x - ex);
                this.enemies.push(minion);
              }
            }
          }
        }
      }

      e.x += e.vx * dt;
      e.y = clampAltitude(e.y + e.vy * dt);
      e.z += e.vz * dt;

      for (let j = i - 1; j >= 0; j--) {
        const o = this.enemies[j];
        if (o.ambient || o.dyingTimer > 0) continue;
        const sdx = e.x - o.x;
        const sdy = e.y - o.y;
        const sdz = e.z - o.z;
        const minSep = e.radius + o.radius + 4.5;
        const d2 = sdx * sdx + sdy * sdy + sdz * sdz;
        if (d2 > 0.04 && d2 < minSep * minSep) {
          const sdist = Math.sqrt(d2);
          const push = (minSep - sdist) * 1.5 * dt;
          e.x += (sdx / sdist) * push;
          e.z += (sdz / sdist) * push;
          o.x -= (sdx / sdist) * push;
          o.z -= (sdz / sdist) * push;
        }
      }

      const relDist = Math.hypot(e.x - this.player.x, e.z - this.player.z);
      if (relDist > 215) {
        const flankAngle = this.player.heading + (Math.random() - 0.5) * 1.8;
        e.x = this.player.x + Math.cos(flankAngle) * 135;
        e.z = this.player.z + Math.sin(flankAngle) * 135;
        e.heading = Math.atan2(this.player.z - e.z, this.player.x - e.x);
      }

      this.syncShipTransform(e.rig, e.x, e.y, e.z, e.heading, e.pitch, e.bankRoll);
      animateShipRig(e.rig, {
        dt,
        time: this.worldTime,
        speedNorm: Math.min(1.4, Math.hypot(e.vx, e.vz) / 28),
        windRelAngle: normalizeAngle(this.wind.angle - e.heading),
        windStrength: this.wind.strength,
        tailwindDot: windAlign.dot,
        turnRate: e.bankRoll * 2.2,
        hpRatio: e.hp / Math.max(1, e.maxHp),
        telegraphing: e.telegraphTimer > 0,
      });

      if (e.isElite && !e.isBoss && Math.random() < dt * 11) {
        this.spawnSpark({
          x: e.x + (Math.random() - 0.5) * e.radius * 1.4,
          y: e.y + (Math.random() - 0.5) * e.radius * 0.8,
          z: e.z + (Math.random() - 0.5) * e.radius * 1.4,
          vx: (Math.random() - 0.5) * 4,
          vy: 2 + Math.random() * 3,
          vz: (Math.random() - 0.5) * 4,
          size: 0.48,
          endSize: 0.05,
          streak: 1.5,
          life: 0.42,
          r: 1.0,
          g: 0.86,
          b: 0.25,
          drag: 0.92,
        });
      }

      if (e.kind === 'wasp' || e.kind === 'kamikaze') continue;

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        this.updateEnemyTelegraphVisual(e);
        if (e.telegraphTimer <= 0) {
          this.executeEnemyAttack3D(e);
          e.telegraphType = 'none';
          if (e.telegraphMesh) e.telegraphMesh.visible = false;
        }
      } else {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && dist3d < 145) {
          if (e.kind === 'biplane') {
            const aimDiff = Math.abs(normalizeAngle(toPlayerAngle - e.heading));
            if (aimDiff < (e.isBoss ? 0.65 : 0.45)) {
              e.telegraphType = 'burst';
              e.telegraphDuration = 0.28;
              e.telegraphTimer = 0.28;
              e.fireCooldown = (e.isBoss ? 1.8 : 2.4) + Math.random() * 0.9;
            }
          } else if (activeTelegraphs < 3 || e.isBoss || e.isElite) {
            if (e.kind === 'gunboat') {
              const cross = Math.cos(e.heading) * dz - Math.sin(e.heading) * dx;
              e.telegraphSide = cross >= 0 ? 1 : -1;
              e.telegraphType = 'broadside';
              e.telegraphDuration = 0.6;
              e.telegraphTimer = 0.6;
              e.fireCooldown = (e.isBoss || e.isElite ? 2.3 : 3.2) + Math.random() * 0.9;
              activeTelegraphs++;
            } else if (e.kind === 'dirigible') {
              e.telegraphTargetX = this.player.x + this.player.vx * 0.4;
              e.telegraphTargetY = this.player.y;
              e.telegraphTargetZ = this.player.z + this.player.vz * 0.4;
              e.telegraphType = 'mortar';
              e.telegraphDuration = 0.85;
              e.telegraphTimer = 0.85;
              e.fireCooldown = (e.isBoss || e.isElite ? 3.0 : 4.2) + Math.random() * 1.0;
              activeTelegraphs++;
            } else if (e.kind === 'boss') {
              if (e.isFlagshipBoss) {
                const phaseDef = getFinalBossPhaseForHp(e.hp, e.maxHp);
                const style = e.bossCombatStyle ?? 'balanced';
                const roll = Math.random();
                const canLance = phaseDef.lanceCount > 0 || style === 'lancer' || style === 'cataclysm';
                const canSpiral = phaseDef.spiralCount > 0 || style === 'cataclysm';
                const lanceThreshold = style === 'lancer' ? 0.44 : style === 'cataclysm' ? 0.3 : 0.24;
                const spiralThreshold = lanceThreshold + (style === 'cataclysm' ? 0.28 : 0.24);
                const mortarThreshold = spiralThreshold + (style === 'artillery' ? 0.36 : 0.24);

                if (canLance && roll < lanceThreshold) {
                  e.telegraphTargetX = this.player.x + this.player.vx * 0.28;
                  e.telegraphTargetY = this.player.y;
                  e.telegraphTargetZ = this.player.z + this.player.vz * 0.28;
                  e.telegraphType = 'lance';
                  e.telegraphDuration = 0.72;
                  e.telegraphTimer = 0.72;
                } else if (canSpiral && roll < spiralThreshold) {
                  e.telegraphType = 'spiral';
                  e.telegraphDuration = 0.78;
                  e.telegraphTimer = 0.78;
                } else if (roll < mortarThreshold) {
                  e.telegraphTargetX = this.player.x + this.player.vx * 0.35;
                  e.telegraphTargetY = this.player.y;
                  e.telegraphTargetZ = this.player.z + this.player.vz * 0.35;
                  e.telegraphType = 'mortar';
                  e.telegraphDuration = 0.85;
                  e.telegraphTimer = 0.85;
                } else {
                  const cross = Math.cos(e.heading) * dz - Math.sin(e.heading) * dx;
                  e.telegraphSide = cross >= 0 ? 1 : -1;
                  e.telegraphType = 'broadside';
                  e.telegraphDuration = 0.68;
                  e.telegraphTimer = 0.68;
                }
                const styleCdMul = style === 'cataclysm' ? 0.82 : style === 'carrier' ? 0.92 : 1.0;
                e.fireCooldown = phaseDef.fireCooldown * styleCdMul;
              } else {
                const useMortar = Math.random() < 0.45;
                if (useMortar) {
                  e.telegraphTargetX = this.player.x + this.player.vx * 0.35;
                  e.telegraphTargetY = this.player.y;
                  e.telegraphTargetZ = this.player.z + this.player.vz * 0.35;
                  e.telegraphType = 'mortar';
                  e.telegraphDuration = 0.8;
                  e.telegraphTimer = 0.8;
                } else {
                  const cross = Math.cos(e.heading) * dz - Math.sin(e.heading) * dx;
                  e.telegraphSide = cross >= 0 ? 1 : -1;
                  e.telegraphType = 'broadside';
                  e.telegraphDuration = 0.68;
                  e.telegraphTimer = 0.68;
                }
                e.fireCooldown = e.hp < e.maxHp * 0.5 ? 2.2 : 2.8;
              }
              activeTelegraphs++;
            }
          }
        }
      }
    }
  }

  private updateEnemyTelegraphVisual(e: EnemyShip3D): void {
    if (e.telegraphType === 'burst' || e.telegraphType === 'none') return;
    const progress = 1 - Math.max(0, e.telegraphTimer / Math.max(0.01, e.telegraphDuration));

    if (!e.telegraphMesh) {
      const geo = e.telegraphType === 'mortar' ? this.mortarBeamGeo : this.telegraphConeGeo;
      const mat = new THREE.MeshBasicMaterial({
        color: e.isBoss || e.isElite ? 0xfacc15 : 0xff8d3b,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      e.telegraphMesh = new THREE.Mesh(geo, mat);
      this.scene.add(e.telegraphMesh);
    }

    const mesh = e.telegraphMesh;
    mesh.visible = true;
    (mesh.material as THREE.MeshBasicMaterial).opacity = 0.16 + progress * 0.32;

    if (e.telegraphType === 'broadside') {
      if (mesh.geometry !== this.telegraphConeGeo) mesh.geometry = this.telegraphConeGeo;
      mesh.position.set(e.x, e.y, e.z);
      const fireAngle = normalizeAngle(e.heading + e.telegraphSide * (Math.PI / 2));
      mesh.rotation.set(0, -fireAngle, 0);
      const s = e.isFlagshipBoss ? 2.4 : e.isBoss || e.isElite ? 1.35 : 1.1;
      mesh.scale.set(s, 1, s);
    } else if (e.telegraphType === 'mortar') {
      if (mesh.geometry !== this.mortarBeamGeo) mesh.geometry = this.mortarBeamGeo;
      const r = e.isFlagshipBoss
        ? getFinalBossPhaseForHp(e.hp, e.maxHp).mortarRadius
        : e.isBoss || e.isElite
        ? 14.5
        : 12.5;
      const height = Math.max(12, Math.abs(e.y - e.telegraphTargetY) + 12);
      mesh.position.set(e.telegraphTargetX, e.telegraphTargetY + height * 0.25, e.telegraphTargetZ);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.set(r * (1.15 - progress * 0.25), height, r * (1.15 - progress * 0.25));
    } else if (e.telegraphType === 'spiral') {
      if (mesh.geometry !== this.shockwaveGeo) mesh.geometry = this.shockwaveGeo;
      mesh.position.set(e.x, e.y, e.z);
      mesh.rotation.set(0, progress * Math.PI * 2, 0);
      const r = e.radius * (1.05 + progress * 0.9);
      mesh.scale.set(r, 1, r);
    } else if (e.telegraphType === 'lance') {
      if (mesh.geometry !== this.telegraphConeGeo) mesh.geometry = this.telegraphConeGeo;
      mesh.position.set(e.x, e.y, e.z);
      const aimAngle = Math.atan2(e.telegraphTargetZ - e.z, e.telegraphTargetX - e.x);
      mesh.rotation.set(0, -aimAngle, 0);
      mesh.scale.set(3.2, 1, 3.2);
    }
  }

  private executeEnemyAttack3D(e: EnemyShip3D): void {
    const dx = this.player.x - e.x;
    const dy = this.player.y - e.y;
    const dz = this.player.z - e.z;
    const hDist = Math.max(1, Math.hypot(dx, dz));
    const elevToPlayer = Math.max(-0.52, Math.min(0.52, Math.atan2(dy, hDist)));

    if (e.telegraphType === 'burst') {
      const cosE = Math.cos(elevToPlayer);
      const sinE = Math.sin(elevToPlayer);
      const spreads = e.isBoss ? [-0.22, -0.11, 0, 0.11, 0.22] : [-0.06, 0.06];
      for (const spread of spreads) {
        const sa = e.heading + spread;
        const spd = e.isBoss ? 82 : 74;
        this.spawnProjectile({
          kind: 'enemy',
          sourceWeapon: null,
          x: e.x + Math.cos(e.heading) * (e.isBoss ? 6 : 4.5),
          y: e.y,
          z: e.z + Math.sin(e.heading) * (e.isBoss ? 6 : 4.5),
          vx: Math.cos(sa) * cosE * spd,
          vy: sinE * spd,
          vz: Math.sin(sa) * cosE * spd,
          fromPlayer: false,
          damage: e.isBoss ? 11 : 8,
          radius: e.isBoss ? 1.25 : 1.05,
          aoeRadius: 0,
          life: 1.75,
          windSensitivity: 0.25,
          incendiary: e.isBoss,
          heavy: e.isBoss,
          isCrit: false,
          pierceLeft: 0,
          targetEnemyId: null,
        });
      }
    } else if (e.telegraphType === 'broadside') {
      const phaseDef = e.isFlagshipBoss ? getFinalBossPhaseForHp(e.hp, e.maxHp) : null;
      const sides: Array<1 | -1> =
        phaseDef && phaseDef.twinBroadside ? [1, -1] : [e.telegraphSide];
      const count = phaseDef ? phaseDef.broadsideCount : e.isBoss || e.isElite ? 4 : 3;
      const dmg = phaseDef ? phaseDef.broadsideDamage : e.isBoss || e.isElite ? 12 : 11;
      const spd = phaseDef ? phaseDef.broadsideSpeed : e.isBoss ? 70 : 62;
      const fwdX = Math.cos(e.heading);
      const fwdZ = Math.sin(e.heading);
      const cosE = Math.cos(elevToPlayer);
      const sinE = Math.sin(elevToPlayer);

      for (const side of sides) {
        const fireAngle = normalizeAngle(e.heading + side * (Math.PI / 2));
        const sideX = Math.cos(fireAngle);
        const sideZ = Math.sin(fireAngle);
        for (let i = 0; i < count; i++) {
          const t = (i / Math.max(1, count - 1)) * 2 - 1;
          const shotAngle = fireAngle + t * (e.isFlagshipBoss ? 0.32 : 0.2);
          const mx = e.x + fwdX * (t * (e.isFlagshipBoss ? 16 : e.isBoss ? 6 : 3)) + sideX * (e.radius * 0.8);
          const mz = e.z + fwdZ * (t * (e.isFlagshipBoss ? 16 : e.isBoss ? 6 : 3)) + sideZ * (e.radius * 0.8);
          this.spawnProjectile({
            kind: 'enemy',
            sourceWeapon: null,
            x: mx,
            y: e.y,
            z: mz,
            vx: Math.cos(shotAngle) * cosE * spd,
            vy: sinE * spd,
            vz: Math.sin(shotAngle) * cosE * spd,
            fromPlayer: false,
            damage: dmg,
            radius: e.isFlagshipBoss ? 1.75 : 1.4,
            aoeRadius: 0,
            life: e.isFlagshipBoss ? 2.5 : 1.9,
            windSensitivity: 0.72,
            incendiary: e.isBoss || e.isElite,
            heavy: true,
            isCrit: false,
            pierceLeft: 0,
            targetEnemyId: null,
          });
        }
      }
    } else if (e.telegraphType === 'mortar') {
      const phaseDef = e.isFlagshipBoss ? getFinalBossPhaseForHp(e.hp, e.maxHp) : null;
      const strikeCount = phaseDef ? phaseDef.mortarCount : 1;
      const blastR = phaseDef ? phaseDef.mortarRadius : e.isBoss || e.isElite ? 14.5 : 12.5;
      const mortarDmg = phaseDef ? phaseDef.mortarDamage : 13;

      for (let m = 0; m < strikeCount; m++) {
        const offsetAngle = (m / Math.max(1, strikeCount)) * Math.PI * 2 + this.worldTime;
        const offsetDist = m === 0 ? 0 : blastR * 1.15;
        const tx = e.telegraphTargetX + Math.cos(offsetAngle) * offsetDist;
        const ty = e.telegraphTargetY;
        const tz = e.telegraphTargetZ + Math.sin(offsetAngle) * offsetDist;

        this.spawnExplosion(tx, ty, tz, e.isFlagshipBoss ? 22 : 16, true);
        if (m === 0) this.sound.playExplosion(false);

        const dPlayer = Math.hypot(this.player.x - tx, this.player.y - ty, this.player.z - tz);
        if (dPlayer <= blastR + 4.5) {
          this.damagePlayer(mortarDmg, true);
          this.player.burnTimer = Math.max(this.player.burnTimer, 2.2);
        }
        this.spawnFireCloud(tx, ty, tz, blastR * 0.82, false);
      }
    } else if (e.telegraphType === 'spiral') {
      const phaseDef = getFinalBossPhaseForHp(e.hp, e.maxHp);
      const count = Math.max(12, phaseDef.spiralCount);
      const spd = phaseDef.spiralSpeed || 64;
      const dmg = phaseDef.spiralDamage || 15;
      const cosE = Math.cos(elevToPlayer * 0.65);
      const sinE = Math.sin(elevToPlayer * 0.65);
      const baseOffset = this.worldTime * 0.9;
      this.spawnShockwave(e.x, e.y, e.z, 6, e.radius * 2.1, 0.45, new THREE.Color(phaseDef.auraHex).getHex());

      for (let i = 0; i < count; i++) {
        const ang = baseOffset + (i / count) * Math.PI * 2;
        this.spawnProjectile({
          kind: 'enemy',
          sourceWeapon: null,
          x: e.x + Math.cos(ang) * (e.radius * 0.72),
          y: e.y,
          z: e.z + Math.sin(ang) * (e.radius * 0.72),
          vx: Math.cos(ang) * cosE * spd,
          vy: sinE * spd,
          vz: Math.sin(ang) * cosE * spd,
          fromPlayer: false,
          damage: dmg,
          radius: 1.65,
          aoeRadius: 0,
          life: 2.8,
          windSensitivity: 0.35,
          incendiary: true,
          heavy: true,
          isCrit: false,
          pierceLeft: 0,
          targetEnemyId: null,
        });
      }
    } else if (e.telegraphType === 'lance') {
      const phaseDef = getFinalBossPhaseForHp(e.hp, e.maxHp);
      const count = Math.max(5, phaseDef.lanceCount);
      const spd = phaseDef.lanceSpeed || 105;
      const dmg = phaseDef.lanceDamage || 20;
      const aimAngle = Math.atan2(e.telegraphTargetZ - e.z, e.telegraphTargetX - e.x);
      const cosE = Math.cos(elevToPlayer);
      const sinE = Math.sin(elevToPlayer);

      for (let i = 0; i < count; i++) {
        const t = (i / Math.max(1, count - 1)) * 2 - 1;
        const shotAngle = aimAngle + t * 0.38;
        this.spawnProjectile({
          kind: 'enemy',
          sourceWeapon: null,
          x: e.x + Math.cos(shotAngle) * (e.radius * 0.75),
          y: e.y + 4,
          z: e.z + Math.sin(shotAngle) * (e.radius * 0.75),
          vx: Math.cos(shotAngle) * cosE * spd,
          vy: sinE * spd,
          vz: Math.sin(shotAngle) * cosE * spd,
          fromPlayer: false,
          damage: dmg,
          radius: 1.8,
          aoeRadius: 0,
          life: 2.2,
          windSensitivity: 0.15,
          incendiary: true,
          heavy: true,
          isCrit: false,
          pierceLeft: 0,
          targetEnemyId: null,
        });
      }
    }
  }

  private emitDamageNumber(
    x: number,
    y: number,
    z: number,
    text: string,
    kind: DamageNumberEvent['kind'],
  ): void {
    if (!this.onDamageNumber) return;
    if (kind === 'normal' && this.damageNumberThrottle > 0) return;
    _vecProj.set(x, y, z).project(this.camera);
    if (_vecProj.z > 1 || Math.abs(_vecProj.x) > 1.02 || Math.abs(_vecProj.y) > 1.02) return;
    const xPct = (_vecProj.x * 0.5 + 0.5) * 100;
    const yPct = (-_vecProj.y * 0.5 + 0.5) * 100;
    if (kind === 'normal') this.damageNumberThrottle = 0.045;
    this.onDamageNumber({ xPct, yPct, text, kind });
  }

  private damageEnemy(
    e: EnemyShip3D,
    damage: number,
    critical: boolean,
    sourceWeapon: WeaponId | null,
  ): void {
    if (e.dyingTimer > 0) return;
    const effectiveDamage = e.isFlagshipBoss
      ? Math.max(1, Math.round(damage * (1 - FINAL_BOSS_CONFIG.damageReduction)))
      : damage;
    const res = applyDamage(e.hp, effectiveDamage);
    e.hp = res.hp;
    e.hitFlash = 0.075;

    if (sourceWeapon) {
      this.weaponDamageTotals[sourceWeapon] += effectiveDamage;
    }

    this.emitDamageNumber(
      e.x,
      e.y + e.radius * 0.65,
      e.z,
      critical ? `${effectiveDamage}!` : String(effectiveDamage),
      critical ? 'crit' : 'normal',
    );

    if (critical) {
      this.spawnSmokeBurst(e.x, e.y + 1, e.z, 3, 1.0, 0.9, 0.35);
    }

    if (e.isFlagshipBoss && !res.defeated) {
      const nextPhaseDef = getFinalBossPhaseForHp(e.hp, e.maxHp);
      const prevPhase = e.bossPhase ?? 1;
      if (nextPhaseDef.phase > prevPhase) {
        e.bossPhase = nextPhaseDef.phase;
        e.rig.setAuraColor?.(nextPhaseDef.auraHex, nextPhaseDef.coreHex);
        this.spawnShockwave(
          e.x,
          e.y,
          e.z,
          8,
          FINAL_BOSS_CONFIG.transitionShockwaveRadius,
          0.65,
          new THREE.Color(nextPhaseDef.auraHex).getHex(),
        );
        this.spawnExplosion(e.x, e.y + 6, e.z, 26, true);
        this.sound.playBossHorn();
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.65);
        this.waveBannerText = `${e.bossName ?? 'FINAL BOSS'} · ${nextPhaseDef.banner}`;
        this.waveBannerTimer = 3.6;

        const pdx = this.player.x - e.x;
        const pdz = this.player.z - e.z;
        const pDist = Math.max(1, Math.hypot(pdx, pdz));
        if (pDist < FINAL_BOSS_CONFIG.transitionShockwaveRadius + 16) {
          this.player.vx += (pdx / pDist) * FINAL_BOSS_CONFIG.transitionPushForce;
          this.player.vz += (pdz / pDist) * FINAL_BOSS_CONFIG.transitionPushForce;
        }
        this.wind.timer = 0.05;
        this.emitHudSnapshot(true);
      }
    }

    if (res.defeated) {
      e.dyingTimer = e.isFlagshipBoss ? 0.85 : e.isBoss ? 0.5 : e.kind === 'wasp' ? 0.22 : 0.34;
      if (e.telegraphMesh) e.telegraphMesh.visible = false;
      this.kills += 1;
      this.killStreak += 1;
      this.killStreakTimer = 4.2;

      const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
      const diffGoldMul = computeDifficultyMultipliers(this.difficulty).goldMul * mapDef.goldMul;
      const streakBonus = 1 + Math.min(0.4, Math.floor(this.killStreak / 10) * 0.08);
      const bossScoreMul = e.kind === 'boss' ? 1.0 : e.isBoss ? 3.2 : e.isElite ? 2.5 : 1.0;
      const scoreGain = Math.round(
        getEnemyScoreValue(e.kind) * bossScoreMul * streakBonus,
      );
      this.score += scoreGain;
      if (this.score > this.meta.bestScore) {
        this.meta.bestScore = this.score;
      }

      const baseGold =
        e.isBoss && !e.isFlagshipBoss
          ? 32
          : getEnemyGoldValue(e.kind, e.isElite);
      const goldGain = Math.max(
        1,
        Math.round(baseGold * this.player.build.goldGainMul * diffGoldMul),
      );
      this.goldThisRun += goldGain;

      if (e.kind === 'kamikaze') {
        this.spawnExplosion(e.x, e.y, e.z, 14, false);
        for (const other of this.enemies) {
          if (other.id === e.id || other.ambient || other.dyingTimer > 0) continue;
          if (Math.hypot(other.x - e.x, other.y - e.y, other.z - e.z) <= 18) {
            this.damageEnemy(other, 24, false, null);
          }
        }
      }

      this.dropXpGemsForEnemy(e);
      this.maybeDropWorldPickup(e);

      this.hitstopTimer = e.isFlagshipBoss ? 0.075 : e.isBoss ? 0.055 : e.isElite ? 0.045 : 0.018;
      this.shakeTrauma = Math.min(
        1,
        this.shakeTrauma + (e.isFlagshipBoss ? 0.72 : e.isBoss ? 0.48 : e.isElite ? 0.38 : 0.14),
      );
      this.sound.playHit(true);
    } else if (critical) {
      this.sound.playHit(true);
    }
  }

  private maybeDropWorldPickup(e: EnemyShip3D): void {
    const crateDrop = rollRareEnemyCrateDrop(e.kind, e.isElite, e.isBoss, e.isFlagshipBoss);
    if (crateDrop) {
      this.spawnWorldPickup(crateDrop.kind, e.x, e.y, e.z, crateDrop.fromBoss);
      return;
    }
    const roll = Math.random();
    if (roll < 0.024 && this.player.hp < this.player.maxHp * 0.85) {
      this.spawnWorldPickup('heal', e.x, e.y, e.z, false);
    } else if (roll >= 0.024 && roll < 0.04) {
      this.spawnWorldPickup('magnet', e.x, e.y, e.z, false);
    }
  }

  private spawnWorldPickup(
    kind: PickupKind,
    x: number,
    y: number,
    z: number,
    fromBoss: boolean,
  ): void {
    if (this.worldPickups.length >= 16) return;
    const propKey =
      kind === 'chest'
        ? 'pickup_chest'
        : kind === 'xp_crate'
        ? 'pickup_xp_crate'
        : kind === 'heal'
        ? 'pickup_heal'
        : 'pickup_magnet';
    const mesh = new THREE.Mesh(
      this.models.propTemplates[propKey].geometry,
      this.models.baseMaterial,
    );
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(kind === 'chest' ? 1.55 : kind === 'xp_crate' ? 1.48 : 1.35);
    this.scene.add(mesh);

    let beacon: THREE.Mesh | undefined;
    if (kind === 'chest' || kind === 'xp_crate') {
      const mat = new THREE.MeshBasicMaterial({
        color: kind === 'chest' ? 0xfacc15 : 0x38bdf8,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      beacon = new THREE.Mesh(this.chestBeaconGeo, mat);
      beacon.position.set(x, y + 26, z);
      this.scene.add(beacon);
    }

    this.worldPickups.push({
      kind,
      fromBoss,
      x,
      y,
      z,
      age: 0,
      mesh,
      beacon,
    });
  }

  private updateWorldPickups3D(dt: number): void {
    const p = this.player;
    const magnetPullR = 34 * p.build.pickupRadiusMul;

    for (let i = this.worldPickups.length - 1; i >= 0; i--) {
      const pk = this.worldPickups[i];
      pk.age += dt;
      if (pk.kind !== 'chest' && pk.kind !== 'xp_crate' && pk.age > 45) {
        this.scene.remove(pk.mesh);
        if (pk.beacon) {
          this.scene.remove(pk.beacon);
          (pk.beacon.material as THREE.Material).dispose();
        }
        this.worldPickups.splice(i, 1);
        continue;
      }

      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const dz = p.z - pk.z;
      const dist = Math.max(0.01, Math.hypot(dx, dy, dz));

      if (dist <= magnetPullR) {
        const pull = 48 * dt;
        pk.x += (dx / dist) * pull;
        pk.y += (dy / dist) * pull;
        pk.z += (dz / dist) * pull;
      }

      const bob = Math.sin(this.worldTime * 3.8 + i) * 0.9;
      pk.mesh.position.set(pk.x, pk.y + bob, pk.z);
      pk.mesh.rotation.y += dt * (pk.kind === 'chest' || pk.kind === 'xp_crate' ? 2.1 : 2.9);
      if (pk.beacon) {
        pk.beacon.position.set(pk.x, pk.y + 26, pk.z);
        (pk.beacon.material as THREE.MeshBasicMaterial).opacity =
          0.16 + 0.1 * Math.sin(this.worldTime * 5);
      }

      if (dist <= 8.0) {
        this.scene.remove(pk.mesh);
        if (pk.beacon) {
          this.scene.remove(pk.beacon);
          (pk.beacon.material as THREE.Material).dispose();
        }
        this.worldPickups.splice(i, 1);

        if (pk.kind === 'heal') {
          const healAmt = Math.round(p.maxHp * 0.28);
          p.hp = Math.min(p.maxHp, p.hp + healAmt);
          this.sound.playHeal();
          this.spawnSparkBurst(p.x, p.y, p.z, 14, 0.35, 0.96, 0.62, 18, 0.36, 2.0);
          this.spawnShockwave(p.x, p.y, p.z, 1.5, 13, 0.3, 0x34d399);
          this.emitDamageNumber(p.x, p.y + 3, p.z, `+${healAmt} HP`, 'heal');
          this.emitHudSnapshot(true);
        } else if (pk.kind === 'magnet') {
          for (const g of this.xpGems) {
            if (g.active) g.magnetized = true;
          }
          this.sound.playXpGem(14);
          this.spawnShockwave(p.x, p.y, p.z, 2.0, 26, 0.38, 0x38bdf8);
          this.emitDamageNumber(p.x, p.y + 3, p.z, 'MAGNET!', 'shift');
        } else if (pk.kind === 'xp_crate') {
          const baseXp = computeXpCrateValue(this.waveConfig.waveNumber, this.difficulty);
          const gainedXp = Math.round(baseXp * p.build.xpGainMul);
          for (const g of this.xpGems) {
            if (
              g.active &&
              Math.hypot(g.x - p.x, g.y - p.y, g.z - p.z) <= 85 * p.build.pickupRadiusMul
            ) {
              g.magnetized = true;
            }
          }
          this.sound.playChest();
          this.spawnSparkBurst(p.x, p.y, p.z, 20, 0.38, 0.88, 1.0, 24, 0.42, 2.4);
          this.spawnShockwave(p.x, p.y, p.z, 1.8, 18, 0.36, 0x38bdf8);
          this.emitDamageNumber(p.x, p.y + 3.5, p.z, `+${gainedXp} XP CRATE!`, 'shift');
          const res = grantExperience(p.level, p.xp, gainedXp);
          p.level = res.level;
          p.xp = res.xp;
          p.xpToNext = res.xpToNext;
          if (res.levelsGained > 0) {
            p.pendingLevelUps += res.levelsGained;
            this.triggerLevelUpModal();
            return;
          }
          this.emitHudSnapshot(true);
        } else if (pk.kind === 'chest') {
          this.spawnSparkBurst(p.x, p.y, p.z, 22, 1.0, 0.88, 0.28, 24, 0.45, 2.4);
          this.spawnShockwave(p.x, p.y, p.z, 1.8, 20, 0.38, 0xfacc15);
          this.openTreasureChest(pk.fromBoss);
          return;
        }
      }
    }
  }

  private openTreasureChest(fromBoss: boolean): void {
    const items = pickChestRewards(this.player.build, fromBoss);
    const diffGold = computeDifficultyMultipliers(this.difficulty).goldMul;
    const goldBonus = Math.round(
      (fromBoss ? 120 : 40 + this.waveConfig.waveNumber * 10) *
        this.player.build.goldGainMul *
        diffGold,
    );
    const healAmount = fromBoss ? 45 : 24;
    this.chestReward = {
      goldBonus,
      healAmount,
      items,
      fromBoss,
    };
    this.phase = 'chest';
    this.keys.clear();
    this.sound.playChest();
    this.emitHudSnapshot(true);
  }

  private dropXpGemsForEnemy(e: EnemyShip3D): void {
    const totalXp = getEnemyXpValue(e.kind, e.isElite || e.isBoss);
    const count =
      e.isFlagshipBoss
        ? 10
        : e.isBoss
        ? 7
        : e.isElite
        ? 5
        : e.kind === 'dirigible'
        ? 4
        : e.kind === 'gunboat'
        ? 3
        : 1;
    const eachVal = Math.max(5, Math.round(totalXp / count));
    const tier: 0 | 1 | 2 =
      e.isBoss || e.kind === 'dirigible' || e.isElite
        ? 2
        : e.kind === 'gunboat' || e.kind === 'kamikaze'
        ? 1
        : 0;

    for (let k = 0; k < count; k++) {
      let slot = this.xpGems.find((g) => !g.active);
      if (!slot) {
        slot = this.xpGems[0];
        for (const g of this.xpGems) {
          if (g.age > slot.age) slot = g;
        }
      }
      slot.active = true;
      slot.x = e.x + (Math.random() - 0.5) * 4;
      slot.y = e.y + (Math.random() - 0.5) * 3;
      slot.z = e.z + (Math.random() - 0.5) * 4;
      const a = Math.random() * Math.PI * 2;
      slot.vx = Math.cos(a) * (7 + Math.random() * 7);
      slot.vy = 4 + Math.random() * 5;
      slot.vz = Math.sin(a) * (7 + Math.random() * 7);
      slot.value = eachVal;
      slot.tier = tier;
      slot.age = 0;
      slot.magnetized = false;
    }
  }

  private updateXpGems3D(dt: number): void {
    const p = this.player;
    const pickupR = 44 * p.build.pickupRadiusMul;
    const collectR = 7.2;

    for (let i = 0; i < MAX_XP_GEMS; i++) {
      const g = this.xpGems[i];
      if (!g.active) continue;
      g.age += dt;
      if (g.age > 55) {
        g.active = false;
        continue;
      }

      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const dz = p.z - g.z;
      const dist = Math.max(0.01, Math.hypot(dx, dy, dz));

      if (dist <= pickupR) {
        g.magnetized = true;
      }

      if (g.magnetized) {
        const pullSpd = (78 + Math.min(58, g.age * 16)) * Math.max(1, p.build.pickupRadiusMul * 0.85);
        g.vx += ((dx / dist) * pullSpd - g.vx) * Math.min(1, dt * 11);
        g.vy += ((dy / dist) * pullSpd - g.vy) * Math.min(1, dt * 11);
        g.vz += ((dz / dist) * pullSpd - g.vz) * Math.min(1, dt * 11);
      } else {
        const drag = Math.exp(-3.4 * dt);
        g.vx *= drag;
        g.vy *= drag;
        g.vz *= drag;
      }

      g.x += g.vx * dt;
      g.y = clampAltitude(g.y + g.vy * dt);
      g.z += g.vz * dt;

      if (dist <= collectR) {
        g.active = false;
        this.xpComboCount += 1;
        this.xpComboResetTimer = 0.85;
        this.sound.playXpGem(this.xpComboCount);
        this.score += Math.round(g.value * 0.5);

        const mapXpMul = (MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID]).xpMul;
        const gainedXp = Math.round(g.value * p.build.xpGainMul * mapXpMul);
        const res = grantExperience(p.level, p.xp, gainedXp);
        p.level = res.level;
        p.xp = res.xp;
        p.xpToNext = res.xpToNext;

        if (res.levelsGained > 0) {
          p.pendingLevelUps += res.levelsGained;
          this.triggerLevelUpModal();
          return;
        }
      }
    }
  }

  private triggerLevelUpModal(): void {
    const choices = pickLevelUpChoices(this.player.build, 3);
    if (choices.length === 0) {
      this.player.pendingLevelUps = 0;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      return;
    }
    this.levelUpChoices = choices;
    this.selectedUpgradeIndex = 0;
    this.phase = 'upgrading';
    this.keys.clear();
    this.sound.playLevelUp();
    this.emitHudSnapshot(true);
  }

  private finalizeEndScreen(outcome: 'victory' | 'gameover'): void {
    const mapDef = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];
    let unlockedMapName: string | undefined;
    let unlockedRewardLabel: string | undefined;

    if (outcome === 'victory') {
      this.goldThisRun += Math.round(FINAL_BOSS_CONFIG.victoryGoldBonus * mapDef.goldMul);
    }

    let nextMeta: MetaProgression = {
      ...this.meta,
      gold: this.meta.gold + this.goldThisRun,
      bestScore: Math.max(this.meta.bestScore, this.score),
      totalKills: this.meta.totalKills + this.kills,
      runsPlayed: this.meta.runsPlayed + 1,
      victories: this.meta.victories + (outcome === 'victory' ? 1 : 0),
    };

    if (outcome === 'victory') {
      const victoryRes = recordMapVictory(nextMeta, this.selectedMap);
      nextMeta = victoryRes.meta;
      if (victoryRes.newlyUnlockedMap) {
        unlockedMapName = victoryRes.newlyUnlockedMap.name;
      }
      if (victoryRes.unlockedRewardLabel) {
        unlockedRewardLabel = victoryRes.unlockedRewardLabel;
      }
    }

    this.meta = nextMeta;
    this.saveMetaProgression();

    const elapsedSec = Math.max(1, Math.round(this.runElapsed));
    const weaponBreakdown: WeaponDpsEntry[] = this.player.build.weaponOrder
      .map((id) => {
        const def = WEAPON_MAP[id];
        const evolved = this.player.build.evolvedWeapons[id];
        const totalDamage = Math.round(this.weaponDamageTotals[id]);
        return {
          id,
          name: evolved ? def.evolvedName : def.name,
          evolved,
          totalDamage,
          dps: Math.round(totalDamage / elapsedSec),
          accentColor: def.accentColor,
        };
      })
      .sort((a, b) => b.totalDamage - a.totalDamage);

    const evolutionsCount = Object.values(this.player.build.evolvedWeapons).filter(Boolean).length;
    const boss =
      this.enemies.find((e) => e.isFlagshipBoss && e.hp > 0) ??
      this.enemies.find((e) => e.isBoss && e.hp > 0);
    this.runSummary = {
      outcome,
      shipId: this.selectedShip,
      mapId: this.selectedMap,
      mapName: mapDef.name,
      unlockedMapName,
      unlockedRewardLabel,
      difficulty: this.difficulty,
      levelReached: this.player.level,
      waveReached: this.waveConfig.waveNumber,
      totalWaves: TOTAL_CAMPAIGN_WAVES,
      score: this.score,
      bestScore: this.meta.bestScore,
      kills: this.kills,
      goldEarned: this.goldThisRun,
      totalGold: this.meta.gold,
      windShifts: this.wind.shiftCount,
      elapsedSeconds: elapsedSec,
      weaponsCount: this.player.build.weaponOrder.length,
      evolutionsCount,
      upgradesCount: this.player.build.appliedIds.length,
      weaponBreakdown,
      bossName: boss?.bossName,
      bossHpPercent: boss ? Math.max(1, Math.round((boss.hp / boss.maxHp) * 100)) : undefined,
    };
    this.phase = outcome;
    this.keys.clear();
    if (outcome === 'victory') this.sound.playVictory();
    else this.sound.playDefeat();
    this.emitHudSnapshot(true);
  }

  private spawnProjectile(
    cfg: Omit<Projectile3D, 'active' | 'maxLife' | 'trailAccum' | 'hitIds' | 'stance' | 'knockbackForce'>,
  ): void {
    const stance = cfg.fromPlayer ? this.getPlayerStance() : null;
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const slot = this.projectiles[i];
      if (!slot.active) {
        slot.active = true;
        slot.kind = cfg.kind;
        slot.sourceWeapon = cfg.sourceWeapon;
        slot.x = cfg.x;
        slot.y = cfg.y;
        slot.z = cfg.z;
        const spdMul =
          cfg.fromPlayer && cfg.kind !== 'mine'
            ? this.player.build.projectileSpeedMul * (stance ? stance.projectileSpeedMul : 1)
            : 1;
        slot.vx = cfg.vx * spdMul;
        slot.vy = cfg.vy * spdMul;
        slot.vz = cfg.vz * spdMul;
        slot.fromPlayer = cfg.fromPlayer;
        slot.damage = cfg.damage;
        slot.radius = cfg.fromPlayer && stance ? cfg.radius * stance.areaMul : cfg.radius;
        slot.aoeRadius = cfg.fromPlayer && stance && cfg.aoeRadius > 0 ? cfg.aoeRadius * stance.areaMul : cfg.aoeRadius;
        slot.life = cfg.life;
        slot.maxLife = cfg.life;
        slot.windSensitivity = cfg.windSensitivity;
        slot.incendiary = cfg.incendiary;
        slot.heavy = cfg.heavy;
        slot.isCrit = cfg.isCrit;
        slot.pierceLeft = cfg.fromPlayer && stance ? cfg.pierceLeft + stance.pierceBonus : cfg.pierceLeft;
        slot.hitIds.clear();
        slot.targetEnemyId = cfg.targetEnemyId;
        slot.trailAccum = 0;
        slot.stance = cfg.fromPlayer ? this.currentWindRelation : 'crosswind';
        slot.knockbackForce = cfg.fromPlayer && stance ? stance.knockbackForce : 0;
        return;
      }
    }
  }

  private updateProjectiles3D(dt: number): void {
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const proj = this.projectiles[i];
      if (!proj.active) continue;

      proj.life -= dt;
      if (proj.life <= 0) {
        proj.active = false;
        continue;
      }

      if (proj.kind === 'mine') {
        const drag = Math.exp(-3.5 * dt);
        proj.vx *= drag;
        proj.vy *= drag;
        proj.vz *= drag;
        proj.y += Math.sin(this.worldTime * 3.5 + i) * dt * 1.4;
      } else if (proj.kind === 'rocket') {
        let target = proj.targetEnemyId
          ? this.enemies.find((e) => e.id === proj.targetEnemyId && !e.ambient && e.dyingTimer <= 0)
          : undefined;
        if (!target) {
          target = this.findNearestEnemy(proj.x, proj.y, proj.z, 175) ?? undefined;
          proj.targetEnemyId = target ? target.id : null;
        }
        if (target) {
          const dx = target.x - proj.x;
          const dy = target.y - proj.y;
          const dz = target.z - proj.z;
          const d = Math.max(1, Math.hypot(dx, dy, dz));
          const spd = 96;
          proj.vx += ((dx / d) * spd - proj.vx) * Math.min(1, dt * 6.5);
          proj.vy += ((dy / d) * spd - proj.vy) * Math.min(1, dt * 6.5);
          proj.vz += ((dz / d) * spd - proj.vz) * Math.min(1, dt * 6.5);
        }
      }

      const projWind = computeWindAtAltitude(this.wind.angle, this.wind.strength, proj.y);
      const drift = computeProjectileWindDrift(
        projWind.angle,
        projWind.strength,
        proj.windSensitivity,
        dt,
      );
      proj.vx += drift.dvx;
      proj.vz += drift.dvz;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.z += proj.vz * dt;

      proj.trailAccum += dt;
      const trailStep =
        proj.kind === 'rocket'
          ? 0.028
          : proj.kind === 'mortar'
          ? 0.036
          : proj.incendiary
          ? 0.042
          : proj.heavy
          ? 0.055
          : 0.075;
      if (proj.trailAccum >= trailStep) {
        proj.trailAccum = 0;
        const pScale = proj.fromPlayer ? 0.48 : 1.0;
        if (proj.kind === 'mine') {
        const drag = Math.exp(-3.5 * dt);
        proj.vx *= drag;
        proj.vy *= drag;
        proj.vz *= drag;
        proj.y += Math.sin(this.worldTime * 3.5 + i) * dt * 1.4;
      } else if (proj.kind === 'rocket') {
          this.spawnSpark({
            x: proj.x,
            y: proj.y,
            z: proj.z,
            vx: -proj.vx * 0.14 + (Math.random() - 0.5) * 3,
            vy: (Math.random() - 0.5) * 3,
            vz: -proj.vz * 0.14 + (Math.random() - 0.5) * 3,
            size: 0.62 * pScale,
            endSize: 0.08 * pScale,
            streak: proj.fromPlayer ? 1.4 : 2.2,
            life: 0.18,
            r: 1.0,
            g: 0.72,
            b: 0.2,
            drag: 0.88,
          });
          this.spawnParticle({
            x: proj.x - proj.vx * 0.015,
            y: proj.y,
            z: proj.z - proj.vz * 0.015,
            vx: (Math.random() - 0.5) * 3,
            vy: 0.8 + Math.random() * 1.4,
            vz: (Math.random() - 0.5) * 3,
            size: 0.72 * pScale,
            endSize: 2.4 * pScale,
            life: 0.5,
            r: 0.84,
            g: 0.86,
            b: 0.9,
            windCarry: 1.3,
            drag: 0.92,
          });
        } else if (proj.kind === 'mortar') {
          this.spawnFireParticle(proj.x, proj.y, proj.z, pScale);
          this.spawnParticle({
            x: proj.x,
            y: proj.y,
            z: proj.z,
            vx: (Math.random() - 0.5) * 2.5,
            vy: 1.2,
            vz: (Math.random() - 0.5) * 2.5,
            size: 0.85 * pScale,
            endSize: 2.5 * pScale,
            life: 0.48,
            r: 0.28,
            g: 0.27,
            b: 0.3,
            windCarry: 1.35,
            drag: 0.92,
          });
        } else if (proj.incendiary) {
          this.spawnFireParticle(proj.x, proj.y, proj.z, pScale);
          this.spawnSpark({
            x: proj.x,
            y: proj.y,
            z: proj.z,
            vx: (Math.random() - 0.5) * 4,
            vy: 1.5,
            vz: (Math.random() - 0.5) * 4,
            size: 0.48 * pScale,
            endSize: 0.06 * pScale,
            streak: proj.fromPlayer ? 1.3 : 1.8,
            life: 0.22,
            r: 1.0,
            g: 0.8,
            b: 0.22,
            drag: 0.9,
          });
        } else if (proj.heavy) {
          const palette = proj.fromPlayer ? visualConfig.windStanceFx[proj.stance] : null;
          this.spawnParticle({
            x: proj.x,
            y: proj.y,
            z: proj.z,
            vx: (Math.random() - 0.5) * 2,
            vy: 0.5,
            vz: (Math.random() - 0.5) * 2,
            size: 0.7 * pScale,
            endSize: 1.85 * pScale,
            life: 0.36,
            r: palette ? palette.r : 0.86,
            g: palette ? palette.g : 0.89,
            b: palette ? palette.b : 0.93,
            windCarry: 1.05,
            drag: 0.94,
          });
        } else if (proj.fromPlayer && (proj.kind === 'turret' || proj.kind === 'drone' || proj.kind === 'harpoon')) {
          const isHarpoon = proj.kind === 'harpoon';
          const palette = visualConfig.windStanceFx[proj.stance];
          this.spawnSpark({
            x: proj.x,
            y: proj.y,
            z: proj.z,
            vx: -proj.vx * 0.08,
            vy: -proj.vy * 0.08,
            vz: -proj.vz * 0.08,
            size: isHarpoon ? 0.42 : 0.3,
            endSize: 0.04,
            streak: isHarpoon ? 3.8 : 2.8,
            life: isHarpoon ? 0.16 : 0.12,
            r: palette.r,
            g: palette.g,
            b: palette.b,
            drag: 0.92,
          });
        }
      }

      if (proj.fromPlayer) {
        for (const e of this.enemies) {
          if (e.ambient || e.dyingTimer > 0 || proj.hitIds.has(e.id)) continue;
          const d = Math.hypot(proj.x - e.x, proj.y - e.y, proj.z - e.z);
          if (d <= e.radius + proj.radius + 1.2) {
            proj.hitIds.add(e.id);
            if (proj.aoeRadius > 0) {
              this.spawnExplosion(proj.x, proj.y, proj.z, proj.kind === 'mortar' ? 18 : 13, proj.kind === 'mortar');
              this.spawnShockwave(
                proj.x,
                proj.y,
                proj.z,
                1.4,
                proj.aoeRadius * 1.15,
                proj.kind === 'mortar' ? 0.42 : 0.32,
                proj.kind === 'mortar' ? 0xf97316 : 0xfbbf24,
              );
              for (const other of this.enemies) {
                if (other.ambient || other.dyingTimer > 0) continue;
                if (
                  Math.hypot(other.x - proj.x, other.y - proj.y, other.z - proj.z) <=
                  proj.aoeRadius + other.radius
                ) {
                  this.damageEnemy(other, proj.damage, proj.isCrit, proj.sourceWeapon);
                  if (proj.incendiary) other.burnTimer = Math.max(other.burnTimer, 3.2);
                }
              }
              if (proj.kind === 'mortar') {
                this.spawnFireCloud(proj.x, proj.y, proj.z, proj.aoeRadius * 0.82, true);
              }
              proj.active = false;
              break;
            } else {
              this.damageEnemy(e, proj.damage, proj.isCrit, proj.sourceWeapon);
              if (proj.knockbackForce > 0) {
                const spd = Math.max(1, Math.hypot(proj.vx, proj.vz));
                const kbScale = e.isBoss ? 0.25 : 1.0;
                e.vx += (proj.vx / spd) * proj.knockbackForce * kbScale;
                e.vz += (proj.vz / spd) * proj.knockbackForce * kbScale;
              }
              if (proj.incendiary) {
                e.burnTimer = Math.max(e.burnTimer, 3.0);
              }
              this.spawnSmokeBurst(proj.x, proj.y, proj.z, 3, 1.0, 0.78, 0.38);
              this.spawnSparkBurst(
                proj.x,
                proj.y,
                proj.z,
                proj.heavy ? 8 : 5,
                1.0,
                proj.isCrit ? 0.94 : 0.76,
                proj.isCrit ? 0.42 : 0.25,
                22,
                0.22,
                2.5,
              );
              if (proj.pierceLeft > 0) {
                proj.pierceLeft -= 1;
              } else {
                proj.active = false;
                break;
              }
            }
          }
        }
      } else {
        const d = Math.hypot(proj.x - this.player.x, proj.y - this.player.y, proj.z - this.player.z);
        if (d <= 4.8 + proj.radius) {
          proj.active = false;
          this.damagePlayer(proj.damage, true);
          if (proj.incendiary) {
            this.player.burnTimer = Math.max(this.player.burnTimer, 2.0);
          }
          this.spawnSmokeBurst(proj.x, proj.y, proj.z, 4, 1.0, 0.52, 0.28);
          this.spawnSparkBurst(proj.x, proj.y, proj.z, 7, 1.0, 0.48, 0.2, 20, 0.24, 2.2);
        }
      }
    }
  }

  private spawnFireCloud(x: number, y: number, z: number, radius: number, fromPlayer: boolean): void {
    if (this.fireClouds.length >= 10) {
      const oldest = this.fireClouds.shift()!;
      this.scene.remove(oldest.mesh);
      (oldest.mesh.material as THREE.Material).dispose();
    }
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      color: fromPlayer ? 0xffffff : 0xff6b52,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.models.propTemplates.fire_cloud.geometry, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(radius * 0.62);
    this.scene.add(mesh);

    this.fireClouds.push({
      x,
      y,
      z,
      radius,
      life: 4.5,
      maxLife: 4.5,
      fromPlayer,
      emberAccum: 0,
      mesh,
    });
  }

  private updateFireClouds3D(dt: number): void {
    const wx = Math.cos(this.wind.angle) * 14 * this.wind.strength;
    const wz = Math.sin(this.wind.angle) * 14 * this.wind.strength;

    for (let i = this.fireClouds.length - 1; i >= 0; i--) {
      const f = this.fireClouds[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        (f.mesh.material as THREE.Material).dispose();
        this.fireClouds.splice(i, 1);
        continue;
      }

      f.x += wx * dt;
      f.z += wz * dt;
      f.mesh.position.set(f.x, f.y, f.z);
      f.mesh.rotation.y += dt * 1.1;
      const pulse = 1 + Math.sin(this.worldTime * 8 + i) * 0.06;
      f.mesh.scale.setScalar(f.radius * 0.62 * pulse);
      const fade = Math.min(1, f.life / 1.1);
      (f.mesh.material as THREE.MeshBasicMaterial).opacity = 0.62 * fade;

      f.emberAccum += dt;
      if (f.emberAccum >= 0.1) {
        f.emberAccum = 0;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * f.radius * 0.7;
        this.spawnFireParticle(
          f.x + Math.cos(a) * r,
          f.y + (Math.random() - 0.5) * f.radius * 0.5,
          f.z + Math.sin(a) * r,
        );
      }

      if (f.fromPlayer) {
        for (const e of this.enemies) {
          if (e.ambient || e.dyingTimer > 0) continue;
          if (Math.hypot(e.x - f.x, e.y - f.y, e.z - f.z) <= f.radius + e.radius * 0.5) {
            e.burnTimer = Math.max(e.burnTimer, 2.2);
          }
        }
      } else {
        if (Math.hypot(this.player.x - f.x, this.player.y - f.y, this.player.z - f.z) <= f.radius + 3.5) {
          this.player.burnTimer = Math.max(this.player.burnTimer, 1.6);
        }
      }
    }
  }

  private updatePassThroughClouds(dt: number): void {
    const wx = Math.cos(this.wind.angle) * 7.2 * this.wind.strength;
    const wz = Math.sin(this.wind.angle) * 7.2 * this.wind.strength;
    const anchorX = this.player.x;
    const anchorZ = this.player.z;

    for (const c of this.clouds) {
      c.x = wrapCoordAround(c.x + wx * c.driftMul * dt, anchorX, CLOUD_WRAP_HALF);
      c.z = wrapCoordAround(c.z + wz * c.driftMul * dt, anchorZ, CLOUD_WRAP_HALF);
      c.y = c.baseY + Math.sin(this.worldTime * 0.65 + c.bobPhase) * (c.isLowerDeck ? 0.8 : 1.35);

      c.mesh.position.set(c.x, c.y, c.z);
      const breathe = 1 + Math.sin(this.worldTime * 0.45 + c.bobPhase) * 0.025;
      c.mesh.scale.set(c.scaleX * breathe, c.scaleY, c.scaleZ * breathe);

      const dxPlayer = c.x - anchorX;
      const dzPlayer = c.z - anchorZ;
      const edgeFade = computeEdgeFadeAlpha(dxPlayer, dzPlayer, CLOUD_WRAP_HALF - 85, CLOUD_WRAP_HALF - 8);

      const pnx = dxPlayer / (c.rx * 1.25);
      const pny = (c.y - this.player.y) / (c.ry * 1.4);
      const pnz = dzPlayer / (c.rz * 1.25);
      const pNorm = Math.sqrt(pnx * pnx + pny * pny + pnz * pnz);
      const shipFade = Math.min(1, Math.max(0.28, (pNorm - 0.55) / 0.85));

      const camDist = Math.hypot(
        c.x - this.camera.position.x,
        c.y - this.camera.position.y,
        c.z - this.camera.position.z,
      );
      const camFade = Math.min(1, Math.max(0.16, (camDist - Math.max(c.rx, c.rz) * 0.55) / 22));

      const finalOpacity = c.baseOpacity * edgeFade * shipFade * camFade;
      c.material.opacity = finalOpacity;
      c.mesh.visible = finalOpacity > 0.02;
    }
  }

  private isPointInCloud(x: number, y: number, z: number): boolean {
    for (const c of this.clouds) {
      if (c.isLowerDeck) continue;
      const nx = (x - c.x) / (c.rx * 1.05);
      const ny = (y - c.y) / (c.ry * 1.2);
      const nz = (z - c.z) / (c.rz * 1.05);
      if (nx * nx + ny * ny + nz * nz <= 1.0) return true;
    }
    return false;
  }

  private updateWindStreaks(dt: number): void {
    const warnMul = this.wind.isWarning ? 1.2 : 1.0;
    const halfSpan = 96;

    for (const s of this.windStreaks) {
      const localWind = computeWindAtAltitude(this.wind.angle, this.wind.strength, s.y);
      const spd = (42 + localWind.strength * 34) * warnMul;
      const vx = Math.cos(localWind.angle) * spd;
      const vz = Math.sin(localWind.angle) * spd;
      s.x = wrapCoordAround(s.x + vx * s.speedMul * dt, this.player.x, halfSpan);
      s.z = wrapCoordAround(s.z + vz * s.speedMul * dt, this.player.z, halfSpan);
    }

    if (this.phase === 'playing' && this.wind.isWarning) {
      const warnHalf = 82;
      for (const s of this.warnStreaks) {
        const nextLocal = computeWindAtAltitude(this.wind.nextAngle, this.wind.nextStrength, s.y);
        const nvx = Math.cos(nextLocal.angle) * 58;
        const nvz = Math.sin(nextLocal.angle) * 58;
        s.x = wrapCoordAround(s.x + nvx * s.speedMul * dt, this.player.x, warnHalf);
        s.z = wrapCoordAround(s.z + nvz * s.speedMul * dt, this.player.z, warnHalf);
      }
    }
  }

  private updateWeather3D(dt: number): void {
    if (this.weather === 'clear') return;

    const p = this.player;
    const halfXZ = 72;
    const halfY = 44;
    const windCos = Math.cos(this.wind.angle);
    const windSin = Math.sin(this.wind.angle);
    const wDef = WEATHER_MAP[this.weather];
    const windForce = this.wind.strength * wDef.windStrengthMul;

    if (this.weather === 'rain' || this.weather === 'storm') {
      const fallSpd = this.weather === 'storm' ? 98 : 76;
      const windCarry = (this.weather === 'storm' ? 38 : 24) * windForce;
      for (const d of this.weatherDrops) {
        d.x = wrapCoordAround(d.x + windCos * windCarry * d.speedMul * dt, p.x, halfXZ);
        d.z = wrapCoordAround(d.z + windSin * windCarry * d.speedMul * dt, p.z, halfXZ);
        d.y = wrapCoordAround(d.y - fallSpd * d.speedMul * dt, p.y + 4, halfY);
      }

      if (this.weather === 'storm' && this.phase === 'playing') {
        this.weatherLightningTimer -= dt;
        if (this.weatherLightningTimer <= 0) {
          this.weatherLightningTimer = 4.2 + Math.random() * 4.5;
          this.triggerStormLightning();
        }
      }
    } else if (this.weather === 'snow') {
      const fallSpd = 17;
      const windCarry = 16 * windForce;
      for (const d of this.weatherDrops) {
        const swayX = Math.sin(this.worldTime * 2.1 + d.phase) * 5.2;
        const swayZ = Math.cos(this.worldTime * 1.7 + d.phase) * 5.2;
        d.x = wrapCoordAround(d.x + (windCos * windCarry + swayX) * d.speedMul * dt, p.x, halfXZ);
        d.z = wrapCoordAround(d.z + (windSin * windCarry + swayZ) * d.speedMul * dt, p.z, halfXZ);
        d.y = wrapCoordAround(d.y - fallSpd * d.speedMul * dt, p.y + 4, halfY);
      }
    } else if (this.weather === 'fog') {
      const drift = 12 * windForce;
      for (const d of this.weatherDrops) {
        const bob = Math.sin(this.worldTime * 0.9 + d.phase) * 1.6;
        d.x = wrapCoordAround(d.x + windCos * drift * d.speedMul * dt, p.x, halfXZ);
        d.z = wrapCoordAround(d.z + windSin * drift * d.speedMul * dt, p.z, halfXZ);
        d.y = wrapCoordAround(d.y + bob * dt, p.y + 2, halfY * 0.85);
      }
    }
  }

  private triggerStormLightning(): void {
    const p = this.player;
    const ang = p.heading + (Math.random() - 0.5) * 1.45;
    const dist = 52 + Math.random() * 58;
    const bx = p.x + Math.cos(ang) * dist;
    const bz = p.z + Math.sin(ang) * dist;
    const topY = p.y + 74;
    const botY = Math.max(-18, p.y - 46);
    this.spawnJaggedLightning(bx, topY, bz, bx + (Math.random() - 0.5) * 16, botY, bz + (Math.random() - 0.5) * 16);
    this.lightingRig.spawnLightningLight(bx, p.y + 12, bz);
    this.weatherFlash = 1.0;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.16);
    this.sound.playThunder();
  }

  private spawnParticle(cfg: Omit<Particle3D, 'active' | 'maxLife'>): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = cfg.x;
    p.y = cfg.y;
    p.z = cfg.z;
    p.vx = cfg.vx;
    p.vy = cfg.vy;
    p.vz = cfg.vz;
    p.size = cfg.size;
    p.endSize = cfg.endSize;
    p.life = cfg.life;
    p.maxLife = cfg.life;
    p.r = cfg.r;
    p.g = cfg.g;
    p.b = cfg.b;
    p.windCarry = cfg.windCarry;
    p.drag = cfg.drag;
  }

  private spawnSmokeBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    r: number,
    g: number,
    b: number,
    scale = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (4 + Math.random() * 14) * (0.65 + scale * 0.35);
      this.spawnParticle({
        x,
        y,
        z,
        vx: Math.cos(a) * spd,
        vy: (Math.random() - 0.3) * 8 * (0.65 + scale * 0.35),
        vz: Math.sin(a) * spd,
        size: (1.0 + Math.random() * 0.6) * scale,
        endSize: (2.6 + Math.random() * 1.0) * scale,
        life: 0.4 + Math.random() * 0.3,
        r,
        g,
        b,
        windCarry: 1.0,
        drag: 0.9,
      });
    }
  }

  private spawnFireParticle(x: number, y: number, z: number, scale = 1): void {
    const hot = Math.random() < 0.5;
    this.spawnParticle({
      x,
      y,
      z,
      vx: (Math.random() - 0.5) * 6,
      vy: 4 + Math.random() * 5,
      vz: (Math.random() - 0.5) * 6,
      size: (1.0 + Math.random() * 0.6) * scale,
      endSize: (2.2 + Math.random() * 0.7) * scale,
      life: 0.36 + Math.random() * 0.22,
      r: 1.0,
      g: hot ? 0.74 : 0.38,
      b: hot ? 0.18 : 0.12,
      windCarry: 1.45,
      drag: 0.95,
    });
  }

  private spawnSpark(cfg: Omit<Spark3D, 'active' | 'maxLife'>): void {
    const sp = this.sparks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
    sp.active = true;
    sp.x = cfg.x;
    sp.y = cfg.y;
    sp.z = cfg.z;
    sp.vx = cfg.vx;
    sp.vy = cfg.vy;
    sp.vz = cfg.vz;
    sp.size = cfg.size;
    sp.endSize = cfg.endSize;
    sp.streak = cfg.streak;
    sp.life = cfg.life;
    sp.maxLife = cfg.life;
    sp.r = cfg.r;
    sp.g = cfg.g;
    sp.b = cfg.b;
    sp.drag = cfg.drag;
  }

  private spawnSparkBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    r: number,
    g: number,
    b: number,
    speed: number,
    life: number,
    streak = 2.2,
    scale = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.spawnSpark({
        x,
        y,
        z,
        vx: Math.cos(theta) * Math.cos(phi) * spd,
        vy: Math.sin(phi) * spd,
        vz: Math.sin(theta) * Math.cos(phi) * spd,
        size: (0.4 + Math.random() * 0.35) * scale,
        endSize: 0.04 * scale,
        streak,
        life: life * (0.7 + Math.random() * 0.55),
        r,
        g,
        b,
        drag: 0.88,
      });
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    z: number,
    startRadius: number,
    endRadius: number,
    life: number,
    colorHex: number,
  ): void {
    let slot = this.shockwaves.find((s) => !s.active);
    if (!slot) {
      slot = this.shockwaves[0];
      for (const s of this.shockwaves) {
        if (s.life < slot.life) slot = s;
      }
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.startRadius = startRadius;
    slot.endRadius = endRadius;
    slot.life = life;
    slot.maxLife = life;
    slot.tiltX = (Math.random() - 0.5) * 0.45;
    slot.tiltZ = (Math.random() - 0.5) * 0.45;
    const mat = slot.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 0.85;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(slot.tiltX, 0, slot.tiltZ);
    slot.mesh.scale.setScalar(startRadius);
    slot.mesh.visible = true;
  }

  private spawnExplosion(x: number, y: number, z: number, count: number, large: boolean): void {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const spd = (large ? 12 : 8) + Math.random() * (large ? 24 : 15);
      const isSmoke = i % 3 === 0;
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 2.5,
        y: y + (Math.random() - 0.5) * 2.5,
        z: z + (Math.random() - 0.5) * 2.5,
        vx: Math.cos(theta) * Math.cos(phi) * spd,
        vy: Math.sin(phi) * spd + (isSmoke ? 4 : 0),
        vz: Math.sin(theta) * Math.cos(phi) * spd,
        size: isSmoke ? 1.7 : 1.25,
        endSize: isSmoke ? 4.8 : 0.3,
        life: isSmoke ? 0.85 : 0.4 + Math.random() * 0.22,
        r: isSmoke ? 0.28 : 1.0,
        g: isSmoke ? 0.31 : 0.48 + Math.random() * 0.38,
        b: isSmoke ? 0.35 : 0.14,
        windCarry: isSmoke ? 1.45 : 0.35,
        drag: 0.9,
      });
    }

    this.spawnSparkBurst(
      x,
      y,
      z,
      large ? 18 : 10,
      1.0,
      0.72,
      0.2,
      large ? 36 : 24,
      large ? 0.45 : 0.3,
      3.0,
    );
    if (large) {
      this.spawnShockwave(x, y, z, 1.8, 16, 0.36, 0xfb923c);
    }
    this.lightingRig.spawnExplosionLight(x, y, z, large);
  }

  private updateParticles(dt: number): void {
    const wx = Math.cos(this.wind.angle) * 20 * this.wind.strength;
    const wz = Math.sin(this.wind.angle) * 20 * this.wind.strength;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const d = Math.pow(p.drag, dt * 60);
      p.vx = p.vx * d + wx * p.windCarry * dt;
      p.vy = p.vy * d;
      p.vz = p.vz * d + wz * p.windCarry * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }

    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = this.sparks[i];
      if (!sp.active) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
        continue;
      }
      const d = Math.pow(sp.drag, dt * 60);
      sp.vx *= d;
      sp.vy *= d;
      sp.vz *= d;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
    }

    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const t = 1 - sw.life / sw.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      const radius = sw.startRadius + (sw.endRadius - sw.startRadius) * eased;
      sw.mesh.scale.setScalar(radius);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.78);
    }
  }

  private updateCamera3D(dt: number): void {
    const p = this.player;
    const fwdX = Math.cos(p.heading);
    const fwdZ = Math.sin(p.heading);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    const turnLookAhead = Math.max(-9.5, Math.min(9.5, p.angularVel * 3.4));
    const speedRatio = Math.min(1, Math.hypot(p.vx, p.vz) / 56);
    const chaseDist = 28.5 + speedRatio * 4.5;

    _vecA.set(
      p.x - fwdX * chaseDist + rightX * (-p.bankRoll * 5.2),
      Math.max(4, p.y + 13.0 - p.pitch * 11.5),
      p.z - fwdZ * chaseDist + rightZ * (-p.bankRoll * 5.2),
    );
    _vecB.set(
      p.x + fwdX * 20 + rightX * turnLookAhead,
      p.y + 2.0 + p.pitch * 16,
      p.z + fwdZ * 20 + rightZ * turnLookAhead,
    );

    const kPos = 1 - Math.exp(-7.8 * dt);
    const kLook = 1 - Math.exp(-10.5 * dt);
    this.camPos.lerp(_vecA, kPos);
    this.camLook.lerp(_vecB, kLook);

    const targetFov =
      56 + speedRatio * 8 + (p.shiftBurstTimer > 0 ? 4.5 : 0) + (p.dashBurstTimer > 0 ? 6.0 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-5.5 * dt));
      this.camera.updateProjectionMatrix();
    }

    const shakeMag = this.shakeTrauma * this.shakeTrauma * 1.1;
    const sx = shakeMag > 0.01 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const sy = shakeMag > 0.01 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const sz = shakeMag > 0.01 ? (Math.random() * 2 - 1) * shakeMag : 0;

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z + sz);
    this.camera.lookAt(this.camLook);
  }

  private syncShipTransform(
    rig: ShipVisualRig,
    x: number,
    y: number,
    z: number,
    heading: number,
    pitch: number,
    bankRoll: number,
  ): void {
    rig.root.position.set(x, y, z);
    rig.root.rotation.set(bankRoll, -heading, pitch);
  }

  private syncShipMaterial(rig: ShipVisualRig, hitFlash: number): void {
    const baseMat = rig.kind.startsWith('player_')
      ? this.models.baseMaterial
      : this.enemyBiomeMaterial;
    const targetMat = hitFlash > 0 ? this.models.flashMaterial : baseMat;
    if (rig.bodyMesh.material !== targetMat) {
      rig.bodyMesh.material = targetMat;
    }
    if (rig.sailMesh) {
      const targetSail = hitFlash > 0 ? this.models.flashMaterial : this.models.sailMaterial;
      if (rig.sailMesh.material !== targetSail) {
        rig.sailMesh.material = targetSail;
      }
    }
  }

  private syncInstancedMeshes(): void {

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      const sz = Math.max(0.05, p.size + (p.endSize - p.size) * t);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(t * 1.5, t * 2.1, 0);
      _dummy.scale.setScalar(sz);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      _colorTmp.setRGB(p.r, p.g, p.b, THREE.SRGBColorSpace);
      this.particleMesh.setColorAt(i, _colorTmp);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = this.sparks[i];
      if (!sp.active) {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const t = 1 - sp.life / sp.maxLife;
      const sz = Math.max(0.04, sp.size + (sp.endSize - sp.size) * t);
      _dummy.position.set(sp.x, sp.y, sp.z);
      _vecA.set(sp.vx, sp.vy, sp.vz);
      if (_vecA.lengthSq() > 0.25) {
        _vecA.normalize();
        _quatTmp.setFromUnitVectors(_vecFwd, _vecA);
        _dummy.quaternion.copy(_quatTmp);
        _dummy.scale.set(sz * sp.streak, sz * 0.72, sz * 0.72);
      } else {
        _dummy.rotation.set(t * 2, t * 3, 0);
        _dummy.scale.setScalar(sz);
      }
      _dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, _dummy.matrix);
      const fade = Math.max(0.15, 1 - t * 0.85);
      _colorTmp.setRGB(sp.r * fade, sp.g * fade, sp.b * fade, THREE.SRGBColorSpace);
      this.sparkMesh.setColorAt(i, _colorTmp);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;

    const projCounts: Record<ProjMeshPoolKey, number> = {
      proj_cannon: 0,
      proj_turret: 0,
      proj_rocket: 0,
      proj_mortar: 0,
      proj_harpoon: 0,
      proj_mine: 0,
      proj_enemy: 0,
    };

    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const proj = this.projectiles[i];
      if (!proj.active) continue;

      let poolKey: ProjMeshPoolKey;
      if (!proj.fromPlayer) poolKey = 'proj_enemy';
      else if (proj.kind === 'rocket') poolKey = 'proj_rocket';
      else if (proj.kind === 'mortar') poolKey = 'proj_mortar';
      else if (proj.kind === 'harpoon') poolKey = 'proj_harpoon';
      else if (proj.kind === 'mine') poolKey = 'proj_mine';
      else if (proj.kind === 'turret' || proj.kind === 'drone') poolKey = 'proj_turret';
      else poolKey = 'proj_cannon';

      const mesh = this.projectileMeshes[poolKey];
      const idx = projCounts[poolKey];
      if (idx >= mesh.instanceMatrix.count) continue;

      _dummy.position.set(proj.x, proj.y, proj.z);
      if (poolKey === 'proj_rocket' || poolKey === 'proj_turret' || poolKey === 'proj_harpoon') {
        _vecA.set(proj.vx, proj.vy, proj.vz);
        if (_vecA.lengthSq() > 0.01) {
          _vecA.normalize();
          _quatTmp.setFromUnitVectors(_vecFwd, _vecA);
          _dummy.quaternion.copy(_quatTmp);
        } else {
          _dummy.rotation.set(0, 0, 0);
        }
        _dummy.scale.setScalar(
          poolKey === 'proj_rocket'
            ? proj.radius * 0.85
            : poolKey === 'proj_harpoon'
            ? proj.radius * 1.05
            : proj.radius * 0.95,
        );
      } else if (poolKey === 'proj_mine') {
        _dummy.rotation.set(0, this.worldTime * 1.4 + i, 0);
        _dummy.scale.setScalar(proj.radius * 0.55);
      } else {
        _dummy.rotation.set(this.worldTime * 3.5, this.worldTime * 4.5, 0);
        _dummy.scale.setScalar(proj.radius * 0.85);
      }
      _dummy.updateMatrix();
      mesh.setMatrixAt(idx, _dummy.matrix);
      projCounts[poolKey] = idx + 1;
    }

    (Object.keys(this.projectileMeshes) as ProjMeshPoolKey[]).forEach((k) => {
      const m = this.projectileMeshes[k];
      m.count = projCounts[k];
      m.instanceMatrix.needsUpdate = true;
    });

    const gemCounts = [0, 0, 0];
    for (let i = 0; i < MAX_XP_GEMS; i++) {
      const g = this.xpGems[i];
      if (!g.active) continue;
      const tier = g.tier;
      const mesh = this.xpGemMeshes[tier];
      const idx = gemCounts[tier];
      const bob = Math.sin(this.worldTime * 4.5 + i) * 0.55;
      const scale = tier === 2 ? 1.25 : tier === 1 ? 1.12 : 1.0;
      _dummy.position.set(g.x, g.y + bob, g.z);
      _dummy.rotation.set(0.15, this.worldTime * 3.6 + i, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(idx, _dummy.matrix);
      gemCounts[tier] = idx + 1;
    }
    for (let t = 0; t < 3; t++) {
      this.xpGemMeshes[t].count = gemCounts[t];
      this.xpGemMeshes[t].instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < MAX_LIGHTNING_SEGS; i++) {
      const s = this.lightningSegs[i];
      if (!s.active) {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.lightningMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      _vecA.set(s.x2 - s.x1, s.y2 - s.y1, s.z2 - s.z1);
      const len = Math.max(0.1, _vecA.length());
      _vecA.divideScalar(len);
      _quatTmp.setFromUnitVectors(_vecUp, _vecA);
      const fade = s.life / s.maxLife;
      _dummy.position.set((s.x1 + s.x2) * 0.5, (s.y1 + s.y2) * 0.5, (s.z1 + s.z2) * 0.5);
      _dummy.quaternion.copy(_quatTmp);
      _dummy.scale.set(0.6 + fade * 0.8, len, 0.6 + fade * 0.8);
      _dummy.updateMatrix();
      this.lightningMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.lightningMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_WIND_STREAKS; i++) {
      const s = this.windStreaks[i];
      const localWind = computeWindAtAltitude(this.wind.angle, this.wind.strength, s.y);
      const lenScale = 0.75 + localWind.strength * 0.5;
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(0, -localWind.angle, 0);
      _dummy.scale.set(s.len * lenScale, 1, 1);
      _dummy.updateMatrix();
      this.windStreakMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.windStreakMesh.instanceMatrix.needsUpdate = true;

    const showWarn = this.phase === 'playing' && this.wind.isWarning;
    this.warnStreakMesh.visible = showWarn;
    if (showWarn) {
      for (let i = 0; i < MAX_WARN_STREAKS; i++) {
        const s = this.warnStreaks[i];
        const nextLocal = computeWindAtAltitude(this.wind.nextAngle, this.wind.nextStrength, s.y);
        _dummy.position.set(s.x, s.y, s.z);
        _dummy.rotation.set(0, -nextLocal.angle, 0);
        _dummy.scale.set(s.len * 1.25, 1.5, 1.5);
        _dummy.updateMatrix();
        this.warnStreakMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.warnStreakMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.weather === 'clear') {
      this.weatherMesh.visible = false;
    } else {
      this.weatherMesh.visible = true;
      const wMat = this.weatherMesh.material as THREE.MeshBasicMaterial;
      if (this.weather === 'rain' || this.weather === 'storm') {
        const isStorm = this.weather === 'storm';
        wMat.color.setHex(isStorm ? 0xbcd8f5 : 0xd8ecff);
        wMat.opacity = isStorm ? 0.72 : 0.58;

        const wDef = WEATHER_MAP[this.weather];
        const windForce = this.wind.strength * wDef.windStrengthMul;
        const carry = (isStorm ? 38 : 24) * windForce;
        const fall = isStorm ? 98 : 76;
        _vecA.set(Math.cos(this.wind.angle) * carry, -fall, Math.sin(this.wind.angle) * carry).normalize();
        _quatTmp.setFromUnitVectors(_vecUp, _vecA);

        const activeCount = isStorm ? MAX_WEATHER_DROPS : Math.floor(MAX_WEATHER_DROPS * 0.74);
        this.weatherMesh.count = activeCount;
        for (let i = 0; i < activeCount; i++) {
          const d = this.weatherDrops[i];
          _dummy.position.set(d.x, d.y, d.z);
          _dummy.quaternion.copy(_quatTmp);
          _dummy.scale.set(0.11, (isStorm ? 4.8 : 3.6) * d.size, 0.11);
          _dummy.updateMatrix();
          this.weatherMesh.setMatrixAt(i, _dummy.matrix);
        }
      } else if (this.weather === 'snow') {
        wMat.color.setHex(0xf6fbff);
        wMat.opacity = 0.9;
        const activeCount = Math.floor(MAX_WEATHER_DROPS * 0.85);
        this.weatherMesh.count = activeCount;
        for (let i = 0; i < activeCount; i++) {
          const d = this.weatherDrops[i];
          _dummy.position.set(d.x, d.y, d.z);
          _dummy.rotation.set(
            this.worldTime * 1.4 + d.phase,
            this.worldTime * 1.9 + d.phase,
            this.worldTime * 0.9,
          );
          const sz = 0.44 * d.size;
          _dummy.scale.set(sz, sz, sz);
          _dummy.updateMatrix();
          this.weatherMesh.setMatrixAt(i, _dummy.matrix);
        }
      } else {

        wMat.color.setHex(0xe5eef6);
        wMat.opacity = 0.14;
        const activeCount = Math.floor(MAX_WEATHER_DROPS * 0.36);
        this.weatherMesh.count = activeCount;
        for (let i = 0; i < activeCount; i++) {
          const d = this.weatherDrops[i];
          _dummy.position.set(d.x, d.y, d.z);
          _dummy.rotation.set(0, -this.wind.angle, 0);
          _dummy.scale.set(7.4 * d.size, 0.42 * d.size, 2.1 * d.size);
          _dummy.updateMatrix();
          this.weatherMesh.setMatrixAt(i, _dummy.matrix);
        }
      }
      this.weatherMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private computeTargetMarkers(): TargetMarker[] {
    if (this.phase !== 'playing') return [];
    const markers: TargetMarker[] = [];

    const candidates = this.enemies
      .filter((e) => !e.ambient && e.dyingTimer <= 0)
      .sort((a, b) => {
        if (a.isFlagshipBoss !== b.isFlagshipBoss) return a.isFlagshipBoss ? -1 : 1;
        if (a.isBoss !== b.isBoss) return a.isBoss ? -1 : 1;
        if (a.isElite !== b.isElite) return a.isElite ? -1 : 1;
        const da = Math.hypot(a.x - this.player.x, a.z - this.player.z);
        const db = Math.hypot(b.x - this.player.x, b.z - this.player.z);
        return da - db;
      })
      .slice(0, 12);

    for (const e of candidates) {
      _vecProj.set(e.x, e.y + 3.2, e.z).project(this.camera);
      const behind = _vecProj.z > 1;
      let nx = _vecProj.x;
      let ny = _vecProj.y;
      if (behind) {
        nx = -nx;
        ny = -Math.abs(ny) - 0.6;
      }

      const offscreen = behind || Math.abs(nx) > 0.94 || Math.abs(ny) > 0.9;
      if (offscreen) {
        const mag = Math.max(0.001, Math.hypot(nx, ny));
        nx = (nx / mag) * 0.9;
        ny = (ny / mag) * 0.84;
      }

      const xPct = Math.max(4, Math.min(96, (nx * 0.5 + 0.5) * 100));
      const yPct = Math.max(8, Math.min(92, (-ny * 0.5 + 0.5) * 100));
      const dy = e.y - this.player.y;
      const altitudeDelta: TargetMarker['altitudeDelta'] =
        dy > 8 ? 'above' : dy < -8 ? 'below' : 'level';

      markers.push({
        id: e.id,
        xPct: Math.round(xPct * 2) / 2,
        yPct: Math.round(yPct * 2) / 2,
        offscreen,
        altitudeDelta,
        isBoss: e.isBoss,
        isElite: e.isElite,
        hpRatio: Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp))),
        locked: !offscreen && e.id === this.lockedEnemyId,
      });
    }
    return markers;
  }

  private computeMinimapSnapshot(): MinimapSnapshot {
    const p = this.player;
    const fwdX = Math.cos(p.heading);
    const fwdZ = Math.sin(p.heading);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const invRange = 1 / MINIMAP_RANGE;
    const blips: MinimapBlip[] = [];

    const toRadar = (
      wx: number,
      wy: number,
      wz: number,
      clampToRim: boolean,
    ): { x: number; z: number; dy: number; clamped: boolean } | null => {
      const dx = wx - p.x;
      const dz = wz - p.z;
      let rx = (dx * rightX + dz * rightZ) * invRange;
      let rz = (dx * fwdX + dz * fwdZ) * invRange;
      const distSq = rx * rx + rz * rz;
      let clamped = false;
      if (distSq > 1) {
        if (!clampToRim) return null;
        const dist = Math.sqrt(distSq);
        rx /= dist;
        rz /= dist;
        clamped = true;
      }
      const dy = Math.max(-1, Math.min(1, (wy - p.y) / 48));
      return {
        x: Math.round(rx * 100) / 100,
        z: Math.round(rz * 100) / 100,
        dy: Math.round(dy * 100) / 100,
        clamped,
      };
    };

    if (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'upgrading' || this.phase === 'chest') {

      for (const pk of this.worldPickups) {
        const pt = toRadar(pk.x, pk.y, pk.z, true);
        if (pt) {
          blips.push({
            x: pt.x,
            z: pt.z,
            dy: pt.dy,
            kind: pk.kind,
            clamped: pt.clamped,
          });
        }
      }

      const activeGems: Array<{ g: XpGem3D; d2: number }> = [];
      for (let i = 0; i < MAX_XP_GEMS; i++) {
        const g = this.xpGems[i];
        if (!g.active) continue;
        const dx = g.x - p.x;
        const dz = g.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= MINIMAP_RANGE * MINIMAP_RANGE) {
          activeGems.push({ g, d2 });
        }
      }
      activeGems.sort((a, b) => {
        if (b.g.tier !== a.g.tier) return b.g.tier - a.g.tier;
        return a.d2 - b.d2;
      });
      const gemCap = Math.min(36, activeGems.length);
      for (let i = 0; i < gemCap; i++) {
        const g = activeGems[i].g;
        const pt = toRadar(g.x, g.y, g.z, false);
        if (pt) {
          blips.push({
            x: pt.x,
            z: pt.z,
            dy: pt.dy,
            kind: 'xp',
            tier: g.tier,
          });
        }
      }

      let stdEnemyCount = 0;
      for (const e of this.enemies) {
        if (e.ambient || e.dyingTimer > 0) continue;
        if (e.isBoss || e.isElite) {
          const pt = toRadar(e.x, e.y, e.z, true);
          if (pt) {
            blips.push({
              x: pt.x,
              z: pt.z,
              dy: pt.dy,
              kind: e.isBoss ? 'boss' : 'rare',
              clamped: pt.clamped,
            });
          }
        } else if (stdEnemyCount < 24) {
          const pt = toRadar(e.x, e.y, e.z, false);
          if (pt) {
            blips.push({
              x: pt.x,
              z: pt.z,
              dy: pt.dy,
              kind: 'enemy',
            });
            stdEnemyCount++;
          }
        }
      }
    }

    const localWind = this.getPlayerLocalWind();
    return {
      range: MINIMAP_RANGE,
      playerHeading: p.heading,
      windRelAngle: normalizeAngle(localWind.angle - p.heading),
      blips,
    };
  }

  private emitHudSnapshot(force: boolean): void {
    if (!force && this.phase === 'title') return;

    const p = this.player;
    const localWind = this.getPlayerLocalWind();
    const nextLocalWind = computeWindAtAltitude(this.wind.nextAngle, this.wind.nextStrength, p.y);
    const adjacentStrata = computeAdjacentStrataAngles(this.wind.angle, localWind.stratum);
    const align = computeWindAlignment(p.heading, localWind.angle, localWind.strength, p.build);
    const activeBosses: BossHudEntry[] = this.enemies
      .filter((e) => !e.ambient && e.dyingTimer <= 0 && e.isBoss)
      .sort((a, b) => {
        if (a.isFlagshipBoss !== b.isFlagshipBoss) return a.isFlagshipBoss ? -1 : 1;
        return a.id - b.id;
      })
      .map((b) => {
        const phaseDef = b.isFlagshipBoss ? getFinalBossPhaseForHp(b.hp, b.maxHp) : null;
        return {
          id: b.id,
          name: b.bossName ?? FLAGSHIP_BOSS_DEF.name,
          title: b.bossTitle ?? FLAGSHIP_BOSS_DEF.title,
          hp: Math.max(0, Math.round(b.hp)),
          maxHp: b.maxHp,
          isFlagship: b.isFlagshipBoss,
          phase: phaseDef?.phase,
          maxPhases: b.isFlagshipBoss ? FINAL_BOSS_PHASES.length : undefined,
          phaseLabel: phaseDef?.label,
          phaseThresholds: b.isFlagshipBoss
            ? FINAL_BOSS_PHASES.slice(1).map((ph) => ph.thresholdHpRatio)
            : undefined,
        };
      });
    const primaryBoss = activeBosses[0] ?? null;
    const activeCount = this.enemies.filter((e) => !e.ambient && e.dyingTimer <= 0).length;
    const waveTimeLeft = this.waveConfig.isBossWave
      ? 0
      : Math.max(0, Math.ceil(this.waveConfig.durationSeconds - this.waveElapsed));

    const speedKnots = Math.round(Math.hypot(p.vx, p.vy, p.vz) * 0.72);
    const altitudeMeters = Math.round(p.y);
    const altitudeRatio = Math.round(computeAltitudeRatio(p.y) * 50) / 50;
    const dashReadyRatio = Math.round((1 - Math.min(1, p.dashCooldown / DASH_COOLDOWN_SEC)) * 25) / 25;

    const equippedWeapons: EquippedWeaponHud[] = p.build.weaponOrder.map((id) => {
      const def = WEAPON_MAP[id];
      const evolved = p.build.evolvedWeapons[id];
      const maxCd = Math.max(0.01, p.weaponCooldownMax[id]);
      const cd = p.weaponCooldowns[id];
      const ratio = id === 'blade_orbitals' ? 1 : Math.round((1 - Math.min(1, cd / maxCd)) * 20) / 20;
      return {
        id,
        name: evolved ? def.evolvedName : def.name,
        shortName: evolved ? def.evolvedShortName : def.shortName,
        level: p.build.weapons[id],
        maxLevel: def.maxLevel,
        evolved,
        cooldownRatio: ratio,
        accentColor: evolved ? '#facc15' : def.accentColor,
      };
    });

    const equippedPassives: EquippedPassiveHud[] = p.build.passiveOrder.map((id) => {
      const def = PASSIVE_MAP[id];
      return {
        id,
        name: def.name,
        shortName: def.shortName,
        level: p.build.passives[id],
        maxLevel: def.maxLevel,
        category: def.category,
        accentColor: def.accentColor,
      };
    });

    const markers = this.computeTargetMarkers();
    const minimap = this.computeMinimapSnapshot();
    const weaponSig = equippedWeapons
      .map((w) => `${w.id}:${w.level}:${w.evolved ? 1 : 0}:${w.cooldownRatio}`)
      .join(',');
    const markerSig = markers
      .map((m) => `${m.id}:${Math.round(m.xPct)},${Math.round(m.yPct)},${m.locked ? 1 : 0}`)
      .join(';');
    const minimapSig = `${Math.round(p.heading * 14)}:${Math.round(p.x / 3)},${Math.round(p.y / 3)},${Math.round(p.z / 3)}:${minimap.blips.length}`;
    const bossSig = activeBosses.map((b) => `${b.id}:${b.hp}`).join(',');

    const wDef = WEATHER_MAP[this.weather];
    const activeMap = MAP_MAP[this.selectedMap] ?? MAP_MAP[DEFAULT_MAP_ID];

    const key = [
      this.phase,
      this.selectedShip,
      this.selectedMap,
      this.difficulty,
      this.meta.gold,
      this.meta.unlockedMaps.join(','),
      Math.round(p.hp),
      Math.round(p.maxHp),
      p.level,
      Math.round(p.xp),
      this.goldThisRun,
      this.rerollsLeft,
      dashReadyRatio,
      this.waveConfig.waveNumber,
      waveTimeLeft,
      activeCount,
      Math.round(this.score),
      this.kills,
      this.killStreak,
      Math.ceil(this.wind.timer),
      Math.round(localWind.angle * 16),
      this.wind.isWarning ? 1 : 0,
      align.relation,
      localWind.stratum,
      speedKnots,
      altitudeMeters,
      this.weather,
      this.weatherNoticeText ?? '',
      minimapSig,
      weaponSig,
      bossSig,
      this.playerInCloud ? 1 : 0,
      p.burnTimer > 0 ? 1 : 0,
      this.waveBannerText ?? '',
      this.shiftNoticeText ?? '',
      markerSig,
    ].join('|');

    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.onHudUpdate({
      phase: this.phase,
      selectedShip: this.selectedShip,
      selectedMap: this.selectedMap,
      mapName: activeMap.name,
      mapSubtitle: activeMap.subtitle,
      difficulty: this.difficulty,
      meta: this.meta,
      hp: Math.round(p.hp),
      maxHp: Math.round(p.maxHp),
      level: p.level,
      xp: Math.round(p.xp),
      xpToNext: p.xpToNext,
      goldThisRun: this.goldThisRun,
      rerollsLeft: this.rerollsLeft,
      dashReadyRatio,
      wave: this.waveConfig.waveNumber,
      totalWaves: TOTAL_CAMPAIGN_WAVES,
      waveTitle: this.waveConfig.title,
      waveTimeLeft,
      enemiesActive: activeCount,
      score: Math.round(this.score),
      bestScore: Math.round(this.meta.bestScore),
      kills: this.kills,
      killStreak: this.killStreak,
      muted: this.sound.isMuted(),
      windAngle: localWind.angle,
      windNextAngle: nextLocalWind.angle,
      windStrength: localWind.strength,
      windTimer: this.wind.timer,
      windCycleDuration: this.wind.cycleDuration,
      windIsWarning: this.wind.isWarning,
      windShiftFlash: this.wind.shiftFlash,
      windRelation: align.relation,
      windStratum: localWind.stratum,
      windUpperAngle: adjacentStrata.upperAngle,
      windLowerAngle: adjacentStrata.lowerAngle,
      speedKnots,
      altitudeMeters,
      altitudeRatio,
      weather: this.weather,
      weatherLabel: wDef.label,
      weatherEffect: wDef.effectHint,
      weatherNotice: this.weatherNoticeText,
      minimap,
      equippedWeapons,
      equippedPassives,
      bossName: primaryBoss ? primaryBoss.name : null,
      bossHp: primaryBoss ? primaryBoss.hp : 0,
      bossMaxHp: primaryBoss ? primaryBoss.maxHp : 1,
      activeBosses,
      inCloud: this.playerInCloud,
      isBurning: p.burnTimer > 0,
      shiftBurstActive: p.shiftBurstTimer > 0,
      levelUpChoices: this.levelUpChoices,
      selectedUpgradeIndex: this.selectedUpgradeIndex,
      pendingLevelUps: p.pendingLevelUps,
      chestReward: this.chestReward,
      runSummary: this.runSummary,
      waveBanner: this.waveBannerText,
      shiftNotice: this.shiftNoticeText,
      markers,
    });
  }
}
