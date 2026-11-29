import * as THREE from 'three';
import visualConfig from './visualConfig.json';

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
}

export interface CloudSeaRig {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
}

export interface SunbeamRig {
  group: THREE.Group;
  uniforms: Record<string, THREE.IUniform>;
  update: (
    time: number,
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    visibility: number,
  ) => void;
  dispose: () => void;
}

export interface AetherMotesRig {
  points: THREE.Points;
  uniforms: Record<string, THREE.IUniform>;
  update: (
    dt: number,
    time: number,
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    windAngle: number,
    windStrength: number,
    shiftFlash: number,
  ) => void;
  dispose: () => void;
}

export function createAtmosphericSkyDome(
  zenith: THREE.Color,
  midSky: THREE.Color,
  horizon: THREE.Color,
  nadir: THREE.Color,
): SkyDomeRig {
  const geo = new THREE.SphereGeometry(visualConfig.sky.domeRadius, 36, 24);
  const uniforms: Record<string, THREE.IUniform> = {
    uZenith: { value: zenith.clone() },
    uMidSky: { value: midSky.clone() },
    uHorizon: { value: horizon.clone() },
    uNadir: { value: nadir.clone() },
    uSunDir: { value: new THREE.Vector3(80, 145, -60).normalize() },
    uSunColor: { value: new THREE.Color('#fff2d2') },
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(1, 0) },
    uFlash: { value: 0 },
    uStarVisibility: { value: 0 },
    uCirrusSpeed: { value: visualConfig.sky.cirrusSpeed },
    uCirrusIntensity: { value: visualConfig.sky.cirrusIntensity },
    uSunDiscSize: { value: visualConfig.sky.sunDiscSize },
    uSunCoronaPower: { value: visualConfig.sky.sunCoronaPower },
    uSunCoronaIntensity: { value: visualConfig.sky.sunCoronaIntensity },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform vec2 uWindDir;
      uniform float uFlash;
      uniform float uStarVisibility;
      uniform float uCirrusSpeed;
      uniform float uCirrusIntensity;
      uniform float uSunDiscSize;
      uniform float uSunCoronaPower;
      uniform float uSunCoronaIntensity;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.08 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 col;
        if (h >= 0.0) {
          float tMid = smoothstep(0.0, 0.26, h);
          float tTop = smoothstep(0.22, 0.86, h);
          col = mix(uHorizon, uMidSky, tMid);
          col = mix(col, uZenith, tTop);
        } else {
          float tLow = smoothstep(0.0, -0.46, h);
          col = mix(uHorizon, uNadir, tLow);
        }

        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunDot, uSunCoronaPower) * uSunCoronaIntensity;
        col += uSunColor * pow(sunDot, uSunDiscSize) * 0.95;

        float haloRing = exp(-pow((sunDot - 0.965) * 42.0, 2.0)) * 0.14;
        col += uSunColor * haloRing;

        float horizonGlow = exp(-abs(h) * 11.5) * (0.09 + 0.18 * pow(sunDot, 2.6));
        col += mix(vec3(1.0, 0.94, 0.84), uSunColor, 0.55) * horizonGlow;

        if (h > 0.02) {
          vec2 skyUv = dir.xz / (h + 0.28);
          vec2 drift = uWindDir * uTime * uCirrusSpeed;
          float n1 = fbm(skyUv * 1.45 - drift);
          float n2 = fbm(skyUv * 2.9 - drift * 1.6 + vec2(4.2, 2.7));
          float wisps = smoothstep(0.46, 0.82, n1 * 0.68 + n2 * 0.32);
          float bandMask = smoothstep(0.02, 0.18, h) * (1.0 - smoothstep(0.58, 0.95, h));
          vec3 cloudCol = mix(uHorizon * 1.12, uSunColor * 1.08, pow(sunDot, 3.0) * 0.65);
          col = mix(col, cloudCol, wisps * bandMask * uCirrusIntensity);
        }

        if (uStarVisibility > 0.01 && h > 0.14) {
          vec2 starCell = floor(dir.xz / (h + 0.1) * 85.0);
          float rnd = hash21(starCell);
          if (rnd > 0.992) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.8 + rnd * 120.0);
            float starMask = smoothstep(0.14, 0.45, h) * uStarVisibility;
            col += vec3(0.92, 0.96, 1.0) * twinkle * starMask * 0.85;
          }
        }

        if (uFlash > 0.005) {
          float boltGlow = smoothstep(-0.1, 0.7, h) * uFlash;
          col = mix(col, vec3(0.84, 0.93, 1.0), clamp(boltGlow * 0.52, 0.0, 0.65));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export function createLayeredCloudSea(
  tex: THREE.CanvasTexture,
  radius: number,
  uvScale: number,
  baseAlpha: number,
  horizonHex: string,
): CloudSeaRig {
  const geo = new THREE.CircleGeometry(radius, 64);
  geo.rotateX(-Math.PI / 2);
  const uniforms: Record<string, THREE.IUniform> = {
    uMap: { value: tex },
    uHorizon: { value: new THREE.Color(horizonHex) },
    uSunColor: { value: new THREE.Color('#fff2d2') },
    uSunDir: { value: new THREE.Vector3(80, 145, -60).normalize() },
    uWindOffset: { value: new THREE.Vector2(0, 0) },
    uAnchor: { value: new THREE.Vector2(0, 0) },
    uUvScale: { value: uvScale },
    uRadius: { value: radius },
    uBaseAlpha: { value: baseAlpha },
    uTime: { value: 0 },
    uSilverLining: { value: visualConfig.cloudSea.silverLiningStrength },
    uShadowTint: { value: new THREE.Vector3(0.58, 0.66, 0.78) },
    uLitTint: { value: new THREE.Vector3(0.86, 0.91, 0.97) },
  };

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec2 uWindOffset;
      uniform vec2 uAnchor;
      uniform float uUvScale;
      uniform float uRadius;
      uniform float uBaseAlpha;
      uniform float uTime;
      uniform float uSilverLining;
      uniform vec3 uShadowTint;
      uniform vec3 uLitTint;
      varying vec3 vWorldPos;

      void main() {
        vec2 uv1 = vWorldPos.xz * uUvScale + uWindOffset;
        vec2 uv2 = vWorldPos.xz * (uUvScale * 0.54) - uWindOffset * 0.42 + vec2(0.37, 0.61);
        vec2 uv3 = vWorldPos.xz * (uUvScale * 1.65) + uWindOffset * 1.35 + vec2(0.19, 0.83);

        vec3 c1 = texture2D(uMap, uv1).rgb;
        vec3 c2 = texture2D(uMap, uv2).rgb;
        vec3 c3 = texture2D(uMap, uv3).rgb;

        float crest = clamp((c1.r * 0.55 + c2.r * 0.3 + c3.r * 0.15), 0.0, 1.0);
        vec3 shadowTint = uHorizon * uShadowTint;
        vec3 litTint = mix(uLitTint, uSunColor * 0.88, 0.28);
        vec3 col = mix(shadowTint, litTint, smoothstep(0.28, 0.86, crest));

        vec2 toPoint = normalize(vWorldPos.xz - uAnchor + vec2(0.0001));
        vec2 sunHoriz = normalize(uSunDir.xz + vec2(0.0001));
        float sunAlign = max(dot(toPoint, sunHoriz), 0.0);
        float shimmer = pow(sunAlign, 3.0) * smoothstep(0.52, 0.9, crest) * uSilverLining;
        col += uSunColor * shimmer;

        float dist = length(vWorldPos.xz - uAnchor);
        float fogMix = smoothstep(uRadius * 0.2, uRadius * 0.78, dist);
        col = mix(col, uHorizon, fogMix);

        float edgeAlpha = 1.0 - smoothstep(uRadius * 0.56, uRadius * 0.96, dist);
        gl_FragColor = vec4(col, edgeAlpha * uBaseAlpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export function createSunbeamCluster(): SunbeamRig {
  const cfg = visualConfig.sunbeams;
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(cfg.radius * 0.35, cfg.radius, cfg.height, 14, 1, true);
  const uniforms: Record<string, THREE.IUniform> = {
    uColor: { value: new THREE.Color(cfg.color) },
    uOpacity: { value: cfg.baseOpacity },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms,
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
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.75);
        float vertFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float pulse = 0.84 + 0.16 * sin(uTime * 0.75 + vUv.x * 6.2831);
        float alpha = fresnel * vertFade * pulse * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const offsets: Array<{ dx: number; dz: number; scale: number; phase: number }> = [];
  for (let i = 0; i < cfg.count; i++) {
    const angle = (i / cfg.count) * Math.PI * 2 + 0.4;
    const dist = cfg.spread * (0.45 + (i % 3) * 0.26);
    const mesh = new THREE.Mesh(geo, mat);
    const scale = 0.75 + (i % 3) * 0.3;
    mesh.scale.set(scale, 1, scale);
    mesh.renderOrder = -2;
    mesh.frustumCulled = false;
    group.add(mesh);
    offsets.push({
      dx: Math.cos(angle) * dist,
      dz: Math.sin(angle) * dist,
      scale,
      phase: i * 1.13,
    });
  }

  const upVec = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();

  return {
    group,
    uniforms,
    update: (time, anchorX, anchorY, anchorZ, sunDir, sunColor, visibility) => {
      uniforms.uTime.value = time;
      (uniforms.uColor.value as THREE.Color).copy(sunColor);
      uniforms.uOpacity.value = cfg.baseOpacity * Math.max(0, Math.min(1, visibility));
      group.visible = visibility > 0.02;
      if (!group.visible) return;

      quat.setFromUnitVectors(upVec, sunDir);
      group.position.set(anchorX, anchorY + 34, anchorZ);
      for (let i = 0; i < group.children.length; i++) {
        const child = group.children[i];
        const off = offsets[i];
        const sway = Math.sin(time * 0.22 + off.phase) * 9;
        child.position.set(off.dx + sway, 0, off.dz - sway * 0.5);
        child.quaternion.copy(quat);
      }
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function createAetherMotes(): AetherMotesRig {
  const cfg = visualConfig.aetherMotes;
  const count = cfg.count;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * cfg.spreadXZ * 2;
    positions[i * 3 + 1] = (Math.random() - 0.5) * cfg.spreadY * 2 + 38;
    positions[i * 3 + 2] = (Math.random() - 0.5) * cfg.spreadXZ * 2;
    seeds[i * 3] = Math.random();
    seeds[i * 3 + 1] = 0.65 + Math.random() * 0.9;
    seeds[i * 3 + 2] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uBaseSize: { value: cfg.baseSize },
    uColor: { value: new THREE.Color(cfg.color) },
    uGoldColor: { value: new THREE.Color(cfg.goldColor) },
    uShiftFlash: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uBaseSize;
      varying float vMix;
      varying float vAlpha;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(8.0, -mvPosition.z);
        float pulse = 0.6 + 0.4 * sin(uTime * (1.4 + aSeed.y) + aSeed.z);
        vMix = aSeed.x;
        vAlpha = pulse * smoothstep(210.0, 45.0, dist) * smoothstep(6.0, 18.0, dist);
        gl_PointSize = clamp((uBaseSize * aSeed.y * 120.0) / dist, 1.5, 11.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uGoldColor;
      uniform float uShiftFlash;
      varying float vMix;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float r = length(c);
        if (r > 0.5) discard;
        float glow = exp(-r * r * 14.0);
        vec3 baseCol = mix(uColor, uGoldColor, step(0.68, vMix));
        baseCol = mix(baseCol, vec3(0.75, 0.96, 1.0), clamp(uShiftFlash * 0.7, 0.0, 0.7));
        gl_FragColor = vec4(baseCol, glow * vAlpha * (0.58 + uShiftFlash * 0.35));
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 1;

  const wrap = (val: number, center: number, half: number): number => {
    const span = half * 2;
    let d = val - center;
    if (d > half) d -= Math.ceil((d - half) / span) * span;
    else if (d < -half) d += Math.ceil((-half - d) / span) * span;
    return center + d;
  };

  return {
    points,
    uniforms,
    update: (dt, time, anchorX, anchorY, anchorZ, windAngle, windStrength, shiftFlash) => {
      uniforms.uTime.value = time;
      uniforms.uShiftFlash.value = shiftFlash;
      const wx = Math.cos(windAngle) * 14 * windStrength;
      const wz = Math.sin(windAngle) * 14 * windStrength;
      const attr = geo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        const speedMul = seeds[idx + 1];
        const phase = seeds[idx + 2];
        arr[idx] = wrap(arr[idx] + wx * speedMul * dt, anchorX, cfg.spreadXZ);
        arr[idx + 1] = wrap(
          arr[idx + 1] + Math.sin(time * 0.8 + phase) * 1.4 * dt,
          anchorY,
          cfg.spreadY,
        );
        arr[idx + 2] = wrap(arr[idx + 2] + wz * speedMul * dt, anchorZ, cfg.spreadXZ);
      }
      attr.needsUpdate = true;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
