import {useEffect, useRef} from 'react';
import type {ActiveSpin, BeybladeData} from '../types/game';
import {drawBeyblade} from '../utils/beyRenderer';

interface BeyPreviewProps {
  bey: BeybladeData;
  size?: number;
  spin?: boolean;
  spinDir?: ActiveSpin;
  highlightColor?: string;
  className?: string;
}

export function BeyPreview({
  bey,
  size = 64,
  spin = false,
  spinDir,
  highlightColor,
  className = '',
}: BeyPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    let rafId = 0;
    let angle = 0.25;
    let last = performance.now();
    const dir = (spinDir ?? (bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT')) === 'LEFT' ? -1 : 1;

    const renderFrame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (spin) {
        angle += dir * dt * 6.5;
      }
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      drawBeyblade(ctx, {
        x: size / 2,
        y: size / 2,
        radius: size * 0.37,
        angle,
        bey,
        spinDir: spinDir ?? (bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT'),
        rpmRatio: spin ? 0.85 : 0.1,
        highlightColor,
        isShadow: true,
      });
      ctx.restore();

      if (spin) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(last);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [bey, size, spin, spinDir, highlightColor]);

  return (
    <canvas
      ref={canvasRef}
      style={{width: size, height: size}}
      className={`shrink-0 ${className}`}
      aria-label={bey.name}
    />
  );
}
