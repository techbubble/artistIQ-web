import "server-only";
import sharp from "sharp";
import { ImageResponse } from "next/og";
import { sigilDataUri, addressTag } from "@/lib/dna/identity";

/**
 * Provenance has four layers, so credit survives most handling:
 * 1. A visible credit band appended below the art (never painted over the art itself).
 * 2. An invisible payload (drawing code + DNA tag + CRC) embedded in block luminance (QIM, repeated ~40x).
 * 3. EXIF/XMP metadata naming the artist and DNA address.
 * 4. A perceptual hash stored in the registry, so even a stripped copy can be traced on /verify.
 */

export const BAND_RATIO = 0.09;
const PAYLOAD_BITS = 96;
const STEP = 8; // QIM step in 8-bit luminance units
const KEY = 0x51a7e;

const crc16 = (bytes: number[]) => {
  let c = 0xffff;
  for (const b of bytes) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
  return c;
};

function payloadBits(code: string, tag: string) {
  const bytes = [...(code + tag).match(/../g)!.map((h) => parseInt(h, 16))]; // 6 + 4 bytes
  const crc = crc16(bytes);
  bytes.push(crc >> 8, crc & 255);
  return bytes.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1));
}

function parsePayload(bits: number[]) {
  const bytes = Array.from({ length: 12 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((v, b) => (v << 1) | b, 0));
  const crc = (bytes[10] << 8) | bytes[11];
  if (crc16(bytes.slice(0, 10)) !== crc) return null;
  const hex = bytes.slice(0, 10).map((b) => b.toString(16).padStart(2, "0")).join("");
  return { code: hex.slice(0, 12), tag: hex.slice(12, 20) };
}

function layout(w: number, h: number) {
  const B = Math.max(8, Math.floor(Math.min(w, h) / 64));
  const nbx = Math.floor(w / B), nby = Math.floor(h / B), n = nbx * nby;
  // Seeded shuffle so neighbouring blocks carry different bits.
  const order = Array.from({ length: n }, (_, i) => i);
  let s = KEY;
  for (let i = n - 1; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; const j = s % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  const bitOf = new Int32Array(n);
  order.forEach((blk, k) => (bitOf[blk] = k % PAYLOAD_BITS));
  return { B, nbx, nby, n, bitOf };
}

async function embed(art: Buffer, code: string, tag: string) {
  const { data, info } = await sharp(art).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const { B, nbx, nby, bitOf } = layout(w, h);
  const bits = payloadBits(code, tag);
  for (let by = 0; by < nby; by++) for (let bx = 0; bx < nbx; bx++) {
    let sum = 0;
    for (let y = by * B; y < by * B + B; y++) for (let x = bx * B; x < bx * B + B; x++) {
      const i = (y * w + x) * 3; sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    }
    const m = sum / (B * B);
    const d = bits[bitOf[by * nbx + bx]] ? STEP / 2 : 0;
    const target = STEP * Math.round((m - d) / STEP) + d;
    const delta = target - m;
    for (let y = by * B; y < by * B + B; y++) for (let x = bx * B; x < bx * B + B; x++) {
      const i = (y * w + x) * 3;
      for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round(data[i + c] + delta)));
    }
  }
  return sharp(data, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
}

async function extractRaw(img: ReturnType<typeof sharp>) {
  const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const { B, nbx, nby, bitOf } = layout(w, h);
  if (nbx * nby < PAYLOAD_BITS * 3) return null;
  const votes = new Float64Array(PAYLOAD_BITS);
  for (let by = 0; by < nby; by++) for (let bx = 0; bx < nbx; bx++) {
    let sum = 0;
    for (let y = by * B; y < by * B + B; y++) for (let x = bx * B; x < bx * B + B; x++) {
      const i = (y * w + x) * 3; sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    }
    const r = (((sum / (B * B)) % STEP) + STEP) % STEP / STEP; // 0..1 position in the lattice cell
    const d0 = Math.min(r, 1 - r), d1 = Math.abs(r - 0.5);
    votes[bitOf[by * nbx + bx]] += d0 - d1; // >0 means closer to the "1" lattice
  }
  return parsePayload(Array.from(votes, (v) => (v > 0 ? 1 : 0)));
}

/** Try the image as-is, without the credit band, and rescaled to common output sizes. */
export async function extractPayload(buf: Buffer) {
  const meta = await sharp(buf).metadata();
  const W = meta.width ?? 0, H = meta.height ?? 0;
  if (!W || !H) return null;
  const tries: { w: number; h: number; crop?: number }[] = [];
  for (const scaleW of [W, 1024, 896, 768, 1152, 1280, 1536, 2048]) {
    const s = scaleW / W, sh = Math.round(H * s);
    tries.push({ w: scaleW, h: sh });
    tries.push({ w: scaleW, h: sh, crop: sh - Math.round(scaleW * BAND_RATIO) });
  }
  for (const t of tries) {
    let img = sharp(buf).resize(t.w, t.h, { fit: "fill" });
    if (t.crop && t.crop > 0) img = sharp(await img.png().toBuffer()).extract({ left: 0, top: 0, width: t.w, height: t.crop });
    const r = await extractRaw(img);
    if (r) return r;
  }
  return null;
}

/** 64-bit difference hash, hex. */
export async function dHash(buf: Buffer) {
  const { data } = await sharp(buf).greyscale().resize(9, 8, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  let bits = "";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += data[y * 9 + x] < data[y * 9 + x + 1] ? "1" : "0";
  return BigInt("0b" + bits).toString(16).padStart(16, "0");
}

async function creditBand(width: number, o: { dnaName: string; artist: string; address: string; code: string; site: string; fingerprint: string }) {
  const H = Math.round(width * BAND_RATIO);
  const u = H / 92;
  const res = new ImageResponse(
    (
      <div style={{ width, height: H, display: "flex", alignItems: "center", background: "#121110", color: "#ece6da", padding: `0 ${20 * u}px`, gap: 16 * u }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sigilDataUri(o.fingerprint, Math.round(64 * u))} width={Math.round(64 * u)} height={Math.round(64 * u)} alt="" />
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, gap: 6 * u }}>
          <div style={{ display: "flex", fontSize: 22 * u, fontWeight: 700 }}>
            {o.dnaName === o.artist ? `Style DNA of ${o.artist}` : `${o.dnaName}  -  style DNA of ${o.artist}`}
          </div>
          <div style={{ display: "flex", fontSize: 15 * u, color: "#a39b8c" }}>
            {`${o.address}  |  verify ${o.code} at ${o.site}/verify`}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 18 * u, color: "#a39b8c" }}>artistIQ</div>
      </div>
    ),
    { width, height: H },
  );
  return Buffer.from(await res.arrayBuffer());
}

export async function applyProvenance(raw: Buffer, o: { dnaName: string; artist: string; address: string; code: string; site: string; fingerprint: string }) {
  const art = await sharp(raw).rotate().removeAlpha().png().toBuffer();
  const { width = 1024, height = 1024 } = await sharp(art).metadata();
  const marked = await embed(art, o.code, addressTag(o.address));
  const band = await creditBand(width, o);
  const bandH = Math.round(width * BAND_RATIO);
  const description = `Made with the style DNA "${o.dnaName}" of ${o.artist}. DNA ${o.address} (strand ${o.fingerprint.slice(0, 16)}). Verify ${o.code} at ${o.site}/verify`;
  const xmp = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:aiq="https://artistiq.app/ns/1.0/" aiq:dnaAddress="${o.address}" aiq:strand="${o.fingerprint}" aiq:code="${o.code}"><dc:creator><rdf:Seq><rdf:li>${escapeXml(o.artist)}</rdf:li></rdf:Seq></dc:creator><dc:description><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(description)}</rdf:li></rdf:Alt></dc:description></rdf:Description></rdf:RDF></x:xmpmeta>`;
  const full = await sharp({ create: { width, height: height + bandH, channels: 3, background: "#121110" } })
    .composite([{ input: marked, top: 0, left: 0 }, { input: band, top: height, left: 0 }])
    .withExif({ IFD0: { Artist: o.artist, Copyright: `Style DNA (c) ${o.artist}. Credit required.`, ImageDescription: description, Software: "artistIQ" } })
    .withXmp(xmp)
    .png({ compressionLevel: 9 })
    .toBuffer();
  return { full, width, height: height + bandH, hashArt: await dHash(marked), hashFull: await dHash(full) };
}

const escapeXml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
