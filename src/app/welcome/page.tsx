import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { Submit } from "@/components/submit";

export const metadata = { title: "Welcome" };

export default async function Welcome({ searchParams }: PageProps<"/welcome">) {
  const { next } = await searchParams;
  const dest = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/learn";
  const user = await requireUser("/welcome");
  async function save(form: FormData) {
    "use server";
    const u = await requireUser("/welcome");
    const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (name.length < 2) return;
    await db.update(users).set({ displayName: name }).where(eq(users.id, u.id));
    redirect(dest);
  }
  return (
    <div className="mx-auto max-w-md space-y-8 pt-12">
      <div className="space-y-2">
        <h1 className="font-serif text-5xl">How should you be credited?</h1>
        <p className="text-muted">This name appears on every drawing made with DNA you create. Use the name you sign your work with.</p>
      </div>
      <form action={save} className="space-y-5">
        <input name="name" required minLength={2} maxLength={60} defaultValue={user.displayName ?? ""} className="field text-lg" placeholder="Artist name" autoFocus />
        <Submit>Continue</Submit>
      </form>
    </div>
  );
}
