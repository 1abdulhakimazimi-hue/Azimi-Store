import crypto from "crypto";
import { eq, and, gt } from "drizzle-orm";
import { db } from "@/db";
import { customerSessions, customers } from "@/db/schema";

export const CUSTOMER_COOKIE = "azimi_cs";
export const ADMIN_COOKIE = "azimi_admin";
const DAY = 24 * 60 * 60 * 1000;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET is not configured");
  return s;
}

/* ---------- رمز عبور (scrypt) ---------- */
export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, 64);
  const orig = Buffer.from(hash, "hex");
  return orig.length === test.length && crypto.timingSafeEqual(orig, test);
}

function safeEqual(a: string, b: string) {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/* ---------- نشست مشتری ---------- */
const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export async function createCustomerSession(customerId: number) {
  const token = crypto.randomBytes(32).toString("hex");
  await db.insert(customerSessions).values({
    tokenHash: sha(token),
    customerId,
    expiresAt: new Date(Date.now() + 30 * DAY),
  });
  return token;
}

export async function destroyCustomerSession(token: string) {
  await db.delete(customerSessions).where(eq(customerSessions.tokenHash, sha(token)));
}

export async function customerFromToken(token?: string | null) {
  if (!token) return null;
  const rows = await db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      email: customers.email,
      points: customers.points,
      createdAt: customers.createdAt,
      businessStatus: customers.businessStatus,
      businessExpiresAt: customers.businessExpiresAt,
    })
    .from(customerSessions)
    .innerJoin(customers, eq(customers.id, customerSessions.customerId))
    .where(and(eq(customerSessions.tokenHash, sha(token)), gt(customerSessions.expiresAt, new Date())))
    .limit(1);
  return rows[0] ?? null;
}

/* ---------- مدیر ---------- */
export function checkAdminPassword(input: string) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real || real.length < 8) return false;
  return safeEqual(input, real);
}

export function makeAdminToken() {
  const exp = Date.now() + 7 * DAY;
  const payload = `admin.${exp}`;
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token?: string | null) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest("hex");
  if (!safeEqual(sig, parts[2])) return false;
  return Number(parts[1]) > Date.now();
}

/* ---------- محدودیت تلاش ورود ---------- */
const attempts = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max = 8, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const e = attempts.get(key);
  if (!e || e.reset < now) {
    attempts.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  e.n += 1;
  return e.n <= max;
}
export function clearRate(key: string) {
  attempts.delete(key);
}

export const cookieOpts = (maxAgeDays: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production", // کوکی مدیر فقط از راه HTTPS در سایت زنده ارسال شود
  path: "/",
  maxAge: maxAgeDays * 24 * 60 * 60,
});
