import type { PassiveId, WeaponId } from './types';

export type SpriteKind =
  | 'player_frigate'
  | 'player_interceptor'
  | 'player_galleon'
  | 'player_lancer'
  | 'player_dreadnought'
  | 'wasp'
  | 'biplane'
  | 'kamikaze'
  | 'gunboat'
  | 'dirigible'
  | 'boss';

export type PropSpriteKind =
  | 'proj_cannon'
  | 'proj_turret'
  | 'proj_rocket'
  | 'proj_mortar'
  | 'proj_harpoon'
  | 'proj_mine'
  | 'proj_enemy'
  | 'xp_cyan'
  | 'xp_emerald'
  | 'xp_gold'
  | 'pickup_chest'
  | 'pickup_xp_crate'
  | 'pickup_heal'
  | 'pickup_magnet'
  | 'fire_cloud'
  | 'sky_island';

export interface SpriteStack {
  kind: string;
  width: number;
  height: number;
  sliceStep: number;
  slices: HTMLCanvasElement[];
  flashSlices: HTMLCanvasElement[];
  shadow: HTMLCanvasElement;
}

type SliceDrawer = (ctx: CanvasRenderingContext2D, z: number, total: number) => void;

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function bakeStack(
  kind: string,
  w: number,
  h: number,
  numSlices: number,
  sliceStep: number,
  drawSlice: SliceDrawer,
): SpriteStack {
  const slices: HTMLCanvasElement[] = [];
  const flashSlices: HTMLCanvasElement[] = [];

  for (let z = 0; z < numSlices; z++) {
    const raw = createCanvas(w, h);
    const rctx = raw.getContext('2d')!;
    rctx.imageSmoothingEnabled = false;
    drawSlice(rctx, z, numSlices);

    const heightRatio = z / Math.max(1, numSlices - 1);
    const aoDarken = Math.pow(1 - heightRatio, 1.45) * 0.38;
    if (aoDarken > 0.01) {
      rctx.globalCompositeOperation = 'source-atop';
      rctx.fillStyle = `rgba(14, 22, 36, ${aoDarken.toFixed(3)})`;
      rctx.fillRect(0, 0, w, h);
    }

    if (heightRatio > 0.72) {
      const topLight = ((heightRatio - 0.72) / 0.28) * 0.16;
      rctx.globalCompositeOperation = 'source-atop';
      rctx.fillStyle = `rgba(255, 248, 225, ${topLight.toFixed(3)})`;
      rctx.fillRect(0, 0, w, h);
    }
    rctx.globalCompositeOperation = 'source-over';
    slices.push(raw);

    const flash = createCanvas(w, h);
    const fctx = flash.getContext('2d')!;
    fctx.drawImage(raw, 0, 0);
    fctx.globalCompositeOperation = 'source-atop';
    fctx.fillStyle = '#fff9eb';
    fctx.fillRect(0, 0, w, h);
    fctx.globalCompositeOperation = 'source-over';
    flashSlices.push(flash);
  }

  const shadow = createCanvas(w + 14, h + 14);
  const sctx = shadow.getContext('2d')!;
  const composite = createCanvas(w, h);
  const cctx = composite.getContext('2d')!;
  for (let z = 0; z < numSlices; z += 2) {
    cctx.drawImage(slices[z], 0, 0);
  }
  cctx.globalCompositeOperation = 'source-in';
  cctx.fillStyle = '#111d2b';
  cctx.fillRect(0, 0, w, h);
  cctx.globalCompositeOperation = 'source-over';

  sctx.save();
  sctx.globalAlpha = 0.34;
  sctx.filter = 'blur(2.5px)';
  sctx.drawImage(composite, 7, 7);
  sctx.restore();

  return { kind, width: w, height: h, sliceStep, slices, flashSlices, shadow };
}

function drawRoundedHull(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfLen: number,
  halfWid: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.moveTo(cx + halfLen, cy);
  ctx.quadraticCurveTo(cx + halfLen * 0.55, cy - halfWid, cx - halfLen * 0.25, cy - halfWid);
  ctx.lineTo(cx - halfLen * 0.85, cy - halfWid * 0.72);
  ctx.lineTo(cx - halfLen, cy);
  ctx.lineTo(cx - halfLen * 0.85, cy + halfWid * 0.72);
  ctx.lineTo(cx - halfLen * 0.25, cy + halfWid);
  ctx.quadraticCurveTo(cx + halfLen * 0.55, cy + halfWid, cx + halfLen, cy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function buildPlayerFrigate(): SpriteStack {
  const w = 44;
  const h = 32;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('player_frigate', w, h, 18, 1.35, (ctx, z) => {
    if (z <= 3) {
      const t = z / 3;
      drawRoundedHull(ctx, cx, cy, 11 + t * 5, 3 + t * 3.5, '#5b2b1d', '#2b120b');
      return;
    }

    if (z <= 7) {
      const t = (z - 4) / 3;
      const len = 16.5 + t * 1.5;
      const wid = 6.8 + t * 0.9;
      drawRoundedHull(ctx, cx, cy, len, wid, z === 6 ? '#c84630' : '#7b3c25', '#2a120a');

      if (z >= 6) {
        ctx.fillStyle = '#e6b85c';
        ctx.fillRect(cx + len - 2, cy - 1, 5, 2);
      }

      if (z === 6 || z === 7) {
        ctx.fillStyle = '#2c2927';
        for (const ox of [-5, 0, 5]) {
          ctx.fillRect(cx + ox - 1, cy - wid - 2.2, 2.2, 3);
          ctx.fillRect(cx + ox - 1, cy + wid - 0.8, 2.2, 3);
        }
        ctx.fillStyle = '#e7c16a';
        for (const ox of [-5, 0, 5]) {
          ctx.fillRect(cx + ox - 0.5, cy - wid - 0.8, 1.4, 1.2);
          ctx.fillRect(cx + ox - 0.5, cy + wid - 0.4, 1.4, 1.2);
        }
      }
      return;
    }

    if (z <= 9) {
      drawRoundedHull(ctx, cx, cy, 17, 7.2, '#b98955', '#4a2515');
      ctx.fillStyle = z === 9 ? '#d94832' : '#9c3123';
      ctx.fillRect(cx - 15, cy - 5, 6, 10);
      ctx.fillStyle = '#e6b85c';
      ctx.fillRect(cx + 12, cy - 1.3, 6.5, 2.6);
      ctx.fillStyle = '#4e2a17';
      ctx.fillRect(cx - 4, cy - 1.5, 3, 3);
      ctx.fillRect(cx + 5, cy - 1.5, 3, 3);
      return;
    }

    if (z <= 15) {
      const sailCurve = Math.sin(((z - 10) / 5) * Math.PI);
      const mainHalfSpan = 10 + sailCurve * 3.5;
      const foreHalfSpan = 8 + sailCurve * 2.5;
      const billow = 1.6 + sailCurve * 2.2;

      ctx.beginPath();
      ctx.moveTo(cx - 3.5, cy - mainHalfSpan);
      ctx.quadraticCurveTo(cx - 3.5 + billow, cy, cx - 3.5, cy + mainHalfSpan);
      ctx.lineTo(cx - 6.2, cy + mainHalfSpan - 1);
      ctx.quadraticCurveTo(cx - 6.2 + billow, cy, cx - 6.2, cy - mainHalfSpan + 1);
      ctx.closePath();
      ctx.fillStyle = '#f8f2e1';
      ctx.fill();
      ctx.strokeStyle = '#7e6c54';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.fillStyle = '#d8382c';
      ctx.fillRect(cx - 5.4 + billow * 0.65, cy - 3.2, 2.5, 6.4);

      ctx.beginPath();
      ctx.moveTo(cx + 6.5, cy - foreHalfSpan);
      ctx.quadraticCurveTo(cx + 6.5 + billow * 0.9, cy, cx + 6.5, cy + foreHalfSpan);
      ctx.lineTo(cx + 4.2, cy + foreHalfSpan - 1);
      ctx.quadraticCurveTo(cx + 4.2 + billow * 0.9, cy, cx + 4.2, cy - foreHalfSpan + 1);
      ctx.closePath();
      ctx.fillStyle = '#f4ecda';
      ctx.fill();
      ctx.strokeStyle = '#7e6c54';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.fillStyle = '#5d341c';
      ctx.fillRect(cx - 5, cy - 1.2, 2.4, 2.4);
      ctx.fillRect(cx + 5, cy - 1.2, 2.4, 2.4);
      return;
    }

    ctx.fillStyle = '#d4a24c';
    ctx.fillRect(cx - 5.5, cy - 1.5, 3, 3);
    ctx.fillRect(cx + 4.5, cy - 1.5, 3, 3);
    if (z === 17) {
      ctx.fillStyle = '#e23b2e';
      ctx.fillRect(cx - 10, cy - 1, 5, 2);
      ctx.fillRect(cx + 1, cy - 1, 4, 2);
    }
  });
}

function buildPlayerInterceptor(): SpriteStack {
  const w = 44;
  const h = 36;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('player_interceptor', w, h, 14, 1.3, (ctx, z) => {

    if (z <= 2) {
      drawRoundedHull(ctx, cx + 2, cy, 10 + z * 2, 2.8 + z * 0.8, '#283647', '#111822');
      return;
    }

    if (z >= 3 && z <= 6) {
      if (z === 4 || z === 5) {
        ctx.beginPath();
        ctx.moveTo(cx + 9, cy);
        ctx.lineTo(cx - 4, cy - 16);
        ctx.lineTo(cx - 10, cy - 14);
        ctx.lineTo(cx - 4, cy);
        ctx.lineTo(cx - 10, cy + 14);
        ctx.lineTo(cx - 4, cy + 16);
        ctx.closePath();
        ctx.fillStyle = z === 5 ? '#d93829' : '#9c251c';
        ctx.fill();

        ctx.fillStyle = '#f5c249';
        ctx.fillRect(cx - 8, cy - 15, 5, 3);
        ctx.fillRect(cx - 8, cy + 12, 5, 3);
        ctx.fillStyle = '#faf3e3';
        ctx.fillRect(cx - 5, cy - 10, 4, 2);
        ctx.fillRect(cx - 5, cy + 8, 4, 2);
      }

      drawRoundedHull(ctx, cx + 2, cy, 17, 4.4, z >= 5 ? '#e04231' : '#b42c22', '#2b100c');

      ctx.fillStyle = '#eab64d';
      ctx.fillRect(cx + 14, cy - 2.5, 5, 5);

      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 18, cy - 7, 13, 2.4);
      ctx.fillRect(cx - 18, cy + 4.6, 13, 2.4);
      if (z === 5 || z === 6) {
        ctx.fillStyle = '#f5c249';
        ctx.fillRect(cx - 19, cy - 7, 3, 14);
      }
      return;
    }

    if (z >= 7 && z <= 10) {
      if (z <= 8) {
        drawRoundedHull(ctx, cx + 1, cy, 12, 3.2, '#b92e22', '#26100e');

        ctx.fillStyle = z === 8 ? '#bae6fd' : '#38bdf8';
        ctx.fillRect(cx - 1, cy - 2.2, 8, 4.4);
        ctx.fillStyle = '#eab64d';
        ctx.fillRect(cx + 3, cy - 2.2, 1.4, 4.4);
      }

      ctx.fillStyle = z >= 9 ? '#f5c249' : '#d93829';
      ctx.fillRect(cx - 18, cy - 7.5, 5, 2);
      ctx.fillRect(cx - 18, cy + 5.5, 5, 2);
      return;
    }

    const span = z === 12 ? 12 : 9;
    ctx.fillStyle = '#faf3e2';
    ctx.fillRect(cx - 2, cy - span, 4.5, span * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx - 1, cy - 4, 2.5, 8);
  });
}

function buildPlayerGalleon(): SpriteStack {
  const w = 48;
  const h = 36;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('player_galleon', w, h, 20, 1.38, (ctx, z) => {
    if (z <= 4) {
      const t = z / 4;
      drawRoundedHull(ctx, cx, cy, 12 + t * 6.5, 4 + t * 5, '#3b261e', '#1a100c');
      return;
    }

    if (z <= 9) {
      const len = 19;
      const wid = 9.2;
      drawRoundedHull(
        ctx,
        cx,
        cy,
        len,
        wid,
        z === 7 ? '#3d4c5e' : z === 8 ? '#d49d40' : '#5e3422',
        '#191e26',
      );

      ctx.fillStyle = '#eab64d';
      ctx.fillRect(cx + len - 2, cy - 2.5, 6, 5);

      if (z >= 6 && z <= 8) {
        ctx.fillStyle = '#2d3744';
        ctx.fillRect(cx - 7, cy - wid - 2.5, 13, 3);
        ctx.fillRect(cx - 7, cy + wid - 0.5, 13, 3);
        ctx.fillStyle = '#f4c55b';
        ctx.fillRect(cx - 5, cy - wid - 1.5, 9, 1.4);
        ctx.fillRect(cx - 5, cy + wid + 0.2, 9, 1.4);
      }
      return;
    }

    if (z <= 12) {
      drawRoundedHull(ctx, cx, cy, 18, 8.2, '#a37748', '#332014');

      ctx.fillStyle = z === 12 ? '#46586d' : '#2d3948';
      ctx.fillRect(cx - 17, cy - 6.5, 9, 13);
      ctx.fillStyle = '#e7b958';
      ctx.fillRect(cx - 16, cy - 5.5, 7, 1.5);
      ctx.fillRect(cx - 16, cy + 4, 7, 1.5);
      return;
    }

    if (z <= 18) {
      const curve = Math.sin(((z - 13) / 5) * Math.PI);
      const span = 11 + curve * 4;
      const billow = 1.8 + curve * 2.2;

      ctx.beginPath();
      ctx.moveTo(cx - 2, cy - span);
      ctx.quadraticCurveTo(cx - 2 + billow, cy, cx - 2, cy + span);
      ctx.lineTo(cx - 5.5, cy + span - 1);
      ctx.quadraticCurveTo(cx - 5.5 + billow, cy, cx - 5.5, cy - span + 1);
      ctx.closePath();
      ctx.fillStyle = '#f3ebd8';
      ctx.fill();
      ctx.fillStyle = '#c89535';
      ctx.fillRect(cx - 4.5 + billow * 0.6, cy - 4.5, 3, 9);

      ctx.fillStyle = '#ebe1cc';
      ctx.fillRect(cx + 6, cy - (span - 3), 3.2, (span - 3) * 2);
      return;
    }

    ctx.fillStyle = '#f0c258';
    ctx.fillRect(cx - 4, cy - 2, 3.5, 4);
    ctx.fillRect(cx + 6, cy - 1.5, 3, 3);
  });
}

function buildPlayerLancer(): SpriteStack {
  const w = 48;
  const h = 34;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('player_lancer', w, h, 15, 1.32, (ctx, z) => {
    if (z <= 3) {
      const t = z / 3;
      drawRoundedHull(ctx, cx, cy, 13 + t * 6, 3 + t * 2.6, '#1e3a4c', '#0b1822');
      return;
    }

    if (z <= 8) {
      drawRoundedHull(ctx, cx + 1, cy, 19, 5.5, z === 6 ? '#38bdf8' : '#334e68', '#0d1b28');
      ctx.fillStyle = '#e2f1f8';
      ctx.fillRect(cx + 14, cy - 1.5, 9, 3);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(cx + 16, cy - 0.8, 7, 1.6);

      if (z >= 5 && z <= 7) {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(cx + 4, cy - 4);
        ctx.lineTo(cx - 10, cy - 15);
        ctx.lineTo(cx - 14, cy - 12);
        ctx.lineTo(cx - 4, cy - 4);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx + 4, cy + 4);
        ctx.lineTo(cx - 10, cy + 15);
        ctx.lineTo(cx - 14, cy + 12);
        ctx.lineTo(cx - 4, cy + 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - 9, cy - 13, 3, 2);
        ctx.fillRect(cx - 9, cy + 11, 3, 2);
      }
      return;
    }

    if (z <= 10) {
      drawRoundedHull(ctx, cx - 2, cy, 12, 3.8, '#cbd5e1', '#1e293b');
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 4, cy - 2, 7, 4);
      return;
    }

    const finH = 15 - z;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(cx - 8, cy - 1.2, 10, 2.4);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(cx - 6, cy - finH * 1.4, 3, finH * 2.8);
  });
}

function buildPlayerDreadnought(): SpriteStack {
  const w = 52;
  const h = 40;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('player_dreadnought', w, h, 20, 1.42, (ctx, z) => {
    if (z <= 4) {
      const t = z / 4;
      drawRoundedHull(ctx, cx, cy, 14 + t * 7, 5 + t * 6, '#1f162e', '#0c0814');
      return;
    }

    if (z <= 10) {
      drawRoundedHull(
        ctx,
        cx,
        cy,
        21,
        10.5,
        z === 7 ? '#5b21b6' : z === 9 ? '#eab308' : '#2e2244',
        '#110b1c',
      );
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx + 17, cy - 3.5, 6, 7);
      if (z >= 6 && z <= 9) {
        ctx.fillStyle = '#1e1b2e';
        ctx.fillRect(cx - 9, cy - 14.5, 16, 4);
        ctx.fillRect(cx - 9, cy + 10.5, 16, 4);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(cx - 6, cy - 13.5, 10, 2);
        ctx.fillRect(cx - 6, cy + 11.5, 10, 2);
      }
      return;
    }

    if (z <= 13) {
      drawRoundedHull(ctx, cx - 1, cy, 17, 8.2, '#43305e', '#1a1029');
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - 10, cy - 5, 8, 10);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx + 2, cy - 3, 6, 6);
      return;
    }

    const sailW = Math.max(4, 15 - (z - 13) * 1.4);
    ctx.fillStyle = z % 2 === 0 ? '#ede9fe' : '#ddd6fe';
    ctx.fillRect(cx - 5, cy - sailW, 3.5, sailW * 2);
    ctx.fillRect(cx + 6, cy - sailW * 0.85, 3, sailW * 1.7);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(cx - 4.5, cy - 1.5, 2.5, 3);
  });
}

function buildEnemyWasp(): SpriteStack {
  const w = 20;
  const h = 20;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('wasp', w, h, 7, 1.1, (ctx, z) => {
    if (z >= 1 && z <= 3) {
      ctx.beginPath();
      ctx.moveTo(cx + 7, cy);
      ctx.lineTo(cx - 5, cy - 8);
      ctx.lineTo(cx - 7, cy - 6);
      ctx.lineTo(cx - 4, cy);
      ctx.lineTo(cx - 7, cy + 6);
      ctx.lineTo(cx - 5, cy + 8);
      ctx.closePath();
      ctx.fillStyle = z === 3 ? '#2c8c68' : '#1d664c';
      ctx.fill();

      ctx.fillStyle = '#f5c044';
      ctx.fillRect(cx - 6, cy - 8, 3, 2);
      ctx.fillRect(cx - 6, cy + 6, 3, 2);
    }

    if (z >= 1 && z <= 5) {
      ctx.fillStyle = z >= 4 ? '#d94b34' : '#263847';
      ctx.fillRect(cx - 6, cy - 2, 13, 4);
      ctx.fillStyle = '#f4c553';
      ctx.fillRect(cx + 6, cy - 1, 3, 2);
    }

    if (z >= 4) {
      ctx.fillStyle = '#141e28';
      ctx.fillRect(cx - 1, cy - 1, 4, 2);
      ctx.fillStyle = '#f5c044';
      ctx.fillRect(cx - 8, cy - 1, 3, 2);
    }
  });
}

function buildEnemyKamikaze(): SpriteStack {
  const w = 26;
  const h = 20;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('kamikaze', w, h, 10, 1.2, (ctx, z) => {
    if (z >= 2 && z <= 4) {
      ctx.fillStyle = '#472a28';
      ctx.fillRect(cx - 7, cy - 8, 7, 16);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(cx - 7, cy - 8, 3, 3);
      ctx.fillRect(cx - 7, cy + 5, 3, 3);
    }

    const t = Math.sin(((z + 0.5) / 10) * Math.PI);
    const halfWid = Math.max(2, Math.round(2.5 + t * 3.5));
    const halfLen = Math.max(5, Math.round(7.5 + t * 3.5));
    drawRoundedHull(
      ctx,
      cx,
      cy,
      halfLen,
      halfWid,
      z % 2 === 0 ? '#a82c24' : '#7d1f1a',
      '#281010',
    );

    if (z >= 2 && z <= 7) {
      ctx.fillStyle = '#f3b744';
      ctx.fillRect(cx - 4, cy - halfWid, 2, halfWid * 2);
      ctx.fillRect(cx + 2, cy - halfWid, 2, halfWid * 2);
    }

    if (z >= 3 && z <= 6) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx + halfLen - 1, cy - 2, 4, 4);
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(cx + halfLen + 2, cy - 1, 2, 2);
    }

    if (z >= 3 && z <= 6) {
      ctx.fillStyle = '#252b34';
      ctx.fillRect(cx - halfLen - 2, cy - 2.5, 3, 5);
    }

    if (z >= 7) {
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(cx - 9, cy - 1, 5, 2);
    }
  });
}

function buildEnemyBiplane(): SpriteStack {
  const w = 30;
  const h = 30;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('biplane', w, h, 11, 1.2, (ctx, z) => {
    if (z === 0) {
      ctx.fillStyle = '#2c3542';
      ctx.fillRect(cx + 2, cy - 4, 5, 1.5);
      ctx.fillRect(cx + 2, cy + 2.5, 5, 1.5);
      return;
    }

    if (z <= 2) {
      ctx.fillStyle = '#255c8a';
      ctx.fillRect(cx - 2, cy - 11, 6, 22);
      ctx.fillStyle = '#f0a52b';
      ctx.fillRect(cx - 2, cy - 11, 6, 3);
      ctx.fillRect(cx - 2, cy + 8, 6, 3);
    }

    if (z >= 2 && z <= 6) {
      ctx.fillStyle = z >= 5 ? '#3574a8' : '#1f4970';
      ctx.beginPath();
      ctx.moveTo(cx + 11, cy);
      ctx.lineTo(cx + 6, cy - 3);
      ctx.lineTo(cx - 10, cy - 2);
      ctx.lineTo(cx - 12, cy);
      ctx.lineTo(cx - 10, cy + 2);
      ctx.lineTo(cx + 6, cy + 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e8b44c';
      ctx.fillRect(cx + 8, cy - 2, 3, 4);
      if (z === 4) {
        ctx.fillStyle = '#d9e3ec';
        ctx.fillRect(cx + 11.5, cy - 5, 1.4, 10);
      }

      if (z === 4 || z === 5) {
        ctx.fillStyle = '#255c8a';
        ctx.fillRect(cx - 12, cy - 5.5, 3.5, 11);
      }

      if (z >= 5) {
        ctx.fillStyle = '#151c26';
        ctx.fillRect(cx - 3, cy - 1.6, 4, 3.2);
      }
    }

    if (z >= 3 && z <= 6) {
      ctx.fillStyle = '#332920';
      ctx.fillRect(cx + 0.5, cy - 8, 1.5, 1.5);
      ctx.fillRect(cx + 0.5, cy + 6.5, 1.5, 1.5);
    }

    if (z === 7 || z === 8) {
      ctx.fillStyle = '#2d6ea3';
      ctx.fillRect(cx - 1.5, cy - 13, 6.5, 26);
      ctx.fillStyle = '#f4b23c';
      ctx.fillRect(cx - 1.5, cy - 13, 6.5, 3.5);
      ctx.fillRect(cx - 1.5, cy + 9.5, 6.5, 3.5);
      ctx.fillStyle = '#e04136';
      ctx.fillRect(cx + 0.5, cy - 8.5, 2.5, 2.5);
      ctx.fillRect(cx + 0.5, cy + 6, 2.5, 2.5);
    }

    if (z >= 6) {
      ctx.fillStyle = '#f0a52b';
      ctx.fillRect(cx - 12, cy - 1, 4, 2);
    }
  });
}

function buildEnemyGunboat(): SpriteStack {
  const w = 40;
  const h = 30;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('gunboat', w, h, 15, 1.3, (ctx, z) => {
    if (z <= 3) {
      const t = z / 3;
      drawRoundedHull(ctx, cx, cy, 10 + t * 5, 4 + t * 3.2, '#3a4654', '#1a2029');
      return;
    }

    if (z <= 8) {
      drawRoundedHull(ctx, cx, cy, 16, 7.6, z === 6 ? '#c43e2d' : '#4d5c6e', '#1e2530');
      if (z === 6 || z === 7) {
        ctx.fillStyle = '#1f2329';
        for (const ox of [-5, 1, 7]) {
          ctx.fillRect(cx + ox - 1, cy - 10, 2.4, 3);
          ctx.fillRect(cx + ox - 1, cy + 7, 2.4, 3);
        }
      }
      if (z >= 5) {
        ctx.fillStyle = '#d99838';
        ctx.fillRect(cx + 14, cy - 2, 4, 4);
      }
      return;
    }

    if (z <= 12) {
      if (z === 9) {
        drawRoundedHull(ctx, cx, cy, 15, 6.8, '#667587', '#26303d');
      }
      ctx.fillStyle = '#3a4554';
      ctx.fillRect(cx - 8, cy - 4.5, 12, 9);
      ctx.fillStyle = '#d44835';
      ctx.fillRect(cx - 7, cy - 3.5, 10, 7);
      if (z === 11) {
        ctx.fillStyle = '#f5c762';
        ctx.fillRect(cx + 2, cy - 2.5, 2, 5);
      }
      return;
    }

    ctx.fillStyle = '#252c36';
    ctx.fillRect(cx - 6, cy - 3, 3.5, 2.4);
    ctx.fillRect(cx - 6, cy + 0.6, 3.5, 2.4);
    if (z === 14) {
      ctx.fillStyle = '#e06034';
      ctx.fillRect(cx - 5.2, cy - 2.4, 2, 1.2);
      ctx.fillRect(cx - 5.2, cy + 1.2, 2, 1.2);
    }
  });
}

function buildEnemyDirigible(): SpriteStack {
  const w = 48;
  const h = 34;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('dirigible', w, h, 20, 1.35, (ctx, z) => {
    if (z <= 3) {
      drawRoundedHull(ctx, cx, cy, 8, 3.2, '#694127', '#2b190d');
      if (z === 2) {
        ctx.fillStyle = '#e8b954';
        ctx.fillRect(cx - 4, cy - 4.2, 8, 8.4);
      }
      return;
    }

    if (z <= 5) {
      ctx.fillStyle = '#4e4237';
      ctx.fillRect(cx - 5, cy - 2, 1.5, 4);
      ctx.fillRect(cx + 4, cy - 2, 1.5, 4);
      return;
    }

    const t = (z - 6) / 13;
    const radiusFactor = Math.sin(t * Math.PI);
    const rx = 10 + radiusFactor * 11.5;
    const ry = 4.5 + radiusFactor * 7.2;

    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = t > 0.55 ? '#9e2b36' : '#781f29';
    ctx.fill();
    ctx.strokeStyle = '#331016';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#d9a94e';
    for (const bx of [-9, -2, 5]) {
      if (Math.abs(bx) < rx - 2) {
        const spanY = Math.sqrt(Math.max(0, 1 - (bx * bx) / (rx * rx))) * ry;
        ctx.fillRect(cx + bx, cy - spanY, 1.8, spanY * 2);
      }
    }

    if (z >= 10 && z <= 14) {
      ctx.fillStyle = '#d49a3a';
      ctx.fillRect(cx - rx - 3, cy - ry * 0.85, 5, 2.5);
      ctx.fillRect(cx - rx - 3, cy + ry * 0.85 - 2.5, 5, 2.5);
    }

    if (z >= 16) {
      ctx.fillStyle = '#e3ae48';
      ctx.fillRect(cx - 12, cy - 1.2, 6, 2.4);
    }
  });
}

function buildBossDreadnought(): SpriteStack {
  const w = 68;
  const h = 54;
  const cx = w / 2;
  const cy = h / 2;

  return bakeStack('boss', w, h, 24, 1.45, (ctx, z) => {
    if (z <= 6) {
      const t = z / 6;
      drawRoundedHull(ctx, cx, cy, 18 + t * 11, 7 + t * 5.5, '#2b323d', '#11161d');
      return;
    }

    if (z <= 14) {
      drawRoundedHull(ctx, cx, cy, 29, 12.5, z % 2 === 0 ? '#3f4959' : '#323a47', '#131820');

      if (z === 9 || z === 10) {
        ctx.fillStyle = '#c83428';
        ctx.fillRect(cx - 22, cy - 11.5, 38, 2.5);
        ctx.fillRect(cx - 22, cy + 9, 38, 2.5);
      }

      if (z === 10 || z === 11) {
        ctx.fillStyle = '#1b1f26';
        for (const ox of [-14, -6, 2, 10]) {
          ctx.fillRect(cx + ox - 1.5, cy - 16, 3, 4.5);
          ctx.fillRect(cx + ox - 1.5, cy + 11.5, 3, 4.5);
        }
      }

      const podT = (z - 7) / 7;
      const podScale = Math.sin(podT * Math.PI);
      if (podScale > 0.15) {
        const prx = 11 + podScale * 7;
        const pry = 3 + podScale * 3.2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(cx - 2, cy + side * 19, prx, pry, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#8b242c';
          ctx.fill();
          ctx.strokeStyle = '#d9a446';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.fillStyle = '#b98b3e';
        ctx.fillRect(cx - 8, cy - 18, 3, 36);
        ctx.fillRect(cx + 4, cy - 18, 3, 36);
      }

      ctx.fillStyle = '#e3b24d';
      ctx.fillRect(cx + 25, cy - 3, 7, 6);
      return;
    }

    if (z <= 20) {
      drawRoundedHull(ctx, cx - 2, cy, 18, 8.5, '#4c5769', '#1b212c');
      ctx.fillStyle = '#d43c2c';
      ctx.fillRect(cx - 12, cy - 5.5, 18, 11);
      if (z >= 18) {
        ctx.fillStyle = '#f2be52';
        ctx.fillRect(cx + 3, cy - 4, 3, 8);
      }
      return;
    }

    ctx.fillStyle = '#252c36';
    ctx.fillRect(cx - 11, cy - 4.5, 4.5, 3.5);
    ctx.fillRect(cx - 11, cy + 1, 4.5, 3.5);
    ctx.fillStyle = '#e8b64d';
    ctx.fillRect(cx - 2, cy - 3.5, 7, 7);
    if (z === 23) {
      ctx.fillStyle = '#f25738';
      ctx.fillRect(cx - 10, cy - 3.5, 2.5, 1.5);
      ctx.fillRect(cx - 10, cy + 2, 2.5, 1.5);
    }
  });
}

function buildWeaponBroadsideCannons(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('broadside_cannons', w, h, 8, 1.0, (ctx, z) => {
    if (z <= 2) {
      ctx.fillStyle = '#5c2d1c';
      ctx.fillRect(cx - 5, cy - 4, 9, 8);
      if (z <= 1) {
        ctx.fillStyle = '#221c18';
        ctx.fillRect(cx - 4, cy - 5, 2, 1);
        ctx.fillRect(cx + 1, cy - 5, 2, 1);
        ctx.fillRect(cx - 4, cy + 4, 2, 1);
        ctx.fillRect(cx + 1, cy + 4, 2, 1);
      }
    }
    if (z >= 2 && z <= 7) {
      const thick = z === 4 || z === 5 ? 5 : 3;
      const y0 = Math.floor(cy - thick / 2);
      ctx.fillStyle = '#333b46';
      ctx.fillRect(cx - 6, y0, 12, thick);
      ctx.fillStyle = '#eab74e';
      ctx.fillRect(cx - 6, y0, 2, thick);
      ctx.fillRect(cx + 4, y0, 3, thick);
      if (z === 4 || z === 5) {
        ctx.fillStyle = '#181c22';
        ctx.fillRect(cx + 6, cy - 1, 1, 2);
      }
    }
  });
}

function buildWeaponSkyTurret(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('sky_turret', w, h, 9, 1.0, (ctx, z) => {
    if (z <= 2) {
      ctx.fillStyle = '#374759';
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
    }
    if (z >= 3 && z <= 7) {
      ctx.fillStyle = '#2c4257';
      ctx.fillRect(cx - 5, cy - 4, 8, 8);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(cx - 3, cy - 2, 3, 4);
      if (z >= 4 && z <= 6) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(cx + 2, cy - 3, 6, 2);
        ctx.fillRect(cx + 2, cy + 1, 6, 2);
        ctx.fillStyle = '#f4c052';
        ctx.fillRect(cx + 5, cy - 3, 2, 6);
      }
    }
    if (z === 8) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  });
}

function buildWeaponBladeOrbitals(): SpriteStack {
  const w = 18;
  const h = 18;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('blade_orbitals', w, h, 6, 1.0, (ctx, z) => {
    ctx.fillStyle = z >= 3 ? '#f4c65c' : '#a3722b';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);

    if (z >= 1 && z <= 4) {
      const edgeCol = z === 3 ? '#f8fafc' : '#cbd5e1';
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx - 7, cy - 2, 14, 4);
      ctx.fillRect(cx - 2, cy - 7, 4, 14);
      ctx.fillStyle = edgeCol;
      ctx.fillRect(cx + 4, cy - 4, 4, 3);
      ctx.fillRect(cx - 8, cy + 1, 4, 3);
      ctx.fillRect(cx + 1, cy + 4, 3, 4);
      ctx.fillRect(cx - 4, cy - 8, 3, 4);
      if (z === 2 || z === 3) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - 1, cy - 1, 2, 2);
      }
    }
  });
}

function buildWeaponHomingRockets(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('homing_rockets', w, h, 9, 1.0, (ctx, z) => {
    if (z <= 1) {
      ctx.fillStyle = '#333b46';
      ctx.fillRect(cx - 4, cy - 5, 8, 10);
    }
    if (z >= 2 && z <= 7) {
      for (const oy of [-3, 3]) {
        ctx.fillStyle = z % 2 === 0 ? '#9c2c24' : '#c93c2d';
        ctx.fillRect(cx - 6, cy + oy - 2, 10, 4);
        ctx.fillStyle = '#ebb64d';
        ctx.fillRect(cx - 4, cy + oy - 2, 2, 4);
        ctx.fillRect(cx + 1, cy + oy - 2, 2, 4);
        if (z >= 3 && z <= 6) {
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(cx + 4, cy + oy - 1, 3, 2);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(cx + 6, cy + oy - 1, 2, 2);
        }
      }
      ctx.fillStyle = '#2b323d';
      ctx.fillRect(cx - 4, cy - 1, 7, 2);
    }
    if (z === 8) {
      ctx.fillStyle = '#f97316';
      ctx.fillRect(cx - 3, cy - 4, 5, 8);
    }
  });
}

function buildWeaponTeslaSpire(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('tesla_spire', w, h, 11, 1.0, (ctx, z) => {
    if (z <= 2) {
      ctx.fillStyle = '#2b3544';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
    }
    if (z >= 3 && z <= 7) {
      const r = z % 2 === 1 ? 4 : 2;
      ctx.fillStyle = z % 2 === 1 ? '#ea8c38' : '#334155';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      if (z % 2 === 1) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - 1, cy - 1, 2, 2);
      }
    }
    if (z >= 8) {
      const r = z === 9 ? 3 : 2;
      ctx.fillStyle = z === 10 ? '#e0f2fe' : '#38bdf8';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    }
  });
}

function buildWeaponFlakMortar(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('flak_mortar', w, h, 9, 1.0, (ctx, z) => {
    if (z <= 2) {
      ctx.fillStyle = '#5c2d1c';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.fillStyle = '#28303b';
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
    }
    if (z >= 3 && z <= 7) {
      const r = z >= 6 ? 5 : 4;
      ctx.fillStyle = z === 5 ? '#c43e2d' : '#2f3742';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      if (z === 7) {
        ctx.fillStyle = '#e8b64d';
        ctx.fillRect(cx - 5, cy - 5, 10, 10);
      }
      if (z >= 5) {
        ctx.fillStyle = z === 7 ? '#fde047' : '#f97316';
        ctx.fillRect(cx - 3, cy - 3, 6, 6);
      }
    }
    if (z === 8) {
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    }
  });
}

function buildWeaponWindBoomerang(): SpriteStack {
  const w = 18;
  const h = 18;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('wind_boomerang', w, h, 5, 1.0, (ctx, z) => {
    const mainCol = z >= 3 ? '#fde047' : z === 2 ? '#eab308' : '#a16207';
    ctx.fillStyle = mainCol;
    ctx.fillRect(cx + 1, cy - 7, 4, 4);
    ctx.fillRect(cx - 2, cy - 5, 5, 4);
    ctx.fillRect(cx - 5, cy - 2, 6, 4);
    ctx.fillRect(cx - 2, cy + 1, 5, 4);
    ctx.fillRect(cx + 1, cy + 3, 4, 4);
    if (z === 2 || z === 3) {
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(cx + 3, cy - 7, 2, 3);
      ctx.fillRect(cx + 3, cy + 4, 2, 3);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(cx - 4, cy - 1, 3, 2);
    }
  });
}

function buildWeaponEscortDrone(): SpriteStack {
  const w = 18;
  const h = 18;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('escort_drone', w, h, 8, 1.0, (ctx, z) => {
    if (z === 1 || z === 2) {
      ctx.fillStyle = '#10b981';
      ctx.fillRect(cx - 2, cy - 7, 4, 14);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 2, cy - 7, 4, 2);
      ctx.fillRect(cx - 2, cy + 5, 4, 2);
    }
    if (z >= 2 && z <= 5) {
      ctx.fillStyle = '#047857';
      ctx.fillRect(cx - 6, cy - 2, 12, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx + 5, cy - 1, 3, 2);
      if (z === 4) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(cx - 7, cy - 4, 3, 8);
      }
    }
    if (z === 5 || z === 6) {
      ctx.fillStyle = '#34d399';
      ctx.fillRect(cx - 2, cy - 8, 5, 16);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 2, cy - 8, 5, 2);
      ctx.fillRect(cx - 2, cy + 6, 5, 2);
    }
    if (z >= 6) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 7, cy - 1, 3, 2);
    }
  });
}

function buildWeaponGaleHarpoon(): SpriteStack {
  const w = 18;
  const h = 18;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('gale_harpoon', w, h, 8, 1.0, (ctx, z) => {
    if (z <= 2) {
      ctx.fillStyle = '#7c4e24';
      ctx.fillRect(cx - 7, cy - 2, 10, 4);
      ctx.fillStyle = '#d9a648';
      ctx.fillRect(cx - 8, cy - 3, 3, 6);
    }
    if (z >= 2 && z <= 6) {
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(cx - 5, cy - 1, 12, 2);
      ctx.fillStyle = '#99f6e4';
      ctx.fillRect(cx + 4, cy - 3, 3, 6);
      ctx.fillStyle = '#f0fdfa';
      ctx.fillRect(cx + 6, cy - 1, 3, 2);
    }
    if (z >= 4 && z <= 6) {
      ctx.fillStyle = '#e4be73';
      ctx.fillRect(cx - 4, cy - 3, 4, 6);
    }
  });
}

function buildWeaponSkyMines(): SpriteStack {
  const w = 18;
  const h = 18;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('sky_mines', w, h, 9, 1.0, (ctx, z) => {
    const r = z === 0 || z === 8 ? 2 : z === 1 || z === 7 ? 4 : 5;
    ctx.fillStyle = z >= 5 ? '#475569' : '#1e293b';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (z === 4) {
      ctx.fillStyle = '#d9a648';
      ctx.fillRect(cx - 7, cy - 1, 14, 2);
      ctx.fillRect(cx - 1, cy - 7, 2, 14);
    }
    if (z >= 3 && z <= 5) {
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
    if (z === 8) {
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    }
  });
}

function buildPassiveMagnetCompass(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('magnet_compass', w, h, 9, 1.0, (ctx, z) => {

    if (z <= 2) {
      ctx.fillStyle = '#b4832c';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
    }

    if (z >= 3) {

      if (z <= 4) {
        ctx.fillStyle = '#d93829';
        ctx.fillRect(cx - 5, cy - 5, 4, 10);
      }

      ctx.fillStyle = z >= 7 ? '#38bdf8' : '#e04231';
      ctx.fillRect(cx - 5, cy - 5, 8, 3);
      ctx.fillRect(cx - 5, cy + 2, 8, 3);

      ctx.fillStyle = z === 8 ? '#e0f2fe' : '#cbd5e1';
      ctx.fillRect(cx + 3, cy - 5, 3, 3);
      ctx.fillRect(cx + 3, cy + 2, 3, 3);
    }
  });
}

function buildPassiveRapidBreech(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('rapid_breech', w, h, 8, 1.0, (ctx, z) => {

    const drawGear = (gx: number, gy: number, r: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(gx - r, gy - r + 1, r * 2, r * 2 - 2);
      ctx.fillRect(gx - r + 1, gy - r, r * 2 - 2, r * 2);

      ctx.fillRect(gx - 1, gy - r - 1, 2, r * 2 + 2);
      ctx.fillRect(gx - r - 1, gy - 1, r * 2 + 2, 2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx - 1, gy - 1, 2, 2);
    };
    if (z <= 4) {
      drawGear(cx - 2, cy - 1, 4, z % 2 === 0 ? '#d9a441' : '#f3c75f');
    }
    if (z >= 3 && z <= 7) {
      drawGear(cx + 3, cy + 2, 3, z >= 6 ? '#7dd3fc' : '#eab64d');
    }
    if (z === 7) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 3, cy - 2, 2, 2);
    }
  });
}

function buildPassivePowderKeg(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('powder_keg', w, h, 10, 1.0, (ctx, z) => {

    if (z <= 7) {
      const r = z === 0 || z === 7 ? 4 : 5;
      ctx.fillStyle = z === 2 || z === 5 ? '#334155' : '#854d27';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      if (z === 3 || z === 4) {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(cx - r, cy - 2, r * 2, 4);
      }

      if (z === 2 || z === 5) {
        ctx.fillStyle = '#f5c249';
        ctx.fillRect(cx - r, cy - 1, 1, 2);
        ctx.fillRect(cx + r - 1, cy - 1, 1, 2);
      }
    }

    if (z === 8) {
      ctx.fillStyle = '#d6c3a5';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(cx, cy - 2, 2, 2);
    }
    if (z === 9) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 1, cy - 3, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, cy - 2, 1, 1);
    }
  });
}

function buildPassiveMultishotRack(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('multishot_rack', w, h, 9, 1.0, (ctx, z) => {

    if (z <= 2) {
      ctx.fillStyle = '#2d3748';
      ctx.fillRect(cx - 6, cy - 5, 12, 10);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(cx - 5, cy - 4, 10, 8);
    }

    if (z >= 2) {
      const shells: Array<[number, number]> = [
        [-3, -2],
        [3, -2],
        [0, 3],
      ];
      for (const [ox, oy] of shells) {
        const sx = cx + ox;
        const sy = cy + oy;
        if (z <= 5) {
          ctx.fillStyle = '#eab64d';
          ctx.fillRect(sx - 2, sy - 2, 4, 4);
        } else if (z <= 7) {
          ctx.fillStyle = '#f97316';
          ctx.fillRect(sx - 1, sy - 1, 3, 3);
        } else {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(sx - 1, sy - 1, 2, 2);
        }
      }
    }
  });
}

function buildPassiveSpinnakerSails(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('spinnaker_sails', w, h, 10, 1.0, (ctx, z) => {

    ctx.fillStyle = '#6b3a22';
    ctx.fillRect(cx - 4, cy - 1, 2, 2);
    if (z === 1 || z === 8) {
      ctx.fillStyle = '#eab64d';
      ctx.fillRect(cx - 4, cy - 6, 2, 12);
    }

    if (z >= 2 && z <= 8) {
      const t = Math.sin(((z - 2) / 6) * Math.PI);
      const bulge = Math.round(2 + t * 5);
      const span = Math.round(4 + t * 3);
      ctx.fillStyle = '#faf4e6';
      ctx.fillRect(cx - 2, cy - span, bulge, span * 2);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(cx - 2 + bulge - 2, cy - Math.max(2, span - 2), 2, Math.max(4, (span - 2) * 2));
    }
    if (z === 9) {
      ctx.fillStyle = '#34d399';
      ctx.fillRect(cx - 4, cy - 1, 6, 2);
    }
  });
}

function buildPassiveBeatingRigging(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('beating_rigging', w, h, 9, 1.0, (ctx, z) => {

    if (z <= 2) {
      ctx.fillStyle = '#5c331c';
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
      ctx.fillStyle = '#d4a146';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
    if (z >= 3 && z <= 6) {

      ctx.fillStyle = '#eab64d';
      ctx.fillRect(cx - 6, cy - 1, 12, 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx + 3, cy - 3, 4, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(cx - 6, cy - 3, 3, 6);
    }
    if (z >= 7) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 1, cy - 1, 3, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx + 2, cy - 2, 4, 4);
    }
  });
}

function buildPassiveOakPlating(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('oak_plating', w, h, 9, 1.0, (ctx, z) => {

    const halfW = z <= 2 ? 3 + z : z <= 7 ? 5 : 4;
    const thick = 4;
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx - thick / 2 - 1, cy - halfW - 1, thick + 2, halfW * 2 + 2);
    ctx.fillStyle = z % 2 === 0 ? '#854d27' : '#9a5b30';
    ctx.fillRect(cx - thick / 2, cy - halfW, thick, halfW * 2);

    if (z === 4 || z === 5) {
      ctx.fillStyle = '#f4c553';
      ctx.fillRect(cx + 1, cy - halfW, 2, halfW * 2);
    }
    ctx.fillStyle = '#f4c553';
    ctx.fillRect(cx + 1, cy - 1, 2, 2);
  });
}

function buildPassiveRepairCrew(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('repair_crew', w, h, 9, 1.0, (ctx, z) => {

    if (z <= 5) {
      ctx.fillStyle = '#7c3f23';
      ctx.fillRect(cx - 6, cy - 4, 12, 8);
      ctx.fillStyle = '#eab64d';
      ctx.fillRect(cx - 6, cy - 4, 2, 8);
      ctx.fillRect(cx + 4, cy - 4, 2, 8);
      if (z === 4 || z === 5) {

        ctx.fillStyle = '#34d399';
        ctx.fillRect(cx - 3, cy - 1, 6, 2);
        ctx.fillRect(cx - 1, cy - 3, 2, 6);
      }
    }

    if (z >= 6) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(cx - 5, cy - 1, 10, 2);
      ctx.fillStyle = '#eab64d';
      ctx.fillRect(cx + 3, cy - 3, 3, 6);
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(cx - 6, cy - 2, 3, 4);
    }
  });
}

function buildPassiveLuckySextant(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('lucky_sextant', w, h, 9, 1.0, (ctx, z) => {

    if (z <= 2) {
      ctx.fillStyle = '#a16207';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
    }
    if (z >= 2 && z <= 6) {

      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 5, cy - 4, 2, 9);
      ctx.fillRect(cx - 5, cy + 3, 10, 2);
      ctx.fillRect(cx - 3, cy - 3, 2, 2);
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
      ctx.fillRect(cx + 1, cy + 1, 2, 2);

      ctx.fillStyle = '#34d399';
      ctx.fillRect(cx - 2, cy + 1, 3, 2);
    }
    if (z >= 7) {

      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    }
  });
}

function buildPassiveShiftCapacitor(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('shift_capacitor', w, h, 10, 1.0, (ctx, z) => {
    if (z <= 1 || z === 8) {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
    }
    if (z >= 2 && z <= 7) {

      const isRing = z === 4 || z === 6;
      const r = isRing ? 5 : 4;
      ctx.fillStyle = isRing ? '#eab64d' : '#0284c7';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = z % 2 === 0 ? '#7dd3fc' : '#e0f2fe';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
    if (z === 9) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  });
}

function buildPassiveChronoGyro(): SpriteStack {
  const w = 18;
  const h = 18;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('chrono_gyro', w, h, 9, 1.0, (ctx, z) => {
    if (z <= 1) {
      ctx.fillStyle = '#78501c';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
    }
    if (z >= 2 && z <= 7) {
      ctx.fillStyle = '#d9a648';
      ctx.fillRect(cx - 6, cy - 1, 12, 2);
      ctx.fillRect(cx - 1, cy - 6, 2, 12);
      if (z === 4 || z === 5) {
        ctx.fillStyle = '#2dd4bf';
        ctx.fillRect(cx - 3, cy - 3, 6, 6);
        ctx.fillStyle = '#ccfbf1';
        ctx.fillRect(cx - 1, cy - 1, 2, 2);
      }
    }
    if (z === 8) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  });
}

function buildPassiveAetherFurnace(): SpriteStack {
  const w = 18;
  const h = 18;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('aether_furnace', w, h, 9, 1.0, (ctx, z) => {
    if (z <= 2) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
    }
    if (z >= 3 && z <= 7) {
      ctx.fillStyle = '#9f1239';
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
      ctx.fillStyle = z >= 5 ? '#fb7185' : '#f97316';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
      ctx.fillStyle = '#d9a648';
      ctx.fillRect(cx - 5, cy - 1, 2, 2);
      ctx.fillRect(cx + 3, cy - 1, 2, 2);
    }
    if (z === 8) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  });
}

function buildProjCannon(): SpriteStack {
  return bakeStack('proj_cannon', 8, 8, 6, 1.0, (ctx, z) => {
    const r = z === 0 || z === 5 ? 2 : 3;
    ctx.fillStyle = z >= 3 ? '#f4c553' : '#475569';
    ctx.fillRect(4 - r, 4 - r, r * 2, r * 2);
    if (z >= 2 && z <= 4) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(3, 3, 2, 2);
    }
  });
}

function buildProjTurret(): SpriteStack {
  return bakeStack('proj_turret', 10, 6, 4, 1.0, (ctx, z) => {
    const col = z >= 2 ? '#e0f2fe' : '#38bdf8';
    ctx.fillStyle = col;
    ctx.fillRect(1, 2, 8, 2);
    if (z === 1 || z === 2) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(7, 1, 2, 4);
    }
  });
}

function buildProjHarpoon(): SpriteStack {
  return bakeStack('proj_harpoon', 14, 6, 4, 1.0, (ctx, z) => {
    ctx.fillStyle = z >= 2 ? '#99f6e4' : '#14b8a6';
    ctx.fillRect(1, 2, 11, 2);
    if (z === 1 || z === 2) {
      ctx.fillStyle = '#f0fdfa';
      ctx.fillRect(9, 1, 4, 4);
    }
  });
}

function buildProjMine(): SpriteStack {
  return bakeStack('proj_mine', 10, 10, 7, 1.0, (ctx, z) => {
    const r = z === 0 || z === 6 ? 2 : 3;
    ctx.fillStyle = z >= 4 ? '#475569' : '#1e293b';
    ctx.fillRect(5 - r, 5 - r, r * 2, r * 2);
    if (z === 3) {
      ctx.fillStyle = '#d9a648';
      ctx.fillRect(1, 4, 8, 2);
      ctx.fillRect(4, 1, 2, 8);
    }
    if (z >= 2 && z <= 4) {
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(4, 4, 2, 2);
    }
  });
}

function buildProjRocket(): SpriteStack {
  return bakeStack('proj_rocket', 12, 8, 6, 1.0, (ctx, z) => {
    if (z === 1 || z === 4) {
      ctx.fillStyle = '#eab64d';
      ctx.fillRect(1, 1, 3, 6);
    }
    if (z >= 1 && z <= 4) {
      ctx.fillStyle = z >= 3 ? '#ef4444' : '#b91c1c';
      ctx.fillRect(2, 2, 7, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(9, 3, 3, 2);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(0, 3, 2, 2);
    }
  });
}

function buildProjMortar(): SpriteStack {
  return bakeStack('proj_mortar', 10, 10, 8, 1.0, (ctx, z) => {
    if (z <= 5) {
      const r = z === 0 || z === 5 ? 2 : 4;
      ctx.fillStyle = z === 3 ? '#dc2626' : '#293240';
      ctx.fillRect(5 - r, 5 - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = z === 6 ? '#f97316' : '#fef08a';
      ctx.fillRect(4, 4, 2, 2);
    }
  });
}

function buildProjEnemy(): SpriteStack {
  return bakeStack('proj_enemy', 8, 8, 6, 1.0, (ctx, z) => {
    const r = z === 0 || z === 5 ? 2 : 3;
    ctx.fillStyle = z >= 3 ? '#ff5733' : '#991b1b';
    ctx.fillRect(4 - r, 4 - r, r * 2, r * 2);
    if (z === 2 || z === 3) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(3, 3, 2, 2);
    }
  });
}

function buildXpCrystal(kind: string, coreHex: string, edgeHex: string, tipHex: string): SpriteStack {
  return bakeStack(kind, 10, 10, 9, 1.0, (ctx, z) => {
    const t = Math.sin(((z + 0.5) / 9) * Math.PI);
    const r = Math.max(1, Math.round(t * 3.8));
    ctx.fillStyle = edgeHex;
    ctx.fillRect(5 - r, 5 - r, r * 2, r * 2);
    if (r >= 2) {
      ctx.fillStyle = coreHex;
      ctx.fillRect(5 - (r - 1), 5 - (r - 1), (r - 1) * 2, (r - 1) * 2);
    }
    if (z >= 6) {
      ctx.fillStyle = tipHex;
      ctx.fillRect(4, 4, 2, 2);
    }
  });
}

function buildPickupChest(): SpriteStack {
  const w = 16;
  const h = 14;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('pickup_chest', w, h, 10, 1.0, (ctx, z) => {
    if (z <= 5) {
      ctx.fillStyle = '#7c3a1e';
      ctx.fillRect(cx - 6, cy - 5, 12, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 6, cy - 5, 2, 10);
      ctx.fillRect(cx + 4, cy - 5, 2, 10);
      if (z === 4 || z === 5) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx - 2, cy + 4, 4, 2);
      }
    } else {
      const shrink = z - 6;
      const halfY = Math.max(2, 5 - shrink);
      ctx.fillStyle = '#9a4a24';
      ctx.fillRect(cx - 6, cy - halfY, 12, halfY * 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 6, cy - halfY, 2, halfY * 2);
      ctx.fillRect(cx + 4, cy - halfY, 2, halfY * 2);
      if (z === 9) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(cx - 3, cy - 1, 6, 2);
      }
    }
  });
}

function buildPickupXpCrate(): SpriteStack {
  const w = 16;
  const h = 14;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('pickup_xp_crate', w, h, 10, 1.0, (ctx, z) => {
    if (z <= 6) {

      ctx.fillStyle = '#15304b';
      ctx.fillRect(cx - 6, cy - 5, 12, 10);
      ctx.fillStyle = '#d4a24c';
      ctx.fillRect(cx - 6, cy - 5, 2, 2);
      ctx.fillRect(cx + 4, cy - 5, 2, 2);
      ctx.fillRect(cx - 6, cy + 3, 2, 2);
      ctx.fillRect(cx + 4, cy + 3, 2, 2);
      if (z >= 2 && z <= 5) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - 3, cy - 5, 6, 10);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(cx - 1, cy - 5, 2, 10);
      }
    } else {

      const shrink = z - 7;
      const r = Math.max(1, 4 - shrink);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(cx - Math.max(1, r - 1), cy - Math.max(1, r - 1), Math.max(2, (r - 1) * 2), Math.max(2, (r - 1) * 2));
    }
  });
}

function buildPickupHeal(): SpriteStack {
  const w = 14;
  const h = 14;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('pickup_heal', w, h, 8, 1.0, (ctx, z) => {
    ctx.fillStyle = z === 0 || z === 7 ? '#d4a24c' : '#f8fafc';
    ctx.fillRect(cx - 5, cy - 5, 10, 10);

    ctx.fillStyle = '#10b981';
    ctx.fillRect(cx - 4, cy - 1, 8, 2);
    ctx.fillRect(cx - 1, cy - 4, 2, 8);
    if (z === 7) {
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(cx - 3, cy - 1, 6, 2);
      ctx.fillRect(cx - 1, cy - 3, 2, 6);
    }
  });
}

function buildPickupMagnet(): SpriteStack {
  const w = 14;
  const h = 14;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('pickup_magnet', w, h, 9, 1.0, (ctx, z) => {
    if (z <= 2) {
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(cx - 5, cy - 5, 10, 4);
    }
    if (z >= 1 && z <= 7) {
      ctx.fillStyle = z >= 6 ? '#38bdf8' : '#e11d48';
      ctx.fillRect(cx - 5, cy - 5, 3, 9);
      ctx.fillRect(cx + 2, cy - 5, 3, 9);
    }
    if (z >= 6) {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(cx - 5, cy + 2, 3, 3);
      ctx.fillRect(cx + 2, cy + 2, 3, 3);
    }
  });
}

function buildFireCloudStack(): SpriteStack {
  const w = 16;
  const h = 16;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('fire_cloud', w, h, 9, 1.0, (ctx, z) => {
    const t = Math.sin(((z + 0.5) / 9) * Math.PI);
    const r = Math.max(2, Math.round(2.5 + t * 4.8));
    ctx.fillStyle = z <= 2 ? '#b91c1c' : z <= 5 ? '#f97316' : '#facc15';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    const ox = z % 2 === 0 ? 2 : -2;
    const oz = z % 3 === 0 ? -2 : 2;
    ctx.fillStyle = z >= 5 ? '#fef08a' : '#ea580c';
    ctx.fillRect(cx + ox - 2, cy + oz - 2, 4, 4);
  });
}

function buildSkyIslandStack(): SpriteStack {
  const w = 34;
  const h = 34;
  const cx = w / 2;
  const cy = h / 2;
  return bakeStack('sky_island', w, h, 20, 1.35, (ctx, z) => {

    if (z <= 9) {
      const t = z / 9;
      const rx = 2.5 + Math.pow(t, 0.8) * 12.5;
      const ry = 2.5 + Math.pow(t, 0.85) * 11.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = z % 2 === 0 ? '#6b655e' : '#58534d';
      ctx.fill();
      if (z >= 4) {

        ctx.fillStyle = '#78716c';
        ctx.fillRect(cx - rx * 0.7, cy - ry * 0.4, rx * 0.5, ry * 0.8);
      }
      return;
    }

    if (z <= 12) {
      const shrink = (z - 10) * 1.4;
      const rx = 14.5 - shrink;
      const ry = 13.5 - shrink;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = z === 12 ? '#4d9e56' : '#3a7d44';
      ctx.fill();

      ctx.fillStyle = '#c4a474';
      ctx.fillRect(cx - 2, cy - 2, 9, 4);

      if (z >= 11) {
        ctx.fillStyle = '#2d6a3e';
        ctx.fillRect(cx - 9, cy - 6, 5, 5);
        ctx.fillRect(cx - 7, cy + 4, 4, 4);
      }
      return;
    }

    if (z <= 17) {
      const r = z >= 16 ? 3 : 4;
      ctx.fillStyle = '#ede7d9';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#c94534';
      if (z === 15) {
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      if (z === 13 || z === 14) {

        ctx.fillStyle = '#3f8f4e';
        ctx.fillRect(cx - 8, cy - 5, 3, 3);
      }
    } else {

      const r = z === 18 ? 4 : 2;
      ctx.fillStyle = z === 18 ? '#c84232' : '#f4c553';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  });
}

export type SpriteAtlas = Record<SpriteKind, SpriteStack>;
export type WeaponSpriteAtlas = Record<WeaponId, SpriteStack>;
export type PassiveSpriteAtlas = Record<PassiveId, SpriteStack>;
export type PropSpriteAtlas = Record<PropSpriteKind, SpriteStack>;

let cachedAtlas: SpriteAtlas | null = null;
let cachedWeaponAtlas: WeaponSpriteAtlas | null = null;
let cachedPassiveAtlas: PassiveSpriteAtlas | null = null;
let cachedPropAtlas: PropSpriteAtlas | null = null;
const staticPreviewCache: Record<string, string> = {};

export function getSpriteAtlas(): SpriteAtlas {
  if (!cachedAtlas) {
    cachedAtlas = {
      player_frigate: buildPlayerFrigate(),
      player_interceptor: buildPlayerInterceptor(),
      player_galleon: buildPlayerGalleon(),
      player_lancer: buildPlayerLancer(),
      player_dreadnought: buildPlayerDreadnought(),
      wasp: buildEnemyWasp(),
      biplane: buildEnemyBiplane(),
      kamikaze: buildEnemyKamikaze(),
      gunboat: buildEnemyGunboat(),
      dirigible: buildEnemyDirigible(),
      boss: buildBossDreadnought(),
    };
  }
  return cachedAtlas;
}

export function getWeaponSpriteAtlas(): WeaponSpriteAtlas {
  if (!cachedWeaponAtlas) {
    cachedWeaponAtlas = {
      broadside_cannons: buildWeaponBroadsideCannons(),
      sky_turret: buildWeaponSkyTurret(),
      blade_orbitals: buildWeaponBladeOrbitals(),
      homing_rockets: buildWeaponHomingRockets(),
      tesla_spire: buildWeaponTeslaSpire(),
      flak_mortar: buildWeaponFlakMortar(),
      wind_boomerang: buildWeaponWindBoomerang(),
      escort_drone: buildWeaponEscortDrone(),
      gale_harpoon: buildWeaponGaleHarpoon(),
      sky_mines: buildWeaponSkyMines(),
    };
  }
  return cachedWeaponAtlas;
}

export function getPassiveSpriteAtlas(): PassiveSpriteAtlas {
  if (!cachedPassiveAtlas) {
    cachedPassiveAtlas = {
      magnet_compass: buildPassiveMagnetCompass(),
      rapid_breech: buildPassiveRapidBreech(),
      powder_keg: buildPassivePowderKeg(),
      multishot_rack: buildPassiveMultishotRack(),
      spinnaker_sails: buildPassiveSpinnakerSails(),
      beating_rigging: buildPassiveBeatingRigging(),
      oak_plating: buildPassiveOakPlating(),
      repair_crew: buildPassiveRepairCrew(),
      lucky_sextant: buildPassiveLuckySextant(),
      shift_capacitor: buildPassiveShiftCapacitor(),
      chrono_gyro: buildPassiveChronoGyro(),
      aether_furnace: buildPassiveAetherFurnace(),
    };
  }
  return cachedPassiveAtlas;
}

export function getPropSpriteAtlas(): PropSpriteAtlas {
  if (!cachedPropAtlas) {
    cachedPropAtlas = {
      proj_cannon: buildProjCannon(),
      proj_turret: buildProjTurret(),
      proj_rocket: buildProjRocket(),
      proj_mortar: buildProjMortar(),
      proj_harpoon: buildProjHarpoon(),
      proj_mine: buildProjMine(),
      proj_enemy: buildProjEnemy(),
      xp_cyan: buildXpCrystal('xp_cyan', '#7dd3fc', '#0284c7', '#e0f2fe'),
      xp_emerald: buildXpCrystal('xp_emerald', '#6ee7b7', '#059669', '#ecfdf5'),
      xp_gold: buildXpCrystal('xp_gold', '#fde047', '#d97706', '#fef9c3'),
      pickup_chest: buildPickupChest(),
      pickup_xp_crate: buildPickupXpCrate(),
      pickup_heal: buildPickupHeal(),
      pickup_magnet: buildPickupMagnet(),
      fire_cloud: buildFireCloudStack(),
      sky_island: buildSkyIslandStack(),
    };
  }
  return cachedPropAtlas;
}

export function getSpriteStackByKey(key: string): SpriteStack | null {
  if (typeof document === 'undefined') return null;
  if (key.startsWith('weapon:')) {
    const id = key.slice('weapon:'.length) as WeaponId;
    return getWeaponSpriteAtlas()[id] ?? null;
  }
  if (key.startsWith('passive:')) {
    const id = key.slice('passive:'.length) as PassiveId;
    return getPassiveSpriteAtlas()[id] ?? null;
  }
  if (key.startsWith('ship:')) {
    const id = key.slice('ship:'.length) as SpriteKind;
    return getSpriteAtlas()[id] ?? null;
  }
  if (key.startsWith('prop:')) {
    const id = key.slice('prop:'.length) as PropSpriteKind;
    return getPropSpriteAtlas()[id] ?? null;
  }
  const ships = getSpriteAtlas();
  if (key in ships) return ships[key as SpriteKind];
  const weapons = getWeaponSpriteAtlas();
  if (key in weapons) return weapons[key as WeaponId];
  const passives = getPassiveSpriteAtlas();
  if (key in passives) return passives[key as PassiveId];
  const props = getPropSpriteAtlas();
  if (key in props) return props[key as PropSpriteKind];
  return null;
}

export function getSpritePreviewUrl(key: string): string {
  const existing = staticPreviewCache[key];
  if (existing) return existing;
  if (typeof document === 'undefined') return '';

  const stack = getSpriteStackByKey(key);
  if (!stack) return '';

  const size = 56;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const maxDim = Math.max(stack.width, stack.height);
  const scale = (size * 0.62) / Math.max(1, maxDim);
  const step = Math.min(2.2, (size * 0.34) / Math.max(1, stack.slices.length));
  const total = stack.slices.length;
  const drawW = stack.width * scale;
  const drawH = stack.height * scale;
  const cx = size / 2;
  const baseY = size / 2 + total * step * 0.44;

  for (let z = 0; z < total; z++) {
    ctx.save();
    ctx.translate(cx, baseY - z * step);
    ctx.scale(1, 0.72);
    ctx.rotate(-0.48);
    ctx.drawImage(stack.slices[z], -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  const url = c.toDataURL('image/png');
  staticPreviewCache[key] = url;
  return url;
}

export function getWeaponPreviewUrl(id: WeaponId): string {
  return getSpritePreviewUrl(`weapon:${id}`);
}

export function getPassivePreviewUrl(id: PassiveId): string {
  return getSpritePreviewUrl(`passive:${id}`);
}
