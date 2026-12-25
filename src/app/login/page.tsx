import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const dest = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/learn";
  if (await getUser()) redirect(dest);
  return (
    <div className="mx-auto max-w-md space-y-8 pt-12">
      <div className="space-y-2">
        <h1 className="h-page">Sign in</h1>
        <p className="text-lg text-muted">Enter your email and we&apos;ll send you a 6-digit code. No password needed.</p>
      </div>
      <LoginForm next={dest} />
    </div>
  );
}
