import "server-only";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { randomInt, timingSafeEqual } from "node:crypto";
import { db, otpCodes, users } from "@/db";
import { sha256 } from "@/lib/util";
import { sendOtpEmail } from "./mail";

const TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30 * 1000;
const MAX_PER_WINDOW = 5;

const secret = () => process.env.AUTH_SECRET ?? (process.env.NODE_ENV === "production" ? (() => { throw new Error("AUTH_SECRET is not set"); })() : "dev-secret");
const hashCode = (email: string, code: string) => sha256(`${secret()}:${email}:${code}`);

export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;

export async function requestOtp(rawEmail: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = normalizeEmail(rawEmail);
  if (!isEmail(email)) return { ok: false, error: "Enter a valid email address." };
  const recent = await db.select({ createdAt: otpCodes.createdAt }).from(otpCodes)
    .where(and(eq(otpCodes.email, email), gt(otpCodes.createdAt, new Date(Date.now() - TTL_MS))))
    .orderBy(desc(otpCodes.createdAt));
  if (recent.length >= MAX_PER_WINDOW) return { ok: false, error: "Too many codes requested. Try again in a few minutes." };
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < COOLDOWN_MS) return { ok: false, error: "A code was just sent. Wait 30 seconds before requesting another." };
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.insert(otpCodes).values({ email, codeHash: hashCode(email, code), expiresAt: new Date(Date.now() + TTL_MS) });
  await sendOtpEmail(email, code);
  return { ok: true };
}

export async function verifyOtp(rawEmail: string, rawCode: string): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const email = normalizeEmail(rawEmail);
  const code = rawCode.replace(/\D/g, "");
  if (code.length !== 6) return { ok: false, error: "Enter the 6-digit code." };
  const [row] = await db.select().from(otpCodes)
    .where(and(eq(otpCodes.email, email), isNull(otpCodes.consumedAt), gt(otpCodes.expiresAt, new Date())))
    .orderBy(desc(otpCodes.createdAt)).limit(1);
  if (!row) return { ok: false, error: "Code expired. Request a new one." };
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, error: "Too many attempts. Request a new code." };
  const a = Buffer.from(row.codeHash, "hex"), b = Buffer.from(hashCode(email, code), "hex");
  if (!timingSafeEqual(a, b)) {
    await db.update(otpCodes).set({ attempts: sql`${otpCodes.attempts} + 1` }).where(eq(otpCodes.id, row.id));
    return { ok: false, error: "Incorrect code." };
  }
  await db.update(otpCodes).set({ consumedAt: new Date() }).where(eq(otpCodes.id, row.id));
  const [user] = await db.insert(users).values({ email }).onConflictDoUpdate({ target: users.email, set: { email } }).returning();
  return { ok: true, userId: user.id };
}
