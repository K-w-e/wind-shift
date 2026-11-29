import * as THREE from 'three';
import landmarksConfig from './landmarksConfig.json';
import type { LandmarkStyle } from './types';
import type { VoxelModelLibrary } from './voxelStack';

export interface WorldLandmark3D {
  collisionKind: 'island' | 'pillar';
  x: number;
  y: number;
  baseY: number;
  z: number;
  scale: number;
  pillarRadius: number;
  pillarTopY: number;
  bobPhase: number;
  group: THREE.Group;
  spinner?: THREE.Object3D;
  mistRing?: THREE.Object3D;
  searchlight?: THREE.Object3D;
  beaconMat?: THREE.MeshBasicMaterial;
  beaconPhase: number;
}

export interface UrbanTrafficSwarm {
  mesh: THREE.InstancedMesh;
  update: (dt: number, time: number, anchorX: number, anchorZ: number) => void;
  dispose: () => void;
}

export interface LandmarkSetHandle {
  landmarks: WorldLandmark3D[];
  traffic?: UrbanTrafficSwarm;
  setAtmosphereColor: (horizonColor: THREE.Color, time: number) => void;
  dispose: () => void;
}

function applyCloudSeaImmersionShader(
  material: THREE.MeshStandardMaterial,
  immerseUniforms: {
    uImmerseColor: { value: THREE.Color };
    uImmerseShadow: { value: THREE.Color };
    uImmerseTopY: { value: number };
    uImmerseBottomY: { value: number };
  },
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uImmerseColor = immerseUniforms.uImmerseColor;
    shader.uniforms.uImmerseShadow = immerseUniforms.uImmerseShadow;
    shader.uniforms.uImmerseTopY = immerseUniforms.uImmerseTopY;
    shader.uniforms.uImmerseBottomY = immerseUniforms.uImmerseBottomY;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vWorldPosY;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vWorldPosY = (modelMatrix * vec4(transformed, 1.0)).y;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uImmerseColor;
uniform vec3 uImmerseShadow;
uniform float uImmerseTopY;
uniform float uImmerseBottomY;
varying float vWorldPosY;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `float immerseT = 1.0 - smoothstep(uImmerseBottomY, uImmerseTopY, vWorldPosY);
float deepT = 1.0 - smoothstep(uImmerseBottomY - 12.0, uImmerseBottomY + 4.0, vWorldPosY);
vec3 mistCol = mix(uImmerseColor, uImmerseShadow, deepT * 0.42);
gl_FragColor.rgb = mix(gl_FragColor.rgb, mistCol, pow(immerseT, 1.45));
#include <dithering_fragment>`,
      );
  };
  material.customProgramCacheKey = () => 'cloud-sea-immersion-v1';
}

function createSearchlightShaderMaterial(
  colorHex: string,
  opacity: number,
  timeUniform: { value: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: timeUniform,
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.8);
        float fadeOrigin = smoothstep(0.0, 0.08, vUv.y);
        float fadeTip = pow(max(0.0, 1.0 - vUv.y), 2.1);
        float shimmer = 0.88 + 0.12 * sin(uTime * 1.4 + vUv.y * 8.0);
        float alpha = fresnel * fadeOrigin * fadeTip * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

function createBaseShadowTexture(innerHex: string, rimHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, size * 0.04, half, half, half);
  grad.addColorStop(0.0, innerHex);
  grad.addColorStop(0.35, rimHex);
  grad.addColorStop(0.7, 'rgba(6, 10, 18, 0.09)');
  grad.addColorStop(1.0, 'rgba(6, 10, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMistCollarTexture(tintHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, size * 0.12, half, half, half);
  grad.addColorStop(0.0, tintHex);
  grad.addColorStop(0.45, tintHex);
  grad.addColorStop(0.8, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function attachRisingBaseDepthEffect(
  group: THREE.Group,
  radius: number,
  shadowGeo: THREE.PlaneGeometry,
  shadowMat: THREE.MeshBasicMaterial,
  mistMat: THREE.MeshBasicMaterial,
  cloudGeo: THREE.BufferGeometry,
  cloudPuffMat: THREE.MeshStandardMaterial,
): THREE.Mesh {
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.position.y = -17.4;
  shadowDisc.scale.setScalar(radius * 5.6);
  shadowDisc.renderOrder = -4;
  group.add(shadowDisc);

  const mistCollar = new THREE.Mesh(shadowGeo, mistMat);
  mistCollar.position.y = -15.8;
  mistCollar.scale.setScalar(radius * 3.8);
  mistCollar.renderOrder = -3;
  group.add(mistCollar);

  for (let p = 0; p < 3; p++) {
    const ang = (p / 3) * Math.PI * 2 + 0.4;
    const puff = new THREE.Mesh(cloudGeo, cloudPuffMat);
    const puffScale = Math.max(0.55, radius * 0.055);
    puff.scale.set(puffScale * 1.25, puffScale * 0.52, puffScale * 1.25);
    puff.position.set(
      Math.cos(ang) * radius * 0.95,
      -14.2 + (p % 2) * 2.2,
      Math.sin(ang) * radius * 0.95,
    );
    puff.rotation.y = ang;
    group.add(puff);
  }

  return mistCollar;
}

function createUrbanTrafficSwarm(): UrbanTrafficSwarm {
  const count = 64;
  const geo = new THREE.BoxGeometry(2.4, 0.48, 0.75);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;

  const lanes: Array<{
    x: number;
    y: number;
    z: number;
    axis: 0 | 1;
    dir: 1 | -1;
    speed: number;
  }> = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const axis: 0 | 1 = i % 2 === 0 ? 0 : 1;
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    lanes.push({
      x: (Math.random() - 0.5) * 420,
      y: 8 + Math.random() * 64,
      z: (Math.random() - 0.5) * 420,
      axis,
      dir,
      speed: 24 + Math.random() * 22,
    });
    color.set(dir > 0 ? '#ffd480' : '#fb7185');
    mesh.setColorAt(i, color);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const wrap = (val: number, anchor: number, half: number): number => {
    const span = half * 2;
    let d = val - anchor;
    if (d > half) d -= Math.ceil((d - half) / span) * span;
    else if (d < -half) d += Math.ceil((-half - d) / span) * span;
    return anchor + d;
  };

  return {
    mesh,
    update: (dt, time, anchorX, anchorZ) => {
      for (let i = 0; i < count; i++) {
        const l = lanes[i];
        if (l.axis === 0) {
          l.x = wrap(l.x + l.dir * l.speed * dt, anchorX, 220);
          l.z = wrap(l.z, anchorZ, 220);
        } else {
          l.z = wrap(l.z + l.dir * l.speed * dt, anchorZ, 220);
          l.x = wrap(l.x, anchorX, 220);
        }
        dummy.position.set(l.x, l.y + Math.sin(time * 1.4 + i) * 0.6, l.z);
        dummy.rotation.set(0, l.axis === 0 ? (l.dir > 0 ? 0 : Math.PI) : l.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

function createSkyscraperFacadeTexture(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 128;
  const h = 256;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const dctx = diffCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  dctx.fillStyle = '#253244';
  dctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 16) {
    dctx.fillStyle = '#33455c';
    dctx.fillRect(x, 0, 3, h);
  }
  for (let y = 0; y < h; y += 16) {
    dctx.fillStyle = '#1b2636';
    dctx.fillRect(0, y, w, 3);
  }

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let row = 0; row < 32; row++) {
    const wy = row * 8 + 3;
    const bandLit = rand() < 0.72;
    for (let col = 0; col < 16; col++) {
      const wx = col * 8 + 3;
      const litRoll = rand();
      if (bandLit && litRoll < 0.56) {
        const warm = litRoll < 0.42;
        const winCol = warm ? '#ffd480' : '#7dd3fc';
        dctx.fillStyle = winCol;
        dctx.fillRect(wx, wy, 4, 4);
        ectx.fillStyle = warm ? '#f59e0b' : '#38bdf8';
        ectx.fillRect(wx, wy, 4, 4);
      } else {
        dctx.fillStyle = '#16202e';
        dctx.fillRect(wx, wy, 4, 4);
      }
    }
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 2.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(1, 2.5);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.magFilter = THREE.NearestFilter;

  return { map, emissiveMap };
}

function createVolcanicSpireTexture(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 128;
  const h = 256;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const dctx = diffCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  dctx.fillStyle = '#261b1c';
  dctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 42; i++) {
    const rx = rand() * w;
    const ry = rand() * h;
    dctx.fillStyle = i % 2 === 0 ? '#362626' : '#1b1214';
    dctx.fillRect(rx, ry, 8 + rand() * 18, 12 + rand() * 34);
  }

  for (let v = 0; v < 7; v++) {
    let x = (v / 7) * w + 8;
    ectx.strokeStyle = v % 2 === 0 ? '#ff6a1a' : '#ffaa33';
    ectx.lineWidth = 2.5;
    dctx.strokeStyle = '#ff8822';
    dctx.lineWidth = 2.5;
    ectx.beginPath();
    dctx.beginPath();
    ectx.moveTo(x, h);
    dctx.moveTo(x, h);
    for (let y = h; y >= 0; y -= 22) {
      x += (rand() - 0.5) * 14;
      ectx.lineTo(x, y);
      dctx.lineTo(x, y);
    }
    ectx.stroke();
    dctx.stroke();
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

function createGlacialCrystalTexture(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 128;
  const h = 256;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const dctx = diffCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  const grad = dctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#dcf8ff');
  grad.addColorStop(0.5, '#7dd3fc');
  grad.addColorStop(1, '#1e4e6e');
  dctx.fillStyle = grad;
  dctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#072230';
  ectx.fillRect(0, 0, w, h);

  for (let i = 0; i < 14; i++) {
    const x = (i / 14) * w;
    dctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(14,116,144,0.25)';
    dctx.fillRect(x, 0, 6, h);
    if (i % 3 === 0) {
      ectx.fillStyle = '#38bdf8';
      ectx.fillRect(x, 0, 2, h);
    }
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

function createVoidMonolithTexture(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 128;
  const h = 256;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const dctx = diffCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const ectx = emisCanvas.getContext('2d')!;

  dctx.fillStyle = '#1b1429';
  dctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  for (let y = 12; y < h; y += 28) {
    dctx.fillStyle = '#342452';
    dctx.fillRect(0, y, w, 4);
    ectx.fillStyle = y % 56 === 12 ? '#a855f7' : '#38bdf8';
    ectx.fillRect(10, y + 1, w - 20, 2);
  }

  for (let x = 20; x < w; x += 32) {
    ectx.fillStyle = '#c084fc';
    ectx.fillRect(x, 0, 2, h);
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.magFilter = THREE.NearestFilter;

  return { map, emissiveMap };
}

export function buildLandmarksForStyle(
  style: LandmarkStyle,
  models: VoxelModelLibrary,
  islandMaterial: THREE.MeshStandardMaterial,
  islandScaleMul: number,
): LandmarkSetHandle {
  const landmarks: WorldLandmark3D[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  let traffic: UrbanTrafficSwarm | undefined;

  const bottomY = landmarksConfig.baseBottomY;

  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  geometries.push(shadowGeo);

  const immerseUniforms = {
    uImmerseColor: { value: new THREE.Color('#c8d8e6') },
    uImmerseShadow: { value: new THREE.Color('#182436') },
    uImmerseTopY: { value: 16.0 },
    uImmerseBottomY: { value: -18.5 },
  };
  const sharedTimeUniform = { value: 0 };

  const cloudPuffMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  materials.push(cloudPuffMat);
  const cloudPuffGeo = models.cloudTemplates.small.geometry;

  if (style === 'floating_islands') {
    const specs = landmarksConfig.floating_islands;
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const scale = s.scale * islandScaleMul;
      const group = new THREE.Group();
      const islandMesh = new THREE.Mesh(models.propTemplates.sky_island.geometry, islandMaterial);
      group.add(islandMesh);

      const windmill = new THREE.Mesh(models.brassPropGeo, models.flagGoldMat);
      windmill.scale.setScalar(3.6);
      windmill.position.set(1.5, 9.5, 1.5);
      windmill.rotation.y = Math.PI * 0.25;
      group.add(windmill);

      group.position.set(s.x, s.y, s.z);
      group.scale.setScalar(scale);
      group.rotation.y = i * 1.25;

      landmarks.push({
        collisionKind: 'island',
        x: s.x,
        y: s.y,
        baseY: s.y,
        z: s.z,
        scale,
        pillarRadius: 0,
        pillarTopY: 0,
        bobPhase: i * 1.4,
        group,
        spinner: windmill,
        beaconPhase: i * 0.9,
      });
    }
  } else if (style === 'skyscrapers') {
    const facade = createSkyscraperFacadeTexture();
    const shadowTex = createBaseShadowTexture('rgba(6, 10, 18, 0.44)', 'rgba(18, 28, 44, 0.22)');
    const mistTex = createMistCollarTexture('rgba(216, 200, 180, 0.26)');
    textures.push(facade.map, facade.emissiveMap, shadowTex, mistTex);

    cloudPuffMat.color.set('#d8cfbe');

    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      depthWrite: false,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: facade.map,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: facade.emissiveMap,
      emissiveIntensity: 0.95,
      roughness: 0.45,
      metalness: 0.42,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#46586e',
      roughness: 0.38,
      metalness: 0.65,
    });
    applyCloudSeaImmersionShader(towerMat, immerseUniforms);
    applyCloudSeaImmersionShader(trimMat, immerseUniforms);

    const spireMat = new THREE.MeshStandardMaterial({
      color: '#c9a66b',
      roughness: 0.3,
      metalness: 0.75,
    });
    const bridgeGlowMat = new THREE.MeshBasicMaterial({
      color: '#ffd480',
      transparent: true,
      opacity: 0.82,
    });
    const searchlightMat = createSearchlightShaderMaterial('#ffe9b8', 0.2, sharedTimeUniform);
    materials.push(shadowMat, mistMat, towerMat, trimMat, spireMat, bridgeGlowMat, searchlightMat);

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const spireGeo = new THREE.CylinderGeometry(0.18, 0.9, 1, 6);
    const beaconGeo = new THREE.SphereGeometry(1.15, 8, 8);
    const beamGeo = new THREE.CylinderGeometry(13.5, 0.55, 92, 20, 1, true);
    beamGeo.translate(0, 46, 0);
    geometries.push(unitBox, spireGeo, beaconGeo, beamGeo);

    const specs = landmarksConfig.skyscrapers;
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const group = new THREE.Group();
      const totalH = s.topY - bottomY;
      const mainH = totalH * 0.78;
      const upperH = totalH * 0.22;

      const mainShaft = new THREE.Mesh(unitBox, towerMat);
      mainShaft.scale.set(s.width, mainH, s.depth);
      mainShaft.position.y = bottomY + mainH * 0.5;
      group.add(mainShaft);

      const cornice = new THREE.Mesh(unitBox, trimMat);
      cornice.scale.set(s.width * 1.08, 2.2, s.depth * 1.08);
      cornice.position.y = bottomY + mainH;
      group.add(cornice);

      const upperTier = new THREE.Mesh(unitBox, towerMat);
      upperTier.scale.set(s.width * 0.72, upperH, s.depth * 0.72);
      upperTier.position.y = bottomY + mainH + upperH * 0.5;
      group.add(upperTier);

      if (i % 2 === 0) {
        const bridgeY = s.topY * 0.52;
        const bridgeLen = 22;
        const bridge = new THREE.Mesh(unitBox, trimMat);
        bridge.scale.set(bridgeLen, 3.2, 4.2);
        bridge.position.set(s.width * 0.5 + bridgeLen * 0.45, bridgeY, 0);
        group.add(bridge);

        const strip = new THREE.Mesh(unitBox, bridgeGlowMat);
        strip.scale.set(bridgeLen * 0.92, 0.9, 4.4);
        strip.position.set(s.width * 0.5 + bridgeLen * 0.45, bridgeY, 0);
        group.add(strip);
      }

      const roofCap = new THREE.Mesh(unitBox, trimMat);
      roofCap.scale.set(s.width * 0.78, 1.8, s.depth * 0.78);
      roofCap.position.y = s.topY;
      group.add(roofCap);

      const spire = new THREE.Mesh(spireGeo, spireMat);
      spire.scale.set(1, s.spireHeight, 1);
      spire.position.y = s.topY + s.spireHeight * 0.5;
      group.add(spire);

      const beaconMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#ff4d4d' : '#fbbf24',
        transparent: true,
        opacity: 1,
      });
      materials.push(beaconMat);
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = s.topY + s.spireHeight + 0.8;
      group.add(beacon);

      let searchlight: THREE.Group | undefined;
      if (i % 3 === 0) {
        searchlight = new THREE.Group();
        searchlight.position.set(0, s.topY + 1.5, 0);
        const beam = new THREE.Mesh(beamGeo, searchlightMat);
        beam.rotation.z = 0.42;
        searchlight.add(beam);
        group.add(searchlight);
      }

      const radius = Math.max(s.width, s.depth) * 0.52;
      const mistRing = attachRisingBaseDepthEffect(
        group,
        radius,
        shadowGeo,
        shadowMat,
        mistMat,
        cloudPuffGeo,
        cloudPuffMat,
      );

      group.position.set(s.x, 0, s.z);
      group.rotation.y = s.rotY;

      landmarks.push({
        collisionKind: 'pillar',
        x: s.x,
        y: 0,
        baseY: 0,
        z: s.z,
        scale: 1,
        pillarRadius: radius,
        pillarTopY: s.topY + 2,
        bobPhase: 0,
        group,
        mistRing,
        searchlight,
        beaconMat,
        beaconPhase: i * 1.1,
      });
    }

    traffic = createUrbanTrafficSwarm();
  } else if (style === 'volcanic_spires') {
    const tex = createVolcanicSpireTexture();
    const shadowTex = createBaseShadowTexture('rgba(20, 4, 2, 0.48)', 'rgba(130, 32, 12, 0.24)');
    const mistTex = createMistCollarTexture('rgba(245, 130, 62, 0.24)');
    textures.push(tex.map, tex.emissiveMap, shadowTex, mistTex);

    cloudPuffMat.color.set('#e8ab88');

    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, depthWrite: false });
    const rockMat = new THREE.MeshStandardMaterial({
      map: tex.map,
      emissive: new THREE.Color('#ff5511'),
      emissiveMap: tex.emissiveMap,
      emissiveIntensity: 1.35,
      roughness: 0.88,
      metalness: 0.12,
      flatShading: true,
    });
    applyCloudSeaImmersionShader(rockMat, immerseUniforms);
    const lavaPoolGeo = new THREE.CylinderGeometry(0.65, 0.75, 1.6, 7);
    const bodyGeo = new THREE.CylinderGeometry(0.62, 1.25, 1, 7);
    geometries.push(lavaPoolGeo, bodyGeo);
    materials.push(shadowMat, mistMat, rockMat);

    const specs = landmarksConfig.volcanic_spires;
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const group = new THREE.Group();
      const h = s.topY - bottomY;

      const spire = new THREE.Mesh(bodyGeo, rockMat);
      spire.scale.set(s.radius, h, s.radius);
      spire.position.y = bottomY + h * 0.5;
      group.add(spire);

      const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff6a1a', transparent: true, opacity: 1 });
      materials.push(beaconMat);
      const caldera = new THREE.Mesh(lavaPoolGeo, beaconMat);
      caldera.scale.set(s.radius * 0.85, 1, s.radius * 0.85);
      caldera.position.y = s.topY - 0.3;
      group.add(caldera);

      const mistRing = attachRisingBaseDepthEffect(
        group,
        s.radius * 0.95,
        shadowGeo,
        shadowMat,
        mistMat,
        cloudPuffGeo,
        cloudPuffMat,
      );

      group.position.set(s.x, 0, s.z);
      group.rotation.y = i * 0.9;

      landmarks.push({
        collisionKind: 'pillar',
        x: s.x,
        y: 0,
        baseY: 0,
        z: s.z,
        scale: 1,
        pillarRadius: s.radius * 0.78,
        pillarTopY: s.topY,
        bobPhase: 0,
        group,
        mistRing,
        beaconMat,
        beaconPhase: i * 1.3,
      });
    }
  } else if (style === 'glacial_spires') {
    const tex = createGlacialCrystalTexture();
    const shadowTex = createBaseShadowTexture('rgba(6, 20, 34, 0.42)', 'rgba(20, 74, 104, 0.2)');
    const mistTex = createMistCollarTexture('rgba(204, 246, 255, 0.28)');
    textures.push(tex.map, tex.emissiveMap, shadowTex, mistTex);

    cloudPuffMat.color.set('#dff6ff');

    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, depthWrite: false });
    const iceMat = new THREE.MeshStandardMaterial({
      map: tex.map,
      emissive: new THREE.Color('#38bdf8'),
      emissiveMap: tex.emissiveMap,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.25,
      flatShading: true,
    });
    applyCloudSeaImmersionShader(iceMat, immerseUniforms);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const crystalGeo = new THREE.ConeGeometry(1, 1, 6);
    const haloGeo = new THREE.TorusGeometry(1, 0.08, 6, 18);
    haloGeo.rotateX(Math.PI / 2);
    geometries.push(crystalGeo, haloGeo);
    materials.push(shadowMat, mistMat, iceMat, ringMat);

    const specs = landmarksConfig.glacial_spires;
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const group = new THREE.Group();
      const h = s.topY - bottomY;

      const mainCrystal = new THREE.Mesh(crystalGeo, iceMat);
      mainCrystal.scale.set(s.radius, h, s.radius);
      mainCrystal.position.y = bottomY + h * 0.5;
      group.add(mainCrystal);

      const sideShard = new THREE.Mesh(crystalGeo, iceMat);
      sideShard.scale.set(s.radius * 0.6, h * 0.68, s.radius * 0.6);
      sideShard.position.set(s.radius * 0.55, bottomY + h * 0.34, 0);
      sideShard.rotation.z = -0.14;
      group.add(sideShard);

      const halo = new THREE.Mesh(haloGeo, ringMat);
      halo.scale.setScalar(s.radius * 0.95);
      halo.position.y = s.topY - 12;
      group.add(halo);

      const mistRing = attachRisingBaseDepthEffect(
        group,
        s.radius * 0.9,
        shadowGeo,
        shadowMat,
        mistMat,
        cloudPuffGeo,
        cloudPuffMat,
      );

      group.position.set(s.x, 0, s.z);
      group.rotation.y = i * 1.1;

      landmarks.push({
        collisionKind: 'pillar',
        x: s.x,
        y: 0,
        baseY: 0,
        z: s.z,
        scale: 1,
        pillarRadius: s.radius * 0.68,
        pillarTopY: s.topY - 4,
        bobPhase: 0,
        group,
        spinner: halo,
        mistRing,
        beaconPhase: i * 1.0,
      });
    }
  } else {
    const tex = createVoidMonolithTexture();
    const shadowTex = createBaseShadowTexture('rgba(8, 3, 18, 0.5)', 'rgba(66, 24, 114, 0.25)');
    const mistTex = createMistCollarTexture('rgba(174, 112, 245, 0.24)');
    textures.push(tex.map, tex.emissiveMap, shadowTex, mistTex);

    cloudPuffMat.color.set('#bfa8e0');

    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, depthWrite: false });
    const monoMat = new THREE.MeshStandardMaterial({
      map: tex.map,
      emissive: new THREE.Color('#c084fc'),
      emissiveMap: tex.emissiveMap,
      emissiveIntensity: 1.15,
      roughness: 0.32,
      metalness: 0.55,
    });
    applyCloudSeaImmersionShader(monoMat, immerseUniforms);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const obeliskGeo = new THREE.CylinderGeometry(0.45, 1.0, 1, 4);
    const riftRingGeo = new THREE.TorusGeometry(1, 0.09, 6, 20);
    const crystalGeo = new THREE.OctahedronGeometry(2.6, 0);
    geometries.push(obeliskGeo, riftRingGeo, crystalGeo);
    materials.push(shadowMat, mistMat, monoMat, ringMat);

    const specs = landmarksConfig.void_monoliths;
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const group = new THREE.Group();
      const h = s.topY - bottomY;

      const obelisk = new THREE.Mesh(obeliskGeo, monoMat);
      obelisk.scale.set(s.radius, h, s.radius);
      obelisk.position.y = bottomY + h * 0.5;
      group.add(obelisk);

      const riftRing = new THREE.Mesh(riftRingGeo, ringMat);
      riftRing.scale.setScalar(s.radius * 1.15);
      riftRing.position.y = s.topY - 8;
      riftRing.rotation.x = Math.PI * 0.38;
      group.add(riftRing);

      const beaconMat = new THREE.MeshBasicMaterial({ color: '#e879f9', transparent: true, opacity: 1 });
      materials.push(beaconMat);
      const crown = new THREE.Mesh(crystalGeo, beaconMat);
      crown.position.y = s.topY + 4.5;
      group.add(crown);

      const mistRing = attachRisingBaseDepthEffect(
        group,
        s.radius * 0.92,
        shadowGeo,
        shadowMat,
        mistMat,
        cloudPuffGeo,
        cloudPuffMat,
      );

      group.position.set(s.x, 0, s.z);
      group.rotation.y = i * 0.8;

      landmarks.push({
        collisionKind: 'pillar',
        x: s.x,
        y: 0,
        baseY: 0,
        z: s.z,
        scale: 1,
        pillarRadius: s.radius * 0.7,
        pillarTopY: s.topY + 2,
        bobPhase: 0,
        group,
        spinner: riftRing,
        mistRing,
        beaconMat,
        beaconPhase: i * 1.2,
      });
    }
  }

  return {
    landmarks,
    traffic,
    setAtmosphereColor: (horizonColor, time) => {
      immerseUniforms.uImmerseColor.value.copy(horizonColor);
      immerseUniforms.uImmerseShadow.value.copy(horizonColor).multiplyScalar(0.32);
      sharedTimeUniform.value = time;
    },
    dispose: () => {
      traffic?.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
