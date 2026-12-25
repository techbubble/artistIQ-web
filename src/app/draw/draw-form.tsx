"use client";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { createDrawing, type DrawState } from "./actions";
import { DnaTile } from "@/components/dna-tile";
import type { DnaCard } from "@/lib/dna/cards";

const FORMATS = [
  { v: "1:1", label: "Square", w: 18, h: 18 },
  { v: "4:5", label: "Portrait", w: 16, h: 20 },
  { v: "9:16", label: "Tall", w: 12, h: 21 },
  { v: "3:2", label: "Landscape", w: 21, h: 14 },
  { v: "16:9", label: "Wide", w: 24, h: 13.5 },
];
type Filter = "all" | "mine" | "demo" | "public";

export function DrawForm({ cards, initial }: { cards: DnaCard[]; initial?: string }) {
  const [state, action, pending] = useActionState<DrawState, FormData>(createDrawing, {});
  const [slug, setSlug] = useState(initial ?? "");
  const [choosing, setChoosing] = useState(!initial);
  const [format, setFormat] = useState("1:1");
  const selected = cards.find((c) => c.slug === slug);

  if (choosing || !selected) {
    return <Picker cards={cards} current={slug} onPick={(s) => { setSlug(s); setChoosing(false); window.scrollTo({ top: 0, behavior: "smooth" }); }} onCancel={selected ? () => setChoosing(false) : undefined} />;
  }

  return (
    <form action={action} className="grid items-start gap-10 lg:grid-cols-[1fr_400px]">
      <input type="hidden" name="dna" value={slug} />
      <input type="hidden" name="aspect" value={format} />
      <div className="space-y-8">
        <div>
          <label className="mb-3 block font-serif text-3xl" htmlFor="prompt">What should {selected.artistName} draw?</label>
          <textarea id="prompt" name="prompt" required minLength={3} maxLength={600} rows={4} autoFocus
            className="field !p-5 !text-xl" placeholder="e.g. A lighthouse in a storm at dusk" />
        </div>
        <div>
          <span className="label !text-base">Shape</span>
          <div className="flex flex-wrap gap-2">
            {FORMATS.map((f) => (
              <button key={f.v} type="button" onClick={() => setFormat(f.v)}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-[15px] transition ${format === f.v ? "border-fg bg-fg text-bg" : "border-line bg-surface hover:border-fg/40"}`}>
                <span className="inline-block rounded-[3px] border-2 border-current" style={{ width: f.w, height: f.h }} />
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <button className="btn-accent btn-lg w-full sm:w-auto" disabled={pending}>{pending ? "Starting..." : "Draw"}</button>
          <p className="text-[15px] text-muted">If {selected.artistName} would never make it, the DNA declines and tells you why.</p>
          {state.error && <p className="text-[15px] text-bad">{state.error}</p>}
        </div>
      </div>

      <aside className="card overflow-hidden">
        {selected.images.length > 0 && (
          <div className="flex h-44 gap-px overflow-hidden bg-line">
            {selected.images.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" className="h-full min-w-0 flex-1 object-cover" />
            ))}
          </div>
        )}
        <div className="space-y-4 p-6">
          <div className="flex items-center gap-3">
            <span className="shrink-0" dangerouslySetInnerHTML={{ __html: selected.sigil }} />
            <div className="min-w-0">
              <p className="text-sm text-muted">Drawing with</p>
              <p className="truncate font-serif text-2xl leading-tight">{selected.name}</p>
            </div>
          </div>
          <p className="line-clamp-5 text-[15px] leading-relaxed text-muted">{selected.summary}</p>
          <button type="button" onClick={() => setChoosing(true)} className="btn-ghost w-full">Change DNA</button>
        </div>
      </aside>
    </form>
  );
}

function Picker({ cards, current, onPick, onCancel }: { cards: DnaCard[]; current: string; onPick: (slug: string) => void; onCancel?: () => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const counts = { all: cards.length, mine: cards.filter((c) => c.mine).length, demo: cards.filter((c) => c.demo).length, public: cards.filter((c) => !c.mine && !c.demo).length };
  const tabs = ([["all", "All"], ["mine", "Yours"], ["demo", "Demo artists"], ["public", "Public"]] as const).filter(([k]) => k === "all" || counts[k] > 0);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return cards
      .filter((c) => filter === "all" || (filter === "mine" ? c.mine : filter === "demo" ? c.demo : !c.mine && !c.demo))
      .filter((c) => !s || `${c.name} ${c.artistName} ${c.summary}`.toLowerCase().includes(s))
      .sort((a, b) => Number(b.mine) - Number(a.mine));
  }, [cards, filter, q]);
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="h-section">{onCancel ? "Choose a different DNA" : "Choose a DNA"}</h2>
        {onCancel && <button type="button" onClick={onCancel} className="btn-ghost">Cancel</button>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {tabs.length > 2 && <div className="flex flex-wrap rounded-full border border-line bg-surface p-1">
          {tabs.map(([k, label]) => (
            <button key={k} type="button" onClick={() => setFilter(k)}
              className={`rounded-full px-4 py-2 text-[15px] font-medium transition ${filter === k ? "bg-fg text-bg" : "text-muted hover:text-fg"}`}>
              {label} <span className="opacity-60">{counts[k]}</span>
            </button>
          ))}
        </div>}
        {cards.length > 9 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="field !w-64 !py-2.5" />}
      </div>
      {shown.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => (
            <button key={c.slug} type="button" onClick={() => onPick(c.slug)} className="text-left">
              <DnaTile card={c} selected={c.slug === current} />
            </button>
          ))}
        </div>
      ) : (
        <div className="card p-8 text-center">
          <p className="text-lg">{filter === "mine" ? "You have no DNA yet." : "Nothing here yet."}</p>
          {filter === "mine" && <Link href="/learn" className="btn-primary mt-4">Learn your style</Link>}
        </div>
      )}
    </section>
  );
}
