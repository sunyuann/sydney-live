export type AlertMode = "sydneytrains" | "metro" | "ferries" | "lightrail";

export const ALERT_MODE_LABEL: Record<AlertMode, string> = {
  sydneytrains: "Sydney Trains",
  metro: "Metro",
  ferries: "Ferries",
  lightrail: "Light Rail",
};

export const ALERT_MODES: AlertMode[] = [
  "sydneytrains",
  "metro",
  "ferries",
  "lightrail",
];

/** Round-robin modes so Metro / Ferries / Light Rail are not buried under Sydney Trains. */
export function interleaveAlertsByMode(alerts: ServiceAlert[]): ServiceAlert[] {
  const buckets = new Map<AlertMode, ServiceAlert[]>(
    ALERT_MODES.map((mode) => [mode, []]),
  );
  for (const alert of alerts) {
    buckets.get(alert.mode)?.push(alert);
  }
  const mixed: ServiceAlert[] = [];
  let added = true;
  while (added) {
    added = false;
    for (const mode of ALERT_MODES) {
      const next = buckets.get(mode)?.shift();
      if (!next) continue;
      mixed.push(next);
      added = true;
    }
  }
  return mixed;
}

export interface ServiceAlert {
  id: string;
  mode: AlertMode;
  header: string;
  description: string;
  routes: string[];
}

export interface AlertsSnapshot {
  source: "live" | "unavailable";
  keyed: boolean;
  updatedAt: number;
  alerts: ServiceAlert[];
  reason?: string;
}

function translated(
  field:
    | { translation?: { text?: string | null }[] | null }
    | null
    | undefined,
): string {
  const text = field?.translation?.find((t) => t.text)?.text;
  return text?.trim() || "";
}

function routesFromAlert(alert: {
  informedEntity?: {
    routeId?: string | null;
    agencyId?: string | null;
  }[] | null;
}): string[] {
  const routes = new Set<string>();
  for (const entity of alert.informedEntity ?? []) {
    if (entity.routeId) routes.add(entity.routeId);
  }
  return [...routes].slice(0, 4);
}

export async function parseModeAlerts(
  buffer: ArrayBuffer,
  mode: AlertMode,
): Promise<ServiceAlert[]> {
  const mod = await import("gtfs-realtime-bindings");
  const root =
    mod.transit_realtime ??
    (mod as { default?: { transit_realtime?: typeof mod.transit_realtime } })
      .default?.transit_realtime;
  if (!root) throw new Error("gtfs-realtime-bindings missing transit_realtime");
  const feed = root.FeedMessage.decode(new Uint8Array(buffer));
  const alerts: ServiceAlert[] = [];
  for (const entity of feed.entity ?? []) {
    const alert = entity.alert;
    if (!alert) continue;
    const header = translated(alert.headerText) || "Service alert";
    const description = translated(alert.descriptionText);
    alerts.push({
      id: `${mode}:${entity.id || header}`,
      mode,
      header,
      description,
      routes: routesFromAlert(alert),
    });
    if (alerts.length >= 10) break;
  }
  return alerts;
}

export function plainAlertText(alert: ServiceAlert): string {
  const body = alert.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return body || alert.header;
}
