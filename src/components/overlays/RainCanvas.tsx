"use client";

import { useEffect, useRef } from "react";
import { documentHidden, prefersReducedMotion } from "@/lib/motion/interpolate";

export function RainCanvas({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;
    if (prefersReducedMotion()) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const drops = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 8 + Math.random() * 10,
      speed: 0.004 + Math.random() * 0.006,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const tick = () => {
      if (!documentHidden()) {
        ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
        ctx.strokeStyle = "rgba(190, 210, 230, 0.16)";
        ctx.lineWidth = 1;
        for (const drop of drops) {
          drop.y += drop.speed;
          drop.x -= drop.speed * 0.35;
          if (drop.y > 1.05) {
            drop.y = -0.05;
            drop.x = Math.random();
          }
          const x = drop.x * canvas.clientWidth;
          const y = drop.y * canvas.clientHeight;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 2.2, y + drop.len);
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [active]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full opacity-70"
      aria-hidden
    />
  );
}
