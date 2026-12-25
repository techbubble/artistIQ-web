/** All model choices live here; routed through Vercel AI Gateway. */
export const MODELS = {
  /** Per-artwork visual analysis (vision + structured output). */
  analyze: "anthropic/claude-sonnet-5.6",
  /** Synthesizes the DNA strand and applies refinements. */
  synthesize: "anthropic/claude-opus-5.6",
  /** Decides whether a prompt is something the artist would ever make. */
  gate: "anthropic/claude-opus-5.6",
  /** Inspects each rendered image against the DNA before it is released. */
  review: "anthropic/claude-opus-5.6",
  /** Renders new work from the strand + reference artworks. */
  image: "google/gemini-3-pro-image",
} as const;
