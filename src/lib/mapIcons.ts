/** Crisp coloured SVG markers as data URLs for deck.gl / Cesium. */

function svgUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function trainSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <rect x="17" y="7" width="30" height="46" rx="11" fill="${color}" stroke="#0c0b0a" stroke-width="2"/>
    <path d="M32 3 L41 14 H23 Z" fill="${color}" stroke="#0c0b0a" stroke-width="1.5"/>
    <rect x="23" y="16" width="18" height="11" rx="2" fill="#f4efe6" fill-opacity="0.9"/>
  </svg>`;
}

function metroSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <rect x="18" y="8" width="28" height="48" rx="7" transform="rotate(45 32 32)" fill="${color}" stroke="#0c0b0a" stroke-width="2"/>
    <circle cx="32" cy="32" r="5" fill="#f4efe6"/>
  </svg>`;
}

function tramSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <rect x="15" y="13" width="34" height="36" rx="9" fill="${color}" stroke="#0c0b0a" stroke-width="2"/>
    <rect x="21" y="19" width="22" height="11" rx="2" fill="#f4efe6" fill-opacity="0.9"/>
    <path d="M32 5 L37 13 H27 Z" fill="${color}"/>
  </svg>`;
}

function ferrySvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <path d="M32 5 L47 28 V46 C47 53 17 53 17 46 V28 Z" fill="${color}" stroke="#0c0b0a" stroke-width="2"/>
    <path d="M22 49 C27 55 37 55 42 49" fill="none" stroke="#f4efe6" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`;
}

function busSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <rect x="23" y="10" width="18" height="44" rx="9" fill="${color}" stroke="#0c0b0a" stroke-width="2"/>
  </svg>`;
}

function planeSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <path d="M32 3 L37 24 L60 35 L37 37 L35 53 L44 59 L32 56 L20 59 L29 53 L27 37 L4 35 L27 24 Z" fill="#f4ecdc" stroke="#1a1612" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
}

const cache = new Map<string, string>();

export function vehicleIconUrl(
  mode: "train" | "nsw_train" | "metro" | "light_rail" | "ferry" | "bus",
  color: string,
): string {
  const key = `${mode}:${color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const svg =
    mode === "metro"
      ? metroSvg(color)
      : mode === "light_rail"
        ? tramSvg(color)
        : mode === "ferry"
          ? ferrySvg(color)
          : mode === "bus"
            ? busSvg(color)
            : trainSvg(color);
  const url = svgUrl(svg);
  cache.set(key, url);
  return url;
}

export const PLANE_ICON_URL = svgUrl(planeSvg());

export function iconDef(url: string, size = 64) {
  return {
    url,
    width: size,
    height: size,
    anchorY: size / 2,
    mask: false,
  };
}
