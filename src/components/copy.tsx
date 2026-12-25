"use client";
import { useState } from "react";

export function Copy({ text, label }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1200); }}
      className="break-all text-left font-mono text-sm text-muted hover:text-fg"
      title="Copy DNA address"
    >
      {done ? "Copied" : label ?? text}
    </button>
  );
}
