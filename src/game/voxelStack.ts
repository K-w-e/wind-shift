import * as THREE from 'three';
import {
  getPropSpriteAtlas,
  getSpriteAtlas,
  getWeaponSpriteAtlas,
  type PropSpriteKind,
  type SpriteKind,
  type SpriteStack,
} from './sprites';
import type { PlayerBuildState, ShipId, WeaponId } from './types';

export interface VoxelModelTemplate {
  geometry: THREE.BufferGeometry;
  width: number;
  height: number;
  depth: number;
  voxelSize: number;
}

export type CloudVariant = 'small' | 'wide' | 'cumulus' | 'anvil';

export interface VoxelCloudTemplate {
  variant: CloudVariant;
  geometry: THREE.BufferGeometry;
  halfX: number;
  halfY: number;
  halfZ: number;
}

interface FaceDef {
  dir: [number, number, number];
  uAxis: [number, number, number];
  vAxis: [number, number, number];
  corners: Array<{
    pos: [number, number, number];
    su: -1 | 1;
    sv: -1 | 1;
  }>;
  shade: number;
  tint: [number, number, number];
}

const FACE_DEFS: FaceDef[] = [

  {
    dir: [0, 1, 0],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    corners: [
      { pos: [0, 1, 1], su: -1, sv: 1 },
      { pos: [1, 1, 1], su: 1, sv: 1 },
      { pos: [1, 1, 0], su: 1, sv: -1 },
      { pos: [0, 1, 0], su: -1, sv: -1 },
    ],
    shade: 1.09,
    tint: [1.03, 1.01, 0.97],
  },

  {
    dir: [0, -1, 0],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    corners: [
      { pos: [0, 0, 0], su: -1, sv: -1 },
      { pos: [1, 0, 0], su: 1, sv: -1 },
      { pos: [1, 0, 1], su: 1, sv: 1 },
      { pos: [0, 0, 1], su: -1, sv: 1 },
    ],
    shade: 0.62,
    tint: [0.89, 0.95, 1.07],
  },

  {
    dir: [1, 0, 0],
    uAxis: [0, 1, 0],
    vAxis: [0, 0, 1],
    corners: [
      { pos: [1, 0, 1], su: -1, sv: 1 },
      { pos: [1, 0, 0], su: -1, sv: -1 },
      { pos: [1, 1, 0], su: 1, sv: -1 },
      { pos: [1, 1, 1], su: 1, sv: 1 },
    ],
    shade: 0.98,
    tint: [1.02, 1.0, 0.97],
  },

  {
    dir: [-1, 0, 0],
    uAxis: [0, 1, 0],
    vAxis: [0, 0, 1],
    corners: [
      { pos: [0, 0, 0], su: -1, sv: -1 },
      { pos: [0, 0, 1], su: -1, sv: 1 },
      { pos: [0, 1, 1], su: 1, sv: 1 },
      { pos: [0, 1, 0], su: 1, sv: -1 },
    ],
    shade: 0.78,
    tint: [0.93, 0.97, 1.04],
  },

  {
    dir: [0, 0, 1],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
    corners: [
      { pos: [0, 0, 1], su: -1, sv: -1 },
      { pos: [1, 0, 1], su: 1, sv: -1 },
      { pos: [1, 1, 1], su: 1, sv: 1 },
      { pos: [0, 1, 1], su: -1, sv: 1 },
    ],
    shade: 0.91,
    tint: [1.0, 1.0, 1.01],
  },

  {
    dir: [0, 0, -1],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
    corners: [
      { pos: [1, 0, 0], su: 1, sv: -1 },
      { pos: [0, 0, 0], su: -1, sv: -1 },
      { pos: [0, 1, 0], su: -1, sv: 1 },
      { pos: [1, 1, 0], su: 1, sv: 1 },
    ],
    shade: 0.84,
    tint: [0.95, 0.98, 1.04],
  },
];

const _color = new THREE.Color();

interface SliceGrid {
  sx: number;
  sy: number;
  sz: number;
  sliceData: Uint8ClampedArray[];
}

function extractSliceGrid(stack: SpriteStack): SliceGrid {
  const sx = stack.width;
  const sz = stack.height;
  const sy = stack.slices.length;
  const sliceData: Uint8ClampedArray[] = [];
  for (let y = 0; y < sy; y++) {
    const ctx = stack.slices[y].getContext('2d')!;
    sliceData.push(ctx.getImageData(0, 0, sx, sz).data);
  }
  return { sx, sy, sz, sliceData };
}

function buildVoxelGeometryFromGrid(
  grid: SliceGrid,
  voxelSize: number,
  sliceHeightMul: number,
  opts?: {
    minSlice?: number;
    maxSlice?: number;
    alphaThreshold?: number;
    aoStrength?: number;
    pivotYRatio?: number;
    sliceBandStrength?: number;
  },
): VoxelModelTemplate {
  const { sx, sy, sz, sliceData } = grid;
  const minY = Math.max(0, opts?.minSlice ?? 0);
  const maxY = Math.min(sy - 1, opts?.maxSlice ?? sy - 1);
  const alphaThresh = opts?.alphaThreshold ?? 115;
  const aoStrength = opts?.aoStrength ?? 0.145;
  const pivotYRatio = opts?.pivotYRatio ?? 0.42;
  const bandStrength = opts?.sliceBandStrength ?? 0.045;

  const isOpaqueInRange = (x: number, y: number, z: number): boolean => {
    if (x < 0 || x >= sx || y < minY || y > maxY || z < 0 || z >= sz) return false;
    return sliceData[y][(z * sx + x) * 4 + 3] >= alphaThresh;
  };

  const isOpaqueFull = (x: number, y: number, z: number): boolean => {
    if (x < 0 || x >= sx || y < 0 || y >= sy || z < 0 || z >= sz) return false;
    return sliceData[y][(z * sx + x) * 4 + 3] >= alphaThresh;
  };

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const halfX = sx * 0.5;
  const halfY = sy * pivotYRatio;
  const halfZ = sz * 0.5;
  const vH = voxelSize * sliceHeightMul;

  let vertCount = 0;

  for (let y = minY; y <= maxY; y++) {
    const data = sliceData[y];
    const sliceBand = y % 2 === 0 ? 1.0 : 1.0 - bandStrength;

    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        const idx = (z * sx + x) * 4;
        if (data[idx + 3] < alphaThresh) continue;

        const r = data[idx] / 255;
        const g = data[idx + 1] / 255;
        const b = data[idx + 2] / 255;

        for (let f = 0; f < FACE_DEFS.length; f++) {
          const face = FACE_DEFS[f];
          const nx = x + face.dir[0];
          const ny = y + face.dir[1];
          const nz = z + face.dir[2];
          if (isOpaqueInRange(nx, ny, nz)) continue;

          const cornerAo: [number, number, number, number] = [1, 1, 1, 1];
          for (let c = 0; c < 4; c++) {
            const corner = face.corners[c];
            const s1 = isOpaqueFull(
              nx + face.uAxis[0] * corner.su,
              ny + face.uAxis[1] * corner.su,
              nz + face.uAxis[2] * corner.su,
            )
              ? 1
              : 0;
            const s2 = isOpaqueFull(
              nx + face.vAxis[0] * corner.sv,
              ny + face.vAxis[1] * corner.sv,
              nz + face.vAxis[2] * corner.sv,
            )
              ? 1
              : 0;
            const diag =
              s1 && s2
                ? 1
                : isOpaqueFull(
                    nx + face.uAxis[0] * corner.su + face.vAxis[0] * corner.sv,
                    ny + face.uAxis[1] * corner.su + face.vAxis[1] * corner.sv,
                    nz + face.uAxis[2] * corner.su + face.vAxis[2] * corner.sv,
                  )
                ? 1
                : 0;

            const occ = s1 && s2 ? 3 : s1 + s2 + diag;
            const ao = 1.0 - occ * aoStrength;
            cornerAo[c] = ao;

            const shade = face.shade * sliceBand * ao;
            _color.setRGB(
              Math.min(1, r * shade * face.tint[0]),
              Math.min(1, g * shade * face.tint[1]),
              Math.min(1, b * shade * face.tint[2]),
              THREE.SRGBColorSpace,
            );

            positions.push(
              (x + corner.pos[0] - halfX) * voxelSize,
              (y + corner.pos[1] - halfY) * vH,
              (z + corner.pos[2] - halfZ) * voxelSize,
            );
            normals.push(face.dir[0], face.dir[1], face.dir[2]);
            colors.push(_color.r, _color.g, _color.b);
          }

          if (cornerAo[0] + cornerAo[2] < cornerAo[1] + cornerAo[3]) {
            indices.push(
              vertCount + 1,
              vertCount + 2,
              vertCount + 3,
              vertCount + 1,
              vertCount + 3,
              vertCount,
            );
          } else {
            indices.push(
              vertCount,
              vertCount + 1,
              vertCount + 2,
              vertCount,
              vertCount + 2,
              vertCount + 3,
            );
          }
          vertCount += 4;
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  return {
    geometry,
    width: sx * voxelSize,
    height: sy * vH,
    depth: sz * voxelSize,
    voxelSize,
  };
}

interface CloudLobe {
  ox: number;
  oz: number;
  rx: number;
  rz: number;
  yStart: number;
  yEnd: number;
}

function buildStackedCloudTemplate(
  variant: CloudVariant,
  sx: number,
  sz: number,
  sy: number,
  voxelSize: number,
  lobes: CloudLobe[],
): VoxelCloudTemplate {
  const sliceData: Uint8ClampedArray[] = [];
  const cx = sx * 0.5;
  const cz = sz * 0.5;

  for (let y = 0; y < sy; y++) {
    const buf = new Uint8ClampedArray(sx * sz * 4);
    const heightRatio = y / Math.max(1, sy - 1);

    let baseR: number;
    let baseG: number;
    let baseB: number;
    if (heightRatio > 0.68) {
      const t = (heightRatio - 0.68) / 0.32;
      baseR = Math.round(244 + t * 11);
      baseG = Math.round(246 + t * 8);
      baseB = Math.round(248 - t * 4);
    } else if (heightRatio > 0.28) {
      const t = (heightRatio - 0.28) / 0.4;
      baseR = Math.round(218 + t * 26);
      baseG = Math.round(229 + t * 17);
      baseB = Math.round(242 + t * 6);
    } else {
      const t = heightRatio / 0.28;
      baseR = Math.round(166 + t * 52);
      baseG = Math.round(188 + t * 41);
      baseB = Math.round(214 + t * 28);
    }

    for (let z = 0; z < sz; z++) {
      for (let x = 0; x < sx; x++) {
        let inside = false;
        let maxCore = 0;

        for (let l = 0; l < lobes.length; l++) {
          const lobe = lobes[l];
          if (y < lobe.yStart || y > lobe.yEnd) continue;
          const lySpan = Math.max(1, lobe.yEnd - lobe.yStart);
          const lyNorm = (y - lobe.yStart) / lySpan;
          const profile =
            lyNorm < 0.22
              ? 0.78 + (lyNorm / 0.22) * 0.22
              : Math.sqrt(Math.max(0, 1 - Math.pow((lyNorm - 0.22) / 0.78, 1.85)));

          if (profile <= 0.08) continue;
          const dx = (x + 0.5 - (cx + lobe.ox)) / (lobe.rx * profile);
          const dz = (z + 0.5 - (cz + lobe.oz)) / (lobe.rz * profile);
          const d2 = dx * dx + dz * dz;
          if (d2 <= 1.0) {
            inside = true;
            maxCore = Math.max(maxCore, 1 - d2);
          }
        }

        if (inside) {
          const idx = (z * sx + x) * 4;
          const ridgeBoost = x > cx * 0.9 ? 4 : -3;
          const coreBoost = Math.round(maxCore * 6);
          buf[idx] = Math.min(255, Math.max(0, baseR + ridgeBoost + coreBoost));
          buf[idx + 1] = Math.min(255, Math.max(0, baseG + ridgeBoost + coreBoost));
          buf[idx + 2] = Math.min(255, Math.max(0, baseB + Math.round(coreBoost * 0.5)));
          buf[idx + 3] = 255;
        }
      }
    }
    sliceData.push(buf);
  }

  const tpl = buildVoxelGeometryFromGrid(
    { sx, sy, sz, sliceData },
    voxelSize,
    0.88,
    {
      alphaThreshold: 128,
      aoStrength: 0.085,
      pivotYRatio: 0.46,
      sliceBandStrength: 0.032,
    },
  );

  return {
    variant,
    geometry: tpl.geometry,
    halfX: tpl.width * 0.45,
    halfY: tpl.height * 0.48,
    halfZ: tpl.depth * 0.45,
  };
}

function enhanceVoxelShipMaterial(mat: THREE.MeshStandardMaterial): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      vec3 vNorm = normalize(vNormal);
      vec3 vView = normalize(vViewPosition);
      float fresnelRim = pow(1.0 - clamp(dot(vNorm, vView), 0.0, 1.0), 2.6);
      vec3 warmRim = vec3(1.0, 0.92, 0.76) * (fresnelRim * 0.22);
      gl_FragColor.rgb += warmRim;
      #include <dithering_fragment>
      `,
    );
  };
  mat.customProgramCacheKey = () => 'windshift-voxel-ship-rim-v1';
}

export interface VoxelModelLibrary {
  templates: Record<SpriteKind, VoxelModelTemplate>;
  weaponTemplates: Record<WeaponId, VoxelModelTemplate>;
  propTemplates: Record<PropSpriteKind, VoxelModelTemplate>;
  playerSailTemplates: Record<ShipId, VoxelModelTemplate>;
  cloudTemplates: Record<CloudVariant, VoxelCloudTemplate>;
  baseMaterial: THREE.MeshStandardMaterial;
  propMaterial: THREE.MeshStandardMaterial;
  propBasicMaterial: THREE.MeshBasicMaterial;
  sailMaterial: THREE.MeshStandardMaterial;
  flashMaterial: THREE.MeshBasicMaterial;
  eliteRingGeo: THREE.RingGeometry;
  eliteRingMat: THREE.MeshBasicMaterial;
  brassPropGeo: THREE.BufferGeometry;
  ironPropGeo: THREE.BufferGeometry;
  brassMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  flagSegGeo: THREE.BoxGeometry;
  flagCrimsonMat: THREE.MeshStandardMaterial;
  flagGoldMat: THREE.MeshStandardMaterial;
  rudderGeo: THREE.BoxGeometry;
  glowUnitGeo: THREE.BoxGeometry;
  dispose: () => void;
}

function createCrossPropellerGeometry(bladeSpan: number, thickness: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  const addBox = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => {
    const box = new THREE.BoxGeometry(sx, sy, sz);
    box.translate(cx, cy, cz);
    const pos = box.getAttribute('position');
    const norm = box.getAttribute('normal');
    const idx = box.getIndex()!;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
    }
    for (let i = 0; i < idx.count; i++) {
      indices.push(idx.getX(i) + vOffset);
    }
    vOffset += pos.count;
    box.dispose();
  };

  addBox(0, 0, 0, thickness * 1.4, thickness * 1.4, thickness * 1.4);
  addBox(0, 0, 0, thickness * 0.7, bladeSpan, thickness * 0.9);
  addBox(0, 0, 0, thickness * 0.7, thickness * 0.9, bladeSpan);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

export function shipIdToSpriteKind(shipId: ShipId): SpriteKind {
  if (shipId === 'interceptor') return 'player_interceptor';
  if (shipId === 'galleon') return 'player_galleon';
  if (shipId === 'sky_lancer') return 'player_lancer';
  if (shipId === 'tempest_dreadnought') return 'player_dreadnought';
  return 'player_frigate';
}

export function createVoxelModelLibrary(): VoxelModelLibrary {
  const atlas = getSpriteAtlas();
  const weaponAtlas = getWeaponSpriteAtlas();
  const propAtlas = getPropSpriteAtlas();

  const frigateGrid = extractSliceGrid(atlas.player_frigate);
  const interceptorGrid = extractSliceGrid(atlas.player_interceptor);
  const galleonGrid = extractSliceGrid(atlas.player_galleon);
  const lancerGrid = extractSliceGrid(atlas.player_lancer);
  const dreadnoughtGrid = extractSliceGrid(atlas.player_dreadnought);

  const frigateHull = buildVoxelGeometryFromGrid(frigateGrid, 0.24, 1.05, {
    minSlice: 0,
    maxSlice: 9,
  });
  const frigateSails = buildVoxelGeometryFromGrid(frigateGrid, 0.24, 1.05, {
    minSlice: 10,
    maxSlice: 16,
  });

  const interceptorHull = buildVoxelGeometryFromGrid(interceptorGrid, 0.23, 1.05, {
    minSlice: 0,
    maxSlice: 9,
  });
  const interceptorSails = buildVoxelGeometryFromGrid(interceptorGrid, 0.23, 1.05, {
    minSlice: 10,
    maxSlice: 13,
  });

  const galleonHull = buildVoxelGeometryFromGrid(galleonGrid, 0.24, 1.06, {
    minSlice: 0,
    maxSlice: 11,
  });
  const galleonSails = buildVoxelGeometryFromGrid(galleonGrid, 0.24, 1.06, {
    minSlice: 12,
    maxSlice: 18,
  });

  const lancerHull = buildVoxelGeometryFromGrid(lancerGrid, 0.23, 1.05, {
    minSlice: 0,
    maxSlice: 10,
  });
  const lancerSails = buildVoxelGeometryFromGrid(lancerGrid, 0.23, 1.05, {
    minSlice: 11,
    maxSlice: 14,
  });

  const dreadnoughtHull = buildVoxelGeometryFromGrid(dreadnoughtGrid, 0.25, 1.08, {
    minSlice: 0,
    maxSlice: 13,
  });
  const dreadnoughtSails = buildVoxelGeometryFromGrid(dreadnoughtGrid, 0.25, 1.08, {
    minSlice: 14,
    maxSlice: 19,
  });

  const templates: Record<SpriteKind, VoxelModelTemplate> = {
    player_frigate: frigateHull,
    player_interceptor: interceptorHull,
    player_galleon: galleonHull,
    player_lancer: lancerHull,
    player_dreadnought: dreadnoughtHull,
    wasp: buildVoxelGeometryFromGrid(extractSliceGrid(atlas.wasp), 0.2, 1.0),
    biplane: buildVoxelGeometryFromGrid(extractSliceGrid(atlas.biplane), 0.22, 1.0),
    kamikaze: buildVoxelGeometryFromGrid(extractSliceGrid(atlas.kamikaze), 0.23, 1.05),
    gunboat: buildVoxelGeometryFromGrid(extractSliceGrid(atlas.gunboat), 0.27, 1.05),
    dirigible: buildVoxelGeometryFromGrid(extractSliceGrid(atlas.dirigible), 0.34, 1.12),
    boss: buildVoxelGeometryFromGrid(extractSliceGrid(atlas.boss), 0.42, 1.1),
  };

  const playerSailTemplates: Record<ShipId, VoxelModelTemplate> = {
    frigate: frigateSails,
    interceptor: interceptorSails,
    galleon: galleonSails,
    sky_lancer: lancerSails,
    tempest_dreadnought: dreadnoughtSails,
  };

  const weaponTemplates: Record<WeaponId, VoxelModelTemplate> = {
    broadside_cannons: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.broadside_cannons), 0.145, 1.05, {
      pivotYRatio: 0.2,
    }),
    sky_turret: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.sky_turret), 0.165, 1.05, {
      pivotYRatio: 0.12,
    }),
    blade_orbitals: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.blade_orbitals), 0.22, 1.0, {
      pivotYRatio: 0.5,
    }),
    homing_rockets: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.homing_rockets), 0.16, 1.05, {
      pivotYRatio: 0.2,
    }),
    tesla_spire: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.tesla_spire), 0.18, 1.12, {
      pivotYRatio: 0.08,
    }),
    flak_mortar: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.flak_mortar), 0.175, 1.08, {
      pivotYRatio: 0.1,
    }),
    wind_boomerang: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.wind_boomerang), 0.23, 1.0, {
      pivotYRatio: 0.5,
    }),
    escort_drone: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.escort_drone), 0.21, 1.05, {
      pivotYRatio: 0.45,
    }),
    gale_harpoon: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.gale_harpoon), 0.19, 1.05, {
      pivotYRatio: 0.45,
    }),
    sky_mines: buildVoxelGeometryFromGrid(extractSliceGrid(weaponAtlas.sky_mines), 0.18, 1.05, {
      pivotYRatio: 0.4,
    }),
  };

  const propTemplates: Record<PropSpriteKind, VoxelModelTemplate> = {
    proj_cannon: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.proj_cannon), 0.17, 1.0, {
      pivotYRatio: 0.5,
      aoStrength: 0.08,
    }),
    proj_turret: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.proj_turret), 0.17, 1.0, {
      pivotYRatio: 0.5,
      aoStrength: 0.05,
    }),
    proj_rocket: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.proj_rocket), 0.21, 1.0, {
      pivotYRatio: 0.5,
      aoStrength: 0.09,
    }),
    proj_mortar: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.proj_mortar), 0.21, 1.05, {
      pivotYRatio: 0.5,
      aoStrength: 0.1,
    }),
    proj_harpoon: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.proj_harpoon), 0.2, 1.0, {
      pivotYRatio: 0.5,
      aoStrength: 0.06,
    }),
    proj_mine: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.proj_mine), 0.24, 1.08, {
      pivotYRatio: 0.5,
      aoStrength: 0.1,
    }),
    proj_enemy: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.proj_enemy), 0.2, 1.0, {
      pivotYRatio: 0.5,
      aoStrength: 0.06,
    }),
    xp_cyan: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.xp_cyan), 0.18, 1.1, {
      pivotYRatio: 0.5,
      aoStrength: 0.08,
    }),
    xp_emerald: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.xp_emerald), 0.2, 1.12, {
      pivotYRatio: 0.5,
      aoStrength: 0.08,
    }),
    xp_gold: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.xp_gold), 0.22, 1.15, {
      pivotYRatio: 0.5,
      aoStrength: 0.08,
    }),
    pickup_chest: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.pickup_chest), 0.26, 1.08, {
      pivotYRatio: 0.45,
    }),
    pickup_xp_crate: buildVoxelGeometryFromGrid(
      extractSliceGrid(propAtlas.pickup_xp_crate),
      0.26,
      1.08,
      {
        pivotYRatio: 0.45,
      },
    ),
    pickup_heal: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.pickup_heal), 0.24, 1.05, {
      pivotYRatio: 0.5,
    }),
    pickup_magnet: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.pickup_magnet), 0.25, 1.08, {
      pivotYRatio: 0.5,
    }),
    fire_cloud: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.fire_cloud), 0.14, 1.0, {
      pivotYRatio: 0.45,
      aoStrength: 0.06,
    }),
    sky_island: buildVoxelGeometryFromGrid(extractSliceGrid(propAtlas.sky_island), 1.35, 1.05, {
      pivotYRatio: 0.55,
      aoStrength: 0.13,
    }),
  };

  const cloudTemplates: Record<CloudVariant, VoxelCloudTemplate> = {
    small: buildStackedCloudTemplate('small', 18, 14, 8, 1.75, [
      { ox: 0, oz: 0, rx: 6.5, rz: 5.2, yStart: 0, yEnd: 6 },
      { ox: -4.2, oz: 1.2, rx: 4.5, rz: 4.0, yStart: 0, yEnd: 4 },
      { ox: 4.5, oz: -1.0, rx: 4.2, rz: 3.8, yStart: 1, yEnd: 5 },
      { ox: 0.8, oz: -0.5, rx: 3.8, rz: 3.4, yStart: 3, yEnd: 7 },
    ]),
    wide: buildStackedCloudTemplate('wide', 28, 16, 8, 1.85, [
      { ox: -7.5, oz: 0.6, rx: 5.8, rz: 4.8, yStart: 0, yEnd: 5 },
      { ox: -1.2, oz: -0.8, rx: 7.4, rz: 5.6, yStart: 0, yEnd: 6 },
      { ox: 6.5, oz: 1.0, rx: 6.2, rz: 4.9, yStart: 0, yEnd: 5 },
      { ox: 1.8, oz: -0.4, rx: 4.6, rz: 3.9, yStart: 3, yEnd: 7 },
    ]),
    cumulus: buildStackedCloudTemplate('cumulus', 24, 20, 11, 1.9, [
      { ox: 0, oz: 0, rx: 8.6, rz: 7.2, yStart: 0, yEnd: 6 },
      { ox: -5.2, oz: -2.4, rx: 5.5, rz: 5.0, yStart: 0, yEnd: 7 },
      { ox: 5.0, oz: 2.2, rx: 5.6, rz: 5.1, yStart: 0, yEnd: 6 },
      { ox: -1.0, oz: 0.6, rx: 5.6, rz: 5.0, yStart: 3, yEnd: 10 },
      { ox: 3.2, oz: -1.8, rx: 4.2, rz: 3.8, yStart: 4, yEnd: 9 },
    ]),
    anvil: buildStackedCloudTemplate('anvil', 30, 22, 10, 2.0, [
      { ox: -6.5, oz: 0, rx: 7.5, rz: 6.4, yStart: 0, yEnd: 5 },
      { ox: 5.5, oz: 1.5, rx: 7.8, rz: 6.6, yStart: 0, yEnd: 6 },
      { ox: -0.5, oz: -1.0, rx: 9.0, rz: 7.4, yStart: 1, yEnd: 8 },
      { ox: 2.2, oz: -2.0, rx: 6.2, rz: 5.2, yStart: 4, yEnd: 9 },
      { ox: -4.2, oz: 2.8, rx: 5.0, rz: 4.5, yStart: 2, yEnd: 7 },
    ]),
  };

  const baseMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.18,
  });
  enhanceVoxelShipMaterial(baseMaterial);

  const propMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.55,
    metalness: 0.22,
  });

  const propBasicMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
  });

  const sailMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  enhanceVoxelShipMaterial(sailMaterial);

  const flashMaterial = new THREE.MeshBasicMaterial({
    color: 0xfff8e6,
  });

  const eliteRingGeo = new THREE.RingGeometry(0.95, 1.22, 24);
  eliteRingGeo.rotateX(-Math.PI / 2);
  const eliteRingMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const brassPropGeo = createCrossPropellerGeometry(2.1, 0.24);
  const ironPropGeo = createCrossPropellerGeometry(2.4, 0.28);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe9be5b,
    roughness: 0.3,
    metalness: 0.72,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x9aa8b8,
    roughness: 0.42,
    metalness: 0.65,
  });

  const flagSegGeo = new THREE.BoxGeometry(0.65, 0.42, 0.14);
  const flagCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0xe63b2e,
    roughness: 0.82,
    metalness: 0.05,
  });
  const flagGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c254,
    roughness: 0.55,
    metalness: 0.35,
  });

  const rudderGeo = new THREE.BoxGeometry(1.8, 1.5, 0.28);
  const glowUnitGeo = new THREE.BoxGeometry(1, 1, 1);

  return {
    templates,
    weaponTemplates,
    propTemplates,
    playerSailTemplates,
    cloudTemplates,
    baseMaterial,
    propMaterial,
    propBasicMaterial,
    sailMaterial,
    flashMaterial,
    eliteRingGeo,
    eliteRingMat,
    brassPropGeo,
    ironPropGeo,
    brassMat,
    ironMat,
    flagSegGeo,
    flagCrimsonMat,
    flagGoldMat,
    rudderGeo,
    glowUnitGeo,
    dispose: () => {
      Object.values(templates).forEach((t) => t.geometry.dispose());
      Object.values(weaponTemplates).forEach((t) => t.geometry.dispose());
      Object.values(propTemplates).forEach((t) => t.geometry.dispose());
      Object.values(playerSailTemplates).forEach((t) => t.geometry.dispose());
      Object.values(cloudTemplates).forEach((c) => c.geometry.dispose());
      baseMaterial.dispose();
      propMaterial.dispose();
      propBasicMaterial.dispose();
      sailMaterial.dispose();
      flashMaterial.dispose();
      eliteRingGeo.dispose();
      eliteRingMat.dispose();
      brassPropGeo.dispose();
      ironPropGeo.dispose();
      brassMat.dispose();
      ironMat.dispose();
      flagSegGeo.dispose();
      flagCrimsonMat.dispose();
      flagGoldMat.dispose();
      rudderGeo.dispose();
      glowUnitGeo.dispose();
    },
  };
}

export interface AnimatedFlag {
  pivot: THREE.Group;
  segments: THREE.Mesh[];
  phaseOffset: number;
}

export interface GlowAccent {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  baseColor: THREE.Color;
  hotColor: THREE.Color;
  pulseSpeed: number;
  phaseOffset: number;
  kind: 'lantern' | 'furnace' | 'beacon' | 'bombBay';
}

export interface ShipVisualRig {
  kind: SpriteKind;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bodyMesh: THREE.Mesh;
  sailMesh?: THREE.Mesh;
  eliteRing?: THREE.Mesh;
  outerBossRing?: THREE.Mesh;
  propellers: Array<{ mesh: THREE.Mesh; dir: number; baseSpeed: number }>;
  flags: AnimatedFlag[];
  rudder?: THREE.Mesh;
  glows: GlowAccent[];
  animSeed: number;
  setAuraColor?: (auraHex: string, coreHex: string) => void;
  disposeInstance: () => void;
}

function createAnimatedFlag(
  lib: VoxelModelLibrary,
  x: number,
  y: number,
  z: number,
  scale: number,
  phaseOffset: number,
): AnimatedFlag {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);

  const segments: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const mat = i === 2 ? lib.flagGoldMat : lib.flagCrimsonMat;
    const seg = new THREE.Mesh(lib.flagSegGeo, mat);
    seg.scale.set(scale * (1 - i * 0.14), scale * (1 - i * 0.16), scale);
    seg.position.set(-i * 0.58 * scale, 0, 0);
    pivot.add(seg);
    segments.push(seg);
  }

  return { pivot, segments, phaseOffset };
}

function addGlowAccent(
  parent: THREE.Group,
  lib: VoxelModelLibrary,
  pos: [number, number, number],
  scale: [number, number, number],
  baseHex: number,
  hotHex: number,
  pulseSpeed: number,
  kind: GlowAccent['kind'],
  phaseOffset = 0,
): GlowAccent {
  const material = new THREE.MeshBasicMaterial({ color: baseHex });
  const mesh = new THREE.Mesh(lib.glowUnitGeo, material);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  parent.add(mesh);
  return {
    mesh,
    material,
    baseColor: new THREE.Color(baseHex),
    hotColor: new THREE.Color(hotHex),
    pulseSpeed,
    phaseOffset,
    kind,
  };
}

export function instantiateVoxelShip(
  lib: VoxelModelLibrary,
  kind: SpriteKind,
  castShadow: boolean,
  isBossAura = false,
  scaleMul = 1.0,
  isColossalFinalBoss = false,
  auraHex?: string,
  customBodyMaterial?: THREE.Material,
  biomeAccentHex?: string,
): ShipVisualRig {
  const root = new THREE.Group();
  root.rotation.order = 'YZX';

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const tpl = lib.templates[kind];
  const bodyMesh = new THREE.Mesh(tpl.geometry, customBodyMaterial ?? lib.baseMaterial);
  bodyMesh.castShadow = castShadow;
  bodyMesh.receiveShadow = false;
  bodyGroup.add(bodyMesh);

  let sailMesh: THREE.Mesh | undefined;
  let eliteRing: THREE.Mesh | undefined;
  let outerBossRing: THREE.Mesh | undefined;
  const extraDisposableMats: THREE.Material[] = [];
  const propellers: ShipVisualRig['propellers'] = [];
  const flags: AnimatedFlag[] = [];
  let rudder: THREE.Mesh | undefined;
  const glows: GlowAccent[] = [];
  const animSeed = Math.random() * Math.PI * 2;
  let customRingMat: THREE.MeshBasicMaterial | undefined;
  let customOuterRingMat: THREE.MeshBasicMaterial | undefined;
  let coreGlowAccent: GlowAccent | undefined;

  if (kind === 'player_frigate') {
    sailMesh = new THREE.Mesh(lib.playerSailTemplates.frigate.geometry, lib.sailMaterial);
    sailMesh.castShadow = castShadow;
    bodyGroup.add(sailMesh);

    const aftFlag = createAnimatedFlag(lib, -1.0, 2.75, 0, 1.0, 0);
    const foreFlag = createAnimatedFlag(lib, 1.4, 2.75, 0, 0.85, 1.3);
    bodyGroup.add(aftFlag.pivot, foreFlag.pivot);
    flags.push(aftFlag, foreFlag);

    for (const side of [-1, 1]) {
      const prop = new THREE.Mesh(lib.brassPropGeo, lib.brassMat);
      prop.scale.setScalar(0.75);
      prop.position.set(-4.35, -0.15, side * 1.15);
      bodyGroup.add(prop);
      propellers.push({ mesh: prop, dir: side, baseSpeed: 16 });
    }

    glows.push(
      addGlowAccent(bodyGroup, lib, [-3.95, 0.52, 0], [0.42, 0.46, 0.86], 0xffbe55, 0xfff3b8, 4.2, 'lantern', 0),
      addGlowAccent(bodyGroup, lib, [4.65, 0.15, 0], [0.3, 0.3, 0.3], 0xffd274, 0xfff8d6, 3.0, 'lantern', 1.4),
    );
  } else if (kind === 'player_interceptor') {
    sailMesh = new THREE.Mesh(lib.playerSailTemplates.interceptor.geometry, lib.sailMaterial);
    sailMesh.castShadow = castShadow;
    bodyGroup.add(sailMesh);

    const tailFlag = createAnimatedFlag(lib, -3.1, 2.0, 0, 0.85, 0.5);
    bodyGroup.add(tailFlag.pivot);
    flags.push(tailFlag);

    const noseProp = new THREE.Mesh(lib.brassPropGeo, lib.brassMat);
    noseProp.scale.setScalar(0.92);
    noseProp.position.set(4.1, 0.1, 0);
    bodyGroup.add(noseProp);
    propellers.push({ mesh: noseProp, dir: 1, baseSpeed: 34 });

    for (const side of [-1, 1]) {
      const wingProp = new THREE.Mesh(lib.brassPropGeo, lib.brassMat);
      wingProp.scale.setScalar(0.62);
      wingProp.position.set(-0.2, 0.35, side * 3.15);
      bodyGroup.add(wingProp);
      propellers.push({ mesh: wingProp, dir: side, baseSpeed: 28 });
    }

    glows.push(
      addGlowAccent(bodyGroup, lib, [-3.7, 0.15, -0.7], [0.55, 0.35, 0.35], 0x0ea5e9, 0x7dd3fc, 12, 'furnace', 0),
      addGlowAccent(bodyGroup, lib, [-3.7, 0.15, 0.7], [0.55, 0.35, 0.35], 0x0ea5e9, 0x7dd3fc, 12, 'furnace', 1.2),
    );
  } else if (kind === 'player_galleon') {
    sailMesh = new THREE.Mesh(lib.playerSailTemplates.galleon.geometry, lib.sailMaterial);
    sailMesh.castShadow = castShadow;
    bodyGroup.add(sailMesh);

    const aftFlag = createAnimatedFlag(lib, -1.8, 3.35, 0, 1.15, 0);
    const foreFlag = createAnimatedFlag(lib, 1.8, 3.15, 0, 1.0, 1.4);
    bodyGroup.add(aftFlag.pivot, foreFlag.pivot);
    flags.push(aftFlag, foreFlag);

    for (const side of [-1, 1]) {
      const prop = new THREE.Mesh(lib.ironPropGeo, lib.brassMat);
      prop.scale.setScalar(0.88);
      prop.position.set(-4.85, -0.1, side * 1.45);
      bodyGroup.add(prop);
      propellers.push({ mesh: prop, dir: side, baseSpeed: 15 });
    }

    glows.push(
      addGlowAccent(bodyGroup, lib, [-4.3, 1.15, 0], [0.5, 0.56, 1.45], 0xffbe55, 0xfff3b8, 3.8, 'lantern', 0),
      addGlowAccent(bodyGroup, lib, [4.95, 0.35, 0], [0.38, 0.38, 0.38], 0xffd274, 0xfff8d6, 2.8, 'lantern', 1.1),
    );
  } else if (kind === 'player_lancer') {
    sailMesh = new THREE.Mesh(lib.playerSailTemplates.sky_lancer.geometry, lib.sailMaterial);
    sailMesh.castShadow = castShadow;
    bodyGroup.add(sailMesh);

    const tailFlag = createAnimatedFlag(lib, -2.5, 2.35, 0, 0.9, 0.4);
    bodyGroup.add(tailFlag.pivot);
    flags.push(tailFlag);

    for (const side of [-1, 1]) {
      const prop = new THREE.Mesh(lib.brassPropGeo, lib.brassMat);
      prop.scale.setScalar(0.74);
      prop.position.set(-4.35, 0.05, side * 1.25);
      bodyGroup.add(prop);
      propellers.push({ mesh: prop, dir: side, baseSpeed: 22 });
    }

    glows.push(
      addGlowAccent(bodyGroup, lib, [-4.1, 0.1, -0.9], [0.65, 0.38, 0.38], 0x06b6d4, 0x67e8f9, 13, 'furnace', 0),
      addGlowAccent(bodyGroup, lib, [-4.1, 0.1, 0.9], [0.65, 0.38, 0.38], 0x06b6d4, 0x67e8f9, 13, 'furnace', 1.2),
      addGlowAccent(bodyGroup, lib, [4.8, 0.1, 0], [0.5, 0.32, 0.32], 0x38bdf8, 0xe0f2fe, 8, 'beacon', 0.4),
    );
  } else if (kind === 'player_dreadnought') {
    sailMesh = new THREE.Mesh(lib.playerSailTemplates.tempest_dreadnought.geometry, lib.sailMaterial);
    sailMesh.castShadow = castShadow;
    bodyGroup.add(sailMesh);

    for (const side of [-1, 1]) {
      const banner = createAnimatedFlag(lib, -2.4, 3.6, side * 1.4, 1.2, side * 0.7);
      bodyGroup.add(banner.pivot);
      flags.push(banner);

      const prop = new THREE.Mesh(lib.ironPropGeo, lib.brassMat);
      prop.scale.setScalar(0.98);
      prop.position.set(-5.3, -0.1, side * 1.85);
      bodyGroup.add(prop);
      propellers.push({ mesh: prop, dir: side, baseSpeed: 16 });
    }

    glows.push(
      addGlowAccent(bodyGroup, lib, [-4.9, 1.25, 0], [0.6, 0.65, 1.8], 0xa855f7, 0xe9d5ff, 5.5, 'lantern', 0),
      addGlowAccent(bodyGroup, lib, [5.3, 0.35, 0], [0.55, 0.55, 0.55], 0x38bdf8, 0xfef08a, 7.2, 'beacon', 0.5),
    );
  } else if (kind === 'wasp') {
    const prop = new THREE.Mesh(lib.brassPropGeo, lib.brassMat);
    prop.scale.setScalar(0.68);
    prop.position.set(tpl.width * 0.44, 0, 0);
    bodyGroup.add(prop);
    propellers.push({ mesh: prop, dir: 1, baseSpeed: 48 });

    glows.push(
      addGlowAccent(bodyGroup, lib, [-1.5, 0.05, 0], [0.4, 0.25, 0.25], 0x34d399, 0xa7f3d0, 12, 'furnace', 0),
    );
  } else if (kind === 'kamikaze') {
    glows.push(
      addGlowAccent(bodyGroup, lib, [-3.0, 0, 0], [0.85, 0.65, 0.65], 0xff5a1f, 0xfff08a, 20, 'furnace', 0),
      addGlowAccent(bodyGroup, lib, [3.1, 0, 0], [0.55, 0.55, 0.55], 0xf97316, 0xfffbeb, 16, 'beacon', 0.8),
    );
  } else if (kind === 'biplane') {
    const prop = new THREE.Mesh(lib.brassPropGeo, lib.brassMat);
    prop.scale.setScalar(1.05);
    prop.position.set(tpl.width * 0.42, -0.08, 0);
    bodyGroup.add(prop);
    propellers.push({ mesh: prop, dir: 1, baseSpeed: 38 });

    glows.push(
      addGlowAccent(bodyGroup, lib, [1.55, 0.05, 0.65], [0.35, 0.2, 0.2], 0xff8c2b, 0xffe27a, 14, 'furnace', 0),
      addGlowAccent(bodyGroup, lib, [1.55, 0.05, -0.65], [0.35, 0.2, 0.2], 0xff8c2b, 0xffe27a, 14, 'furnace', 1.8),
    );
  } else if (kind === 'gunboat') {
    for (const side of [-1, 1]) {
      const prop = new THREE.Mesh(lib.ironPropGeo, lib.ironMat);
      prop.scale.setScalar(0.8);
      prop.position.set(-4.5, -0.3, side * 1.25);
      bodyGroup.add(prop);
      propellers.push({ mesh: prop, dir: side, baseSpeed: 18 });
    }

    glows.push(
      addGlowAccent(bodyGroup, lib, [-1.35, 2.65, -0.46], [0.48, 0.28, 0.38], 0xff4d1f, 0xffc14a, 7.5, 'furnace', 0),
      addGlowAccent(bodyGroup, lib, [-1.35, 2.65, 0.46], [0.48, 0.28, 0.38], 0xff4d1f, 0xffc14a, 7.5, 'furnace', 1.1),
      addGlowAccent(bodyGroup, lib, [0.95, 1.5, 0], [0.32, 0.34, 1.28], 0xffbe4a, 0xfff0aa, 3.2, 'lantern', 0.5),
    );

    const sternFlag = createAnimatedFlag(lib, -3.5, 2.1, 0, 0.85, 0.8);
    bodyGroup.add(sternFlag.pivot);
    flags.push(sternFlag);
  } else if (kind === 'dirigible') {
    for (const side of [-1, 1]) {
      const prop = new THREE.Mesh(lib.brassPropGeo, lib.brassMat);
      prop.scale.setScalar(1.0);
      prop.position.set(-1.5, -2.25, side * 1.9);
      bodyGroup.add(prop);
      propellers.push({ mesh: prop, dir: side, baseSpeed: 15 });
    }

    rudder = new THREE.Mesh(lib.rudderGeo, lib.flagGoldMat);
    rudder.position.set(-7.6, 1.15, 0);
    bodyGroup.add(rudder);

    glows.push(
      addGlowAccent(bodyGroup, lib, [0.6, -2.35, 0], [1.9, 0.48, 1.65], 0xffba49, 0xfff0b2, 3.5, 'lantern', 0),
      addGlowAccent(bodyGroup, lib, [0, -3.15, 0], [1.1, 0.35, 1.1], 0x7c2d12, 0xff6229, 9.0, 'bombBay', 0),
    );
  } else if (kind === 'boss') {
    for (const side of [-1, 1]) {
      const podProp = new THREE.Mesh(lib.ironPropGeo, lib.brassMat);
      podProp.scale.setScalar(1.35);
      podProp.position.set(-7.6, 0.25, side * 7.8);
      bodyGroup.add(podProp);
      propellers.push({ mesh: podProp, dir: side, baseSpeed: 17 });

      const sternProp = new THREE.Mesh(lib.ironPropGeo, lib.ironMat);
      sternProp.scale.setScalar(1.15);
      sternProp.position.set(-12.2, -1.2, side * 2.6);
      bodyGroup.add(sternProp);
      propellers.push({ mesh: sternProp, dir: -side, baseSpeed: 20 });
    }

    for (const side of [-1, 1]) {
      const banner = createAnimatedFlag(lib, -5.2, 6.2, side * 2.1, 1.45, side * 0.9);
      bodyGroup.add(banner.pivot);
      flags.push(banner);
    }

    glows.push(
      addGlowAccent(bodyGroup, lib, [-4.1, 6.45, -1.2], [1.15, 0.55, 0.9], 0xff4518, 0xffcc52, 8.5, 'furnace', 0),
      addGlowAccent(bodyGroup, lib, [-4.1, 6.45, 1.2], [1.15, 0.55, 0.9], 0xff4518, 0xffcc52, 8.5, 'furnace', 1.4),
      addGlowAccent(bodyGroup, lib, [2.0, 4.3, 0], [0.65, 0.72, 3.1], 0xffc852, 0xfff5c0, 3.6, 'lantern', 0.4),
      addGlowAccent(bodyGroup, lib, [9.2, 0.9, -4.8], [0.6, 0.6, 0.6], 0xff2b24, 0xffaa44, 6.5, 'beacon', 0),
      addGlowAccent(bodyGroup, lib, [9.2, 0.9, 4.8], [0.6, 0.6, 0.6], 0xff2b24, 0xffaa44, 6.5, 'beacon', Math.PI),
    );
  }

  if (biomeAccentHex && !kind.startsWith('player_')) {
    const accentNum = new THREE.Color(biomeAccentHex).getHex();
    glows.push(
      addGlowAccent(
        bodyGroup,
        lib,
        [-tpl.width * 0.36, 0.15, 0],
        [0.5, 0.4, Math.max(0.5, tpl.depth * 0.32)],
        accentNum,
        0xffffff,
        8.5,
        'furnace',
        animSeed,
      ),
    );
  }

  if (isColossalFinalBoss) {
    const outriggerTpl = lib.templates.gunboat;
    for (const side of [-1, 1]) {
      const wingHull = new THREE.Mesh(outriggerTpl.geometry, customBodyMaterial ?? lib.baseMaterial);
      wingHull.scale.setScalar(0.84);
      wingHull.position.set(-1.2, -0.5, side * 11.4);
      wingHull.castShadow = castShadow;
      bodyGroup.add(wingHull);

      const wingProp = new THREE.Mesh(lib.brassPropGeo, lib.brassMat);
      wingProp.scale.setScalar(1.45);
      wingProp.position.set(-8.2, -0.4, side * 11.4);
      bodyGroup.add(wingProp);
      propellers.push({ mesh: wingProp, dir: side, baseSpeed: 21 });

      const wingBanner = createAnimatedFlag(lib, -3.5, 4.2, side * 11.4, 1.55, side * 1.6);
      bodyGroup.add(wingBanner.pivot);
      flags.push(wingBanner);

      glows.push(
        addGlowAccent(bodyGroup, lib, [5.8, 0.2, side * 11.4], [1.1, 0.75, 1.1], 0xff4518, 0xfef08a, 9.5, 'furnace', side * 0.7),
      );
    }

    const spireMesh = new THREE.Mesh(lib.weaponTemplates.tesla_spire.geometry, lib.baseMaterial);
    spireMesh.scale.setScalar(3.4);
    spireMesh.position.set(-1.8, 7.6, 0);
    spireMesh.castShadow = castShadow;
    bodyGroup.add(spireMesh);

    const coreAccent = addGlowAccent(
      bodyGroup,
      lib,
      [-1.8, 11.2, 0],
      [2.1, 2.1, 2.1],
      0xff9933,
      0xfffbeb,
      7.2,
      'beacon',
      0,
    );
    coreGlowAccent = coreAccent;
    glows.push(coreAccent);
  }

  if (isBossAura) {
    const finalScale = scaleMul !== 1.0 ? scaleMul : kind === 'boss' ? 1.0 : 1.38;
    bodyGroup.scale.setScalar(finalScale);
    const ringMat = auraHex || isColossalFinalBoss
      ? new THREE.MeshBasicMaterial({
          color: new THREE.Color(auraHex ?? '#facc15'),
          transparent: true,
          opacity: isColossalFinalBoss ? 0.85 : 0.72,
          side: THREE.DoubleSide,
        })
      : lib.eliteRingMat;
    if (ringMat !== lib.eliteRingMat) {
      customRingMat = ringMat;
      extraDisposableMats.push(ringMat);
    }
    eliteRing = new THREE.Mesh(lib.eliteRingGeo, ringMat);
    const ringRadius = Math.max(tpl.width, tpl.depth) * (isColossalFinalBoss ? 0.92 : 0.72);
    eliteRing.scale.setScalar(ringRadius);
    eliteRing.position.set(0, -tpl.height * 0.35, 0);
    bodyGroup.add(eliteRing);

    if (isColossalFinalBoss) {
      customOuterRingMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(auraHex ?? '#facc15'),
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      });
      extraDisposableMats.push(customOuterRingMat);
      outerBossRing = new THREE.Mesh(lib.eliteRingGeo, customOuterRingMat);
      outerBossRing.scale.setScalar(ringRadius * 1.32);
      outerBossRing.position.set(0, -tpl.height * 0.25, 0);
      bodyGroup.add(outerBossRing);
    }

    glows.push(
      addGlowAccent(bodyGroup, lib, [0, tpl.height * 0.58, 0], [0.85, 0.85, 0.85], 0xf59e0b, 0xfef08a, 10, 'beacon', 0.3),
    );
  } else if (scaleMul !== 1.0) {
    bodyGroup.scale.setScalar(scaleMul);
  }

  const setAuraColor =
    customRingMat || customOuterRingMat || coreGlowAccent
      ? (nextAuraHex: string, nextCoreHex: string) => {
          if (customRingMat) customRingMat.color.set(nextAuraHex);
          if (customOuterRingMat) customOuterRingMat.color.set(nextAuraHex);
          if (coreGlowAccent) {
            coreGlowAccent.baseColor.set(nextCoreHex);
            coreGlowAccent.hotColor.set('#fffbeb');
          }
        }
      : undefined;

  return {
    kind,
    root,
    bodyGroup,
    bodyMesh,
    sailMesh,
    eliteRing,
    outerBossRing,
    propellers,
    flags,
    rudder,
    glows,
    animSeed,
    setAuraColor,
    disposeInstance: () => {
      for (const g of glows) {
        g.material.dispose();
      }
      for (const m of extraDisposableMats) {
        m.dispose();
      }
    },
  };
}

export interface ShipAnimParams {
  dt: number;
  time: number;
  speedNorm: number;
  windRelAngle: number;
  windStrength: number;
  tailwindDot: number;
  turnRate: number;
  hpRatio: number;
  telegraphing?: boolean;
  recoilOffset?: number;
}

export function animateShipRig(rig: ShipVisualRig, p: ShipAnimParams): void {
  const t = p.time + rig.animSeed;

  const bobAmp =
    rig.kind === 'dirigible' ? 0.42 : rig.kind === 'boss' ? 0.3 : rig.kind === 'biplane' ? 0.14 : 0.22;
  const bobFreq = rig.kind === 'dirigible' ? 1.45 : rig.kind === 'biplane' ? 4.2 : 2.3;
  rig.bodyGroup.position.y = Math.sin(t * bobFreq) * bobAmp;
  rig.bodyGroup.rotation.z = Math.cos(t * bobFreq * 0.7) * 0.025;

  const speedMul = 0.65 + p.speedNorm * 1.15;
  for (let i = 0; i < rig.propellers.length; i++) {
    const pr = rig.propellers[i];
    pr.mesh.rotation.x += p.dt * pr.baseSpeed * speedMul * pr.dir;
  }

  if (rig.sailMesh) {
    const billow =
      1.0 +
      Math.max(-0.06, p.tailwindDot * 0.14) * p.windStrength +
      Math.sin(t * (5.2 + p.windStrength * 2.5)) * 0.032;
    const widthBreathe = 1.0 + Math.cos(t * 4.4) * 0.024 + Math.max(0, p.tailwindDot) * 0.05;
    rig.sailMesh.scale.set(billow, 1.0 + Math.sin(t * 3.1) * 0.015, widthBreathe);
    const crossBias = Math.sin(p.windRelAngle) * 0.11;
    rig.sailMesh.rotation.y += (crossBias - rig.sailMesh.rotation.y) * Math.min(1, p.dt * 6);
  }

  if (rig.eliteRing) {
    rig.eliteRing.rotation.z += p.dt * 2.4;
  }
  if (rig.outerBossRing) {
    rig.outerBossRing.rotation.z -= p.dt * 1.45;
  }

  const flagWaveFreq = 9.5 + p.windStrength * 5.0 + p.speedNorm * 4.0;
  for (let i = 0; i < rig.flags.length; i++) {
    const f = rig.flags[i];
    const targetYaw = Math.sin(p.windRelAngle) * 0.55;
    f.pivot.rotation.y += (targetYaw - f.pivot.rotation.y) * Math.min(1, p.dt * 7);
    for (let s = 0; s < f.segments.length; s++) {
      const seg = f.segments[s];
      seg.position.z = Math.sin(t * flagWaveFreq - s * 1.15 + f.phaseOffset) * (0.09 + s * 0.085);
      seg.rotation.y = Math.cos(t * flagWaveFreq - s * 1.15 + f.phaseOffset) * 0.22;
    }
  }

  if (rig.rudder) {
    const targetRudder = Math.max(-0.45, Math.min(0.45, -p.turnRate * 0.38)) + Math.sin(t * 2.8) * 0.06;
    rig.rudder.rotation.y += (targetRudder - rig.rudder.rotation.y) * Math.min(1, p.dt * 8);
  }

  for (let i = 0; i < rig.glows.length; i++) {
    const g = rig.glows[i];
    let intensity = 0.5 + 0.5 * Math.sin(t * g.pulseSpeed + g.phaseOffset);
    if (g.kind === 'beacon' && p.hpRatio < 0.5) {
      intensity = 0.5 + 0.5 * Math.sin(t * g.pulseSpeed * 2.4 + g.phaseOffset);
    } else if (g.kind === 'bombBay') {
      intensity = p.telegraphing ? 0.65 + 0.35 * Math.sin(t * 22) : 0.08;
    }
    g.material.color.copy(g.baseColor).lerp(g.hotColor, intensity);
  }
}

export interface OrbitingWeaponPos {
  x: number;
  y: number;
  z: number;
  heading: number;
}

export interface PlayerArsenalVisualRig {
  syncFromBuild: (build: PlayerBuildState) => void;
  update: (
    dt: number,
    time: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerHeading: number,
    turretTargetYawLocal: number,
    build: PlayerBuildState,
  ) => void;
  triggerRecoil: (weaponId: WeaponId) => void;
  getBladeWorldPositions: () => OrbitingWeaponPos[];
  getDroneWorldPositions: () => OrbitingWeaponPos[];
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

export function createPlayerArsenalRig(
  lib: VoxelModelLibrary,
  bodyGroup: THREE.Group,
  scene: THREE.Scene,
): PlayerArsenalVisualRig {
  const deckGroup = new THREE.Group();
  bodyGroup.add(deckGroup);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const broadsideGroup = new THREE.Group();
  const portCannon = new THREE.Mesh(lib.weaponTemplates.broadside_cannons.geometry, lib.baseMaterial);
  portCannon.position.set(0.2, 0.65, -2.15);
  portCannon.rotation.y = Math.PI / 2;
  const starCannon = new THREE.Mesh(lib.weaponTemplates.broadside_cannons.geometry, lib.baseMaterial);
  starCannon.position.set(0.2, 0.65, 2.15);
  starCannon.rotation.y = -Math.PI / 2;
  broadsideGroup.add(portCannon, starCannon);
  deckGroup.add(broadsideGroup);

  const turretPivot = new THREE.Group();
  turretPivot.position.set(3.25, 0.72, 0);
  const turretMesh = new THREE.Mesh(lib.weaponTemplates.sky_turret.geometry, lib.baseMaterial);
  turretPivot.add(turretMesh);
  deckGroup.add(turretPivot);

  const rocketGroup = new THREE.Group();
  const rocketPort = new THREE.Mesh(lib.weaponTemplates.homing_rockets.geometry, lib.baseMaterial);
  rocketPort.position.set(-2.4, 1.05, -2.0);
  const rocketStar = new THREE.Mesh(lib.weaponTemplates.homing_rockets.geometry, lib.baseMaterial);
  rocketStar.position.set(-2.4, 1.05, 2.0);
  rocketGroup.add(rocketPort, rocketStar);
  deckGroup.add(rocketGroup);

  const teslaGroup = new THREE.Group();
  teslaGroup.position.set(-3.15, 1.25, 0);
  const teslaMesh = new THREE.Mesh(lib.weaponTemplates.tesla_spire.geometry, lib.baseMaterial);
  const teslaGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const teslaOrb = new THREE.Mesh(lib.glowUnitGeo, teslaGlowMat);
  teslaOrb.position.set(0, 2.15, 0);
  teslaOrb.scale.setScalar(0.52);
  teslaGroup.add(teslaMesh, teslaOrb);
  deckGroup.add(teslaGroup);

  const mortarGroup = new THREE.Group();
  mortarGroup.position.set(-1.35, 0.92, 0);
  const mortarMesh = new THREE.Mesh(lib.weaponTemplates.flak_mortar.geometry, lib.baseMaterial);
  mortarGroup.add(mortarMesh);
  deckGroup.add(mortarGroup);

  const boomerangRack = new THREE.Mesh(lib.weaponTemplates.wind_boomerang.geometry, lib.baseMaterial);
  boomerangRack.position.set(4.55, 0.72, 0);
  boomerangRack.scale.setScalar(0.68);
  deckGroup.add(boomerangRack);

  const harpoonMount = new THREE.Mesh(lib.weaponTemplates.gale_harpoon.geometry, lib.baseMaterial);
  harpoonMount.position.set(3.85, 0.68, 0);
  harpoonMount.scale.setScalar(0.82);
  deckGroup.add(harpoonMount);

  const mineRack = new THREE.Mesh(lib.weaponTemplates.sky_mines.geometry, lib.baseMaterial);
  mineRack.position.set(-3.35, 0.78, 0);
  mineRack.scale.setScalar(0.75);
  deckGroup.add(mineRack);

  const bladeMeshes: THREE.Mesh[] = [];
  const bladePositions: OrbitingWeaponPos[] = [];
  let bladeOrbitAngle = 0;

  const droneUnits: Array<{ group: THREE.Group; prop: THREE.Mesh }> = [];
  const dronePositions: OrbitingWeaponPos[] = [];
  let droneOrbitAngle = 0;

  const recoil: Record<WeaponId, number> = {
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

  const ensureBladeCount = (targetCount: number) => {
    while (bladeMeshes.length < targetCount) {
      const mesh = new THREE.Mesh(lib.weaponTemplates.blade_orbitals.geometry, lib.baseMaterial);
      worldGroup.add(mesh);
      bladeMeshes.push(mesh);
    }
    for (let i = 0; i < bladeMeshes.length; i++) {
      bladeMeshes[i].visible = i < targetCount;
    }
  };

  const ensureDroneCount = (targetCount: number) => {
    while (droneUnits.length < targetCount) {
      const g = new THREE.Group();
      g.rotation.order = 'YZX';
      const body = new THREE.Mesh(lib.weaponTemplates.escort_drone.geometry, lib.baseMaterial);
      const prop = new THREE.Mesh(lib.brassPropGeo, lib.brassMat);
      prop.scale.setScalar(0.62);
      prop.position.set(1.75, 0.05, 0);
      g.add(body, prop);
      worldGroup.add(g);
      droneUnits.push({ group: g, prop });
    }
    for (let i = 0; i < droneUnits.length; i++) {
      droneUnits[i].group.visible = i < targetCount;
    }
  };

  const syncFromBuild = (build: PlayerBuildState) => {
    const w = build.weapons;
    const ev = build.evolvedWeapons;
    broadsideGroup.visible = w.broadside_cannons > 0;
    turretPivot.visible = w.sky_turret > 0;
    rocketGroup.visible = w.homing_rockets > 0;
    teslaGroup.visible = w.tesla_spire > 0;
    mortarGroup.visible = w.flak_mortar > 0;
    boomerangRack.visible = w.wind_boomerang > 0;
    harpoonMount.visible = w.gale_harpoon > 0;
    mineRack.visible = w.sky_mines > 0;

    if (w.broadside_cannons > 0) {
      const s = 1 + (w.broadside_cannons - 1) * 0.08 + (ev.broadside_cannons ? 0.22 : 0);
      portCannon.scale.setScalar(s);
      starCannon.scale.setScalar(s);
    }
    if (w.sky_turret > 0) {
      turretMesh.scale.setScalar(1 + (w.sky_turret - 1) * 0.07 + (ev.sky_turret ? 0.24 : 0));
    }
    if (w.homing_rockets > 0) {
      const s = 1 + (w.homing_rockets - 1) * 0.08 + (ev.homing_rockets ? 0.22 : 0);
      rocketPort.scale.setScalar(s);
      rocketStar.scale.setScalar(s);
    }
    if (w.tesla_spire > 0) {
      teslaGroup.scale.setScalar(1 + (w.tesla_spire - 1) * 0.07 + (ev.tesla_spire ? 0.24 : 0));
    }
    if (w.flak_mortar > 0) {
      mortarMesh.scale.setScalar(1 + (w.flak_mortar - 1) * 0.07 + (ev.flak_mortar ? 0.24 : 0));
    }

    const bladeCount =
      w.blade_orbitals > 0
        ? Math.min(10, 1 + w.blade_orbitals + build.extraProjectiles + (ev.blade_orbitals ? 2 : 0))
        : 0;
    ensureBladeCount(bladeCount);

    const droneCount =
      w.escort_drone > 0
        ? Math.min(8, Math.ceil(w.escort_drone * 0.6) + build.extraProjectiles + (ev.escort_drone ? 2 : 0))
        : 0;
    ensureDroneCount(droneCount);
  };

  const update = (
    dt: number,
    time: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerHeading: number,
    turretTargetYawLocal: number,
    build: PlayerBuildState,
  ) => {
    const w = build.weapons;
    const ev = build.evolvedWeapons;
    for (const k of Object.keys(recoil) as WeaponId[]) {
      recoil[k] = Math.max(0, recoil[k] - dt * 5.2);
    }

    if (broadsideGroup.visible) {
      const kick = recoil.broadside_cannons * 0.45;
      portCannon.position.z = -2.15 + kick;
      starCannon.position.z = 2.15 - kick;
    }

    if (turretPivot.visible) {
      turretPivot.rotation.y += (turretTargetYawLocal - turretPivot.rotation.y) * Math.min(1, dt * 14);
      turretMesh.position.x = -recoil.sky_turret * 0.45;
    }

    if (rocketGroup.visible) {
      rocketPort.position.x = -2.4 - recoil.homing_rockets * 0.5;
      rocketStar.position.x = -2.4 - recoil.homing_rockets * 0.5;
    }

    if (teslaGroup.visible) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 12) + recoil.tesla_spire * 0.8;
      teslaOrb.scale.setScalar((ev.tesla_spire ? 0.62 : 0.46) + pulse * 0.24);
      teslaGlowMat.color.setHex(
        ev.tesla_spire
          ? recoil.tesla_spire > 0.2
            ? 0xfef08a
            : 0xfacc15
          : recoil.tesla_spire > 0.2
          ? 0xe0f2fe
          : 0x38bdf8,
      );
    }

    if (mortarGroup.visible) {
      mortarMesh.position.y = -recoil.flak_mortar * 0.35;
    }

    if (boomerangRack.visible) {
      boomerangRack.rotation.y += dt * (3.5 + recoil.wind_boomerang * 14);
    }
    if (harpoonMount.visible) {
      harpoonMount.position.x = 3.85 - recoil.gale_harpoon * 0.45;
    }
    if (mineRack.visible) {
      mineRack.rotation.y += dt * (1.8 + recoil.sky_mines * 8);
    }

    bladePositions.length = 0;
    const bladeCount =
      w.blade_orbitals > 0
        ? Math.min(10, 1 + w.blade_orbitals + build.extraProjectiles + (ev.blade_orbitals ? 2 : 0))
        : 0;
    if (bladeCount > 0) {
      const rotSpeed =
        (2.4 + w.blade_orbitals * 0.38) *
        (0.85 + build.attackSpeedMul * 0.15) *
        (ev.blade_orbitals ? 1.45 : 1.0);
      bladeOrbitAngle += dt * rotSpeed;
      const orbitR = (12.8 + w.blade_orbitals * 0.9) * build.areaMul * (ev.blade_orbitals ? 1.18 : 1.0);
      const bladeScale =
        (0.95 + w.blade_orbitals * 0.08) *
        Math.min(1.55, build.areaMul) *
        (ev.blade_orbitals ? 1.28 : 1.0);
      for (let i = 0; i < bladeCount; i++) {
        const mesh = bladeMeshes[i];
        if (!mesh) continue;
        const ang = bladeOrbitAngle + (i / bladeCount) * Math.PI * 2;
        const bx = playerX + Math.cos(ang) * orbitR;
        const by = playerY + Math.sin(ang * 2 + time * 1.8) * 1.4;
        const bz = playerZ + Math.sin(ang) * orbitR;
        mesh.position.set(bx, by, bz);
        mesh.rotation.set(0.18, -ang + time * (ev.blade_orbitals ? 16 : 11), 0);
        mesh.scale.setScalar(bladeScale);
        bladePositions.push({ x: bx, y: by, z: bz, heading: ang + Math.PI / 2 });
      }
    }

    dronePositions.length = 0;
    const droneCount =
      w.escort_drone > 0
        ? Math.min(8, Math.ceil(w.escort_drone * 0.6) + build.extraProjectiles + (ev.escort_drone ? 2 : 0))
        : 0;
    if (droneCount > 0) {
      droneOrbitAngle += dt * (1.25 + w.escort_drone * 0.12) * (ev.escort_drone ? 1.25 : 1.0);
      const formR = 11.5 * Math.min(1.35, build.areaMul);
      for (let i = 0; i < droneCount; i++) {
        const unit = droneUnits[i];
        if (!unit) continue;
        const ang = droneOrbitAngle + (i / droneCount) * Math.PI * 2;
        const dx = playerX + Math.cos(ang) * formR;
        const dy = playerY + 4.2 + Math.sin(time * 2.6 + i * 1.7) * 1.8;
        const dz = playerZ + Math.sin(ang) * formR;
        const heading = ang + Math.PI / 2;
        unit.group.position.set(dx, dy, dz);
        unit.group.scale.setScalar(ev.escort_drone ? 1.2 : 1.0);
        unit.group.rotation.set(0.32, -heading, Math.cos(time * 2.6 + i * 1.7) * 0.16);
        unit.prop.rotation.x += dt * 44;
        dronePositions.push({ x: dx, y: dy, z: dz, heading: playerHeading });
      }
    }
  };

  return {
    syncFromBuild,
    update,
    triggerRecoil: (weaponId: WeaponId) => {
      recoil[weaponId] = 1.0;
    },
    getBladeWorldPositions: () => bladePositions,
    getDroneWorldPositions: () => dronePositions,
    setVisible: (visible: boolean) => {
      deckGroup.visible = visible;
      worldGroup.visible = visible;
    },
    dispose: () => {
      teslaGlowMat.dispose();
      bodyGroup.remove(deckGroup);
      scene.remove(worldGroup);
    },
  };
}
