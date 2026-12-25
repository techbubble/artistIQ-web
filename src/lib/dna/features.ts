import "server-only";
import sharp from "sharp";
import type { ArtworkFeatures, Genome, Stat } from "./types";

const hex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Weighted k-means over RGB points; deterministic (seeded k-means++). */
export function kmeans(points: number[][], weights: number[], k: number, iters = 12) {
  const rnd = mulberry32(1337);
  const n = points.length;
  if (n === 0) return [];
  const centers: number[][] = [points[Math.floor(rnd() * n)].slice()];
  const d2 = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  while (centers.length < Math.min(k, n)) {
    const dist = points.map((p, i) => Math.min(...centers.map((c) => d2(p, c))) * weights[i]);
    const total = dist.reduce((s, v) => s + v, 0);
    if (total === 0) break;
    let r = rnd() * total, idx = 0;
    while (r > dist[idx] && idx < n - 1) r -= dist[idx++];
    centers.push(points[idx].slice());
  }
  const assign = new Int32Array(n);
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n; i++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) { const d = d2(points[i], centers[c]); if (d < bd) { bd = d; best = c; } }
      assign[i] = best;
    }
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) { const s = sums[assign[i]]; const w = weights[i]; s[0] += points[i][0] * w; s[1] += points[i][1] * w; s[2] += points[i][2] * w; s[3] += w; }
    sums.forEach((s, c) => { if (s[3] > 0) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  const mass = centers.map(() => 0);
  for (let i = 0; i < n; i++) mass[assign[i]] += weights[i];
  const total = mass.reduce((s, v) => s + v, 0) || 1;
  return centers.map((c, i) => ({ hex: hex(c[0], c[1], c[2]), weight: +(mass[i] / total).toFixed(4), rgb: c }))
    .filter((c) => c.weight > 0.005).sort((a, b) => b.weight - a.weight);
}

export async function extractFeatures(input: Buffer): Promise<ArtworkFeatures> {
  const img = sharp(input, { failOn: "none" }).rotate();
  const meta = await img.metadata();
  const width = meta.autoOrient?.width ?? meta.width ?? 0;
  const height = meta.autoOrient?.height ?? meta.height ?? 0;
  const { data, info } = await img.clone().resize(256, 256, { fit: "inside" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;

  const L = new Float32Array(N);
  let satSum = 0, warmSum = 0;
  const pts: number[][] = [], wts: number[] = [];
  for (let i = 0; i < N; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    L[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    satSum += mx === 0 ? 0 : (mx - mn) / mx;
    warmSum += (r - b) / 255;
    if (i % 4 === 0) { pts.push([r, g, b]); wts.push(1); }
  }
  const lum = L.reduce((s, v) => s + v, 0) / N;
  const contrast = Math.sqrt(L.reduce((s, v) => s + (v - lum) ** 2, 0) / N);

  // Sobel gradients + structure tensor
  const gx = new Float32Array(N), gy = new Float32Array(N), mag = new Float32Array(N);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const a = L[i - W - 1], b = L[i - W], c = L[i - W + 1], d = L[i - 1], f = L[i + 1], g = L[i + W - 1], hh = L[i + W], k = L[i + W + 1];
    gx[i] = c + 2 * f + k - a - 2 * d - g;
    gy[i] = g + 2 * hh + k - a - 2 * b - c;
    mag[i] = Math.hypot(gx[i], gy[i]);
  }
  const EDGE = 0.35;
  let edges = 0, axis = 0, energy = 0;
  const orient = new Array(8).fill(0);
  for (let i = 0; i < N; i++) {
    if (mag[i] < EDGE) continue;
    edges++;
    let ang = Math.atan2(gy[i], gx[i]) + Math.PI / 2; // edge direction
    ang = ((ang % Math.PI) + Math.PI) % Math.PI;
    const bin = Math.min(7, Math.floor((ang / Math.PI) * 8));
    orient[bin] += mag[i];
    energy += mag[i];
    const deg = (ang * 180) / Math.PI;
    if (deg < 7 || deg > 173 || Math.abs(deg - 90) < 7) axis += mag[i];
  }
  // Coherence per 8x8 window, weighted by energy: straight edges -> 1, curves/texture -> 0
  let cohNum = 0, cohDen = 0;
  for (let by = 0; by + 8 <= H; by += 8) for (let bx = 0; bx + 8 <= W; bx += 8) {
    let jxx = 0, jyy = 0, jxy = 0;
    for (let y = by; y < by + 8; y++) for (let x = bx; x < bx + 8; x++) { const i = y * W + x; jxx += gx[i] ** 2; jyy += gy[i] ** 2; jxy += gx[i] * gy[i]; }
    const tr = jxx + jyy;
    if (tr < 0.5) continue;
    const coh = Math.sqrt((jxx - jyy) ** 2 + 4 * jxy ** 2) / tr;
    cohNum += coh * tr; cohDen += tr;
  }
  // Symmetry
  let symDiff = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) symDiff += Math.abs(L[y * W + x] - L[y * W + (W - 1 - x)]);
  const symmetry = 1 - symDiff / (H * Math.floor(W / 2) || 1) / 0.5;
  // Entropy
  const hist = new Array(64).fill(0);
  for (let i = 0; i < N; i++) hist[Math.min(63, Math.floor(L[i] * 64))]++;
  const entropy = -hist.reduce((s, c) => (c ? s + (c / N) * Math.log2(c / N) : s), 0) / 6;
  // Negative space: flat 16x16 blocks
  let flat = 0, blocks = 0;
  for (let by = 0; by + 16 <= H; by += 16) for (let bx = 0; bx + 16 <= W; bx += 16) {
    let s = 0, s2 = 0;
    for (let y = by; y < by + 16; y++) for (let x = bx; x < bx + 16; x++) { const v = L[y * W + x]; s += v; s2 += v * v; }
    const m = s / 256; const sd = Math.sqrt(Math.max(0, s2 / 256 - m * m));
    blocks++; if (sd < 0.025) flat++;
  }
  const palette = kmeans(pts, wts, 6).map(({ hex, weight }) => ({ hex, weight }));
  const r4 = (v: number) => +v.toFixed(4);
  return {
    width, height, aspect: r4(width / (height || 1)), palette,
    luminance: r4(lum), contrast: r4(contrast), saturation: r4(satSum / N), warmth: r4(warmSum / N),
    edgeDensity: r4(edges / N),
    orientation: orient.map((v) => r4(energy ? v / energy : 0)),
    straightness: r4(cohDen ? cohNum / cohDen : 0),
    axisAlignment: r4(energy ? axis / energy : 0),
    symmetry: r4(Math.max(0, symmetry)),
    entropy: r4(entropy),
    negativeSpace: r4(blocks ? flat / blocks : 0),
  };
}

const stat = (xs: number[]): Stat => {
  const m = xs.reduce((s, v) => s + v, 0) / (xs.length || 1);
  return { mean: +m.toFixed(4), sd: +Math.sqrt(xs.reduce((s, v) => s + (v - m) ** 2, 0) / (xs.length || 1)).toFixed(4) };
};

export function aggregateGenome(all: ArtworkFeatures[]): Genome {
  const pts: number[][] = [], wts: number[] = [];
  for (const f of all) for (const p of f.palette) {
    const n = parseInt(p.hex.slice(1), 16);
    pts.push([(n >> 16) & 255, (n >> 8) & 255, n & 255]); wts.push(p.weight);
  }
  const pick = (k: keyof ArtworkFeatures) => all.map((f) => f[k] as number);
  return {
    palette: kmeans(pts, wts, 8).map(({ hex, weight }) => ({ hex, weight })),
    luminance: stat(pick("luminance")), contrast: stat(pick("contrast")), saturation: stat(pick("saturation")),
    warmth: stat(pick("warmth")), edgeDensity: stat(pick("edgeDensity")), straightness: stat(pick("straightness")),
    axisAlignment: stat(pick("axisAlignment")), symmetry: stat(pick("symmetry")), entropy: stat(pick("entropy")),
    negativeSpace: stat(pick("negativeSpace")),
    orientation: Array.from({ length: 8 }, (_, i) => +(all.reduce((s, f) => s + f.orientation[i], 0) / (all.length || 1)).toFixed(4)),
    aspects: all.map((f) => f.aspect),
  };
}

/** Pick the most typical works (closest to the genome centroid) as visual exemplars. */
export function pickExemplars(items: { id: string; features: ArtworkFeatures }[], g: Genome, n = 4) {
  const keys = ["luminance", "contrast", "saturation", "warmth", "edgeDensity", "straightness", "symmetry", "entropy", "negativeSpace"] as const;
  const score = (f: ArtworkFeatures) => keys.reduce((s, k) => s + ((f[k] - g[k].mean) / (g[k].sd || 0.05)) ** 2, 0);
  return items.map((it) => ({ id: it.id, s: score(it.features) })).sort((a, b) => a.s - b.s).slice(0, n).map((x) => x.id);
}

/** Plain-language reading of the measured genome, fed to the models. */
export function describeGenome(g: Genome) {
  const lvl = (v: number, lo: number, hi: number, words: [string, string, string]) => (v < lo ? words[0] : v > hi ? words[2] : words[1]);
  return [
    `palette: ${g.palette.map((p) => `${p.hex} (${Math.round(p.weight * 100)}%)`).join(", ")}`,
    `value: ${lvl(g.luminance.mean, 0.35, 0.65, ["dark", "mid-key", "light"])} (${g.luminance.mean}), contrast ${lvl(g.contrast.mean, 0.15, 0.27, ["soft", "moderate", "strong"])} (${g.contrast.mean})`,
    `saturation: ${lvl(g.saturation.mean, 0.25, 0.55, ["muted", "moderate", "vivid"])} (${g.saturation.mean}); temperature ${lvl(g.warmth.mean, -0.03, 0.06, ["cool", "neutral", "warm"])} (${g.warmth.mean})`,
    `edges: density ${g.edgeDensity.mean}; straightness ${lvl(g.straightness.mean, 0.45, 0.65, ["organic/curvilinear", "mixed", "straight/geometric"])} (${g.straightness.mean}); axis-aligned share ${g.axisAlignment.mean}`,
    `symmetry ${g.symmetry.mean}; tonal entropy ${g.entropy.mean}; negative space ${g.negativeSpace.mean}`,
  ].join("\n");
}
