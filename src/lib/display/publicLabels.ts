import { cleanStopName, looksLikeRawBackendId } from "@/lib/transit/stopNames";
import type { VesselKind } from "@/lib/vessels";

const VESSEL_KIND_LABEL: Record<VesselKind, string> = {
  tug: "Tug",
  ferry: "Ferry",
  passenger: "Passenger ship",
  cargo: "Cargo ship",
  pleasure: "Pleasure craft",
  yacht: "Yacht",
  other: "Harbour vessel",
};

export function vesselKindLabel(kind: VesselKind | string | null | undefined): string {
  if (!kind) return "Harbour vessel";
  return VESSEL_KIND_LABEL[kind as VesselKind] ?? "Harbour vessel";
}

export function displayVesselName(vessel: {
  name?: string | null;
}): string {
  const name = vessel.name?.replace(/@+$/g, "").trim();
  if (name && !looksLikeRawBackendId(name)) return name;
  return "Harbour vessel";
}

export function displayCallsign(aircraft: {
  callsign?: string | null;
  registration?: string | null;
  id?: string | null;
}): string {
  const callsign = aircraft.callsign?.trim() ?? "";
  if (callsign && callsign !== "—" && !looksLikeRawBackendId(callsign)) {
    return callsign;
  }
  const registration = aircraft.registration?.trim() ?? "";
  if (registration && registration !== "—" && !looksLikeRawBackendId(registration)) {
    return registration;
  }
  return "Flight";
}

export function displayAircraftType(type: string | null | undefined): string | null {
  const text = type?.trim() ?? "";
  if (!text || text === "—" || looksLikeRawBackendId(text)) return null;
  return text;
}

export function displayAircraftRegistration(
  registration: string | null | undefined,
): string | null {
  const text = registration?.trim() ?? "";
  if (!text || text === "—" || looksLikeRawBackendId(text)) return null;
  return text;
}

export function publicText(value: string | null | undefined): string | null {
  return cleanStopName(value);
}
