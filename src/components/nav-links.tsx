"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/draw", label: "Draw" },
  { href: "/learn", label: "Learn" },
  { href: "/verify", label: "Verify" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="flex items-center gap-1">
      {LINKS.map((l) => {
        const active = path === l.href || path.startsWith(l.href + "/");
        return (
          <Link key={l.href} href={l.href}
            className={`rounded-full px-4 py-2 text-[15px] font-medium transition ${active ? "bg-fg text-bg" : "text-muted hover:bg-surface-2 hover:text-fg"}`}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
