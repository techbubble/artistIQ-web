"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/draw", label: "Draw" },
  { href: "/learn", label: "Learn" },
  { href: "/verify", label: "Verify" },
];

export function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const path = usePathname();
  return (
    <nav className={mobile ? "grid grid-cols-3 gap-2" : "flex items-center gap-2"}>
      {LINKS.map((l) => {
        const active = path === l.href || path.startsWith(l.href + "/");
        return (
          <Link key={l.href} href={l.href}
            className={`rounded-full px-5 py-2.5 text-center text-lg font-semibold transition ${active ? "bg-fg text-bg" : "text-fg hover:bg-surface-2"}`}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
