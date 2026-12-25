"use client";
import { useFormStatus } from "react-dom";

export function Submit({ children, pending, className = "btn-primary", disabled }: { children: React.ReactNode; pending?: string; className?: string; disabled?: boolean }) {
  const s = useFormStatus();
  return <button className={className} disabled={s.pending || disabled}>{s.pending ? pending ?? "Working..." : children}</button>;
}
