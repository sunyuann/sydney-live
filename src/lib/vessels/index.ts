export type { HarbourVessel, VesselKind, VesselSnapshot } from "./types";
export {
  appendVesselWake,
  classifyVesselKind,
  dedupeAgainstFerries,
  ingestSseChunk,
  mergeAisEvent,
  mergeGeoJsonSnapshot,
  OPEN_WATERS_ATTRIBUTION,
  pruneStaleVessels,
  resolveHeading,
  sanitizeDestination,
  sanitizeSogKn,
  snapshotVessels,
  vesselSizePx,
  vesselWakeRuns,
  VESSEL_TTL_MS,
} from "./parse";
export { getVesselSnapshot, stopVesselReader } from "./reader";
