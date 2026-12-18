import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { defaultContent, sanitizeContent } from "./site-content";
import type { SiteContent } from "./types";

// Owner-edited content (menu + contact settings) is stored as ONE JSON document.
// Backends, first available wins:
//   1. Upstash Redis (UPSTASH_REDIS_REST_URL/TOKEN, or Vercel's KV_REST_API_URL/TOKEN)
//   2. A local file in .data/ (any host with a writable disk; not Vercel)
// SITE_CONTENT_STORE=file|redis forces one, e.g. to test locally without touching live data.

export const CONTENT_TAG = "site-content";
const REDIS_KEY = "olive-ember:site-content";
const FILE_PATH = path.join(process.cwd(), ".data", "site-content.json");
const TIMEOUT_MS = 4000;

export type StoreKind = "redis" | "file" | "none";

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

export function storeKind(): StoreKind {
  const forced = process.env.SITE_CONTENT_STORE;
  if (forced === "file") return "file";
  if (forced === "redis") return redisConfig() ? "redis" : "none";
  if (redisConfig()) return "redis";
  if (!process.env.VERCEL) return "file";
  return "none";
}

export function storeLabel(kind: StoreKind = storeKind()): string {
  return kind === "redis"
    ? "Upstash Redis"
    : kind === "file"
      ? "a file on this server (.data/site-content.json)"
      : "nowhere yet: storage is not set up";
}

export class StoreError extends Error {}

async function redis(command: unknown[]): Promise<unknown> {
  const cfg = redisConfig();
  if (!cfg) throw new StoreError("Redis is not configured.");
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new StoreError(`Redis answered ${res.status}.`);
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (data.error) throw new StoreError(`Redis error: ${data.error}`);
  return data.result ?? null;
}

/** Raw read. Returns null when nothing has been saved yet. Throws StoreError if unreachable. */
async function readRaw(kind: StoreKind): Promise<string | null> {
  if (kind === "redis") {
    const result = await redis(["GET", REDIS_KEY]);
    return typeof result === "string" ? result : null;
  }
  if (kind === "file") {
    try {
      return await fs.readFile(FILE_PATH, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw new StoreError(`Could not read ${FILE_PATH}.`);
    }
  }
  return null;
}

async function writeRaw(kind: StoreKind, json: string): Promise<void> {
  if (kind === "redis") {
    await redis(["SET", REDIS_KEY, json]);
    return;
  }
  if (kind === "file") {
    await fs.mkdir(path.dirname(FILE_PATH), { recursive: true });
    const tmp = `${FILE_PATH}.${process.pid}.tmp`;
    await fs.writeFile(tmp, json, "utf8");
    await fs.rename(tmp, FILE_PATH);
    return;
  }
  throw new StoreError(
    "No place to save: add an Upstash Redis database (UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN) and redeploy.",
  );
}

let lastGood: SiteContent | null = null;

/**
 * Uncached read for the editor. `source` tells the editor whether it's looking at saved
 * content or the starting content. Throws StoreError if storage can't be reached, so the
 * editor refuses to load instead of risking an overwrite.
 */
export async function loadContent(): Promise<{ content: SiteContent; source: "saved" | "default" }> {
  const raw = await readRaw(storeKind());
  if (!raw) return { content: defaultContent(), source: "default" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new StoreError("The saved content is damaged (not valid JSON).");
  }
  const result = sanitizeContent(parsed);
  if (!result.ok) throw new StoreError(`The saved content is invalid: ${result.errors[0]}`);
  lastGood = result.content;
  return { content: result.content, source: "saved" };
}

/** Cached read for public pages. Refreshed instantly by updateTag(CONTENT_TAG) on save. */
export async function getSiteContent(): Promise<SiteContent> {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG);
  try {
    return (await loadContent()).content;
  } catch (err) {
    console.error("[content-store] falling back:", (err as Error).message);
    return lastGood ?? defaultContent();
  }
}

export type SaveResult =
  | { ok: true; updatedAt: string }
  | { ok: false; error: string; errors?: string[]; conflict?: boolean };

/**
 * Validate and save. `baseUpdatedAt` is the version the editor started from; if the stored
 * copy changed since (another tab or device), refuse rather than overwrite.
 */
export async function saveContent(input: unknown, baseUpdatedAt: string | null): Promise<SaveResult> {
  const result = sanitizeContent(input);
  if (!result.ok) return { ok: false, error: "Please fix the highlighted problems.", errors: result.errors };

  const kind = storeKind();
  try {
    const current = await readRaw(kind);
    const currentUpdatedAt = current ? (JSON.parse(current) as SiteContent).updatedAt ?? null : null;
    if (currentUpdatedAt !== baseUpdatedAt) {
      return {
        ok: false,
        conflict: true,
        error:
          "The menu was changed somewhere else (another tab or device) since you opened it. Reload the page to get the latest version, then make your change again.",
      };
    }
    const updatedAt = new Date().toISOString();
    const doc: SiteContent = { ...result.content, updatedAt };
    await writeRaw(kind, JSON.stringify(doc));
    lastGood = doc;
    return { ok: true, updatedAt };
  } catch (err) {
    const msg = err instanceof StoreError ? err.message : "Unexpected storage error.";
    console.error("[content-store] save failed:", (err as Error).message);
    return { ok: false, error: `Couldn't save. ${msg}` };
  }
}
