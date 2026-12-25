import { sigilSvg } from "@/lib/dna/identity";

/** The DNA's visual identifier, generated from its learned strand. Nothing to show until it has learned. */
export function Sigil({ seed, size = 64, className = "" }: { seed: string | null | undefined; size?: number; className?: string }) {
  if (!seed) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-line text-faint ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(10, size / 6) }} title="Not learned yet">
        {size >= 48 ? "unlearned" : ""}
      </span>
    );
  }
  return (
    <span className={`inline-block shrink-0 rounded-full ${className}`} style={{ width: size, height: size }} title={`Strand ${seed.slice(0, 12)}`}
      dangerouslySetInnerHTML={{ __html: sigilSvg(seed, size) }} />
  );
}
