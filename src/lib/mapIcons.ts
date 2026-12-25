/** Slim geometric glyphs as data URLs for deck.gl / Cesium. */

function svgUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function capsuleSvg(color: string, specular: boolean): string {
  const core = specular
    ? `<rect x="14" y="11.2" width="36" height="3.2" rx="1.6" fill="#f7f3ea" fill-opacity="0.55"/>`
    : `<rect x="16" y="11.6" width="32" height="2.4" rx="1.2" fill="#fff8ee" fill-opacity="0.28"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="24" viewBox="0 0 64 24">
    <rect x="2" y="5" width="60" height="14" rx="7" fill="${color}"/>
    ${core}
  </svg>`;
}

function ferrySvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="20" viewBox="0 0 32 20">
    <path d="M16 1.4 C18.6 5.2 24.8 11.4 25.4 14.2 C25.8 16.4 22.4 18.4 16 18.4 C9.6 18.4 6.2 16.4 6.6 14.2 C7.2 11.4 13.4 5.2 16 1.4 Z" fill="${color}" stroke="#100e0c" stroke-opacity="0.72" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M16 4.2 L16 15.6" stroke="#f4efe6" stroke-opacity="0.45" stroke-width="1.1" stroke-linecap="round"/>
  </svg>`;
}

function busSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="7.2" fill="${color}" stroke="#10141a" stroke-opacity="0.7" stroke-width="1.6"/>
    <circle cx="12" cy="12" r="2.4" fill="#f4efe6" fill-opacity="0.55"/>
  </svg>`;
}

function planeSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <path d="M32 4.2
      C33.1 4.2 33.8 6.4 34.1 10.2
      L35.2 22.4
      L54.8 30.6
      C56.2 31.2 56.2 32.6 54.6 33.1
      L35.4 36.2
      L34.4 48.6
      L40.6 53.4
      C41.4 54.1 41.1 55.2 40.1 55.2
      L32 53.4
      L23.9 55.2
      C22.9 55.2 22.6 54.1 23.4 53.4
      L29.6 48.6
      L28.6 36.2
      L9.4 33.1
      C7.8 32.6 7.8 31.2 9.2 30.6
      L28.8 22.4
      L29.9 10.2
      C30.2 6.4 30.9 4.2 32 4.2 Z"
      fill="#F4EEE3" stroke="rgba(18,16,14,0.55)" stroke-width="0.6" stroke-linejoin="round"/>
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
    mode === "ferry"
      ? ferrySvg(color)
      : mode === "bus"
        ? busSvg(color)
        : capsuleSvg(color, mode === "metro");
  const url = svgUrl(svg);
  cache.set(key, url);
  return url;
}

function shipSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
    <path d="M14 2.4 L22.6 23.2 L14 19.4 L5.4 23.2 Z" fill="#f3e6cc" stroke="#2a2118" stroke-opacity="0.55" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M14 6.2 L14 18.2" stroke="#fff8ee" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round"/>
  </svg>`;
}

export const PLANE_ICON_URL = svgUrl(planeSvg());
export const SHIP_ICON_URL = svgUrl(shipSvg());
export const FERRY_ICON_URL = svgUrl(ferrySvg("#5AB031"));
export const TRAIN_ICON_URL = svgUrl(capsuleSvg("#F99D1C", false));
export const METRO_ICON_URL = svgUrl(capsuleSvg("#168388", true));
export const LIGHT_RAIL_ICON_URL = svgUrl(capsuleSvg("#E4022D", false));
export const NSW_TRAIN_ICON_URL = svgUrl(capsuleSvg("#C45B6A", false));
export const BUS_ICON_URL = svgUrl(busSvg("#00B5EF"));

export function iconDef(
  url: string,
  width: number,
  height: number,
): {
  url: string;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  mask: boolean;
} {
  return {
    url,
    width,
    height,
    anchorX: width / 2,
    anchorY: height / 2,
    mask: false,
  };
}
