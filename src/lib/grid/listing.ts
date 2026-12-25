/** Pick the lexicographically latest NEMWeb zip from a directory listing. */
export function latestNemwebZip(
  html: string,
  filePrefix: string,
): string | null {
  const matches = [...html.matchAll(/href="([^"]+\.zip)"/gi)];
  let best: string | null = null;
  for (const match of matches) {
    const href = match[1] ?? "";
    const name = href.split("/").pop() ?? href;
    if (!name.toUpperCase().startsWith(filePrefix.toUpperCase())) continue;
    if (!best || name > (best.split("/").pop() ?? best)) best = href;
  }
  return best;
}

export function resolveNemwebUrl(href: string): string {
  return new URL(href, "https://nemweb.com.au").toString();
}
