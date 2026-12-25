"use client";
import { useFormStatus } from "react-dom";

export function ConfirmSubmit({ children, message, className = "btn-danger", disabled }: { children: React.ReactNode; message: string; className?: string; disabled?: boolean }) {
  const s = useFormStatus();
  return (
    <button className={className} disabled={s.pending || disabled} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>
      {s.pending ? "Working..." : children}
    </button>
  );
}
