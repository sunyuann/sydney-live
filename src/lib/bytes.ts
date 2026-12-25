/** Bounded binary/text reads for upstream zip, xlsx, and HTML listings. */

export async function readBoundedBytes(
  res: Response,
  maxBytes: number,
): Promise<Buffer> {
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error(`Upstream payload ${declared} B exceeds ${maxBytes} B`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > maxBytes) {
    throw new Error(`Upstream payload ${buf.byteLength} B exceeds ${maxBytes} B`);
  }
  return buf;
}

export async function readBoundedText(
  res: Response,
  maxBytes: number,
): Promise<string> {
  const buf = await readBoundedBytes(res, maxBytes);
  return buf.toString("utf8");
}
