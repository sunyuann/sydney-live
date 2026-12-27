"use client";

import { BrandMark } from "@/components/brand/BrandMark";
import {
  BOOT_COORDINATES,
  BOOT_SUBTITLE,
  bootMilestones,
  bootStatusCopy,
  type BootFeedSignals,
  type BootSignals,
} from "@/lib/bootReadiness";

export interface LoadingScreenProps {
  sceneReady?: boolean;
  feeds?: Partial<BootFeedSignals>;
  timedOut?: boolean;
  elapsedMs?: number;
  exiting?: boolean;
  reducedMotion?: boolean;
}

const DEFAULT_FEEDS: BootFeedSignals = {
  capsSettled: false,
  weatherReady: false,
  transitReady: false,
  sunsetReady: false,
  skyReady: false,
  marineReady: false,
  flightsReady: false,
};

export function LoadingScreen({
  sceneReady = false,
  feeds,
  timedOut = false,
  elapsedMs = 0,
  exiting = false,
  reducedMotion = false,
}: LoadingScreenProps) {
  const feedSignals: BootFeedSignals = { ...DEFAULT_FEEDS, ...feeds };
  const signals: BootSignals = {
    ...feedSignals,
    sceneReady,
    timedOut,
    elapsedMs,
  };
  const milestones = bootMilestones(signals);
  const status = bootStatusCopy(signals);

  return (
    <div
      className={`boot-screen${exiting ? " boot-screen-exiting" : ""}${
        reducedMotion ? " boot-screen-reduced" : ""
      }`}
      role="status"
      aria-live="polite"
      aria-busy={!exiting}
      aria-label="Opening Sydney Live"
    >
      <div className="boot-screen-sky" aria-hidden />
      <div className="boot-screen-horizon" aria-hidden />
      <div className="boot-screen-water" aria-hidden />

      <div className="boot-screen-stage">
        <div className="boot-orbit" aria-hidden>
          <span className="boot-orbit-ring boot-orbit-ring-outer" />
          <span className="boot-orbit-ring boot-orbit-ring-inner" />
          <span className="boot-orbit-sweep" />
          <span className="boot-orbit-core">
            <BrandMark className="boot-brand-mark" />
          </span>
        </div>

        <p className="boot-wordmark">
          Sydney <span>Live</span>
        </p>
        <p className="boot-subtitle">{BOOT_SUBTITLE}</p>
        <p className="boot-coords">{BOOT_COORDINATES}</p>

        <p className="boot-status">{status}</p>

        <ul className="boot-milestones">
          {milestones.map((milestone) => (
            <li
              key={milestone.id}
              className={milestone.ready ? "is-ready" : "is-waiting"}
            >
              <span className="boot-milestone-pip" aria-hidden />
              <span>{milestone.label}</span>
              <span className="boot-milestone-state">
                {milestone.ready ? "Ready" : "Waiting"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
