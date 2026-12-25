import { inflateRawSync } from "node:zlib";

const LOCAL_SIG = 0x04034b50;
const CENTRAL_SIG = 0x02014b50;
const EOCD_SIG = 0x06054b50;

export interface ZipLimits {
  maxFiles?: number;
  maxUncompressedEach?: number;
  maxUncompressedTotal?: number;
}

const DEFAULT_LIMITS: Required<ZipLimits> = {
  maxFiles: 32,
  maxUncompressedEach: 2_000_000,
  maxUncompressedTotal: 4_000_000,
};

function inflateEntry(
  method: number,
  compressed: Buffer,
  uncompressedSize: number,
  maxOut: number,
): Buffer {
  if (uncompressedSize > maxOut) {
    throw new Error("Zip entry exceeds uncompressed bound");
  }
  if (method === 0) {
    if (compressed.length > maxOut) {
      throw new Error("Zip stored entry exceeds bound");
    }
    return Buffer.from(compressed);
  }
  if (method === 8) {
    return inflateRawSync(compressed, { maxOutputLength: maxOut });
  }
  throw new Error(`Unsupported zip method ${method}`);
}

function findEocd(buf: Buffer): number {
  const min = Math.max(0, buf.length - 22 - 0xffff);
  for (let i = buf.length - 22; i >= min; i -= 1) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i;
  }
  throw new Error("Zip end of central directory missing");
}

/** Walk the central directory and inflate selected entries with hard size caps. */
export function unzipEntries(
  input: Buffer | Uint8Array,
  wanted?: Iterable<string>,
  limits: ZipLimits = {},
): Map<string, Buffer> {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const cap = { ...DEFAULT_LIMITS, ...limits };
  const want = wanted ? new Set(wanted) : null;
  const eocd = findEocd(buf);
  const count = buf.readUInt16LE(eocd + 10);
  const centralSize = buf.readUInt32LE(eocd + 12);
  const centralOff = buf.readUInt32LE(eocd + 16);
  if (count > cap.maxFiles) throw new Error("Zip has too many files");
  if (centralOff + centralSize > buf.length) {
    throw new Error("Zip central directory truncated");
  }

  const out = new Map<string, Buffer>();
  let offset = centralOff;
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    if (offset + 46 > buf.length || buf.readUInt32LE(offset) !== CENTRAL_SIG) {
      throw new Error("Zip central directory corrupt");
    }
    const method = buf.readUInt16LE(offset + 10);
    const flags = buf.readUInt16LE(offset + 8);
    const compSize = buf.readUInt32LE(offset + 20);
    const uncompSize = buf.readUInt32LE(offset + 24);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localOff = buf.readUInt32LE(offset + 42);
    const name = buf.subarray(offset + 46, offset + 46 + nameLen).toString("utf8");
    offset += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;
    if (want && !want.has(name)) continue;
    if (flags & 0x1) throw new Error("Encrypted zip entries are rejected");
    if (localOff + 30 > buf.length || buf.readUInt32LE(localOff) !== LOCAL_SIG) {
      throw new Error("Zip local header missing");
    }
    const localNameLen = buf.readUInt16LE(localOff + 26);
    const localExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > buf.length) throw new Error("Zip entry truncated");
    const inflated = inflateEntry(
      method,
      buf.subarray(dataStart, dataEnd),
      uncompSize,
      cap.maxUncompressedEach,
    );
    total += inflated.length;
    if (total > cap.maxUncompressedTotal) {
      throw new Error("Zip uncompressed total exceeds bound");
    }
    out.set(name, inflated);
  }
  return out;
}

export function unzipFirstFile(
  input: Buffer | Uint8Array,
  maxUncompressed = 2_000_000,
): { name: string; data: Buffer } {
  const entries = unzipEntries(input, undefined, {
    maxFiles: 8,
    maxUncompressedEach: maxUncompressed,
    maxUncompressedTotal: maxUncompressed,
  });
  const first = entries.entries().next().value;
  if (!first) throw new Error("Zip archive is empty");
  return { name: first[0], data: first[1] };
}
