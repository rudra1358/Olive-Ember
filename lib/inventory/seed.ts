// Sample inventory data so the module can be tried straight away:
// 5 ingredients, recipes for 5 dishes from the existing menu, 30 days of sales ending
// yesterday, and supplier deliveries. Everything is generated relative to `today`, and the
// numbers are deterministic (same day → same data).
//
// Deliveries are sized so the dashboard shows every status once (OUT, CRITICAL, LOW, OK),
// and one popular dish (Samosa Trio) is sold without a recipe, to show that warning too.

import { addDays, weekday } from "./dates";
import { AVG_USAGE_WINDOW_DAYS, avgDailyUsage, dailyUsage, salesDateRange, usageBetween } from "./calculations";
import type { Ingredient, InventoryData, Purchase, Recipes, SaleRow } from "./types";

export const SAMPLE_DAYS = 30;

type SampleIngredient = {
  ingredient: Omit<Ingredient, "openingStock" | "openingDate" | "createdAt">;
  /** Where its expected stock should end up, as a status to show. */
  target: "OUT" | "CRITICAL" | "LOW" | "OK";
  supplier: string;
  costPerUnit: number;
  /** Deliveries are rounded to this step (e.g. 500 g). */
  step: number;
};

const SAMPLE: SampleIngredient[] = [
  {
    ingredient: { id: "ing-mozzarella", name: "Mozzarella cheese", unit: "g", safetyStock: 2000, supplierLeadTimeDays: 2, trackDaily: true },
    target: "LOW",
    supplier: "Shree Dairy Suppliers",
    costPerUnit: 0.48,
    step: 500,
  },
  {
    ingredient: { id: "ing-paneer", name: "Paneer", unit: "g", safetyStock: 1500, supplierLeadTimeDays: 1, trackDaily: true },
    target: "CRITICAL",
    supplier: "Shree Dairy Suppliers",
    costPerUnit: 0.42,
    step: 500,
  },
  {
    ingredient: { id: "ing-pizza-base", name: "Pizza dough base", unit: "pcs", safetyStock: 15, supplierLeadTimeDays: 1, trackDaily: false },
    target: "OK",
    supplier: "City Bake House",
    costPerUnit: 18,
    step: 10,
  },
  {
    ingredient: { id: "ing-tomato-sauce", name: "Tomato sauce", unit: "ml", safetyStock: 1500, supplierLeadTimeDays: 2, trackDaily: false },
    target: "OK",
    supplier: "Fresh Basket Wholesale",
    costPerUnit: 0.12,
    step: 1000,
  },
  {
    ingredient: { id: "ing-fresh-cream", name: "Fresh cream", unit: "ml", safetyStock: 1000, supplierLeadTimeDays: 1, trackDaily: true },
    target: "OUT",
    supplier: "Shree Dairy Suppliers",
    costPerUnit: 0.22,
    step: 500,
  },
];

/** Menu item ids from data/menu.ts. */
export const SAMPLE_RECIPES: Recipes = {
  margherita: [
    { ingredientId: "ing-mozzarella", qtyPerServing: 120 },
    { ingredientId: "ing-pizza-base", qtyPerServing: 1 },
    { ingredientId: "ing-tomato-sauce", qtyPerServing: 60 },
  ],
  "four-cheese-rosemary": [
    { ingredientId: "ing-mozzarella", qtyPerServing: 180 },
    { ingredientId: "ing-pizza-base", qtyPerServing: 1 },
    { ingredientId: "ing-fresh-cream", qtyPerServing: 30 },
  ],
  "tandoori-paneer-pizza": [
    { ingredientId: "ing-mozzarella", qtyPerServing: 90 },
    { ingredientId: "ing-paneer", qtyPerServing: 80 },
    { ingredientId: "ing-pizza-base", qtyPerServing: 1 },
    { ingredientId: "ing-tomato-sauce", qtyPerServing: 50 },
  ],
  "paneer-butter-masala": [
    { ingredientId: "ing-paneer", qtyPerServing: 150 },
    { ingredientId: "ing-fresh-cream", qtyPerServing: 40 },
    { ingredientId: "ing-tomato-sauce", qtyPerServing: 80 },
  ],
  "penne-arrabbiata": [{ ingredientId: "ing-tomato-sauce", qtyPerServing: 120 }],
};

/** Typical servings per day. samosa-trio deliberately has no recipe. */
const BASE_SERVINGS: Record<string, number> = {
  margherita: 18,
  "four-cheese-rosemary": 9,
  "tandoori-paneer-pizza": 11,
  "paneer-butter-masala": 14,
  "penne-arrabbiata": 8,
  "samosa-trio": 12,
};

/** Sun … Sat: weekends are busier. */
const WEEKDAY_FACTOR = [1.35, 0.8, 0.85, 0.9, 0.95, 1.15, 1.4];

/** Small deterministic pseudo-random generator, so the sample is the same each time. */
function seededRandom(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function sampleInventory(today: string, now: Date = new Date()): InventoryData {
  const first = addDays(today, -SAMPLE_DAYS);
  const last = addDays(today, -1);
  const rand = seededRandom(Number(first.replace(/-/g, "")));

  const sales: SaleRow[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) {
    for (const [menuItemId, base] of Object.entries(BASE_SERVINGS)) {
      const qty = Math.max(0, Math.round(base * WEEKDAY_FACTOR[weekday(d)] * (0.8 + rand() * 0.4)));
      if (qty > 0) sales.push({ date: d, menuItemId, qty, source: "manual" });
    }
  }

  const { byDate } = dailyUsage(sales, SAMPLE_RECIPES);
  const range = salesDateRange(sales, today);
  const createdAt = now.toISOString();

  const ingredients: Ingredient[] = [];
  const purchases: Purchase[] = [];
  for (const s of SAMPLE) {
    const id = s.ingredient.id;
    const used = usageBetween(byDate, id, first, today);
    const avg = avgDailyUsage({ ingredientId: id, usageByDate: byDate, firstSalesDate: range.first, lastSalesDate: range.last, windowDays: AVG_USAGE_WINDOW_DAYS });
    const reorder = avg * s.ingredient.supplierLeadTimeDays + s.ingredient.safetyStock;
    const target =
      s.target === "OK"
        ? reorder + avg * 4
        : s.target === "LOW"
          ? (s.ingredient.safetyStock + reorder) / 2
          : s.target === "CRITICAL"
            ? s.ingredient.safetyStock * 0.6
            : -avg * 0.2;

    // A delivery every 4 days, sized to roughly match usage. The opening stock absorbs
    // the rounding so the final expected stock lands on the target.
    const deliveryDays: string[] = [];
    for (let d = addDays(first, 3); d <= last; d = addDays(d, 4)) deliveryDays.push(d);
    const openingGuess = avg * 4;
    const perDelivery = Math.max(s.step, Math.round((used + target - openingGuess) / deliveryDays.length / s.step) * s.step);
    deliveryDays.forEach((date, i) => {
      purchases.push({
        id: `pur-${id}-${i + 1}`,
        date,
        ingredientId: id,
        qty: perDelivery,
        cost: Math.round(perDelivery * s.costPerUnit),
        supplier: s.supplier,
        createdAt,
      });
    });
    const openingStock = Math.max(0, Math.round(target + used - perDelivery * deliveryDays.length));
    ingredients.push({ ...s.ingredient, openingStock, openingDate: first, createdAt });
  }

  return { ingredients, recipes: structuredClone(SAMPLE_RECIPES), sales, purchases, counts: [], varianceLog: [] };
}
