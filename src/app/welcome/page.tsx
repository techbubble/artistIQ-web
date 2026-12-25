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
        <h1 className="h-page">Your artist name</h1>
        <p className="text-lg text-muted">Every drawing made with a DNA you create is credited to this name. Use the name you sign your work with.</p>
      </div>
      <form action={save} className="space-y-5">
        <input name="name" required minLength={2} maxLength={60} defaultValue={user.displayName ?? ""} className="field !text-lg" placeholder="Artist name" autoFocus />
        <Submit className="btn-primary btn-lg" pending="Saving...">Save</Submit>
      </form>
    </div>
  );
}
