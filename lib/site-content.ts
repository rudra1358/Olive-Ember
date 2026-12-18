// Pure validation and cleaning of owner-edited content.
// The /admin editor runs it for instant feedback; the server runs it again as the truth.

import { defaultMenu } from "@/data/menu";
import { defaultSettings } from "@/data/site";
import {
  DIETS,
  TAGS,
  type Diet,
  type MenuCategory,
  type MenuItem,
  type OpeningHours,
  type Price,
  type Settings,
  type SiteContent,
  type Tag,
} from "./types";

export const LIMITS = {
  categories: 20,
  itemsPerCategory: 60,
  name: 80,
  tagline: 140,
  description: 280,
  priceLabel: 24,
  pricesPerItem: 4,
  maxPrice: 100_000,
  url: 500,
  hours: 7,
  message: 400,
} as const;

export function defaultContent(): SiteContent {
  return structuredClone({ menu: defaultMenu, settings: defaultSettings, updatedAt: null });
}

// Strip control characters (keep newlines out of single-line fields) and trim.
function clean(value: unknown, max: number, multiline = false): string {
  if (typeof value !== "string") return "";
  const re = multiline ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g;
  return value.replace(re, "").trim().slice(0, max);
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "item"
  );
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  let n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

/** Accept https URLs and site-relative paths only. */
export function cleanImageUrl(value: unknown): string {
  const v = clean(value, LIMITS.url);
  if (!v) return "";
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  try {
    const url = new URL(v);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function isValidImageInput(value: string): boolean {
  return value.trim() === "" || cleanImageUrl(value) !== "";
}

/** Digits only, optionally with a leading +. Used for tel: and wa.me links. */
export function cleanPhone(value: unknown): string {
  const v = clean(value, 24);
  if (!v) return "";
  const plus = v.trim().startsWith("+") ? "+" : "";
  const digits = v.replace(/\D/g, "");
  return digits ? plus + digits : "";
}

export function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return value.trim() === "" || (digits.length >= 10 && digits.length <= 15);
}

/** Editor-made ids start with "tmp-"; they get a readable slug from the name on save. */
export const TEMP_ID_PREFIX = "tmp-";
function keepId(value: unknown): string {
  const id = clean(value, 64);
  return id.startsWith(TEMP_ID_PREFIX) ? "" : id;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export type ValidationResult =
  | { ok: true; content: SiteContent }
  | { ok: false; errors: string[] };

/**
 * Clean and validate a whole content document. Returns readable errors that name
 * the exact place, e.g. "Desserts → item 2 needs a name."
 */
export function sanitizeContent(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isObj(input)) return { ok: false, errors: ["The content is not in the expected format."] };

  // ── Menu ──
  const rawMenu = Array.isArray(input.menu) ? input.menu : [];
  if (rawMenu.length === 0) errors.push("The menu needs at least one section.");
  if (rawMenu.length > LIMITS.categories)
    errors.push(`The menu can have at most ${LIMITS.categories} sections.`);

  const catIds = new Set<string>();
  const itemIds = new Set<string>();
  const catNames = new Set<string>();

  const menu: MenuCategory[] = rawMenu.slice(0, LIMITS.categories).map((rc, ci) => {
    const c = isObj(rc) ? rc : {};
    const name = clean(c.name, LIMITS.name);
    const where = name || `Section ${ci + 1}`;
    if (!name) errors.push(`Section ${ci + 1} needs a name.`);
    else if (catNames.has(name.toLowerCase()))
      errors.push(`There are two sections called "${name}". Give each a different name.`);
    catNames.add(name.toLowerCase());

    const rawItems = Array.isArray(c.items) ? c.items : [];
    if (rawItems.length > LIMITS.itemsPerCategory)
      errors.push(`${where} has more than ${LIMITS.itemsPerCategory} items.`);

    const itemNames = new Set<string>();
    const items: MenuItem[] = rawItems.slice(0, LIMITS.itemsPerCategory).map((ri, ii) => {
      const i = isObj(ri) ? ri : {};
      const iname = clean(i.name, LIMITS.name);
      const iwhere = `${where} → ${iname ? `"${iname}"` : `item ${ii + 1}`}`;
      if (!iname) errors.push(`${where} → item ${ii + 1} needs a name.`);
      else if (itemNames.has(iname.toLowerCase()))
        errors.push(`${where} has two items called "${iname}".`);
      itemNames.add(iname.toLowerCase());

      const rawPrices = Array.isArray(i.prices) ? i.prices : [];
      if (rawPrices.length > LIMITS.pricesPerItem)
        errors.push(`${iwhere} can have at most ${LIMITS.pricesPerItem} prices.`);
      const prices: Price[] = rawPrices.slice(0, LIMITS.pricesPerItem).map((rp, pi) => {
        const p = isObj(rp) ? rp : {};
        const amount = typeof p.amount === "number" ? p.amount : Number(p.amount);
        const label = clean(p.label, LIMITS.priceLabel);
        if (!Number.isFinite(amount) || amount <= 0)
          errors.push(`${iwhere} → price ${pi + 1} must be a number above 0.`);
        else if (amount > LIMITS.maxPrice)
          errors.push(`${iwhere} → price ${pi + 1} looks too high (max ₹${LIMITS.maxPrice}).`);
        if (rawPrices.length > 1 && !label)
          errors.push(`${iwhere} → price ${pi + 1} needs a size label (e.g. Regular, Large).`);
        return { label: rawPrices.length > 1 ? label : "", amount: Math.round(amount * 100) / 100 };
      });

      const rawImage = typeof i.image === "string" ? i.image : "";
      const image = cleanImageUrl(rawImage);
      if (rawImage.trim() && !image)
        errors.push(`${iwhere} → the photo link must start with https:// (or be left empty).`);

      const diet: Diet | null = DIETS.includes(i.diet as Diet) ? (i.diet as Diet) : null;
      const tags = Array.isArray(i.tags)
        ? (TAGS.filter((t) => (i.tags as unknown[]).includes(t)) as Tag[])
        : [];

      const baseId = keepId(i.id) || slugify(iname);
      return {
        id: uniqueId(slugify(baseId), itemIds),
        name: iname,
        description: clean(i.description, LIMITS.description),
        prices,
        diet,
        tags,
        image,
        chefsPick: i.chefsPick === true,
        soldOut: i.soldOut === true,
        hidden: i.hidden === true,
      };
    });

    const rawCatImage = typeof c.image === "string" ? c.image : "";
    const image = cleanImageUrl(rawCatImage);
    if (rawCatImage.trim() && !image)
      errors.push(`${where} → the section photo link must start with https:// (or be left empty).`);

    const baseId = keepId(c.id) || slugify(name);
    return {
      id: uniqueId(slugify(baseId), catIds),
      name,
      tagline: clean(c.tagline, LIMITS.tagline),
      image,
      items,
    };
  });

  // ── Settings ──
  const s = isObj(input.settings) ? input.settings : {};
  const phoneRaw = clean(s.phone, 24);
  const waRaw = clean(s.whatsapp, 24);
  if (!isValidPhone(phoneRaw))
    errors.push("Contact → the phone number should have 10–15 digits, e.g. +91 98xxx xxxxx.");
  if (!isValidPhone(waRaw))
    errors.push("Contact → the WhatsApp number should have 10–15 digits, with country code.");
  const email = clean(s.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors.push("Contact → the email address doesn't look right.");
  const instagram = clean(s.instagram, LIMITS.url);
  if (instagram && !/^https:\/\//.test(instagram))
    errors.push("Contact → the Instagram link must start with https://");

  const rawHours = Array.isArray(s.hours) ? s.hours : [];
  if (rawHours.length > LIMITS.hours) errors.push(`Contact → at most ${LIMITS.hours} opening-hours lines.`);
  const hours: OpeningHours[] = rawHours
    .slice(0, LIMITS.hours)
    .map((rh) => {
      const h = isObj(rh) ? rh : {};
      return { days: clean(h.days, 40), time: clean(h.time, 40) };
    })
    .filter((h) => h.days || h.time);
  hours.forEach((h, i) => {
    if (!h.days || !h.time) errors.push(`Contact → opening-hours line ${i + 1} needs both days and time.`);
  });

  const settings: Settings = {
    phone: cleanPhone(phoneRaw),
    whatsapp: cleanPhone(waRaw),
    whatsappMessage: clean(s.whatsappMessage, LIMITS.message, true),
    email,
    address: clean(s.address, 200),
    mapQuery: clean(s.mapQuery, 200),
    instagram,
    announcement: clean(s.announcement, 160),
    hours,
  };

  const updatedAt = typeof input.updatedAt === "string" ? input.updatedAt : null;

  if (errors.length) return { ok: false, errors: [...new Set(errors)] };
  return { ok: true, content: { menu, settings, updatedAt } };
}

// ── Restore helpers: find starting content the owner has deleted ──

export type Missing =
  | { kind: "category"; category: MenuCategory; index: number }
  | { kind: "item"; categoryId: string; categoryName: string; item: MenuItem; index: number };

/** Everything from the starting menu that's no longer in `menu` (matched by id). */
export function findMissing(menu: MenuCategory[], start: MenuCategory[] = defaultMenu): Missing[] {
  const out: Missing[] = [];
  const allItemIds = new Set(menu.flatMap((c) => c.items.map((i) => i.id)));
  start.forEach((sc, ci) => {
    const current = menu.find((c) => c.id === sc.id);
    if (!current) {
      // Only offer the whole section if none of its items were moved elsewhere.
      if (!sc.items.some((i) => allItemIds.has(i.id))) {
        out.push({ kind: "category", category: sc, index: ci });
        return;
      }
    }
    if (!current) return;
    sc.items.forEach((si, ii) => {
      if (!allItemIds.has(si.id))
        out.push({ kind: "item", categoryId: sc.id, categoryName: current.name, item: si, index: ii });
    });
  });
  return out;
}

/** Put a missing entry back at (or near) its original position. Returns a new menu. */
export function restoreMissing(menu: MenuCategory[], m: Missing): MenuCategory[] {
  const next = structuredClone(menu);
  if (m.kind === "category") {
    next.splice(Math.min(m.index, next.length), 0, structuredClone(m.category));
    return next;
  }
  const cat = next.find((c) => c.id === m.categoryId);
  if (!cat) return next;
  cat.items.splice(Math.min(m.index, cat.items.length), 0, structuredClone(m.item));
  return next;
}
