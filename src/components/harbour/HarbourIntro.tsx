"use client";

import { useEffect, useRef, useState } from "react";
import { createHarbourScene } from "./createHarbourScene";

interface HarbourIntroProps {
  onComplete: () => void;
  /** Auto-continue after this many ms (default 7.5s). */
  autoMs?: number;
}

export function HarbourIntro({ onComplete, autoMs = 7500 }: HarbourIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [fading, setFading] = useState(false);
  const [visible, setVisible] = useState(true);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setFading(true);
    window.setTimeout(() => {
      setVisible(false);
      onComplete();
    }, 900);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    let handle: ReturnType<typeof createHarbourScene> | null = null;
    let raf = 0;
    let start = performance.now();
    let last = start;

    try {
      handle = createHarbourScene(canvas);
    } catch {
      // WebGL unavailable — skip straight into the city.
      finish();
      return;
    }

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = wrap;
      handle?.resize(w, h);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const loop = (now: number) => {
      const elapsed = (now - start) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      handle?.tick(elapsed, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const auto = window.setTimeout(finish, autoMs);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(auto);
      ro.disconnect();
      handle?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-once intro
  }, []);

  if (!visible) return null;

  return (
    <div
      ref={wrapRef}
      className={`harbour-intro absolute inset-0 z-30 overflow-hidden transition-opacity duration-[900ms] ease-out ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      role="dialog"
      aria-label="Sydney Harbour cinematic intro"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      <div className="harbour-intro-veil pointer-events-none absolute inset-0" aria-hidden />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-start gap-2 px-6 pt-10 sm:px-10 md:px-14 md:pt-14">
        <p className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.22em] text-[var(--text-muted)]">
          Harbour vignette
        </p>
        <p className="brand-mark font-[family-name:var(--font-display)] text-[clamp(2.4rem,6.5vw,4.8rem)] leading-[0.92] tracking-[-0.04em] text-[var(--text-primary)]">
          Sydney{" "}
          <span className="brand-live text-[var(--accent-live)]">Live</span>
        </p>
        <p className="max-w-[28ch] font-[family-name:var(--font-body)] text-sm text-[var(--text-muted)] sm:text-base">
          Opera House and Harbour Bridge at dusk — then the living city.
        </p>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-6 pb-8 sm:px-10 md:px-14">
        <p className="max-w-[24ch] font-[family-name:var(--font-body)] text-xs text-[var(--text-muted)] sm:text-sm">
          Stylised Three.js harbour scene · zero API keys
        </p>
        <button
          type="button"
          onClick={finish}
          className="enter-city-btn pointer-events-auto font-[family-name:var(--font-display)]"
        >
          Enter city
        </button>
      </div>
    </div>
  );
}
