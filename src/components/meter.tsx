export function Meter({ label, value, left, right }: { label: string; value: number; left: string; right: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-[15px]"><span className="font-medium">{label}</span></div>
      <div className="relative h-1.5 rounded-full bg-surface-2">
        <div className="absolute top-1/2 h-4 w-4 border-2 border-bg -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg" style={{ left: `${v * 100}%` }} />
      </div>
      <div className="flex justify-between text-sm text-muted"><span>{left}</span><span>{right}</span></div>
    </div>
  );
}
