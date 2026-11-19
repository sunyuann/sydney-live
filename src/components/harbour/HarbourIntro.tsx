"use client";

import { useEffect, useRef, useState } from "react";

interface HarbourIntroProps {
  onComplete: () => void;
  /** Soft fallback auto-continue (CTA is primary). */
  autoMs?: number;
}

/**
 * Opera-first cinematic: real Sydney harbour drone footage (golden open →
 * Opera on the water), then Enter city → MapLibre. Bridge optional in frame.
 */
export function HarbourIntro({
  onComplete,
  autoMs = 45000,
}: HarbourIntroProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const doneRef = useRef(false);
  const [fading, setFading] = useState(false);
  const [visible, setVisible] = useState(true);
  const [uiReady, setUiReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [entering, setEntering] = useState(false);
  const [departing, setDeparting] = useState(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setEntering(true);
    setDeparting(true);

    const video = videoRef.current;
    if (video) {
      // Soft pull-back feel before map handoff
      try {
        video.playbackRate = 0.85;
      } catch {
        /* ignore */
      }
    }

    window.setTimeout(() => setFading(true), 280);
    window.setTimeout(() => {
      setVisible(false);
      onComplete();
    }, 1100);
  };

  useEffect(() => {
    let auto = 0;
    let readyTimer = 0;
    const video = videoRef.current;
    if (!video) return;

    const onReady = () => {
      setLoading(false);
      void video.play().catch(() => {
        /* autoplay may require muted — already muted */
      });
      readyTimer = window.setTimeout(() => setUiReady(true), 400);
    };

    if (video.readyState >= 2) onReady();
    else video.addEventListener("loadeddata", onReady, { once: true });

    auto = window.setTimeout(() => finish(), autoMs);

    return () => {
      window.clearTimeout(auto);
      window.clearTimeout(readyTimer);
      video.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-once intro
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`harbour-intro absolute inset-0 z-30 overflow-hidden transition-opacity duration-[900ms] ease-out ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      role="dialog"
      aria-label="Sydney Harbour"
    >
      <div
        className={`harbour-drone-stage absolute inset-0 ${
          departing ? "harbour-drone-depart" : "harbour-drone-drift"
        }`}
      >
        <video
          ref={videoRef}
          className="harbour-drone-video absolute inset-0 h-full w-full object-cover"
          autoPlay
          muted
          playsInline
          loop
          preload="auto"
          poster="/intro/opera-drone-poster.jpg"
          aria-hidden
        >
          <source src="/intro/opera-drone.webm" type="video/webm" />
          <source src="/intro/opera-drone.mp4" type="video/mp4" />
        </video>
      </div>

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
      </div>

      <div
        className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-6 pb-8 sm:px-10 md:px-14 transition-opacity duration-700 ${
          uiReady && !loading ? "opacity-100" : "opacity-0"
        }`}
      >
        <button
          type="button"
          onClick={finish}
          disabled={entering}
          className="skip-intro-btn pointer-events-auto font-[family-name:var(--font-body)]"
        >
          Skip
        </button>
        <button
          type="button"
          onClick={finish}
          disabled={entering}
          className="enter-city-btn pointer-events-auto font-[family-name:var(--font-display)]"
        >
          {entering ? "Entering…" : "Enter city"}
        </button>
      </div>
    </div>
  );
}
