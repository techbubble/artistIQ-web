import type { Strand } from "@/lib/dna/types";
import { Palette } from "./palette";
import { Meter } from "./meter";

function Tags({ items, tone = "" }: { items: string[]; tone?: string }) {
  return <div className="flex flex-wrap gap-2">{items.map((t) => <span key={t} className={`rounded-full border border-line px-3 py-1.5 text-sm ${tone}`}>{t}</span>)}</div>;
}

export function StrandView({ strand, showPrompt = true }: { strand: Strand; showPrompt?: boolean }) {
  const p = strand.phenotype, g = strand.genome;
  return (
    <div className="space-y-8">
      <p className="font-serif text-2xl leading-snug text-fg/90">{p.summary}</p>
      <Palette colors={g.palette} className="h-10" />
      <div className="grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        <Meter label="Line" value={g.straightness.mean} left="organic" right="straight" />
        <Meter label="Abstraction" value={p.abstraction} left="representational" right="abstract" />
        <Meter label="Contrast" value={g.contrast.mean / 0.4} left="soft" right="strong" />
        <Meter label="Saturation" value={g.saturation.mean} left="muted" right="vivid" />
        <Meter label="Temperature" value={(g.warmth.mean + 0.25) / 0.5} left="cool" right="warm" />
        <Meter label="Negative space" value={g.negativeSpace.mean} left="dense" right="open" />
      </div>
      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-3"><h4 className="text-base font-medium">Signature traits</h4><Tags items={p.signatureTraits} /></div>
        <div className="space-y-3"><h4 className="text-base font-medium">Subjects and motifs</h4><Tags items={[...p.subjects, ...p.motifs]} /></div>
        <div className="space-y-3"><h4 className="text-base font-medium">Would never make</h4><Tags items={p.boundaries.never} tone="text-bad border-bad/30" /></div>
        <div className="space-y-3"><h4 className="text-base font-medium">Avoids</h4><Tags items={p.boundaries.avoid} tone="text-warn border-warn/30" /></div>
        <div className="space-y-3"><h4 className="text-base font-medium">Would embrace</h4><Tags items={p.boundaries.affinities} tone="text-ok border-ok/30" /></div>
        <div className="space-y-3"><h4 className="text-base font-medium">Medium and mark</h4><p className="text-[15px] leading-relaxed text-muted">{[p.medium, p.markMaking, p.lineQuality].map((s) => s.trim().replace(/\.+$/, "")).filter(Boolean).join(". ")}.</p></div>
      </div>
      {strand.directives.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-base font-medium">Artist directives</h4>
          <ul className="space-y-2 text-[15px]">{strand.directives.map((d) => <li key={d.version + d.text}><span className="mr-2 font-mono text-xs text-faint">v{d.version}</span>{d.text}</li>)}</ul>
        </div>
      )}
      {showPrompt && (
        <details className="rounded-xl border border-line p-5 text-[15px]">
          <summary className="cursor-pointer font-medium">Show the rendering instructions</summary>
          <p className="mt-3 leading-relaxed text-fg/80">{p.stylePrompt}</p>
        </details>
      )}
    </div>
  );
}
