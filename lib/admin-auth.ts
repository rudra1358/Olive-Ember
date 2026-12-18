import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Owner sign-in for /admin. One password in ADMIN_PASSWORD (min 10 characters).
// The session cookie holds `expiry.HMAC(expiry)` keyed from the password, so changing
// the password signs every device out.

export const SESSION_COOKIE = "oe_admin";
export const SESSION_HOURS = 12;
export const MIN_PASSWORD_LENGTH = 10;

export function adminPassword(): string | null {
  const p = process.env.ADMIN_PASSWORD ?? "";
  return p.length >= MIN_PASSWORD_LENGTH ? p : null;
}

function key(password: string) {
  return createHash("sha256").update(`olive-ember-admin:${password}`).digest();
}

function sign(payload: string, password: string) {
  return createHmac("sha256", key(password)).update(payload).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
}

export function checkPassword(attempt: string): boolean {
  const p = adminPassword();
  return !!p && safeEqual(attempt, p);
}

export function createSession(now = Date.now()): { value: string; maxAge: number } {
  const p = adminPassword();
  if (!p) throw new Error("ADMIN_PASSWORD is not set.");
  const maxAge = SESSION_HOURS * 3600;
  const exp = String(now + maxAge * 1000);
  return { value: `${exp}.${sign(exp, p)}`, maxAge };
}

export function verifySession(value: string | undefined, now = Date.now()): boolean {
  const p = adminPassword();
  if (!p || !value) return false;
  const [exp, sig] = value.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp)) return false;
  if (Number(exp) < now) return false;
  return safeEqual(sig, sign(exp, p));
}

// ── Sign-in rate limit: 5 failed attempts per IP per 15 minutes (per server instance) ──

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;
const fails = new Map<string, { count: number; reset: number }>();

export function isLockedOut(ip: string, now = Date.now()): boolean {
  const entry = fails.get(ip);
  if (!entry || entry.reset < now) return false;
  return entry.count >= MAX_FAILS;
}

export function recordFailure(ip: string, now = Date.now()): void {
  const entry = fails.get(ip);
  if (!entry || entry.reset < now) fails.set(ip, { count: 1, reset: now + WINDOW_MS });
  else entry.count += 1;
  if (fails.size > 5000) fails.clear();
}

export function clearFailures(ip: string): void {
  fails.delete(ip);
}
