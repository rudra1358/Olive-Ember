// Realistic sample data for Olive & Ember (a wood-fire kitchen & coffee bar in Ahmedabad),
// so the inventory can be tried straight away. Fictional suppliers, Indian prices (₹, 2026).
//
// It SIMULATES 8 weeks of the café, day by day, from the real menu in data/menu.ts:
//   • dish sales with weekday patterns (weekend brunch, steady coffee), a payday bump in the
//     first days of the month and a gentle upward trend;
//   • 31 ingredients with recipes for every dish except the Ember Thali (it changes daily);
//   • supplier deliveries ordered on a reorder rule, in real pack sizes, with ₹ costs;
//   • real-life loss (over-portioning, spillage, spoilage), so the evening counts of the 13
//     "count daily" items come out lower than expected, as they do in a real kitchen;
//   • the seafood supplier missing deliveries near the end, so prawns run out and the prawn
//     dishes stop selling, and a few other items run low.
//
// The last 2 days of sales are NOT loaded: they come as a billing-system export
// (sampleBillingExport) to try the Import page with. Everything is relative to `today`
// and deterministic, so the same day always gives the same data.

import { defaultMenu } from "@/data/menu";
import { addDays, weekday } from "./dates";
import { computeVarianceLog } from "./calculations";
import type { BaseUnit, Ingredient, InventoryData, Purchase, Recipes, SaleRow, StockCount } from "./types";

export const SAMPLE_DAYS = 56;
/** Days of sales (ending yesterday) left out of the sample and offered as a billing export. */
export const PENDING_DAYS = 2;
/** Closing counts started this many days ago (before the 30-day variance window, so every entry in it covers a day or two). */
const COUNT_DAYS = 40;

type Spec = {
  id: string;
  name: string;
  unit: BaseUnit;
  safety: number;
  lead: number;
  track?: boolean;
  supplier: string;
  /** Pack size in base units and its price in ₹. */
  pack: number;
  packCost: number;
  /** An order tops stock up to about this many days of use (plus safety stock). */
  cover: number;
  /** Real usage above the recipe (0.07 = 7 % more), from portioning, spillage, spoilage. */
  shrink?: number;
  /** Counted to the nearest… (a kitchen scale, a measuring jug). */
  countStep?: number;
  /** No deliveries arrive in the last N days of the sample (a supplier problem). */
  missedDeliveryDays?: number;
};

const DAIRY = "Sabarmati Dairy Supply";
const MEAT = "Coastline Meats & Seafood";
const FINE = "Coast to Coast Fine Foods";
const BAKERY = "Golden Crust Bakery";
const COFFEE = "Highland Ridge Coffee Roasters";
const PRODUCE = "Greenleaf Fresh Produce";

const SPECS: Spec[] = [
  // Dairy
  { id: "ing-mozzarella", name: "Mozzarella (fior di latte)", unit: "g", safety: 3000, lead: 2, track: true, supplier: DAIRY, pack: 2000, packCost: 1040, cover: 4, shrink: 0.07, countStep: 10, missedDeliveryDays: 5 },
  { id: "ing-paneer", name: "Paneer", unit: "g", safety: 2000, lead: 1, track: true, supplier: DAIRY, pack: 1000, packCost: 400, cover: 3, shrink: 0.03, countStep: 10, missedDeliveryDays: 6 },
  { id: "ing-milk", name: "Full-cream milk", unit: "ml", safety: 10000, lead: 1, track: true, supplier: DAIRY, pack: 1000, packCost: 68, cover: 2, shrink: 0.05, countStep: 100 },
  { id: "ing-cream", name: "Fresh cream", unit: "ml", safety: 1500, lead: 1, track: true, supplier: DAIRY, pack: 1000, packCost: 230, cover: 3, shrink: 0.06, countStep: 50 },
  { id: "ing-butter", name: "White butter", unit: "g", safety: 1500, lead: 2, track: true, supplier: DAIRY, pack: 500, packCost: 280, cover: 6, shrink: 0.08, countStep: 10 },
  { id: "ing-parmesan", name: "Parmesan", unit: "g", safety: 800, lead: 4, track: true, supplier: FINE, pack: 1000, packCost: 2400, cover: 14, shrink: 0.04, countStep: 10 },
  { id: "ing-mascarpone", name: "Mascarpone", unit: "g", safety: 500, lead: 3, supplier: DAIRY, pack: 500, packCost: 550, cover: 7 },
  { id: "ing-gelato", name: "Vanilla gelato", unit: "ml", safety: 2000, lead: 2, supplier: DAIRY, pack: 4000, packCost: 1800, cover: 7 },
  // Meat & seafood
  { id: "ing-chicken-thigh", name: "Chicken thigh (boneless)", unit: "g", safety: 3000, lead: 1, track: true, supplier: MEAT, pack: 1000, packCost: 360, cover: 3, shrink: 0.025, countStep: 10 },
  { id: "ing-whole-chicken", name: "Whole chicken", unit: "pcs", safety: 4, lead: 1, supplier: MEAT, pack: 1, packCost: 260, cover: 3 },
  { id: "ing-prawns", name: "Prawns (cleaned)", unit: "g", safety: 1000, lead: 2, track: true, supplier: MEAT, pack: 1000, packCost: 780, cover: 4, shrink: 0.06, countStep: 10, missedDeliveryDays: 12 },
  { id: "ing-lamb-ribs", name: "Lamb ribs", unit: "g", safety: 2000, lead: 2, track: true, supplier: MEAT, pack: 1000, packCost: 950, cover: 5, shrink: 0.02, countStep: 10 },
  { id: "ing-lamb-mince", name: "Lamb mince", unit: "g", safety: 1500, lead: 2, supplier: MEAT, pack: 1000, packCost: 700, cover: 4 },
  { id: "ing-tenderloin", name: "Tenderloin", unit: "g", safety: 1000, lead: 2, track: true, supplier: MEAT, pack: 1000, packCost: 1400, cover: 5, shrink: 0.05, countStep: 10 },
  // Dry store & bakery
  { id: "ing-flour", name: "Tipo 00 flour", unit: "g", safety: 10000, lead: 3, supplier: FINE, pack: 25000, packCost: 2750, cover: 12 },
  { id: "ing-sourdough", name: "Sourdough (slices)", unit: "pcs", safety: 16, lead: 1, supplier: BAKERY, pack: 16, packCost: 160, cover: 2 },
  { id: "ing-brioche", name: "Brioche (buns & slices)", unit: "pcs", safety: 12, lead: 1, supplier: BAKERY, pack: 6, packCost: 150, cover: 2 },
  { id: "ing-arborio", name: "Arborio rice", unit: "g", safety: 1000, lead: 4, supplier: FINE, pack: 1000, packCost: 380, cover: 14 },
  { id: "ing-saffron", name: "Kashmiri saffron", unit: "g", safety: 2, lead: 5, track: true, supplier: FINE, pack: 1, packCost: 350, cover: 20, shrink: 0.01, countStep: 0.1, missedDeliveryDays: 9 },
  { id: "ing-passata", name: "Tomato passata", unit: "ml", safety: 3000, lead: 2, supplier: FINE, pack: 1000, packCost: 180, cover: 7 },
  { id: "ing-eggs", name: "Eggs", unit: "pcs", safety: 60, lead: 1, supplier: PRODUCE, pack: 30, packCost: 225, cover: 3 },
  { id: "ing-olive-oil", name: "Extra-virgin olive oil", unit: "ml", safety: 1000, lead: 3, supplier: FINE, pack: 1000, packCost: 1100, cover: 10 },
  { id: "ing-dark-chocolate", name: "Dark chocolate (couverture)", unit: "g", safety: 500, lead: 3, supplier: FINE, pack: 1000, packCost: 900, cover: 10 },
  // Coffee
  { id: "ing-coffee", name: "Espresso blend beans", unit: "g", safety: 2000, lead: 3, track: true, supplier: COFFEE, pack: 1000, packCost: 1600, cover: 8, shrink: 0.06, countStep: 10 },
  { id: "ing-single-origin", name: "Single-origin beans", unit: "g", safety: 250, lead: 4, supplier: COFFEE, pack: 250, packCost: 650, cover: 10 },
  // Produce
  { id: "ing-avocado", name: "Hass avocado", unit: "pcs", safety: 6, lead: 2, track: true, supplier: PRODUCE, pack: 1, packCost: 120, cover: 3, shrink: 0.12, countStep: 1 },
  { id: "ing-potatoes", name: "Potatoes", unit: "g", safety: 5000, lead: 1, supplier: PRODUCE, pack: 5000, packCost: 160, cover: 3 },
  { id: "ing-strawberries", name: "Strawberries", unit: "g", safety: 500, lead: 1, supplier: PRODUCE, pack: 250, packCost: 100, cover: 2 },
  { id: "ing-basil", name: "Fresh basil", unit: "g", safety: 100, lead: 1, supplier: PRODUCE, pack: 100, packCost: 60, cover: 3 },
  { id: "ing-limes", name: "Limes", unit: "pcs", safety: 20, lead: 1, supplier: PRODUCE, pack: 25, packCost: 150, cover: 3 },
  { id: "ing-mint", name: "Fresh mint", unit: "g", safety: 100, lead: 1, supplier: PRODUCE, pack: 100, packCost: 30, cover: 2 },
  { id: "ing-oranges", name: "Oranges", unit: "pcs", safety: 10, lead: 1, supplier: PRODUCE, pack: 12, packCost: 180, cover: 3 },
];

const L = (ingredientId: string, qtyPerServing: number) => ({ ingredientId, qtyPerServing });

/** Per-serving recipes for the dishes in data/menu.ts. The Ember Thali has none on purpose. */
export const SAMPLE_RECIPES: Recipes = {
  "samosa-trio": [L("ing-potatoes", 150), L("ing-flour", 60), L("ing-mint", 5)],
  "ember-skewers": [L("ing-chicken-thigh", 180), L("ing-limes", 0.5)],
  "avocado-toast": [L("ing-avocado", 0.5), L("ing-sourdough", 2), L("ing-eggs", 1)],
  "charred-garden-salad": [L("ing-oranges", 0.5), L("ing-olive-oil", 15), L("ing-basil", 3)],
  "harvest-bowl": [L("ing-olive-oil", 15), L("ing-limes", 0.5)],
  margherita: [L("ing-flour", 180), L("ing-mozzarella", 125), L("ing-passata", 80), L("ing-basil", 4), L("ing-olive-oil", 10)],
  "four-cheese-rosemary": [L("ing-flour", 180), L("ing-mozzarella", 90), L("ing-parmesan", 25), L("ing-olive-oil", 5)],
  "chicken-diavola": [L("ing-flour", 180), L("ing-mozzarella", 100), L("ing-passata", 70), L("ing-chicken-thigh", 90)],
  "tandoori-paneer-pizza": [L("ing-flour", 180), L("ing-mozzarella", 90), L("ing-paneer", 80), L("ing-passata", 60), L("ing-mint", 3)],
  "truffle-cacio-e-pepe": [L("ing-flour", 110), L("ing-eggs", 1), L("ing-parmesan", 35), L("ing-butter", 20)],
  "slow-ragu": [L("ing-flour", 110), L("ing-eggs", 1), L("ing-lamb-mince", 120), L("ing-passata", 80), L("ing-parmesan", 15)],
  "penne-arrabbiata": [L("ing-flour", 110), L("ing-passata", 150), L("ing-olive-oil", 20)],
  "farfalle-pomodoro": [L("ing-flour", 110), L("ing-eggs", 1), L("ing-passata", 60), L("ing-basil", 5), L("ing-cream", 30)],
  "prawn-spaghetti": [L("ing-flour", 110), L("ing-eggs", 1), L("ing-prawns", 150), L("ing-butter", 25), L("ing-limes", 0.5)],
  "saffron-risotto": [L("ing-arborio", 90), L("ing-saffron", 0.25), L("ing-prawns", 100), L("ing-butter", 25), L("ing-parmesan", 20), L("ing-olive-oil", 10)],
  "steak-frites": [L("ing-tenderloin", 220), L("ing-potatoes", 250), L("ing-butter", 20), L("ing-cream", 30)],
  "chicken-tikka": [L("ing-chicken-thigh", 250), L("ing-limes", 0.5), L("ing-mint", 5)],
  "paneer-butter-masala": [L("ing-paneer", 180), L("ing-butter", 40), L("ing-cream", 50), L("ing-passata", 100), L("ing-flour", 90), L("ing-milk", 30)],
  "lamb-ribs": [L("ing-lamb-ribs", 450), L("ing-limes", 0.5)],
  "grilled-chicken": [L("ing-whole-chicken", 0.5), L("ing-olive-oil", 15), L("ing-basil", 5)],
  "smash-burger": [L("ing-lamb-mince", 180), L("ing-brioche", 1), L("ing-mozzarella", 30), L("ing-butter", 10)],
  tiramisu: [L("ing-mascarpone", 80), L("ing-eggs", 1), L("ing-coffee", 9), L("ing-cream", 30)],
  "panna-cotta": [L("ing-cream", 120), L("ing-milk", 40), L("ing-strawberries", 60)],
  "french-toast": [L("ing-brioche", 2), L("ing-eggs", 2), L("ing-milk", 60), L("ing-butter", 20)],
  "fudge-sundae": [L("ing-gelato", 150), L("ing-dark-chocolate", 40), L("ing-cream", 20)],
  "flat-white": [L("ing-coffee", 18), L("ing-milk", 160)],
  "cafe-latte": [L("ing-coffee", 18), L("ing-milk", 240)],
  "cold-brew": [L("ing-coffee", 25)],
  "pour-over-flight": [L("ing-single-origin", 45)],
  "smoked-orange-tonic": [L("ing-oranges", 1)],
  "virgin-mojito": [L("ing-limes", 1), L("ing-mint", 6)],
  "lemon-iced-tea": [L("ing-limes", 0.5)],
};

/** Typical servings on an ordinary weekday. */
const BASE_SERVINGS: Record<string, number> = {
  "samosa-trio": 14, "ember-skewers": 12, "avocado-toast": 9, "charred-garden-salad": 6, "harvest-bowl": 5,
  margherita: 20, "four-cheese-rosemary": 9, "chicken-diavola": 8, "tandoori-paneer-pizza": 13,
  "truffle-cacio-e-pepe": 9, "slow-ragu": 5, "penne-arrabbiata": 7, "farfalle-pomodoro": 6, "prawn-spaghetti": 6, "saffron-risotto": 4,
  "steak-frites": 4, "chicken-tikka": 12, "paneer-butter-masala": 15, "lamb-ribs": 3, "grilled-chicken": 5, "smash-burger": 9, "ember-thali": 10,
  tiramisu: 10, "panna-cotta": 5, "french-toast": 5, "fudge-sundae": 7,
  "flat-white": 30, "cafe-latte": 38, "cold-brew": 18, "pour-over-flight": 4, "smoked-orange-tonic": 10, "virgin-mojito": 14, "lemon-iced-tea": 12,
};

// Sun … Sat
const FOOD_WEEK = [1.45, 0.75, 0.8, 0.85, 0.9, 1.15, 1.5];
const COFFEE_WEEK = [1.25, 0.95, 0.95, 1.0, 1.0, 1.05, 1.2];
const BRUNCH_WEEK = [2.0, 0.6, 0.6, 0.6, 0.7, 0.8, 1.9];
const BRUNCH = new Set(["avocado-toast", "french-toast"]);
const COFFEE_BAR = new Set(defaultMenu.find((c) => c.id === "coffee-coolers")?.items.map((i) => i.id) ?? []);

function seededRandom(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

function smallestPortion(ingredientId: string): number {
  const amounts = Object.values(SAMPLE_RECIPES).flatMap((lines) => lines.filter((l) => l.ingredientId === ingredientId).map((l) => l.qtyPerServing));
  return amounts.length ? Math.min(...amounts) : 0;
}

function plannedServings(dishId: string, date: string, dayIndex: number, rand: () => number): number {
  const wd = weekday(date);
  const week = BRUNCH.has(dishId) ? BRUNCH_WEEK : COFFEE_BAR.has(dishId) ? COFFEE_WEEK : FOOD_WEEK;
  const payday = Number(date.slice(8, 10)) <= 5 ? 1.08 : 1;
  const trend = 0.95 + (0.1 * dayIndex) / SAMPLE_DAYS;
  return Math.max(0, Math.round(BASE_SERVINGS[dishId] * week[wd] * payday * trend * (0.82 + rand() * 0.36)));
}

type Simulation = { data: InventoryData; pending: SaleRow[]; start: string };

function simulate(today: string, now: Date): Simulation {
  const start = addDays(today, -SAMPLE_DAYS);
  const end = addDays(today, -1);
  const lastLoaded = addDays(today, -(PENDING_DAYS + 1));
  const countFrom = addDays(today, -COUNT_DAYS);
  const rand = seededRandom(Number(start.replace(/-/g, "")));
  const createdAt = now.toISOString();
  const byId = new Map(SPECS.map((s) => [s.id, s]));

  // Expected use per day from the planned menu, to size the opening stock and orders.
  const plannedUse = new Map<string, number>();
  for (const [dish, lines] of Object.entries(SAMPLE_RECIPES)) {
    for (const l of lines) plannedUse.set(l.ingredientId, (plannedUse.get(l.ingredientId) ?? 0) + BASE_SERVINGS[dish] * 1.05 * l.qtyPerServing);
  }
  const dailyNeed = (id: string) => plannedUse.get(id) ?? 0;

  const stock = new Map<string, number>();
  const ingredients: Ingredient[] = SPECS.map((s) => {
    const opening = roundTo(dailyNeed(s.id) * s.cover + s.safety, s.pack);
    stock.set(s.id, opening);
    return {
      id: s.id,
      name: s.name,
      unit: s.unit,
      openingStock: opening,
      openingDate: start,
      safetyStock: s.safety,
      supplierLeadTimeDays: s.lead,
      trackDaily: !!s.track,
      createdAt,
    };
  });

  const arrivals = new Map<string, Map<string, number>>(); // date → ingredient → qty
  const onOrder = new Map<string, number>();
  const purchases: Purchase[] = [];
  const sales: SaleRow[] = [];
  const pending: SaleRow[] = [];
  const counts: StockCount[] = [];
  const skipCountDays = new Set([addDays(countFrom, 5), addDays(countFrom, 11), addDays(countFrom, 16)]);
  const dishes = Object.keys(BASE_SERVINGS);
  let purchaseNo = 0;

  for (let d = start, dayIndex = 0; d <= end; d = addDays(d, 1), dayIndex++) {
    // 1. Morning: deliveries arrive.
    for (const [id, qty] of arrivals.get(d) ?? []) {
      const s = byId.get(id)!;
      stock.set(id, (stock.get(id) ?? 0) + qty);
      onOrder.set(id, (onOrder.get(id) ?? 0) - qty);
      purchases.push({
        id: `pur-sample-${++purchaseNo}`,
        date: d,
        ingredientId: id,
        qty,
        cost: Math.round((qty / s.pack) * s.packCost * (0.97 + rand() * 0.06)),
        supplier: s.supplier,
        createdAt,
      });
    }

    // 2. Service: sell what's planned, unless an ingredient has run out (the dish is "86'd").
    const shrinkToday = new Map(SPECS.map((s) => [s.id, (s.shrink ?? 0.02) * (0.3 + rand() * 1.4)]));
    // Serve dishes in a random order each day, so a short ingredient isn't always used up by the same dish.
    const order = [...dishes];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const dish of order) {
      let qty = plannedServings(dish, d, dayIndex, rand);
      const lines = SAMPLE_RECIPES[dish] ?? [];
      for (const l of lines) {
        const perServing = l.qtyPerServing * (1 + shrinkToday.get(l.ingredientId)!);
        qty = Math.min(qty, Math.floor((stock.get(l.ingredientId) ?? 0) / perServing));
      }
      if (qty <= 0) continue;
      for (const l of lines) {
        const used = qty * l.qtyPerServing * (1 + shrinkToday.get(l.ingredientId)!);
        stock.set(l.ingredientId, Math.max(0, (stock.get(l.ingredientId) ?? 0) - used));
      }
      (d <= lastLoaded ? sales : pending).push({ date: d, menuItemId: dish, qty, source: "csv" });
    }

    // 3. Closing count of the "count daily" items (a few evenings were missed).
    if (d >= countFrom && d <= lastLoaded && !skipCountDays.has(d)) {
      for (const s of SPECS) {
        if (!s.track) continue;
        // Scraps smaller than one portion go into the staff meal: the shelf is counted as empty.
        if ((stock.get(s.id) ?? 0) < smallestPortion(s.id)) stock.set(s.id, 0);
        counts.push({ date: d, ingredientId: s.id, actualQty: roundTo(stock.get(s.id) ?? 0, s.countStep ?? 1), countedBy: weekday(d) % 2 ? "Ravi" : "Meera" });
      }
    }

    // 4. Evening: order what will run short before the next delivery could arrive.
    for (const s of SPECS) {
      if (s.missedDeliveryDays && d > addDays(end, -s.missedDeliveryDays)) continue;
      const projected = (stock.get(s.id) ?? 0) + (onOrder.get(s.id) ?? 0);
      const reorderAt = dailyNeed(s.id) * (s.lead + 1) + s.safety;
      if (projected > reorderAt) continue;
      const qty = Math.ceil((dailyNeed(s.id) * (s.cover + s.lead) + s.safety - projected) / s.pack) * s.pack;
      if (qty <= 0) continue;
      const arrive = addDays(d, Math.max(1, s.lead));
      if (!arrivals.has(arrive)) arrivals.set(arrive, new Map());
      arrivals.get(arrive)!.set(s.id, (arrivals.get(arrive)!.get(s.id) ?? 0) + qty);
      onOrder.set(s.id, (onOrder.get(s.id) ?? 0) + qty);
    }
  }

  const data: InventoryData = {
    ingredients,
    recipes: structuredClone(SAMPLE_RECIPES),
    sales,
    purchases,
    counts,
    varianceLog: [],
    aliases: {},
  };
  data.varianceLog = computeVarianceLog(data);
  return { data, pending, start };
}

export function sampleInventory(today: string, now: Date = new Date()): InventoryData {
  return simulate(today, now).data;
}

/** The sales of the PENDING_DAYS days the sample leaves out (what the billing export holds). For tests. */
export function samplePendingSales(today: string): SaleRow[] {
  return simulate(today, new Date(0)).pending;
}

// ── Billing-system export for the days not loaded ─────────────────────────

/** How the billing system names menu items (sizes split out, slightly different wording). */
const BILLING_NAMES: Record<string, string[]> = {
  margherita: ['Margherita Pizza 10"', 'Margherita Pizza 12"'],
  "four-cheese-rosemary": ['4 Cheese & Rosemary Pizza 10"', '4 Cheese & Rosemary Pizza 12"'],
  "chicken-diavola": ['Smoked Chicken Diavola 10"', 'Smoked Chicken Diavola 12"'],
  "tandoori-paneer-pizza": ['Tandoori Paneer Pizza 10"', 'Tandoori Paneer Pizza 12"'],
  "flat-white": ["Flat White (R)", "Flat White (L)"],
  "cafe-latte": ["Cafe Latte (R)", "Cafe Latte (L)"],
  "paneer-butter-masala": ["Paneer Butter Masala + Butter Naan"],
  "ember-thali": ["Ember Thali (Veg)"],
  "samosa-trio": ["Masala Samosa (3 pcs)"],
  "smoked-orange-tonic": ["Smoked Orange Tonic (Zero Proof)"],
};

const menuItems = defaultMenu.flatMap((c) => c.items.map((i) => ({ ...i, category: c.name })));

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const dmy = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;

/**
 * An "item-wise sales report" CSV for the PENDING_DAYS days the sample leaves out, laid out
 * like a typical Indian billing system's export: title lines, one line per bill item,
 * DD/MM/YYYY dates, sizes as separate items, packing/delivery charges and add-ons that
 * aren't dishes, and a Grand Total line.
 */
export function sampleBillingExport(today: string): { filename: string; csv: string; from: string; to: string } {
  const { pending } = simulate(today, new Date(0));
  const rand = seededRandom(Number(today.replace(/-/g, "")) + 7);
  const from = addDays(today, -PENDING_DAYS);
  const to = addDays(today, -1);
  const header = ["Invoice No", "Invoice Date", "Time", "Order Type", "Item Name", "Category", "Qty", "Rate", "Amount"];
  const lines: (string | number)[][] = [];
  let invoice = 0;
  let total = 0;

  for (const sale of pending) {
    const item = menuItems.find((i) => i.id === sale.menuItemId);
    if (!item) continue;
    const names = BILLING_NAMES[sale.menuItemId] ?? [item.name];
    let left = sale.qty;
    while (left > 0) {
      const qty = Math.min(left, 1 + Math.floor(rand() * 3));
      left -= qty;
      const sizeIdx = names.length > 1 && rand() < 0.4 ? 1 : 0;
      const rate = item.prices[sizeIdx]?.amount ?? item.prices[0]?.amount ?? 425;
      const orderType = rand() < 0.68 ? "Dine In" : rand() < 0.6 ? "Takeaway" : "Delivery";
      const hour = COFFEE_BAR.has(sale.menuItemId) ? 9 + Math.floor(rand() * 13) : 12 + Math.floor(rand() * 11);
      const time = `${String(hour).padStart(2, "0")}:${String(Math.floor(rand() * 60)).padStart(2, "0")}`;
      const no = `OE/${++invoice}`;
      lines.push([no, dmy(sale.date), time, orderType, names[sizeIdx], item.category, qty, rate, qty * rate]);
      total += qty * rate;
      if (orderType !== "Dine In") {
        lines.push([no, dmy(sale.date), time, orderType, "Packing Charge", "Charges", 1, 20, 20]);
        total += 20;
      }
      if (orderType === "Delivery") {
        lines.push([no, dmy(sale.date), time, orderType, "Delivery Charges", "Charges", 1, 40, 40]);
        total += 40;
      }
      if (item.category === "Wood-fired Pizza" && rand() < 0.15) {
        lines.push([no, dmy(sale.date), time, orderType, "Extra Cheese", "Add-ons", 1, 60, 60]);
        total += 60;
      }
      if (rand() < 0.05) {
        lines.push([no, dmy(sale.date), time, orderType, "Mineral Water 500ml", "Beverages", 1, 40, 40]);
        total += 40;
      }
    }
  }
  lines.sort((a, b) => (a[1] === b[1] ? String(a[2]).localeCompare(String(b[2])) : String(a[1]).split("/").reverse().join() < String(b[1]).split("/").reverse().join() ? -1 : 1));
  // Number the bills in time order, as a real billing system would.
  const renumber = new Map<string | number, string>();
  for (const l of lines) {
    if (!renumber.has(l[0])) renumber.set(l[0], `OE/${24000 + renumber.size + 1}`);
    l[0] = renumber.get(l[0])!;
  }

  const out = [
    ["Olive & Ember - Item Wise Sales Report"],
    [`Period: ${dmy(from)} to ${dmy(to)}`],
    [],
    header,
    ...lines,
    ["", "", "", "", "Grand Total", "", "", "", total],
  ];
  return { filename: `olive-ember-item-sales-${from}-to-${to}.csv`, csv: out.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n", from, to };
}
