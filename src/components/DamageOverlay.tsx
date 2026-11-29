import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { DamageNumberEvent } from '../game/types';

export interface DamageOverlayHandle {
  push: (ev: DamageNumberEvent) => void;
  clear: () => void;
}

interface FloatingNum {
  xPct: number;
  yPct: number;
  vx: number;
  vy: number;
  text: string;
  kind: DamageNumberEvent['kind'];
  life: number;
  maxLife: number;
}

const MAX_FLOATING = 56;

export const DamageOverlay = forwardRef<DamageOverlayHandle>(function DamageOverlay(_, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const itemsRef = useRef<FloatingNum[]>([]);

  useImperativeHandle(
    ref,
    () => ({
      push: (ev: DamageNumberEvent) => {
        const list = itemsRef.current;
        if (list.length >= MAX_FLOATING) {
          list.shift();
        }
        const isBig = ev.kind === 'crit' || ev.kind === 'shift';
        list.push({
          xPct: ev.xPct + (Math.random() - 0.5) * 1.6,
          yPct: ev.yPct + (Math.random() - 0.5) * 1.2,
          vx: (Math.random() - 0.5) * 24,
          vy: isBig ? -58 : -40,
          text: ev.text,
          kind: ev.kind,
          life: isBig ? 0.92 : 0.68,
          maxLife: isBig ? 0.92 : 0.68,
        });
      },
      clear: () => {
        itemsRef.current.length = 0;
      },
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let last = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const list = itemsRef.current;
      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.clearRect(0, 0, w, h);

      if (list.length > 0) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let i = list.length - 1; i >= 0; i--) {
          const it = list[i];
          it.life -= dt;
          if (it.life <= 0) {
            list.splice(i, 1);
            continue;
          }
          const t = 1 - it.life / it.maxLife;
          const x = (it.xPct / 100) * w + it.vx * t;
          const y = (it.yPct / 100) * h + it.vy * t + 18 * t * t;
          const alpha = it.life < 0.22 ? it.life / 0.22 : 1;

          const pop = t < 0.14 ? 0.8 + (t / 0.14) * 0.32 : 1.0;
          let fontSize = 14;
          let fill = '#f8fafc';
          if (it.kind === 'crit') {
            fontSize = 20;
            fill = '#fde047';
          } else if (it.kind === 'heal') {
            fontSize = 16;
            fill = '#4ade80';
          } else if (it.kind === 'gold') {
            fontSize = 15;
            fill = '#fbbf24';
          } else if (it.kind === 'shift') {
            fontSize = 22;
            fill = '#7dd3fc';
          }

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(x, y);
          ctx.scale(pop, pop);
          ctx.font = `800 ${fontSize}px "Barlow Condensed", "Inter", system-ui, sans-serif`;
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = 'rgba(10, 16, 26, 0.88)';
          ctx.strokeText(it.text, 0, 0);
          ctx.fillStyle = fill;
          ctx.fillText(it.text, 0, 0);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-15 pointer-events-none w-screen h-screen"
      aria-hidden="true"
    />
  );
});
