import manifest from "./manifest.json";

export type DemoWork = { file: string; title: string; year: string; license: string; source: string; credit: string; width: number; height: number };
export type DemoArtist = { slug: string; name: string; lifespan: string; movement: string; blurb: string; works: DemoWork[] };

export const DEMO_ARTISTS = (manifest as { artists: DemoArtist[] }).artists;
export const getDemoArtist = (slug: string) => DEMO_ARTISTS.find((a) => a.slug === slug) ?? null;
