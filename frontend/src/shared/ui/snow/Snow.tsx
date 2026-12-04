import { useEffect, useRef } from 'react';

const MAX_FLAKES = 60;

/**
 * Снег только в день жеребьёвки и вручения (раздел 7, п. 36).
 * Canvas, до 60 снежинок, пауза при скрытой вкладке, при reduced motion не рисуется вовсе.
 */
export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0;
    let width = 0;
    let height = 0;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();

    const flakes = Array.from({ length: MAX_FLAKES }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1 + Math.random() * 2.2,
      speed: 0.3 + Math.random() * 0.8,
      drift: Math.random() * Math.PI * 2,
    }));

    const tick = () => {
      context.clearRect(0, 0, width, height);
      context.fillStyle = 'rgba(255,255,255,.85)';
      for (const flake of flakes) {
        flake.y += flake.speed;
        flake.drift += 0.01;
        flake.x += Math.sin(flake.drift) * 0.4;
        if (flake.y > height + 4) {
          flake.y = -4;
          flake.x = Math.random() * width;
        }
        context.beginPath();
        context.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        context.fill();
      }
      frame = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-40 size-full mix-blend-normal"
    />
  );
}
