"use server";

import { cookies, headers } from "next/headers";
import { updateTag } from "next/cache";
import {
  SESSION_COOKIE,
  checkPassword,
  clearFailures,
  createSession,
  isLockedOut,
  recordFailure,
  verifySession,
} from "@/lib/admin-auth";
import { CONTENT_TAG, loadContent, saveContent } from "@/lib/content-store";
import type { SiteContent } from "@/lib/types";

async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

async function isSignedIn(): Promise<boolean> {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}

export type SignInState = { error?: string };

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const ip = await clientIp();
  if (isLockedOut(ip)) return { error: "Too many attempts. Please wait 15 minutes and try again." };

  const password = formData.get("password");
  if (typeof password !== "string" || !checkPassword(password)) {
    recordFailure(ip);
    // Small delay to slow down guessing.
    await new Promise((r) => setTimeout(r, 600));
    return { error: "That password isn't right." };
  }

  clearFailures(ip);
  const session = createSession();
  (await cookies()).set(SESSION_COOKIE, session.value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: session.maxAge,
  });
  return {};
}

export async function signOut(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, "", { path: "/admin", maxAge: 0 });
}

export type SaveState =
  | { ok: true; content: SiteContent }
  | { ok: false; error: string; errors?: string[]; conflict?: boolean; signedOut?: boolean };

export async function saveSiteContent(content: unknown, baseUpdatedAt: string | null): Promise<SaveState> {
  // Never trust the page: re-check the session on every write.
  if (!(await isSignedIn())) {
    return { ok: false, signedOut: true, error: "Your session has ended. Sign in again to save (your changes are still on this page)." };
  }
  const result = await saveContent(content, baseUpdatedAt);
  if (!result.ok) return result;

  // Guests see the new menu on their next page load.
  updateTag(CONTENT_TAG);
  const fresh = await loadContent();
  return { ok: true, content: fresh.content };
}
