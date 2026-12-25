import { sigilSvg } from "@/lib/dna/identity";

export function Sigil({ address, size = 64, className = "" }: { address: string; size?: number; className?: string }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full ${className}`}
      style={{ width: size, height: size }}
      title={address}
      dangerouslySetInnerHTML={{ __html: sigilSvg(address, size) }}
    />
  );
}
