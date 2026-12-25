const STAGES = [
  { key: "study", label: "Measure and study each work", at: 5, until: 76 },
  { key: "synth", label: "Synthesize the strand", at: 80, until: 91 },
  { key: "directives", label: "Re-apply your directives", at: 92, until: 99 },
  { key: "sign", label: "Fingerprint and save version", at: 100, until: 100 },
];

export function Pipeline({ status, progress, detail }: { status: string; progress: number; detail: string | null }) {
  if (status === "refining") {
    return (
      <div className="card space-y-2 p-6">
        <p className="text-xl font-medium">Refining...</p>
        <p className="text-[15px] text-muted">{detail}</p>
        <div className="h-1 overflow-hidden rounded-full bg-surface-2"><div className="h-full w-1/3 animate-pulse bg-accent" /></div>
      </div>
    );
  }
  return (
    <div className="card space-y-5 p-6">
      <div className="flex justify-between"><span className="text-xl font-medium">Learning your style...</span><span className="text-lg text-muted">{progress}%</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-accent transition-all duration-700" style={{ width: `${progress}%` }} /></div>
      <ol className="grid gap-3 sm:grid-cols-4">
        {STAGES.map((s) => {
          const done = progress > s.until || (s.key === "sign" && progress >= 100);
          const active = !done && progress >= s.at - 4;
          return (
            <li key={s.key} className={`rounded-xl border p-4 text-[15px] ${active ? "border-accent/60" : "border-line"} ${!done && !active ? "opacity-50" : ""}`}>
              <span className={`mb-1 block text-sm font-medium ${done ? "text-ok" : active ? "text-accent" : "text-muted"}`}>{done ? "Done" : active ? "In progress" : "Next"}</span>
              {s.label}
              {active && detail && <p className="mt-1 text-sm text-muted">{detail}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
