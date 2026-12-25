export function Palette({ colors, className = "" }: { colors: { hex: string; weight: number }[]; className?: string }) {
  return (
    <div className={`flex h-8 w-full overflow-hidden rounded-lg border border-line ${className}`}>
      {colors.map((c) => (
        <div key={c.hex} style={{ background: c.hex, flexGrow: Math.max(c.weight, 0.03) }} title={`${c.hex} ${Math.round(c.weight * 100)}%`} />
      ))}
    </div>
  );
}
