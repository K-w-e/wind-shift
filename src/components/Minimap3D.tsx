import { useEffect, useRef } from 'react';
import hudConfig from '../game/hudConfig.json';
import type { MinimapBlip, MinimapSnapshot } from '../game/types';

interface Minimap3DProps {
  minimap: MinimapSnapshot;
}

const {
  canvasWidth: CANVAS_W,
  canvasHeight: CANVAS_H,
  centerYRatio: CENTER_Y_RATIO,
  radiusX: RADAR_RX,
  radiusY: RADAR_RY,
  maxAltPx: MAX_ALT_PX,
  frameIntervalMs: FRAME_INTERVAL_MS,
} = hudConfig.minimap;

function blipPriority(kind: MinimapBlip['kind']): number {
  switch (kind) {
    case 'enemy':
      return 1;
    case 'xp':
      return 2;
    case 'heal':
    case 'magnet':
      return 4;
    case 'rare':
      return 5;
    case 'xp_crate':
      return 6;
    case 'chest':
      return 7;
    case 'boss':
      return 8;
  }
}

export function Minimap3D({ minimap }: Minimap3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<MinimapSnapshot>(minimap);
  minimapRef.current = minimap;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      if (now - lastDraw < FRAME_INTERVAL_MS) return;
      lastDraw = now;
      const snap = minimapRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(CANVAS_W * dpr);
      const targetH = Math.round(CANVAS_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      const cx = CANVAS_W * 0.5;
      const cy = CANVAS_H * CENTER_Y_RATIO;

      const discGrad = ctx.createRadialGradient(cx, cy - 5, 4, cx, cy, RADAR_RX);
      discGrad.addColorStop(0, 'rgba(20, 44, 66, 0.72)');
      discGrad.addColorStop(0.68, 'rgba(9, 21, 34, 0.8)');
      discGrad.addColorStop(1, 'rgba(5, 11, 18, 0.88)');

      ctx.beginPath();
      ctx.ellipse(cx, cy, RADAR_RX, RADAR_RY, 0, 0, Math.PI * 2);
      ctx.fillStyle = discGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(cx, cy + 2.8, RADAR_RX, RADAR_RY, 0, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.strokeStyle = 'rgba(154, 112, 50, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, RADAR_RX, RADAR_RY, 0, 0, Math.PI * 2);
      ctx.clip();

      const sweepAngle = (now * 0.0018) % (Math.PI * 2);
      const sweepSpan = 0.62;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, RADAR_RY / RADAR_RX);
      const sweepGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, RADAR_RX);
      sweepGrad.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
      sweepGrad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, RADAR_RX, sweepAngle - sweepSpan, sweepAngle);
      ctx.closePath();
      ctx.fillStyle = sweepGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sweepAngle) * RADAR_RX, Math.sin(sweepAngle) * RADAR_RX);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      const coneSpread = 0.6;
      const leftX = cx - Math.sin(coneSpread) * RADAR_RX * 1.05;
      const leftY = cy - Math.cos(coneSpread) * RADAR_RY * 1.05;
      const rightX = cx + Math.sin(coneSpread) * RADAR_RX * 1.05;
      const rightY = cy - Math.cos(coneSpread) * RADAR_RY * 1.05;
      const coneGrad = ctx.createLinearGradient(cx, cy, cx, cy - RADAR_RY);
      coneGrad.addColorStop(0, 'rgba(244, 198, 104, 0.16)');
      coneGrad.addColorStop(1, 'rgba(244, 198, 104, 0.02)');
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(leftX, leftY);
      ctx.lineTo(rightX, rightY);
      ctx.closePath();
      ctx.fillStyle = coneGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(214, 172, 96, 0.25)';
      ctx.lineWidth = 0.9;
      for (const frac of [0.38, 0.72]) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, RADAR_RX * frac, RADAR_RY * frac, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(148, 180, 208, 0.15)';
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(cx - RADAR_RX, cy);
      ctx.lineTo(cx + RADAR_RX, cy);
      ctx.moveTo(cx, cy - RADAR_RY);
      ctx.lineTo(cx, cy + RADAR_RY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.beginPath();
      ctx.ellipse(cx, cy, RADAR_RX, RADAR_RY, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(230, 190, 108, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy - RADAR_RY - 3);
      ctx.lineTo(cx - 3, cy - RADAR_RY + 2);
      ctx.lineTo(cx + 3, cy - RADAR_RY + 2);
      ctx.closePath();
      ctx.fillStyle = '#fde047';
      ctx.fill();

      const windSin = Math.sin(snap.windRelAngle);
      const windCos = Math.cos(snap.windRelAngle);
      const windAnchorX = cx + windSin * (RADAR_RX + 5.5);
      const windAnchorY = cy - windCos * (RADAR_RY + 4.5);
      const windAngleScreen = Math.atan2(-windCos * (RADAR_RY / RADAR_RX), windSin);
      ctx.save();
      ctx.translate(windAnchorX, windAnchorY);
      ctx.rotate(windAngleScreen);
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-3, -2.8);
      ctx.lineTo(-1.5, 0);
      ctx.lineTo(-3, 2.8);
      ctx.closePath();
      ctx.fillStyle = '#7dd3fc';
      ctx.strokeStyle = '#09121c';
      ctx.lineWidth = 0.9;
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const sorted = [...snap.blips].sort((a, b) => {
        const pDiff = blipPriority(a.kind) - blipPriority(b.kind);
        if (pDiff !== 0) return pDiff;
        return b.z - a.z;
      });

      const pulse = 0.65 + 0.35 * Math.sin(now * 0.006);

      const drawBlip = (b: MinimapBlip) => {
        const bx = cx + b.x * RADAR_RX;
        const by = cy - b.z * RADAR_RY;
        const altPx = b.dy * MAX_ALT_PX;
        const mx = bx;
        const my = by - altPx;
        const hasAltitude = Math.abs(altPx) >= 2.2;

        if (hasAltitude && (b.kind !== 'xp' || (b.tier ?? 0) >= 1)) {
          const isAbove = altPx > 0;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(mx, my);
          ctx.strokeStyle = isAbove
            ? 'rgba(248, 224, 152, 0.42)'
            : 'rgba(125, 211, 252, 0.34)';
          ctx.lineWidth = b.kind === 'boss' || b.kind === 'chest' || b.kind === 'xp_crate' ? 1.2 : 0.85;
          if (!isAbove) ctx.setLineDash([2, 2]);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.ellipse(bx, by, 2, 1.2, 0, 0, Math.PI * 2);
          ctx.fillStyle = isAbove ? 'rgba(248, 224, 152, 0.38)' : 'rgba(125, 211, 252, 0.32)';
          ctx.fill();
        }

        if (b.kind === 'xp') {
          const tier = b.tier ?? 0;
          const r = tier >= 2 ? 2.5 : tier === 1 ? 2.0 : 1.5;
          ctx.beginPath();
          ctx.arc(mx, my, r, 0, Math.PI * 2);
          ctx.fillStyle = tier >= 2 ? '#fde047' : tier === 1 ? '#34d399' : '#38bdf8';
          ctx.fill();
          return;
        }

        if (b.kind === 'enemy') {
          ctx.beginPath();
          ctx.arc(mx, my, 1.9, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(248, 113, 113, 0.82)';
          ctx.fill();
          return;
        }

        if (b.kind === 'rare') {
          const s = 3.8;
          ctx.beginPath();
          ctx.moveTo(mx, my - s);
          ctx.lineTo(mx + s * 0.9, my + s * 0.75);
          ctx.lineTo(mx - s * 0.9, my + s * 0.75);
          ctx.closePath();
          ctx.fillStyle = '#fbbf24';
          ctx.strokeStyle = '#09111a';
          ctx.lineWidth = 1.1;
          ctx.fill();
          ctx.stroke();
          return;
        }

        if (b.kind === 'boss') {
          ctx.beginPath();
          ctx.arc(mx, my, 8.2 * pulse, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.26)';
          ctx.fill();

          const outer = 5.8;
          const inner = 2.4;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const r = i % 2 === 0 ? outer : inner;
            const a = (i * Math.PI) / 4 - Math.PI / 2;
            const px = mx + Math.cos(a) * r;
            const py = my + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = '#ef4444';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.2;
          ctx.fill();
          ctx.stroke();
          return;
        }

        if (b.kind === 'heal') {
          ctx.fillStyle = '#34d399';
          ctx.strokeStyle = '#07131a';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.rect(mx - 1.3, my - 3.8, 2.6, 7.6);
          ctx.rect(mx - 3.8, my - 1.3, 7.6, 2.6);
          ctx.fill();
          ctx.stroke();
          return;
        }

        if (b.kind === 'magnet') {
          ctx.beginPath();
          ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#09111a';
          ctx.lineWidth = 1.1;
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(mx, my, 1.4, 0, Math.PI * 2);
          ctx.fillStyle = '#f8fafc';
          ctx.fill();
          return;
        }

        if (b.kind === 'xp_crate') {
          ctx.beginPath();
          ctx.arc(mx, my, 6.5 * pulse, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.fill();

          const s = 4.2;
          ctx.beginPath();
          ctx.moveTo(mx, my - s);
          ctx.lineTo(mx + s, my);
          ctx.lineTo(mx, my + s);
          ctx.lineTo(mx - s, my);
          ctx.closePath();
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#09111a';
          ctx.lineWidth = 1.1;
          ctx.fill();
          ctx.stroke();
          return;
        }

        if (b.kind === 'chest') {
          ctx.beginPath();
          ctx.arc(mx, my, 7.6 * pulse, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
          ctx.fill();

          const s = 4.8;
          ctx.beginPath();
          ctx.moveTo(mx, my - s);
          ctx.lineTo(mx + s, my);
          ctx.lineTo(mx, my + s);
          ctx.lineTo(mx - s, my);
          ctx.closePath();
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#09111a';
          ctx.lineWidth = 1.2;
          ctx.fill();
          ctx.stroke();
        }
      };

      for (const b of sorted) {
        if (b.z >= 0) drawBlip(b);
      }

      ctx.beginPath();
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx + 4.4, cy + 4);
      ctx.lineTo(cx, cy + 1.6);
      ctx.lineTo(cx - 4.4, cy + 4);
      ctx.closePath();
      ctx.fillStyle = '#faf4e6';
      ctx.strokeStyle = '#0a121c';
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();

      for (const b of sorted) {
        if (b.z < 0) drawBlip(b);
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: `${CANVAS_W}px`, height: `${CANVAS_H}px` }}
      className="block drop-shadow-[0_8px_20px_rgba(4,10,18,0.62)]"
      aria-label="3D spatial radar"
    />
  );
}
