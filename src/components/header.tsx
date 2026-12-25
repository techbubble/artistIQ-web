import Link from "next/link";
import { getUser } from "@/lib/auth/session";
import { signOut } from "@/app/login/actions";
import { ThemeToggle } from "./theme-toggle";
import { NavLinks } from "./nav-links";

export async function Header({ theme }: { theme: "light" | "dark" }) {
  const user = await getUser().catch(() => null);
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:h-20 sm:gap-8 sm:px-8">
        <Link href="/" aria-label="artistIQ home" className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-on-light.svg" alt="artistIQ" className="h-10 w-auto sm:h-12 dark:hidden" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-on-dark.svg" alt="artistIQ" className="hidden h-10 w-auto sm:h-12 dark:block" />
        </Link>
        <div className="hidden sm:block"><NavLinks /></div>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <ThemeToggle initial={theme} />
          {user ? (
            <details className="relative">
              <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-surface p-1 text-[15px] hover:border-fg/40 sm:pr-4" aria-label="Account">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-fg text-sm font-semibold uppercase text-bg">{user.email[0]}</span>
                <span className="hidden sm:inline">Account</span>
              </summary>
              <div className="absolute right-0 top-12 w-[min(18rem,calc(100vw-2rem))] space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-lg">
                <div>
                  <p className="text-sm text-muted">Signed in as</p>
                  <p className="truncate text-[15px]">{user.email}</p>
                </div>
                <div>
                  <p className="text-sm text-muted">Your DNAs credit you as</p>
                  <p className="truncate text-[15px]">{user.displayName ?? "Not set"}</p>
                  <Link href="/welcome?next=/learn" className="text-sm text-accent hover:underline">Change name</Link>
                </div>
                <form action={signOut}><button className="btn-ghost w-full">Sign out</button></form>
              </div>
            </details>
          ) : (
            <Link href="/login" className="btn-primary !h-10">Sign in</Link>
          )}
        </div>
      </div>
      <div className="border-t border-line px-4 py-2 sm:hidden"><NavLinks mobile /></div>
    </header>
  );
}
