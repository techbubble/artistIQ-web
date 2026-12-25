import type { Artwork } from "@/db/schema";

/** What the pipeline measured and saw in each work. */
export function Findings({ works }: { works: Artwork[] }) {
  const studied = works.filter((w) => w.analysis && w.features);
  if (!studied.length) return null;
  return (
    <section className="space-y-4">
      <div>
        <h2 className="h-section">What it saw in each work</h2>
        <p className="text-[15px] text-muted">Measured features (deterministic) and the vision model&apos;s reading. The DNA keeps only what recurs across works.</p>
      </div>
      <div className="divide-y divide-line rounded-2xl border border-line">
        {studied.map((w) => {
          const a = w.analysis!, f = w.features!;
          return (
            <details key={w.id} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-4 p-3 hover:bg-surface">
                {w.path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={w.source === "demo" ? w.path : `/api/media/artwork/${w.id}?w=160`} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-center text-[11px] leading-tight text-faint">original deleted</span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{w.title ?? "Untitled"}</p>
                  <p className="truncate text-sm text-muted">{a.medium} · {a.signatureTraits.slice(0, 2).join(" · ")}</p>
                </div>
                <div className="hidden h-3 w-32 overflow-hidden rounded sm:flex">
                  {f.palette.map((c) => <span key={c.hex} style={{ background: c.hex, flexGrow: c.weight }} />)}
                </div>
                <span className="text-sm text-muted group-open:hidden">Details</span><span className="hidden text-sm text-muted group-open:inline">Hide</span>
              </summary>
              <div className="grid gap-6 px-4 pb-5 pt-2 text-[15px] md:grid-cols-[1fr_260px]">
                <dl className="space-y-2">
                  <Row k="Subjects" v={a.subjects.join(", ")} />
                  <Row k="Techniques" v={a.techniques.join(", ")} />
                  <Row k="Line" v={a.lineQuality} />
                  <Row k="Marks" v={a.markMaking} />
                  <Row k="Composition" v={a.composition} />
                  <Row k="Light" v={a.lighting} />
                  <Row k="Signature" v={a.signatureTraits.join("; ")} />
                  <Row k="Absent" v={a.absences.join("; ")} />
                </dl>
                <dl className="space-y-1.5 text-sm">
                  {([
                    ["straightness", f.straightness], ["axis-aligned", f.axisAlignment], ["edge density", f.edgeDensity],
                    ["contrast", f.contrast], ["saturation", f.saturation], ["warmth", f.warmth],
                    ["symmetry", f.symmetry], ["negative space", f.negativeSpace], ["abstraction", a.abstraction],
                  ] as const).map(([k, v]) => (
                    <div key={k} className="flex justify-between"><dt className="text-faint">{k}</dt><dd>{v.toFixed(2)}</dd></div>
                  ))}
                </dl>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  if (!v) return null;
  return <div className="grid grid-cols-[110px_1fr] gap-3"><dt className="text-faint">{k}</dt><dd className="text-fg/85">{v}</dd></div>;
}
