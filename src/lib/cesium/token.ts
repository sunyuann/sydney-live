/**
 * Cesium ion token helpers.
 * NEXT_PUBLIC_* is inlined at build time; /api/scene can also expose a
 * server-only CESIUM_ION_TOKEN without putting TFNSW keys in the browser.
 */

export function readPublicCesiumIonToken(): string | undefined {
  const a = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN?.trim();
  if (a) return a;
  const b = process.env.NEXT_PUBLIC_CESIUM_TOKEN?.trim();
  if (b) return b;
  return undefined;
}

export function readServerCesiumIonToken(): string | undefined {
  const pub = readPublicCesiumIonToken();
  if (pub) return pub;
  const server = process.env.CESIUM_ION_TOKEN?.trim();
  return server || undefined;
}
