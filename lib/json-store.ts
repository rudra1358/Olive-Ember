import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";

// Where owner-edited JSON documents live. Used by the menu editor (content-store.ts) and the
// inventory module (inventory/store.ts). Backends, first available wins:
//   1. Upstash Redis (UPSTASH_REDIS_REST_URL/TOKEN, or Vercel's KV_REST_API_URL/TOKEN)
//   2. A local file in .data/ (any host with a writable disk; not Vercel)
// SITE_CONTENT_STORE=file|redis forces one, e.g. to test locally without touching live data.
//
// Each document `name` is stored at Redis key "olive-ember:<name>" or file ".data/<name>.json".

const KEY_PREFIX = "olive-ember:";
const DATA_DIR = path.join(process.cwd(), ".data");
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

export function storeLabel(kind: StoreKind = storeKind(), fileName = "site-content"): string {
  return kind === "redis"
    ? "Upstash Redis"
    : kind === "file"
      ? `a file on this server (.data/${fileName}.json)`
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

const filePath = (name: string) => path.join(DATA_DIR, `${name}.json`);

/** Raw read. Returns null when nothing has been saved yet. Throws StoreError if unreachable. */
export async function readDoc(name: string, kind: StoreKind = storeKind()): Promise<string | null> {
  if (kind === "redis") {
    const result = await redis(["GET", KEY_PREFIX + name]);
    return typeof result === "string" ? result : null;
  }
  if (kind === "file") {
    try {
      return await fs.readFile(filePath(name), "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw new StoreError(`Could not read ${filePath(name)}.`);
    }
  }
  return null;
}

export async function writeDoc(name: string, json: string, kind: StoreKind = storeKind()): Promise<void> {
  if (kind === "redis") {
    await redis(["SET", KEY_PREFIX + name, json]);
    return;
  }
  if (kind === "file") {
    const file = filePath(name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, json, "utf8");
    await fs.rename(tmp, file);
    return;
  }
  throw new StoreError(
    "No place to save: add an Upstash Redis database (UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN) and redeploy.",
  );
}
