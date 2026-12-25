import Link from "next/link";
import { Sigil } from "@/components/sigil";
import { makeAddress } from "@/lib/dna/identity";

const steps = [
  { n: "01", t: "Learn", d: "Give it a body of your work. It measures your palette, line, space and contrast, and studies every piece to write your style DNA." },
  { n: "02", t: "Finesse", d: "Correct it in plain words: \"avoid straight lines\", \"never paint people\". Each change is a new, fingerprinted version." },
  { n: "03", t: "Draw", d: "Anyone can ask a public DNA for a new work. If it is something you would never make, it refuses." },
  { n: "04", t: "Credit", d: "Every drawing carries your DNA: a visible credit band, an invisible watermark, embedded metadata and a registry entry." },
];

export default function Home() {
  const demo = ["hokusai", "klint", "mondrian", "koson", "mucha"].map((s) => makeAddress("demo:" + s));
  return (
    <div className="space-y-24">
      <section className="grid items-center gap-12 pt-8 md:grid-cols-[1.2fr_1fr]">
        <div className="space-y-7">
          <p className="eyebrow">Style, encoded and credited</p>
          <h1 className="font-serif text-6xl leading-[1.02] tracking-tight sm:text-7xl">
            Your style is <span className="italic text-accent">sacred</span>.<br />Teach it once. Keep the credit forever.
          </h1>
          <p className="max-w-xl text-lg text-muted">
            artistIQ learns an artist&apos;s hand from their work and distills it into a named, verifiable DNA.
            New drawings made from it stay within what the artist would make, and always carry their name.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/learn" className="btn-primary">Learn a style</Link>
            <Link href="/draw" className="btn-ghost">Draw with a DNA</Link>
          </div>
        </div>
        <div className="grid grid-cols-3 place-items-center gap-6 opacity-90">
          {demo.map((a, i) => <Sigil key={a} address={a} size={i % 2 ? 96 : 120} />)}
          <Sigil address={makeAddress("demo:vangogh")} size={104} />
        </div>
      </section>
      <section className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s) => (
          <div key={s.n} className="space-y-3 bg-ink-2 p-7">
            <p className="font-mono text-xs text-faint">{s.n}</p>
            <h3 className="font-serif text-3xl">{s.t}</h3>
            <p className="text-sm leading-relaxed text-muted">{s.d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
