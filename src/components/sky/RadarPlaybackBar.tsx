"use client";

import type { RainViewerFrame } from "@/lib/radar/select";
import { formatRadarClock } from "@/lib/radar/playback";

interface RadarPlaybackBarProps {
  frames: RainViewerFrame[];
  index: number;
  playing: boolean;
  onTogglePlay: () => void;
  onScrub: (index: number) => void;
}

export function RadarPlaybackBar({
  frames,
  index,
  playing,
  onTogglePlay,
  onScrub,
}: RadarPlaybackBarProps) {
  if (!frames.length) return null;
  const frame = frames[Math.min(frames.length - 1, Math.max(0, index))] ?? frames.at(-1);
  const stamp = frame ? formatRadarClock(frame.time) : "—";
  return (
    <div className="radar-playback" role="group" aria-label="Radar playback">
      <button
        type="button"
        className="radar-playback-play"
        aria-pressed={playing}
        aria-label={playing ? "Pause radar playback" : "Play radar playback"}
        onClick={onTogglePlay}
      >
        {playing ? "Pause" : "Play"}
      </button>
      <input
        className="radar-playback-range"
        type="range"
        min={0}
        max={Math.max(0, frames.length - 1)}
        step={1}
        value={Math.min(frames.length - 1, Math.max(0, index))}
        aria-label="Radar frame"
        onChange={(event) => onScrub(Number(event.target.value))}
      />
      <span className="radar-playback-stamp">{stamp}</span>
    </div>
  );
}
