"use client";

import { useEffect, useRef, useState } from "react";
import { createHarbourScene } from "./createHarbourScene";

interface HarbourIntroProps {
  onComplete: () => void;
  /** Soft fallback auto-continue (CTA is primary). */
  autoMs?: number;
}

/**
 * Interactive stylised harbour model — Opera hero, epic cool sunset,
 * gentle drag orbit. Enter city → MapLibre.
 */
export function HarbourIntro({
  onComplete,
  autoMs = 50000,
}: HarbourIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<Awaited<
    ReturnType<typeof createHarbourScene>
  > | null>(null);
  const doneRef = useRef(false);
  const [fading, setFading] = useState(false);
  const [visible, setVisible] = useState(true);
  const [uiReady, setUiReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [entering, setEntering] = useState(false);

  const finish = async () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setEntering(true);

    try {
      await handleRef.current?.beginDepart();
    } catch {
      /* still hand off */
    }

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

    let cancelled = false;
    let raf = 0;
    let start = 0;
    let last = 0;
    let auto = 0;

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = wrap;
      handleRef.current?.resize(w, h);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    (async () => {
      try {
        const handle = await createHarbourScene(canvas);
        if (cancelled) {
          handle.dispose();
          return;
        }
        handleRef.current = handle;
        setLoading(false);
        resize();
        start = performance.now();
        last = start;
        const loop = (now: number) => {
          const elapsed = (now - start) / 1000;
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          handleRef.current?.tick(elapsed, dt);
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        window.setTimeout(() => setUiReady(true), 350);
        auto = window.setTimeout(() => {
          void finish();
        }, autoMs);
      } catch {
        if (!cancelled) {
          setLoading(false);
          void finish();
        }
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(auto);
      ro.disconnect();
      handleRef.current?.dispose();
      handleRef.current = null;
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
      aria-label="Sydney Harbour"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      <div
        className="harbour-intro-veil pointer-events-none absolute inset-0"
        aria-hidden
      />
      <div
        className="harbour-intro-grade pointer-events-none absolute inset-0"
        aria-hidden
      />

      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--bg-deep)]">
          <p className="font-[family-name:var(--font-body)] text-sm tracking-wide text-[var(--text-muted)]">
            Loading…
          </p>
        </div>
      )}

      <div
        className={`pointer-events-none absolute inset-x-0 top-0 flex flex-col items-start gap-3 px-6 pt-10 sm:px-10 md:px-14 md:pt-14 transition-all duration-1000 ${
          uiReady && !loading
            ? "translate-y-0 opacity-100"
            : "-translate-y-2 opacity-0"
        }`}
      >
        <p className="brand-mark font-[family-name:var(--font-display)] text-[clamp(2.2rem,5.5vw,3.8rem)] leading-[0.95] tracking-[-0.04em] text-[var(--text-primary)]">
          Sydney{" "}
          <span className="brand-live text-[var(--accent-live)]">Live</span>
        </p>
        <p className="max-w-[28ch] font-[family-name:var(--font-body)] text-sm text-[var(--text-muted)] sm:text-[0.95rem]">
          Sydney at its best.
        </p>
        <p
          className={`mt-1 font-[family-name:var(--font-body)] text-xs tracking-wide text-[var(--text-muted)] transition-opacity duration-700 ${
            uiReady ? "opacity-60" : "opacity-0"
          }`}
        >
          Drag to orbit
        </p>
      </div>

      <div
        className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-6 pb-8 sm:px-10 md:px-14 transition-opacity duration-700 ${
          uiReady && !loading ? "opacity-100" : "opacity-0"
        }`}
      >
        <button
          type="button"
          onClick={() => void finish()}
          disabled={entering}
          className="skip-intro-btn pointer-events-auto font-[family-name:var(--font-body)]"
        >
          Skip
        </button>
        <button
          type="button"
          onClick={() => void finish()}
          disabled={entering}
          className="enter-city-btn pointer-events-auto font-[family-name:var(--font-display)]"
        >
          {entering ? "Entering…" : "Enter city"}
        </button>
      </div>
    </div>
  );
}
