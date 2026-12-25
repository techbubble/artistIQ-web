import { sha256, canonicalJson } from "@/lib/util";
import type { Strand } from "./types";

const CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";

function toBase32(bytes: Uint8Array) {
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += CHARSET[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += CHARSET[(value << (5 - bits)) & 31];
  return out;
}

const hexToBytes = (hex: string) => Uint8Array.from(hex.match(/../g)!.map((h) => parseInt(h, 16)));

/** dna1 + 32 chars body + 6 chars checksum. Stable for the life of the DNA. */
export function makeAddress(seed: string) {
  const body = toBase32(hexToBytes(sha256(seed)).slice(0, 20));
  const check = toBase32(hexToBytes(sha256("dna1" + body)).slice(0, 4)).slice(0, 6);
  return "dna1" + body + check;
}

/** Until a DNA has learned, its address column holds a non-dna1 placeholder (or null). */
export const isMinted = (a: string | null | undefined): a is string => !!a && a.startsWith("dna1");
export const pendingAddress = () => "pending-" + crypto.randomUUID();

export function isValidAddress(a: string) {
  if (!/^dna1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{38}$/.test(a)) return false;
  const body = a.slice(4, 36);
  return toBase32(hexToBytes(sha256("dna1" + body)).slice(0, 4)).slice(0, 6) === a.slice(36);
}

export function fingerprint(strand: Omit<Strand, "createdAt"> & { createdAt?: string }) {
  const rest: Record<string, unknown> = { ...strand };
  delete rest.createdAt;
  delete rest.address;
  return sha256(canonicalJson(rest));
}

/** Short 32-bit prefix of the address hash, embedded in the invisible watermark. */
export function addressTag(address: string) {
  return sha256(address).slice(0, 8);
}

/**
 * The sigil: a deterministic visual identifier derived from the address,
 * like an identicon for a crypto wallet. Three rings of segments + a mirrored core.
 */
export function sigilSvg(address: string, size = 128) {
  const h = hexToBytes(sha256(address));
  let bit = 0;
  const nextBit = () => { const v = (h[(bit >> 3) % 32] >> (bit & 7)) & 1; bit++; return v; };
  const hue = Math.round((h[31] / 256) * 360);
  const c = [
    `hsl(${hue} 72% 62%)`,
    `hsl(${(hue + 137) % 360} 64% 56%)`,
    `hsl(${(hue + 275) % 360} 58% 66%)`,
  ];
  const parts: string[] = [];
  const sector = (r0: number, r1: number, a0: number, a1: number) => {
    const p = (r: number, a: number) => `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return `M${p(r1, a0)}A${r1} ${r1} 0 ${large} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 ${large} 0 ${p(r0, a0)}Z`;
  };
  const rings: [number, number, number, string][] = [[43, 48, 24, c[0]], [35.5, 40.5, 18, c[1]], [28, 33, 12, c[2]]];
  rings.forEach(([r0, r1, n, color], ri) => {
    const rot = (h[ri] / 256) * ((2 * Math.PI) / n) - Math.PI / 2;
    const gap = 0.035;
    for (let i = 0; i < n; i++) {
      const on = nextBit();
      const a0 = rot + (i * 2 * Math.PI) / n + gap, a1 = rot + ((i + 1) * 2 * Math.PI) / n - gap;
      parts.push(`<path d="${sector(r0, r1, a0, a1)}" fill="${color}" fill-opacity="${on ? 1 : 0.14}"/>`);
    }
  });
  const cell = 7.2, ox = 50 - cell * 2.5, oy = 50 - cell * 2.5;
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
    const on = nextBit(), tone = nextBit();
    if (!on) continue;
    for (const xx of x === 2 ? [2] : [x, 4 - x]) {
      parts.push(`<rect x="${(ox + xx * cell + 0.5).toFixed(2)}" y="${(oy + y * cell + 0.5).toFixed(2)}" width="${cell - 1}" height="${cell - 1}" rx="1.2" fill="${tone ? c[0] : c[1]}"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><circle cx="50" cy="50" r="50" fill="#121110"/>${parts.join("")}</svg>`;
}

export const sigilDataUri = (address: string, size = 128) =>
  "data:image/svg+xml;base64," + Buffer.from(sigilSvg(address, size)).toString("base64");
