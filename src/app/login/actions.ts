"use server";
import { redirect } from "next/navigation";
import { requestOtp, verifyOtp, normalizeEmail } from "@/lib/auth/otp";
import { createSession, destroySession } from "@/lib/auth/session";

export type LoginState = { step: "email" | "code"; email?: string; error?: string; info?: string };

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/learn";
};

export async function loginAction(prev: LoginState, form: FormData): Promise<LoginState> {
  const intent = form.get("intent");
  const email = normalizeEmail(String(form.get("email") ?? prev.email ?? ""));
  if (intent === "send" || intent === "resend") {
    try {
      const r = await requestOtp(email);
      if (!r.ok) return { step: intent === "resend" ? "code" : "email", email, error: r.error };
    } catch (e) {
      console.error("otp send failed", e);
      return { step: "email", email, error: "Could not send the email. Try again shortly." };
    }
    return { step: "code", email, info: `We sent a 6-digit code to ${email}.` };
  }
  const r = await verifyOtp(email, String(form.get("code") ?? ""));
  if (!r.ok) return { step: "code", email, error: r.error };
  await createSession(r.userId);
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  await destroySession();
  redirect("/");
}
