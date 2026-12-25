/** Human hours + minutes, never a raw 455-style minute dump. */
export function formatDurationMinutes(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes)) return "—";
  const sign = totalMinutes < 0 ? "−" : "";
  const abs = Math.abs(Math.round(totalMinutes));
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  if (hours <= 0) return `${sign}${minutes} min`;
  if (minutes === 0) return `${sign}${hours} h`;
  return `${sign}${hours} h ${minutes} min`;
}

export function formatInDuration(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes)) return "—";
  if (totalMinutes <= 0) return "now";
  return `in ${formatDurationMinutes(totalMinutes)}`;
}

export function formatSlackBefore(totalMinutes: number, eventLabel: string): string {
  const rounded = Math.round(totalMinutes);
  if (rounded >= 0) {
    return `arrive ${formatDurationMinutes(rounded)} before ${eventLabel}`;
  }
  return `${formatDurationMinutes(Math.abs(rounded))} after ${eventLabel}`;
}
