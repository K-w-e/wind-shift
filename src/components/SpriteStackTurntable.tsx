import { useEffect, useRef } from 'react';
import { getSpriteStackByKey } from '../game/sprites';

interface SpriteStackTurntableProps {
  spriteKey: string;
  size?: number;
  spinSpeed?: number;
  animate?: boolean;
  glowColor?: string;
  evolved?: boolean;
  className?: string;
}

export function SpriteStackTurntable({
  spriteKey,
  size = 92,
  spinSpeed = 1.35,
  animate = true,
  glowColor,
  evolved = false,
  className = '',
}: SpriteStackTurntableProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stack = getSpriteStackByKey(spriteKey);
    if (!stack || stack.slices.length === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const maxDim = Math.max(stack.width, stack.height);
    const numSlices = stack.slices.length;

    const scale = Math.max(1.45, (size * 0.68) / Math.max(12, maxDim));
    const sliceStep = Math.max(1.25, Math.min(2.85, (size * 0.37) / Math.max(6, numSlices)));

    let angle = -0.58;
    let rafId: number | null = null;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (animate && !reducedMotion) {
        angle += dt * spinSpeed;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size * 0.5;
      const totalStackH = numSlices * sliceStep;
      const bob = animate && !reducedMotion ? Math.sin(now * 0.0032) * 2.2 : 0;
      const baseY = size * 0.55 + totalStackH * 0.34 + bob;

      if (glowColor || evolved) {
        const ringColor = evolved ? '#facc15' : glowColor!;
        const grad = ctx.createRadialGradient(
          cx,
          size * 0.56,
          size * 0.06,
          cx,
          size * 0.56,
          size * 0.44,
        );
        grad.addColorStop(0, `${ringColor}38`);
        grad.addColorStop(0.65, `${ringColor}12`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      }

      ctx.fillStyle = 'rgba(4, 10, 18, 0.48)';
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 4 - bob * 0.45, size * 0.28, size * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = evolved ? 'rgba(250, 204, 21, 0.58)' : 'rgba(208, 168, 92, 0.28)';
      ctx.lineWidth = evolved ? 1.6 : 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 4 - bob * 0.45, size * 0.33, size * 0.13, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.imageSmoothingEnabled = false;
      for (let z = 0; z < numSlices; z++) {
        ctx.save();
        ctx.translate(cx, baseY - z * sliceStep);
        ctx.scale(1, 0.64);
        ctx.rotate(angle);
        ctx.scale(scale, scale);
        ctx.drawImage(stack.slices[z], -stack.width / 2, -stack.height / 2);
        ctx.restore();
      }

      ctx.restore();

      if (animate && !reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(lastTime);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [spriteKey, size, spinSpeed, animate, glowColor, evolved]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`block shrink-0 pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
}
