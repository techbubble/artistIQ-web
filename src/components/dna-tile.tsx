import type { DnaCard } from "@/lib/dna/cards";

/** Presentational DNA card: artwork strip, name, artist, palette. Wrapped by a link or a button. */
export function DnaTile({ card, selected = false, footer }: { card: DnaCard; selected?: boolean; footer?: React.ReactNode }) {
  const byline = card.artistName !== card.name ? `by ${card.artistName}` : card.demo ? "Demo artist" : null;
  return (
    <div className={`card relative flex h-full flex-col overflow-hidden transition ${selected ? "ring-2 ring-accent ring-offset-2 ring-offset-bg" : "hover:border-fg/30"}`}>
      <div className="flex h-36 gap-px overflow-hidden bg-line">
        {card.images.length ? card.images.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" className="h-full min-w-0 flex-1 object-cover" />
        )) : (
          <div className="flex flex-1 items-center justify-center" style={{ background: `linear-gradient(90deg, ${card.palette.map((p) => p.hex).join(", ") || "#ddd, #eee"})` }}>
            <span dangerouslySetInnerHTML={{ __html: card.sigil.replace('width="40" height="40"', 'width="64" height="64"') }} />
          </div>
        )}
      </div>
      <div className="flex flex-1 items-start gap-3 p-4">
        <span className="mt-0.5 shrink-0" dangerouslySetInnerHTML={{ __html: card.sigil }} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-2xl leading-tight">{card.name}</p>
          <p className="truncate text-sm text-muted">
            {byline}
            {card.mine && <span className="ml-1">{byline ? " · " : ""}Yours · {card.visibility === "public" ? "Public" : "Private"}</span>}
          </p>
        </div>
        {selected && <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm text-white">&#10003;</span>}
      </div>
      {footer}
    </div>
  );
}
