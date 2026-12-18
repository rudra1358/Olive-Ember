import "server-only";

import { loadContent } from "@/lib/content-store";
import { StoreError, readDoc, storeKind, writeDoc } from "@/lib/json-store";
import { isValidDate } from "./dates";
import {
  BASE_UNITS,
  SALE_SOURCES,
  type DishRef,
  type Ingredient,
  type InventoryData,
  type ItemAliases,
  type Purchase,
  type RecipeLine,
  type Recipes,
  type SaleRow,
  type StockCount,
  type VarianceEntry,
} from "./types";

// Inventory storage. Each collection is its own JSON document in the same backend as the
// menu (Upstash Redis, or .data/inventory-*.json locally), so a change to one collection
// (say, a purchase) never rewrites another (say, today's count from a phone).
//
// Writes are read-modify-write of ONE collection. They are queued per collection inside this
// server process. Two writes to the same collection from two servers in the same instant
// could still race; for one cafe's admin that is an accepted trade-off for staying on the
// existing free storage.

type Key = keyof InventoryData;

const DOCS: Record<Key, string> = {
  ingredients: "inventory-ingredients",
  recipes: "inventory-recipes",
  sales: "inventory-sales",
  purchases: "inventory-purchases",
  counts: "inventory-counts",
  varianceLog: "inventory-variance",
  aliases: "inventory-aliases",
};

export const INVENTORY_FILES_LABEL = ".data/inventory-*.json";

// ── Reading: tolerate and drop malformed entries, but refuse damaged JSON ──

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown) => typeof v === "string";

const isIngredient = (v: unknown): v is Ingredient =>
  isObj(v) &&
  str(v.id) &&
  str(v.name) &&
  (BASE_UNITS as readonly unknown[]).includes(v.unit) &&
  num(v.openingStock) &&
  isValidDate(v.openingDate) &&
  num(v.safetyStock) &&
  num(v.supplierLeadTimeDays) &&
  typeof v.trackDaily === "boolean";

const isRecipeLine = (v: unknown): v is RecipeLine => isObj(v) && str(v.ingredientId) && num(v.qtyPerServing);

const isSale = (v: unknown): v is SaleRow =>
  isObj(v) && isValidDate(v.date) && str(v.menuItemId) && num(v.qty) && (SALE_SOURCES as readonly unknown[]).includes(v.source);

const isPurchase = (v: unknown): v is Purchase =>
  isObj(v) && str(v.id) && isValidDate(v.date) && str(v.ingredientId) && num(v.qty) && (v.cost === null || num(v.cost));

const isCount = (v: unknown): v is StockCount => isObj(v) && isValidDate(v.date) && str(v.ingredientId) && num(v.actualQty);

const isVariance = (v: unknown): v is VarianceEntry =>
  isObj(v) && isValidDate(v.date) && str(v.ingredientId) && num(v.expected) && num(v.actual) && num(v.variance);

const list = <T>(v: unknown, guard: (x: unknown) => x is T): T[] => (Array.isArray(v) ? v.filter(guard) : []);

const NORMALIZE: { [K in Key]: (v: unknown) => InventoryData[K] } = {
  ingredients: (v) => list(v, isIngredient).map((i) => ({ ...i, createdAt: str(i.createdAt) ? i.createdAt : "" })),
  recipes: (v) => {
    const out: Recipes = {};
    if (isObj(v)) for (const [id, lines] of Object.entries(v)) out[id] = list(lines, isRecipeLine);
    return out;
  },
  sales: (v) => list(v, isSale),
  purchases: (v) => list(v, isPurchase).map((p) => ({ ...p, supplier: str(p.supplier) ? p.supplier : "" })),
  counts: (v) => list(v, isCount),
  varianceLog: (v) => list(v, isVariance),
  aliases: (v) => {
    const out: ItemAliases = {};
    if (isObj(v)) for (const [name, id] of Object.entries(v)) if (typeof id === "string" && name.length <= 200) out[name] = id;
    return out;
  },
};

async function readCollection<K extends Key>(key: K): Promise<InventoryData[K]> {
  const raw = await readDoc(DOCS[key]);
  if (!raw) return NORMALIZE[key](undefined);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new StoreError(`The saved ${key} data is damaged (not valid JSON).`);
  }
  return NORMALIZE[key](isObj(parsed) ? parsed.data : undefined);
}

/** Read every collection. Throws StoreError when storage can't be reached. */
export async function loadInventory(): Promise<InventoryData> {
  const keys = Object.keys(DOCS) as Key[];
  const values = await Promise.all(keys.map((k) => readCollection(k)));
  return Object.fromEntries(keys.map((k, i) => [k, values[i]])) as InventoryData;
}

// ── Writing ──

const queues = new Map<Key, Promise<unknown>>();

/**
 * Re-read ONE collection, apply `change` to that fresh copy and save it. `change` may throw
 * to cancel (nothing is written).
 */
export async function updateCollection<K extends Key>(key: K, change: (current: InventoryData[K]) => InventoryData[K]): Promise<InventoryData[K]> {
  const run = async () => {
    const next = change(await readCollection(key));
    await writeDoc(DOCS[key], JSON.stringify({ data: next, updatedAt: new Date().toISOString() }));
    return next;
  };
  const prev = queues.get(key) ?? Promise.resolve();
  const job = prev.then(run, run);
  queues.set(key, job.catch(() => undefined));
  return job;
}

/** Replace every collection (used by "Load sample data" and "Delete all inventory data"). */
export async function replaceInventory(data: InventoryData): Promise<void> {
  for (const key of Object.keys(DOCS) as Key[]) {
    await updateCollection(key, () => data[key] as never);
  }
}

export function inventoryStoreKind() {
  return storeKind();
}

// ── The existing menu, flattened ──

/** Every dish on the current menu (hidden ones included), in menu order. */
export async function loadDishes(): Promise<DishRef[]> {
  const { content } = await loadContent();
  return content.menu.flatMap((c) => c.items.map((i) => ({ id: i.id, name: i.name, category: c.name, hidden: i.hidden })));
}
