import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { StoreError, readDoc, storeKind, storeLabel, writeDoc, type StoreKind } from "./json-store";
import { defaultContent, sanitizeContent } from "./site-content";
import type { SiteContent } from "./types";

// Owner-edited content (menu + contact settings) is stored as ONE JSON document, in the
// backend chosen by json-store.ts (Upstash Redis, or a file in .data/).

export { StoreError, storeKind, storeLabel, type StoreKind };

export const CONTENT_TAG = "site-content";
const DOC = "site-content";

const readRaw = (kind: StoreKind) => readDoc(DOC, kind);
const writeRaw = (kind: StoreKind, json: string) => writeDoc(DOC, json, kind);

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
