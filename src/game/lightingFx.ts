import * as THREE from 'three';
import visualConfig from './visualConfig.json';

interface PooledFlashLight {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  peakIntensity: number;
}

export class DynamicLightingRig {
  private scene: THREE.Scene;
  private enabled: boolean;
  private playerLight: THREE.PointLight;
  private pool: PooledFlashLight[] = [];
  private cursor = 0;
  private targetColor = new THREE.Color();

  constructor(scene: THREE.Scene, enabled: boolean) {
    this.scene = scene;
    this.enabled = enabled;
    const cfg = visualConfig.lighting;

    this.playerLight = new THREE.PointLight(
      0xffe0a3,
      enabled ? cfg.playerLightIntensity : 0,
      cfg.playerLightDistance,
      1.5,
    );
    if (enabled) {
      this.scene.add(this.playerLight);
      for (let i = 0; i < cfg.poolSize; i++) {
        const light = new THREE.PointLight(0xffb454, 0, cfg.explosionDistance, 1.6);
        light.position.set(0, -9999, 0);
        this.scene.add(light);
        this.pool.push({
          light,
          life: 0,
          maxLife: 0.35,
          peakIntensity: 0,
        });
      }
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    intensity: number,
    distance: number,
    duration: number,
  ): void {
    if (!this.enabled || this.pool.length === 0) return;
    const slot = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;
    slot.light.position.set(x, y, z);
    slot.light.color.setHex(colorHex);
    slot.light.distance = distance;
    slot.light.intensity = intensity;
    slot.life = duration;
    slot.maxLife = Math.max(0.05, duration);
    slot.peakIntensity = intensity;
  }

  public spawnExplosionLight(x: number, y: number, z: number, large: boolean): void {
    const cfg = visualConfig.lighting;
    this.spawnBurst(
      x,
      y + 1.5,
      z,
      large ? 0xff9d3b : 0xffbe63,
      large ? cfg.explosionIntensity : cfg.explosionIntensity * 0.62,
      large ? cfg.explosionDistance : cfg.explosionDistance * 0.72,
      large ? cfg.explosionDuration : cfg.explosionDuration * 0.72,
    );
  }

  public spawnLightningLight(x: number, y: number, z: number): void {
    const cfg = visualConfig.lighting;
    this.spawnBurst(
      x,
      y,
      z,
      0x7dd3fc,
      cfg.lightningIntensity,
      cfg.lightningDistance,
      cfg.lightningDuration,
    );
  }

  public update(
    dt: number,
    time: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    isDashing: boolean,
    isBurning: boolean,
    shiftBurst: boolean,
  ): void {
    if (!this.enabled) return;
    const cfg = visualConfig.lighting;

    this.playerLight.position.set(playerX, playerY + 3.2, playerZ);
    const pulse = 0.9 + 0.1 * Math.sin(time * 5.2);
    let targetIntensity = cfg.playerLightIntensity * pulse;

    if (isBurning) {
      this.targetColor.setHex(0xff7838);
      targetIntensity = cfg.playerBurnIntensity * (0.85 + 0.25 * Math.sin(time * 16));
    } else if (isDashing || shiftBurst) {
      this.targetColor.setHex(0x67e8f9);
      targetIntensity = cfg.playerDashIntensity;
    } else {
      this.targetColor.setHex(0xffe1a8);
    }

    this.playerLight.color.lerp(this.targetColor, Math.min(1, dt * 8));
    this.playerLight.intensity += (targetIntensity - this.playerLight.intensity) * Math.min(1, dt * 9);

    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      if (slot.life <= 0) continue;
      slot.life = Math.max(0, slot.life - dt);
      if (slot.life <= 0) {
        slot.light.intensity = 0;
      } else {
        const t = slot.life / slot.maxLife;
        slot.light.intensity = slot.peakIntensity * t * t;
      }
    }
  }

  public dispose(): void {
    if (!this.enabled) return;
    this.scene.remove(this.playerLight);
    for (const slot of this.pool) {
      this.scene.remove(slot.light);
    }
    this.pool.length = 0;
  }
}
