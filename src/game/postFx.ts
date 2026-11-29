import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import visualConfig from './visualConfig.json';

export interface PostFxFrameState {
  lowHpRatio: number;
  dashBoost: number;
  shiftFlash: number;
  hitFlash: number;
  stormIntensity: number;
  sunScreenPos: THREE.Vector2;
  sunVisible: number;
  sunColor: THREE.Color;
}

const AtmosphereGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignetteStrength: { value: visualConfig.postFx.vignetteStrength },
    uVignetteSoftness: { value: visualConfig.postFx.vignetteSoftness },
    uDangerTint: { value: 0.0 },
    uChromatic: { value: visualConfig.postFx.chromaticBase },
    uSaturation: { value: visualConfig.postFx.saturation },
    uContrast: { value: visualConfig.postFx.contrast },
    uWarmth: { value: visualConfig.postFx.warmth },
    uSunScreen: { value: new THREE.Vector2(0.75, 0.78) },
    uSunVisible: { value: 0.0 },
    uSunShaftStrength: { value: visualConfig.postFx.sunShaftStrength },
    uSunColor: { value: new THREE.Color('#ffe8b8') },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignetteStrength;
    uniform float uVignetteSoftness;
    uniform float uDangerTint;
    uniform float uChromatic;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uWarmth;
    uniform vec2 uSunScreen;
    uniform float uSunVisible;
    uniform float uSunShaftStrength;
    uniform vec3 uSunColor;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - vec2(0.5);
      float dist = length(centered);
      vec2 dir = centered / max(dist, 0.0001);

      float caOffset = uChromatic * smoothstep(0.18, 0.85, dist);
      float r = texture2D(tDiffuse, vUv + dir * caOffset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - dir * caOffset).b;
      vec3 col = vec3(r, g, b);

      if (uSunVisible > 0.01) {
        float sunDist = length(vUv - uSunScreen);
        float glare = exp(-sunDist * 3.8) * uSunVisible * uSunShaftStrength;
        col += uSunColor * glare;
      }

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      col += vec3(uWarmth, uWarmth * 0.45, -uWarmth * 0.35) * smoothstep(0.2, 0.9, luma);

      float vig = smoothstep(0.32, 0.32 + uVignetteSoftness, dist);
      vec3 vigColor = mix(vec3(0.03, 0.06, 0.1), vec3(0.45, 0.05, 0.04), clamp(uDangerTint, 0.0, 1.0));
      col = mix(col, vigColor, vig * (uVignetteStrength + uDangerTint * 0.24));

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export class PostFxPipeline {
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private enabled: boolean;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    enabled: boolean,
  ) {
    this.enabled = enabled;
    if (!enabled) return;

    const size = new THREE.Vector2();
    renderer.getSize(size);
    const w = Math.max(320, size.x || window.innerWidth);
    const h = Math.max(240, size.y || window.innerHeight);
    const bloomScale = visualConfig.bloom.resolutionScale;

    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, visualConfig.bloom.maxPixelRatio),
    );
    const renderPass = new RenderPass(scene, camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(160, Math.floor(w * bloomScale)),
        Math.max(120, Math.floor(h * bloomScale)),
      ),
      visualConfig.bloom.strength,
      visualConfig.bloom.radius,
      visualConfig.bloom.threshold,
    );
    this.composer.addPass(this.bloomPass);

    this.gradePass = new ShaderPass(AtmosphereGradeShader);
    this.composer.addPass(this.gradePass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  public setSize(width: number, height: number): void {
    if (!this.composer || !this.bloomPass) return;
    const bloomScale = visualConfig.bloom.resolutionScale;
    this.composer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, visualConfig.bloom.maxPixelRatio),
    );
    this.composer.setSize(width, height);
    this.bloomPass.setSize(
      Math.max(160, Math.floor(width * bloomScale)),
      Math.max(120, Math.floor(height * bloomScale)),
    );
  }

  public render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, state: PostFxFrameState): void {
    if (!this.enabled || !this.composer || !this.bloomPass || !this.gradePass) {
      renderer.render(scene, camera);
      return;
    }

    const bCfg = visualConfig.bloom;
    const pCfg = visualConfig.postFx;
    this.bloomPass.strength =
      bCfg.strength +
      state.stormIntensity * bCfg.stormBonus +
      state.shiftFlash * bCfg.shiftBonus;

    const u = this.gradePass.uniforms;
    u.uDangerTint.value = state.lowHpRatio * pCfg.lowHpVignetteBoost + state.hitFlash * 0.55;
    u.uChromatic.value =
      pCfg.chromaticBase +
      state.dashBoost * pCfg.chromaticDashBoost +
      state.shiftFlash * pCfg.chromaticShiftBoost +
      state.hitFlash * pCfg.chromaticHitBoost;
    (u.uSunScreen.value as THREE.Vector2).copy(state.sunScreenPos);
    u.uSunVisible.value = state.sunVisible;
    (u.uSunColor.value as THREE.Color).copy(state.sunColor);

    this.composer.render();
  }

  public dispose(): void {
    if (!this.composer) return;
    this.bloomPass?.dispose();
    this.gradePass?.dispose();
    this.composer.dispose();
    this.composer = null;
  }
}
