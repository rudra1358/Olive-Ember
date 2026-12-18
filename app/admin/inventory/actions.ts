"use server";

// Server actions for /admin/inventory. Every action:
//   1. checks the owner is signed in (isAdmin),
//   2. validates the input on the server (lib/inventory/validate.ts),
//   3. changes ONE stored collection (lib/inventory/store.ts),
//   4. refreshes the page so the new numbers (lib/inventory/calculations.ts) show.

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { isAdmin } from "@/lib/admin-guard";
import { StoreError } from "@/lib/json-store";
import { formatDate, todayIST } from "@/lib/inventory/dates";
import { sampleInventory } from "@/lib/inventory/seed";
import { loadDishes, loadInventory, replaceInventory, updateCollection } from "@/lib/inventory/store";
import { emptyInventory, type Ingredient } from "@/lib/inventory/types";
import { parseIngredient, parsePurchase, parseRecipe, parseSalesDay, type FieldErrors } from "@/lib/inventory/validate";
import { slugify } from "@/lib/site-content";

export type ActionResult =
  | { ok: true; message?: string; id?: string }
  | {
      ok: false;
      error: string;
      errors?: FieldErrors;
      signedOut?: boolean;
      /** deleteIngredient: what else would be removed, so the page can ask first. */
      confirm?: { dishes: string[]; purchases: number; counts: number };
    };

const SIGNED_OUT: ActionResult = {
  ok: false,
  signedOut: true,
  error: "Your session has ended. Sign in again at /admin (what you typed is still on this page).",
};

const FIX_FIELDS = "Please fix the highlighted fields.";

/** Turn an unexpected failure into a message instead of a crash. */
function failed(err: unknown): ActionResult {
  console.error("[inventory] action failed:", (err as Error)?.message);
  const msg = err instanceof StoreError ? err.message : "Unexpected error.";
  return { ok: false, error: `Couldn't save. ${msg}` };
}

async function load() {
  const [data, dishes] = await Promise.all([loadInventory(), loadDishes()]);
  return { data, dishes, today: todayIST() };
}

// ── Ingredients ──

export async function saveIngredient(input: unknown, editingId: string | null): Promise<ActionResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  try {
    const { data, today } = await load();
    const existing = editingId ? data.ingredients.find((i) => i.id === editingId) : undefined;
    if (editingId && !existing) return { ok: false, error: "That ingredient no longer exists. Reload the page." };

    const parsed = parseIngredient(input, today, data.ingredients, editingId ?? undefined);
    if (!parsed.ok) return { ok: false, error: FIX_FIELDS, errors: parsed.errors };

    if (existing && existing.unit !== parsed.value.unit) {
      const inUse =
        Object.values(data.recipes).some((lines) => lines.some((l) => l.ingredientId === existing.id)) ||
        data.purchases.some((p) => p.ingredientId === existing.id) ||
        data.counts.some((c) => c.ingredientId === existing.id);
      if (inUse) {
        return {
          ok: false,
          error: FIX_FIELDS,
          errors: { unit: `The unit can't change once recipes, purchases or counts use ${existing.name}: their numbers are in ${existing.unit}.` },
        };
      }
    }

    const id = existing?.id ?? `ing-${slugify(parsed.value.name).slice(0, 32)}-${randomUUID().slice(0, 4)}`;
    await updateCollection("ingredients", (list) => {
      if (existing) {
        if (!list.some((i) => i.id === id)) throw new StoreError("That ingredient was deleted somewhere else. Reload the page.");
        return list.map((i) => (i.id === id ? { ...i, ...parsed.value } : i));
      }
      const created: Ingredient = { id, ...parsed.value, createdAt: new Date().toISOString() };
      return [...list, created];
    });
    refresh();
    return { ok: true, id, message: existing ? `Saved ${parsed.value.name}.` : `Added ${parsed.value.name}.` };
  } catch (err) {
    return failed(err);
  }
}

/**
 * Delete an ingredient. If recipes, purchases or counts use it, nothing is deleted unless
 * `confirmed` is true; the reply lists what would also go, so the page can ask first.
 */
export async function deleteIngredient(id: string, confirmed: boolean): Promise<ActionResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  try {
    const { data, dishes } = await load();
    const ing = data.ingredients.find((i) => i.id === id);
    if (!ing) return { ok: false, error: "That ingredient no longer exists. Reload the page." };

    const names = new Map(dishes.map((d) => [d.id, d.name]));
    const usedBy = Object.entries(data.recipes)
      .filter(([, lines]) => lines.some((l) => l.ingredientId === id))
      .map(([dishId]) => names.get(dishId) ?? `${dishId} (not on the menu)`);
    const purchases = data.purchases.filter((p) => p.ingredientId === id).length;
    const counts = data.counts.filter((c) => c.ingredientId === id).length;

    if ((usedBy.length || purchases || counts) && !confirmed) {
      return { ok: false, error: `${ing.name} is still in use.`, confirm: { dishes: usedBy, purchases, counts } };
    }

    // Remove what refers to it first, then the ingredient itself.
    if (usedBy.length) {
      await updateCollection("recipes", (r) =>
        Object.fromEntries(
          Object.entries(r)
            .map(([dishId, lines]) => [dishId, lines.filter((l) => l.ingredientId !== id)] as const)
            .filter(([, lines]) => lines.length > 0),
        ),
      );
    }
    if (purchases) await updateCollection("purchases", (p) => p.filter((x) => x.ingredientId !== id));
    if (counts) await updateCollection("counts", (c) => c.filter((x) => x.ingredientId !== id));
    await updateCollection("varianceLog", (v) => v.filter((x) => x.ingredientId !== id));
    await updateCollection("ingredients", (list) => list.filter((i) => i.id !== id));
    refresh();
    return { ok: true, message: `Deleted ${ing.name}.` };
  } catch (err) {
    return failed(err);
  }
}

// ── Recipes ──

/** Save one dish's recipe. An empty list removes the recipe. */
export async function saveRecipe(dishId: string, lines: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  try {
    const { data, dishes } = await load();
    const dish = dishes.find((d) => d.id === dishId);
    if (!dish && !(dishId in data.recipes)) return { ok: false, error: "That dish isn't on the menu any more. Reload the page." };

    const parsed = parseRecipe(lines, data.ingredients);
    if (!parsed.ok) return { ok: false, error: FIX_FIELDS, errors: parsed.errors };

    await updateCollection("recipes", (r) => {
      const next = { ...r };
      if (parsed.value.length === 0) delete next[dishId];
      else next[dishId] = parsed.value;
      return next;
    });
    refresh();
    const name = dish?.name ?? dishId;
    return { ok: true, message: parsed.value.length ? `Saved the recipe for ${name}.` : `Removed the recipe for ${name}.` };
  } catch (err) {
    return failed(err);
  }
}

// ── Sales (manual entry) ──

/**
 * Save one day's manually entered sales. It REPLACES that day's manual entries (so the
 * form both adds and corrects); sales imported from CSV or online orders are left alone.
 */
export async function saveSalesDay(input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  try {
    const { dishes, today } = await load();
    const parsed = parseSalesDay(input, today, dishes);
    if (!parsed.ok) return { ok: false, error: FIX_FIELDS, errors: parsed.errors };
    const { date, items } = parsed.value;

    await updateCollection("sales", (rows) => [
      ...rows.filter((r) => !(r.date === date && r.source === "manual")),
      ...items.map((i) => ({ date, menuItemId: i.menuItemId, qty: i.qty, source: "manual" as const })),
    ]);
    refresh();
    const total = items.reduce((s, i) => s + i.qty, 0);
    return { ok: true, message: `Saved ${total} servings for ${formatDate(date)}.` };
  } catch (err) {
    return failed(err);
  }
}

// ── Purchases ──

export async function addPurchase(input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  try {
    const { data, today } = await load();
    const parsed = parsePurchase(input, today, data.ingredients);
    if (!parsed.ok) return { ok: false, error: FIX_FIELDS, errors: parsed.errors };
    const id = `pur-${randomUUID()}`;
    await updateCollection("purchases", (list) => [...list, { id, ...parsed.value, createdAt: new Date().toISOString() }]);
    refresh();
    const ing = data.ingredients.find((i) => i.id === parsed.value.ingredientId);
    return { ok: true, id, message: `Recorded ${ing?.name ?? "the"} delivery.` };
  } catch (err) {
    return failed(err);
  }
}

export async function deletePurchase(id: string): Promise<ActionResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  try {
    let found = false;
    await updateCollection("purchases", (list) => {
      found = list.some((p) => p.id === id);
      return list.filter((p) => p.id !== id);
    });
    refresh();
    return found ? { ok: true, message: "Purchase deleted." } : { ok: false, error: "That purchase was already deleted." };
  } catch (err) {
    return failed(err);
  }
}

// ── Sample data ──

/** Fill an EMPTY inventory with sample data. Refuses if anything has been entered. */
export async function loadSampleData(): Promise<ActionResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  try {
    const { data, today } = await load();
    const hasData = data.ingredients.length || Object.keys(data.recipes).length || data.sales.length || data.purchases.length || data.counts.length;
    if (hasData) return { ok: false, error: "Sample data can only be loaded into an empty inventory. Delete all inventory data first." };
    await replaceInventory(sampleInventory(today));
    refresh();
    return { ok: true, message: "Sample data loaded: 5 ingredients, 5 recipes, 30 days of sales." };
  } catch (err) {
    return failed(err);
  }
}

/** Delete every inventory record (not the menu). The page must send the word DELETE. */
export async function clearInventory(confirmWord: string): Promise<ActionResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  if (confirmWord !== "DELETE") return { ok: false, error: 'Type DELETE to confirm.' };
  try {
    await replaceInventory(emptyInventory());
    refresh();
    return { ok: true, message: "All inventory data deleted. The menu is unchanged." };
  } catch (err) {
    return failed(err);
  }
}
