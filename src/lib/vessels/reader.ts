import { HARBOUR_AIS_BBOX } from "@/lib/feed";
import { coalesce } from "@/lib/serverCache";
import {
  ingestSseChunk,
  mergeGeoJsonSnapshot,
  OPEN_WATERS_ATTRIBUTION,
  pruneStaleVessels,
  snapshotVessels,
  type VesselRecord,
} from "./parse";
import type { VesselSnapshot } from "./types";

const STREAM_URL = `https://ais.openwaters.io/v1/stream?bbox=${HARBOUR_AIS_BBOX.minLat},${HARBOUR_AIS_BBOX.minLon},${HARBOUR_AIS_BBOX.maxLat},${HARBOUR_AIS_BBOX.maxLon}&snapshot=1`;
const SNAPSHOT_URL = `https://ais.openwaters.io/v1/vessels?bbox=${HARBOUR_AIS_BBOX.minLat},${HARBOUR_AIS_BBOX.minLon},${HARBOUR_AIS_BBOX.maxLat},${HARBOUR_AIS_BBOX.maxLon}&max_age=30m`;
const USER_AGENT =
  "sydney-live/0.1 (https://github.com/sunyuann/sydney-live)";
const IDLE_TEARDOWN_MS = 90_000;
const STALE_AFTER_MS = 3 * 60_000;

interface ReaderState {
  store: Map<number, VesselRecord>;
  abort: AbortController | null;
  loop: Promise<void> | null;
  lastEventAt: number;
  lastClientAt: number;
  lastError: string | null;
  connected: boolean;
  idleTimer: ReturnType<typeof setTimeout> | null;
}

const state: ReaderState = {
  store: new Map(),
  abort: null,
  loop: null,
  lastEventAt: 0,
  lastClientAt: 0,
  lastError: null,
  connected: false,
  idleTimer: null,
};

function headers(): HeadersInit {
  return {
    Accept: "text/event-stream, application/json",
    "User-Agent": USER_AGENT,
  };
}

async function pullSnapshot(): Promise<void> {
  const res = await fetch(SNAPSHOT_URL, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Open Waters snapshot HTTP ${res.status}`);
  mergeGeoJsonSnapshot(state.store, await res.json());
  state.lastEventAt = Date.now();
}

async function readStream(signal: AbortSignal): Promise<void> {
  const res = await fetch(STREAM_URL, {
    headers: headers(),
    cache: "no-store",
    signal,
  });
  if (!res.ok || !res.body) {
    throw new Error(`Open Waters stream HTTP ${res.status}`);
  }
  state.connected = true;
  state.lastError = null;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (!signal.aborted) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) {
      ingestSseChunk(state.store, part);
      state.lastEventAt = Date.now();
    }
    pruneStaleVessels(state.store);
  }
}

async function runLoop(signal: AbortSignal): Promise<void> {
  try {
    await pullSnapshot();
  } catch (err) {
    state.lastError = err instanceof Error ? err.message : "snapshot failed";
  }
  while (!signal.aborted) {
    try {
      await readStream(signal);
    } catch (err) {
      if (signal.aborted) break;
      state.connected = false;
      state.lastError = err instanceof Error ? err.message : "stream failed";
      await new Promise((resolve) => setTimeout(resolve, 4_000));
    }
  }
  state.connected = false;
}

function scheduleIdleTeardown(): void {
  if (state.idleTimer) clearTimeout(state.idleTimer);
  state.idleTimer = setTimeout(() => {
    if (Date.now() - state.lastClientAt >= IDLE_TEARDOWN_MS) {
      stopVesselReader();
    }
  }, IDLE_TEARDOWN_MS + 250);
}

export function ensureVesselReader(): void {
  state.lastClientAt = Date.now();
  scheduleIdleTeardown();
  if (state.loop) return;
  const abort = new AbortController();
  state.abort = abort;
  state.loop = runLoop(abort.signal).finally(() => {
    state.loop = null;
    state.abort = null;
    state.connected = false;
  });
}

export function stopVesselReader(): void {
  state.abort?.abort();
  state.abort = null;
  state.connected = false;
  if (state.idleTimer) {
    clearTimeout(state.idleTimer);
    state.idleTimer = null;
  }
}

export async function getVesselSnapshot(): Promise<VesselSnapshot> {
  return coalesce("vessels:harbour", loadVesselSnapshot);
}

async function loadVesselSnapshot(): Promise<VesselSnapshot> {
  ensureVesselReader();
  pruneStaleVessels(state.store);
  if (state.store.size === 0) {
    try {
      await pullSnapshot();
    } catch (err) {
      state.lastError = err instanceof Error ? err.message : "snapshot failed";
    }
  }
  const now = Date.now();
  const vessels = snapshotVessels(state.store, now);
  const age = state.lastEventAt ? now - state.lastEventAt : Infinity;
  const stale = age > STALE_AFTER_MS;
  if (!vessels.length) {
    return {
      source: "unavailable",
      attribution: OPEN_WATERS_ATTRIBUTION,
      updatedAt: now,
      vessels: [],
      stale: true,
      connected: state.connected,
      reason:
        state.lastError ??
        "Harbour AIS is volunteer-fed and currently quiet or offline.",
    };
  }
  return {
    source: stale ? "unavailable" : "live",
    attribution: OPEN_WATERS_ATTRIBUTION,
    updatedAt: state.lastEventAt || now,
    vessels,
    stale,
    connected: state.connected,
    reason: stale
      ? "Last AIS contact is stale — volunteer stations may be quiet."
      : undefined,
  };
}
