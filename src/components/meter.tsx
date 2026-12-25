export function Meter({ label, value, left, right }: { label: string; value: number; left: string; right: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs"><span className="text-muted">{label}</span><span className="font-mono text-faint">{v.toFixed(2)}</span></div>
      <div className="relative h-1.5 rounded-full bg-ink-3">
        <div className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-paper" style={{ left: `${v * 100}%` }} />
      </div>
      <div className="flex justify-between text-[10px] uppercase tracking-wider text-faint"><span>{left}</span><span>{right}</span></div>
    </div>
  );
}
