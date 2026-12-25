import Link from "next/link";
import { getUser } from "@/lib/auth/session";
import { signOut } from "@/app/login/actions";

export async function Header() {
  const user = await getUser().catch(() => null);
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-ink/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 sm:px-8">
        <Link href="/" className="font-serif text-2xl tracking-tight">artist<span className="italic text-accent">IQ</span></Link>
        <nav className="flex items-center gap-6 text-sm text-muted">
          <Link href="/draw" className="hover:text-paper">Draw</Link>
          <Link href="/learn" className="hover:text-paper">Learn</Link>
          <Link href="/verify" className="hover:text-paper">Verify</Link>
        </nav>
        <div className="ml-auto flex items-center gap-4 text-sm">
          {user ? (
            <>
              <span className="hidden text-muted sm:inline">{user.displayName ?? user.email}</span>
              <form action={signOut}><button className="text-muted hover:text-paper">Sign out</button></form>
            </>
          ) : (
            <Link href="/login" className="btn-ghost !py-1.5">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}
