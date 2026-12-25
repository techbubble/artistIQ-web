"use client";
import { useState } from "react";

export function Copy({ text, label }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1200); }}
      className="font-mono text-xs text-muted hover:text-paper"
      title="Copy"
    >
      {done ? "copied" : label ?? text}
    </button>
  );
}
