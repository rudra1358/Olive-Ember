// Pure input validation for the inventory forms. The server ALWAYS runs these before saving;
// forms may also run them for instant feedback. Errors are keyed by field name and written
// for the owner, not for a developer.

import { addDays, isValidDate } from "./dates";
import { normalizeName } from "./import";
import { BASE_UNITS, IGNORE_ITEM, type BaseUnit, type DishRef, type Ingredient, type ItemAliases, type RecipeLine } from "./types";
import { isInputUnit, parseAmount, toBaseUnit } from "./units";

export const INV_LIMITS = {
  name: 60,
  supplier: 80,
  countedBy: 40,
  /** 10 tonnes / 10,000 litres / 10,000,000 pieces, in base units. */
  maxStock: 10_000_000,
  maxPerServing: 100_000,
  maxLeadTimeDays: 60,
  maxServingsPerDay: 5_000,
  maxCost: 10_000_000,
  recipeLines: 30,
  /** How far back sales and purchases may be dated. */
  maxPastDays: 730,
  /** One import: at most this many day×dish rows and this many days. */
  importRows: 20_000,
  importDays: 366,
  aliasesPerImport: 500,
} as const;

export type FieldErrors = Record<string, string>;
export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim().replace(/\s+/g, " ").slice(0, max);
}

function checkDate(value: unknown, today: string, field: string, errors: FieldErrors, label = "Date"): string {
  if (!isValidDate(value)) {
    errors[field] = `${label} is missing or not a real date.`;
    return "";
  }
  if (value > today) errors[field] = `${label} can't be in the future.`;
  else if (value < addDays(today, -INV_LIMITS.maxPastDays)) errors[field] = `${label} is more than 2 years ago.`;
  return value;
}

/** A quantity typed with a unit (kg, g, L, ml, pcs), converted to the base unit. */
function checkQty(
  raw: unknown,
  unitRaw: unknown,
  base: BaseUnit,
  field: string,
  errors: FieldErrors,
  opts: { label: string; allowZero: boolean; max: number },
): number {
  const n = parseAmount(raw);
  if (!Number.isFinite(n)) {
    errors[field] = `${opts.label} must be a number.`;
    return 0;
  }
  const unit = unitRaw === undefined || unitRaw === "" ? base : unitRaw;
  if (!isInputUnit(unit)) {
    errors[field] = `${opts.label}: unknown unit.`;
    return 0;
  }
  const conv = toBaseUnit(n, unit, base);
  if (!conv.ok) {
    errors[field] = conv.error;
    return 0;
  }
  if (conv.value < 0 || (!opts.allowZero && conv.value === 0)) {
    errors[field] = `${opts.label} must be ${opts.allowZero ? "0 or more" : "more than 0"}.`;
    return 0;
  }
  if (conv.value > opts.max) {
    errors[field] = `${opts.label} looks too large. Check the unit.`;
    return 0;
  }
  if (base === "pcs" && !Number.isInteger(conv.value * 100)) {
    errors[field] = `${opts.label}: use at most 2 decimals for pieces.`;
    return 0;
  }
  return conv.value;
}

export type IngredientInput = Omit<Ingredient, "id" | "createdAt">;

/** Validate the ingredient form. `existing` is used to keep names unique. */
export function parseIngredient(raw: unknown, today: string, existing: Ingredient[], editingId?: string): Parsed<IngredientInput> {
  const errors: FieldErrors = {};
  const r = isObj(raw) ? raw : {};

  const name = cleanText(r.name, INV_LIMITS.name);
  if (!name) errors.name = "Give the ingredient a name.";
  else if (existing.some((i) => i.id !== editingId && i.name.toLowerCase() === name.toLowerCase()))
    errors.name = `There is already an ingredient called "${name}".`;

  const unit = r.unit as BaseUnit;
  const unitOk = (BASE_UNITS as readonly string[]).includes(unit);
  if (!unitOk) errors.unit = "Choose g, ml or pcs.";
  const base: BaseUnit = unitOk ? unit : "g";

  const openingStock = checkQty(r.openingStock, r.openingStockUnit, base, "openingStock", errors, {
    label: "Opening stock",
    allowZero: true,
    max: INV_LIMITS.maxStock,
  });
  const openingDate = checkDate(r.openingDate, today, "openingDate", errors, "Opening date");
  const safetyStock = checkQty(r.safetyStock, r.safetyStockUnit, base, "safetyStock", errors, {
    label: "Safety stock",
    allowZero: true,
    max: INV_LIMITS.maxStock,
  });

  const lead = parseAmount(r.supplierLeadTimeDays);
  if (!Number.isInteger(lead) || lead < 0 || lead > INV_LIMITS.maxLeadTimeDays)
    errors.supplierLeadTimeDays = `Lead time must be a whole number of days, 0–${INV_LIMITS.maxLeadTimeDays}.`;

  const trackDaily = r.trackDaily === true || r.trackDaily === "on" || r.trackDaily === "true";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { name, unit: base, openingStock, openingDate, safetyStock, supplierLeadTimeDays: lead, trackDaily },
  };
}

/** Validate a recipe: [{ ingredientId, qty, unit }] → base-unit lines. */
export function parseRecipe(raw: unknown, ingredients: Ingredient[]): Parsed<RecipeLine[]> {
  const errors: FieldErrors = {};
  const rows = Array.isArray(raw) ? raw : [];
  if (rows.length > INV_LIMITS.recipeLines) errors.lines = `A recipe can have at most ${INV_LIMITS.recipeLines} ingredients.`;
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const seen = new Set<string>();
  const lines: RecipeLine[] = [];

  rows.slice(0, INV_LIMITS.recipeLines).forEach((row, idx) => {
    const r = isObj(row) ? row : {};
    const field = `line${idx}`;
    const ing = typeof r.ingredientId === "string" ? byId.get(r.ingredientId) : undefined;
    if (!ing) {
      errors[field] = `Line ${idx + 1}: choose an ingredient.`;
      return;
    }
    if (seen.has(ing.id)) {
      errors[field] = `${ing.name} is listed twice. Put the total on one line.`;
      return;
    }
    seen.add(ing.id);
    const qty = checkQty(r.qty, r.unit, ing.unit, field, errors, {
      label: `${ing.name} per serving`,
      allowZero: false,
      max: INV_LIMITS.maxPerServing,
    });
    if (!errors[field]) lines.push({ ingredientId: ing.id, qtyPerServing: qty });
  });

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: lines };
}

/** Validate one day of manually entered sales: { date, items: { dishId: qty } }. */
export function parseSalesDay(
  raw: unknown,
  today: string,
  dishes: DishRef[],
): Parsed<{ date: string; items: { menuItemId: string; qty: number }[] }> {
  const errors: FieldErrors = {};
  const r = isObj(raw) ? raw : {};
  const date = checkDate(r.date, today, "date", errors);
  const items = isObj(r.items) ? r.items : {};
  const known = new Map(dishes.map((d) => [d.id, d]));
  const out: { menuItemId: string; qty: number }[] = [];

  for (const [id, value] of Object.entries(items)) {
    const dish = known.get(id);
    if (!dish) continue; // not on the menu any more: ignore silently
    if (value === "" || value === null || value === undefined) continue;
    const n = parseAmount(value);
    if (!Number.isInteger(n) || n < 0) errors[id] = `${dish.name}: servings must be a whole number, 0 or more.`;
    else if (n > INV_LIMITS.maxServingsPerDay) errors[id] = `${dish.name}: ${n} servings in a day looks too high.`;
    else if (n > 0) out.push({ menuItemId: id, qty: n });
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { date, items: out } };
}

export type PurchaseInput = { date: string; ingredientId: string; qty: number; cost: number | null; supplier: string };

/** Validate the purchase (supplier delivery) form. */
export function parsePurchase(raw: unknown, today: string, ingredients: Ingredient[]): Parsed<PurchaseInput> {
  const errors: FieldErrors = {};
  const r = isObj(raw) ? raw : {};
  const date = checkDate(r.date, today, "date", errors);
  const ing = ingredients.find((i) => i.id === r.ingredientId);
  if (!ing) errors.ingredientId = "Choose an ingredient.";
  const qty = ing
    ? checkQty(r.qty, r.unit, ing.unit, "qty", errors, { label: "Quantity", allowZero: false, max: INV_LIMITS.maxStock })
    : 0;

  let cost: number | null = null;
  if (r.cost !== undefined && r.cost !== null && String(r.cost).trim() !== "") {
    const c = parseAmount(r.cost);
    if (!Number.isFinite(c) || c < 0) errors.cost = "Cost must be a number in ₹ (or leave it empty).";
    else if (c > INV_LIMITS.maxCost) errors.cost = "Cost looks too high.";
    else cost = Math.round(c * 100) / 100;
  }
  const supplier = cleanText(r.supplier, INV_LIMITS.supplier);

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { date, ingredientId: ing!.id, qty, cost, supplier } };
}

export type CountsInput = { date: string; countedBy: string; entries: { ingredientId: string; actualQty: number | null }[] };

/**
 * Validate the closing-count form: { date, countedBy, counts: { ingredientId: "6200" } }.
 * An empty box means "not counted" (and removes a count saved earlier for that day).
 */
export function parseCounts(raw: unknown, today: string, ingredients: Ingredient[]): Parsed<CountsInput> {
  const errors: FieldErrors = {};
  const r = isObj(raw) ? raw : {};
  const date = checkDate(r.date, today, "date", errors);
  const countedBy = cleanText(r.countedBy, INV_LIMITS.countedBy);
  const counts = isObj(r.counts) ? r.counts : {};
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const entries: CountsInput["entries"] = [];

  for (const [id, value] of Object.entries(counts)) {
    const ing = byId.get(id);
    if (!ing) continue;
    if (value === "" || value === null || value === undefined) {
      entries.push({ ingredientId: id, actualQty: null });
      continue;
    }
    const qty = checkQty(value, ing.unit, ing.unit, id, errors, { label: ing.name, allowZero: true, max: INV_LIMITS.maxStock });
    if (!errors[id]) entries.push({ ingredientId: id, actualQty: qty });
  }
  if (date && ingredients.some((i) => entries.some((e) => e.ingredientId === i.id && e.actualQty !== null) && i.openingDate > date))
    errors.date = "Some of these ingredients were added after this date, so they can't be counted for it.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { date, countedBy, entries } };
}

export type ImportInput = {
  rows: { date: string; menuItemId: string; qty: number }[];
  /** Days already holding sales that the owner chose to overwrite. */
  replaceDates: string[];
  /** Days already holding sales that the owner chose to leave alone. */
  skipDates: string[];
  /** Matches to remember for next time: normalised billing name → dish id or IGNORE_ITEM. */
  aliases: ItemAliases;
};

/**
 * Validate an import sent from the browser. Rows are { d, i, q } (date, dish id, servings)
 * to keep the request small.
 */
export function parseImport(raw: unknown, today: string, dishes: DishRef[]): Parsed<ImportInput> {
  const errors: FieldErrors = {};
  const r = isObj(raw) ? raw : {};
  const known = new Set(dishes.map((d) => d.id));
  const rawRows = Array.isArray(r.rows) ? r.rows : [];
  if (rawRows.length === 0) errors.rows = "There are no sales to import.";
  if (rawRows.length > INV_LIMITS.importRows) errors.rows = `Too many rows in one import (max ${INV_LIMITS.importRows}). Split the file by month.`;

  const seen = new Set<string>();
  const rows: ImportInput["rows"] = [];
  for (const row of rawRows.slice(0, INV_LIMITS.importRows)) {
    const x = isObj(row) ? row : {};
    const date = typeof x.d === "string" ? x.d : "";
    const id = typeof x.i === "string" ? x.i : "";
    const qty = typeof x.q === "number" ? x.q : NaN;
    const dateErrors: FieldErrors = {};
    checkDate(date, today, "d", dateErrors);
    if (dateErrors.d) {
      errors.rows = `A row has a bad date: ${dateErrors.d}`;
      break;
    }
    if (!known.has(id)) {
      errors.rows = `A row points to a dish that isn't on the menu ("${id}"). Reload the page and try again.`;
      break;
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > INV_LIMITS.maxServingsPerDay) {
      errors.rows = `A row has a bad quantity (${String(x.q)}) for ${date}.`;
      break;
    }
    const key = `${date}|${id}`;
    if (seen.has(key)) {
      errors.rows = "The same day and dish appear twice. Reload the page and try again.";
      break;
    }
    seen.add(key);
    rows.push({ date, menuItemId: id, qty });
  }
  if (new Set(rows.map((x) => x.date)).size > INV_LIMITS.importDays) errors.rows = `At most ${INV_LIMITS.importDays} days per import.`;

  const dateList = (v: unknown) => (Array.isArray(v) ? v.filter(isValidDate) : []);
  const replaceDates = dateList(r.replaceDates);
  const skipDates = dateList(r.skipDates);
  if (replaceDates.some((d) => skipDates.includes(d))) errors.dates = "A day can't be both replaced and skipped.";

  const aliases: ItemAliases = {};
  if (isObj(r.aliases)) {
    for (const [name, id] of Object.entries(r.aliases).slice(0, INV_LIMITS.aliasesPerImport)) {
      const key = normalizeName(name).slice(0, 120);
      if (key && typeof id === "string" && (id === IGNORE_ITEM || known.has(id))) aliases[key] = id;
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { rows, replaceDates, skipDates, aliases } };
}
