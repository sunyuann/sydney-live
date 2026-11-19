"use client";

import { useEffect, useRef, useState } from "react";
import { createHarbourScene } from "./createHarbourScene";

interface HarbourIntroProps {
  onComplete: () => void;
  /** Auto-continue after this many ms (default 9s). */
  autoMs?: number;
}

export function HarbourIntro({ onComplete, autoMs = 9000 }: HarbourIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [fading, setFading] = useState(false);
  const [visible, setVisible] = useState(true);
  const [uiReady, setUiReady] = useState(false);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setFading(true);
    window.setTimeout(() => {
      setVisible(false);
      onComplete();
    }, 1100);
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

    const ui = window.setTimeout(() => setUiReady(true), 400);
    const auto = window.setTimeout(finish, autoMs);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(auto);
      window.clearTimeout(ui);
      ro.disconnect();
      handle?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-once intro
  }, []);

  if (!visible) return null;

  return (
    <div
      ref={wrapRef}
      className={`harbour-intro absolute inset-0 z-30 overflow-hidden transition-opacity duration-[1100ms] ease-out ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      role="dialog"
      aria-label="Sydney Harbour cinematic intro"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      <div className="harbour-intro-veil pointer-events-none absolute inset-0" aria-hidden />
      <div className="harbour-intro-grade pointer-events-none absolute inset-0" aria-hidden />

      <div
        className={`pointer-events-none absolute inset-x-0 top-0 flex flex-col items-start gap-2 px-6 pt-10 sm:px-10 md:px-14 md:pt-14 transition-all duration-1000 ${
          uiReady ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
        }`}
      >
        <p className="font-[family-name:var(--font-body)] text-[0.7rem] uppercase tracking-[0.22em] text-[var(--text-muted)]">
          Harbour at dusk
        </p>
        <p className="brand-mark font-[family-name:var(--font-display)] text-[clamp(2.4rem,6.5vw,4.8rem)] leading-[0.92] tracking-[-0.04em] text-[var(--text-primary)]">
          Sydney{" "}
          <span className="brand-live text-[var(--accent-live)]">Live</span>
        </p>
        <p className="max-w-[30ch] font-[family-name:var(--font-body)] text-sm text-[var(--text-muted)] sm:text-base">
          A quiet swoop over the Opera House and Harbour Bridge — then the city
          lights up.
        </p>
      </div>

      <div
        className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-6 pb-8 sm:px-10 md:px-14 transition-opacity duration-700 ${
          uiReady ? "opacity-100" : "opacity-0"
        }`}
      >
        <div className="flex flex-col gap-1">
          <p className="max-w-[28ch] font-[family-name:var(--font-body)] text-xs text-[var(--text-muted)] sm:text-sm">
            Procedural harbour vignette · zero API keys
          </p>
          <button
            type="button"
            onClick={finish}
            className="skip-intro-btn pointer-events-auto self-start font-[family-name:var(--font-body)]"
          >
            Skip
          </button>
        </div>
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
