import { z } from "zod";

export const DNA_FORMAT = "artistiq.dna/1" as const;
export const MIN_ARTWORKS = 6;
export const MAX_ARTWORKS = 40;

/** Deterministic, measured features for one artwork (computed with sharp). */
export type ArtworkFeatures = {
  width: number;
  height: number;
  aspect: number;
  palette: { hex: string; weight: number }[];
  luminance: number;     // 0..1 mean
  contrast: number;      // 0..1 std of luminance
  saturation: number;    // 0..1 mean HSV saturation
  warmth: number;        // -1..1 (R - B)
  edgeDensity: number;   // 0..1 share of edge pixels
  orientation: number[]; // 8 bins over 0..180 deg, normalized
  straightness: number;  // 0..1 structure-tensor coherence (1 = straight lines)
  axisAlignment: number; // 0..1 share of edge energy that is horizontal/vertical
  symmetry: number;      // 0..1 left/right mirror similarity
  entropy: number;       // 0..1 normalized luminance entropy
  negativeSpace: number; // 0..1 share of flat regions
};

export const artworkAnalysisSchema = z.object({
  medium: z.string().describe("Physical or digital medium, as specific as possible"),
  techniques: z.array(z.string()).describe("Concrete techniques visible in the work"),
  subjects: z.array(z.string()).describe("What is depicted; for abstract work, describe the forms"),
  motifs: z.array(z.string()).describe("Recurring visual motifs or devices"),
  moods: z.array(z.string()),
  lineQuality: z.string().describe("Character of line and edges"),
  markMaking: z.string().describe("Brushwork, texture, mark-making"),
  composition: z.string(),
  lighting: z.string(),
  space: z.string().describe("Perspective, depth and spatial treatment"),
  abstraction: z.number().min(0).max(1).describe("0 = photoreal, 1 = fully non-representational"),
  signatureTraits: z.array(z.string()).describe("The most distinctive, identifying features of this work"),
  absences: z.array(z.string()).describe("Things conspicuously absent that a different artist might include"),
});
export type ArtworkAnalysis = z.infer<typeof artworkAnalysisSchema>;

export const phenotypeSchema = z.object({
  summary: z.string().describe("2-3 sentence description of the artist's style, in the third person"),
  medium: z.string(),
  techniques: z.array(z.string()),
  subjects: z.array(z.string()).describe("The artist's subject territory, as observed"),
  motifs: z.array(z.string()),
  moods: z.array(z.string()),
  lineQuality: z.string(),
  markMaking: z.string(),
  composition: z.string(),
  lighting: z.string(),
  space: z.string(),
  abstraction: z.number().min(0).max(1),
  signatureTraits: z.array(z.string()).describe("5-10 traits that make this style instantly recognizable"),
  boundaries: z.object({
    never: z.array(z.string()).describe("Subjects, themes or approaches this artist would never make"),
    avoid: z.array(z.string()).describe("Aesthetic choices that contradict this style"),
    affinities: z.array(z.string()).describe("Subjects beyond those observed that this artist would plausibly embrace"),
  }),
  stylePrompt: z.string().describe("A dense, precise directive (120-220 words) an image model can follow to render new work in exactly this style"),
});
export type Phenotype = z.infer<typeof phenotypeSchema>;

/** Aggregated measured features across the corpus. */
export type Genome = {
  palette: { hex: string; weight: number }[];
  luminance: Stat; contrast: Stat; saturation: Stat; warmth: Stat;
  edgeDensity: Stat; straightness: Stat; axisAlignment: Stat; symmetry: Stat;
  entropy: Stat; negativeSpace: Stat;
  orientation: number[];
  aspects: number[];
};
export type Stat = { mean: number; sd: number };

export type Directive = { text: string; version: number; at: string };

/**
 * The DNA strand. Self-describing JSON, hashed canonically to a fingerprint.
 * genome = measured (deterministic), phenotype = interpreted (model), directives = artist's finessing.
 */
export type Strand = {
  format: typeof DNA_FORMAT;
  name: string;
  artist: string;
  /** Derived from the first version's fingerprint. */
  address: string;
  version: number;
  parent: string | null;
  learnedFrom: { count: number; source: "upload" | "demo"; exemplars: string[] };
  genome: Genome;
  phenotype: Phenotype;
  directives: Directive[];
  createdAt: string;
};
