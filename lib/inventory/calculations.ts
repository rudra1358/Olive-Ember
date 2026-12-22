// ALL inventory maths lives here: pure functions with no storage, no React and no Next.js,
// so they can be unit-tested and reused by every screen.
//
// The idea in one line: the chef doesn't log ingredient use, so we CALCULATE it from dish
// sales × recipe, then correct it with physical counts.
//
//   expected_usage(ingredient) = Σ dishes  qty_sold(dish) × qty_per_serving(dish, ingredient)
//   expected_stock             = last count (or opening stock) + purchases since − usage since
//   variance                   = expected_closing − actual_closing
//   variance_pct               = variance / expected usage for that period × 100
//   correction_factor          = 1 + avg(variance_pct of the last 14 counted days) / 100, clamped 1.0–1.5
//   reorder_point              = avg_daily_usage × supplier_lead_time_days + safety_stock
//   days_left                  = expected_stock / avg_daily_usage
//
// Dates are "YYYY-MM-DD" strings (IST days); they compare correctly as text.

import { addDays, daysBetween, weekday } from "./dates";
import type {
  DishRef,
  Ingredient,
  InventoryData,
  Purchase,
  Recipes,
  SaleRow,
  StockCount,
  VarianceEntry,
} from "./types";

export const AVG_USAGE_WINDOW_DAYS = 14;
export const CORRECTION_WINDOW_COUNTS = 14;
export const CORRECTION_MIN = 1.0;
export const CORRECTION_MAX = 1.5;
export const NO_RECIPE_LOOKBACK_DAYS = 30;

export type StockStatus = "OUT" | "CRITICAL" | "LOW" | "OK";
export const STATUS_RANK: Record<StockStatus, number> = { OUT: 0, CRITICAL: 1, LOW: 2, OK: 3 };

// ── 1–2. Expected usage from sales × recipes ─────────────────────────────

/** Usage per ingredient for each day: Map<date, Map<ingredientId, qty>>. */
export type DailyUsage = Map<string, Map<string, number>>;

export type UsageResult = {
  byDate: DailyUsage;
  /** Dishes that were sold but have no recipe (skipped): dishId → servings sold. */
  noRecipe: Map<string, number>;
};

/**
 * Turn dish sales into ingredient usage, day by day. Dishes without a recipe (or with an
 * empty one) are skipped and reported in `noRecipe`, so the screens can warn about them.
 */
export function dailyUsage(sales: SaleRow[], recipes: Recipes): UsageResult {
  const byDate: DailyUsage = new Map();
  const noRecipe = new Map<string, number>();
  for (const sale of sales) {
    if (!(sale.qty > 0)) continue;
    const lines = recipes[sale.menuItemId];
    if (!lines || lines.length === 0) {
      noRecipe.set(sale.menuItemId, (noRecipe.get(sale.menuItemId) ?? 0) + sale.qty);
      continue;
    }
    let day = byDate.get(sale.date);
    if (!day) byDate.set(sale.date, (day = new Map()));
    for (const line of lines) {
      day.set(line.ingredientId, (day.get(line.ingredientId) ?? 0) + sale.qty * line.qtyPerServing);
    }
  }
  return { byDate, noRecipe };
}

/** Total usage of one ingredient over [from, to], both inclusive. */
export function usageBetween(byDate: DailyUsage, ingredientId: string, from: string, to: string): number {
  if (from > to) return 0;
  let total = 0;
  for (const [date, day] of byDate) {
    if (date >= from && date <= to) total += day.get(ingredientId) ?? 0;
  }
  return total;
}

/** Convenience: expected usage per ingredient for a set of sales (any date range). */
export function expectedUsage(sales: SaleRow[], recipes: Recipes): Map<string, number> {
  const total = new Map<string, number>();
  for (const day of dailyUsage(sales, recipes).byDate.values()) {
    for (const [id, qty] of day) total.set(id, (total.get(id) ?? 0) + qty);
  }
  return total;
}

// ── 3. Expected stock ────────────────────────────────────────────────────

/**
 * Where an expected-stock calculation starts from: the latest closing count on or before
 * `asOf`, otherwise the opening stock. `activityFrom` is the first day whose purchases and
 * usage come AFTER that starting point (a count is a closing count, so it's the next day;
 * opening stock is the stock at the start of its day, so it's that same day).
 */
export type Baseline = { kind: "count" | "opening"; date: string; qty: number; activityFrom: string };

export function stockBaseline(ingredient: Ingredient, counts: StockCount[], asOf: string, before = false): Baseline {
  let last: StockCount | null = null;
  for (const c of counts) {
    if (c.ingredientId !== ingredient.id) continue;
    if (before ? c.date >= asOf : c.date > asOf) continue;
    if (!last || c.date > last.date) last = c;
  }
  // A count from before the opening date is older than the opening stock: ignore it.
  if (last && last.date >= ingredient.openingDate) {
    return { kind: "count", date: last.date, qty: last.actualQty, activityFrom: addDays(last.date, 1) };
  }
  return { kind: "opening", date: ingredient.openingDate, qty: ingredient.openingStock, activityFrom: ingredient.openingDate };
}

export function purchasedBetween(purchases: Purchase[], ingredientId: string, from: string, to: string): number {
  let total = 0;
  for (const p of purchases) {
    if (p.ingredientId === ingredientId && p.date >= from && p.date <= to) total += p.qty;
  }
  return total;
}

export type ExpectedStock = {
  expected: number;
  baseline: Baseline;
  purchased: number;
  /** Usage since the baseline, after the correction factor. */
  usage: number;
};

/**
 * expected_stock = baseline + purchases since − expected usage since (× correction factor).
 * Missing count days are fine: it simply continues from the last count it has.
 * The result can be negative (shown as OUT); it never throws.
 */
export function expectedStock(args: {
  ingredient: Ingredient;
  counts: StockCount[];
  purchases: Purchase[];
  usageByDate: DailyUsage;
  asOf: string;
  correctionFactor?: number;
  /** Ignore a count made ON `asOf` (used to pre-fill the count form for that day). */
  ignoreCountOnDay?: boolean;
}): ExpectedStock {
  const { ingredient, counts, purchases, usageByDate, asOf, correctionFactor = 1, ignoreCountOnDay = false } = args;
  const baseline = stockBaseline(ingredient, counts, asOf, ignoreCountOnDay);
  const purchased = purchasedBetween(purchases, ingredient.id, baseline.activityFrom, asOf);
  const usage = usageBetween(usageByDate, ingredient.id, baseline.activityFrom, asOf) * correctionFactor;
  return { expected: baseline.qty + purchased - usage, baseline, purchased, usage };
}

// ── 5. Variance and correction factor ───────────────────────────────────

export function variance(expectedClosing: number, actualClosing: number, expectedUsageForPeriod: number) {
  const v = expectedClosing - actualClosing;
  return { variance: v, variancePct: expectedUsageForPeriod > 0 ? (v / expectedUsageForPeriod) * 100 : null };
}

/**
 * The variance entry for one closing count. Expected closing is worked out from the
 * previous count (or opening stock) WITHOUT the correction factor, so the factor doesn't
 * hide the very loss it is measuring. If earlier days weren't counted, the period simply
 * runs from the last count, and the % uses the usage of that whole period.
 */
export function varianceForCount(args: {
  ingredient: Ingredient;
  count: StockCount;
  counts: StockCount[];
  purchases: Purchase[];
  usageByDate: DailyUsage;
}): VarianceEntry {
  const { ingredient, count, counts, purchases, usageByDate } = args;
  const baseline = stockBaseline(ingredient, counts, count.date, true);
  const purchased = purchasedBetween(purchases, ingredient.id, baseline.activityFrom, count.date);
  const usage = usageBetween(usageByDate, ingredient.id, baseline.activityFrom, count.date);
  const expected = baseline.qty + purchased - usage;
  return { date: count.date, ingredientId: ingredient.id, expected, actual: count.actualQty, ...variance(expected, count.actualQty, usage) };
}

/**
 * correction_factor = 1 + (average variance_pct over the last 14 counted days / 100),
 * clamped to 1.0–1.5. With no usable counts it is 1 (no correction).
 */
export function correctionFactor(entries: VarianceEntry[], ingredientId: string, asOf?: string): number {
  const usable = entries
    .filter((e) => e.ingredientId === ingredientId && e.variancePct !== null && (!asOf || e.date <= asOf))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, CORRECTION_WINDOW_COUNTS);
  if (usable.length === 0) return 1;
  const avg = usable.reduce((s, e) => s + (e.variancePct as number), 0) / usable.length;
  return clamp(1 + avg / 100, CORRECTION_MIN, CORRECTION_MAX);
}

/**
 * The stored variance log: one entry per closing count, worked out from the current data.
 * It is rebuilt whenever counts, sales, purchases, recipes or ingredients change, so an
 * entry is never left stale when, say, a day's sales are imported after it was counted.
 */
export function computeVarianceLog(data: Pick<InventoryData, "ingredients" | "counts" | "purchases" | "sales" | "recipes">): VarianceEntry[] {
  const { byDate } = dailyUsage(data.sales, data.recipes);
  const byId = new Map(data.ingredients.map((i) => [i.id, i]));
  return data.counts
    .filter((c) => {
      const ing = byId.get(c.ingredientId);
      return ing && c.date >= ing.openingDate;
    })
    .sort((a, b) => (a.date === b.date ? a.ingredientId.localeCompare(b.ingredientId) : a.date < b.date ? -1 : 1))
    .map((count) =>
      varianceForCount({ ingredient: byId.get(count.ingredientId)!, count, counts: data.counts, purchases: data.purchases, usageByDate: byDate }),
    );
}

/**
 * Average cost per base unit (₹ per g / ml / pcs) from deliveries that have a cost:
 * the last 90 days if there are any, otherwise all of them. null when no cost is known.
 */
export function unitCost(purchases: Purchase[], ingredientId: string, asOf: string, lookbackDays = 90): number | null {
  const withCost = purchases.filter((p) => p.ingredientId === ingredientId && p.cost !== null && p.qty > 0 && p.date <= asOf);
  const from = addDays(asOf, -(lookbackDays - 1));
  const recent = withCost.filter((p) => p.date >= from);
  const use = recent.length ? recent : withCost;
  const qty = use.reduce((s, p) => s + p.qty, 0);
  return qty > 0 ? use.reduce((s, p) => s + (p.cost as number), 0) / qty : null;
}

// ── 6–7. Average usage, reorder point, status, days left ───────────────

/**
 * Average corrected daily usage over the last 14 days of sales data (ending at the latest
 * day that has sales, so a day not yet entered doesn't drag it down). With fewer days of
 * data, it averages over the days available. Days with no sales inside the window count as 0.
 */
export function avgDailyUsage(args: {
  ingredientId: string;
  usageByDate: DailyUsage;
  firstSalesDate: string | null;
  lastSalesDate: string | null;
  correctionFactor?: number;
  windowDays?: number;
}): number {
  const { ingredientId, usageByDate, firstSalesDate, lastSalesDate, correctionFactor = 1, windowDays = AVG_USAGE_WINDOW_DAYS } = args;
  if (!firstSalesDate || !lastSalesDate) return 0;
  const windowStart = addDays(lastSalesDate, -(windowDays - 1));
  const start = firstSalesDate > windowStart ? firstSalesDate : windowStart;
  const days = daysBetween(start, lastSalesDate) + 1;
  if (days <= 0) return 0;
  return (usageBetween(usageByDate, ingredientId, start, lastSalesDate) * correctionFactor) / days;
}

export function reorderPoint(avgDaily: number, leadTimeDays: number, safetyStock: number): number {
  return avgDaily * leadTimeDays + safetyStock;
}

/** OUT (≤ 0) / CRITICAL (≤ safety stock) / LOW (≤ reorder point) / OK. */
export function stockStatus(expected: number, reorder: number, safetyStock: number): StockStatus {
  if (expected <= 0) return "OUT";
  if (expected <= safetyStock) return "CRITICAL";
  if (expected <= reorder) return "LOW";
  return "OK";
}

/** days_left = expected_stock / avg_daily_usage; null ("—") when usage is 0. */
export function daysLeft(expected: number, avgDaily: number): number | null {
  if (!(avgDaily > 0)) return null;
  return Math.max(0, expected) / avgDaily;
}

// ── Dashboard report ──────────────────────────────────────────────────────

export type IngredientReport = {
  ingredient: Ingredient;
  stock: ExpectedStock;
  correctionFactor: number;
  avgDailyUsage: number;
  reorderPoint: number;
  status: StockStatus;
  daysLeft: number | null;
  /** Dishes whose recipe uses this ingredient. */
  usedIn: number;
};

export type InventoryReport = {
  asOf: string;
  rows: IngredientReport[];
  firstSalesDate: string | null;
  lastSalesDate: string | null;
  /** Dishes sold in the last 30 days with no recipe: skipped in every calculation. */
  noRecipe: { id: string; name: string; qty: number; onMenu: boolean }[];
  counts: Record<StockStatus, number>;
};

export function salesDateRange(sales: SaleRow[], asOf: string): { first: string | null; last: string | null } {
  let first: string | null = null;
  let last: string | null = null;
  for (const s of sales) {
    if (!(s.qty > 0) || s.date > asOf) continue;
    if (!first || s.date < first) first = s.date;
    if (!last || s.date > last) last = s.date;
  }
  return { first, last };
}

/** Everything the dashboard shows, for every ingredient, as of `asOf`. */
export function buildInventoryReport(data: InventoryData, dishes: DishRef[], asOf: string): InventoryReport {
  const sales = data.sales.filter((s) => s.date <= asOf);
  const { byDate } = dailyUsage(sales, data.recipes);
  const { first, last } = salesDateRange(sales, asOf);

  const usedIn = new Map<string, number>();
  for (const lines of Object.values(data.recipes)) {
    for (const id of new Set(lines.map((l) => l.ingredientId))) usedIn.set(id, (usedIn.get(id) ?? 0) + 1);
  }

  const rows = data.ingredients.map((ingredient): IngredientReport => {
    const factor = correctionFactor(data.varianceLog, ingredient.id, asOf);
    const stock = expectedStock({ ingredient, counts: data.counts, purchases: data.purchases, usageByDate: byDate, asOf, correctionFactor: factor });
    const avg = avgDailyUsage({ ingredientId: ingredient.id, usageByDate: byDate, firstSalesDate: first, lastSalesDate: last, correctionFactor: factor });
    const rp = reorderPoint(avg, ingredient.supplierLeadTimeDays, ingredient.safetyStock);
    return {
      ingredient,
      stock,
      correctionFactor: factor,
      avgDailyUsage: avg,
      reorderPoint: rp,
      status: stockStatus(stock.expected, rp, ingredient.safetyStock),
      daysLeft: daysLeft(stock.expected, avg),
      usedIn: usedIn.get(ingredient.id) ?? 0,
    };
  });

  rows.sort(
    (a, b) =>
      STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
      (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity) ||
      a.ingredient.name.localeCompare(b.ingredient.name),
  );

  const recent = sales.filter((s) => s.date >= addDays(asOf, -(NO_RECIPE_LOOKBACK_DAYS - 1)));
  const names = new Map(dishes.map((d) => [d.id, d.name]));
  const noRecipe = [...dailyUsage(recent, data.recipes).noRecipe]
    .map(([id, qty]) => ({ id, name: names.get(id) ?? id, qty, onMenu: names.has(id) }))
    .sort((a, b) => b.qty - a.qty);

  const counts: Record<StockStatus, number> = { OUT: 0, CRITICAL: 0, LOW: 0, OK: 0 };
  for (const r of rows) counts[r.status]++;

  return { asOf, rows, firstSalesDate: first, lastSalesDate: last, noRecipe, counts };
}

// ── Daily closing count ───────────────────────────────────────────────────

export type CountLine = {
  ingredient: Ingredient;
  /** Expected closing stock for the day (with the correction factor), used to pre-fill the form. */
  expected: number;
  correctionFactor: number;
  /** A count already saved for this day, if any. */
  existing: StockCount | null;
  /** The latest count before this day. */
  previous: StockCount | null;
};

/**
 * The lines of the closing-count form for `date`: every "count it every evening" ingredient
 * (plus any other ingredient already counted that day), with its expected closing stock.
 */
export function countSheet(data: InventoryData, date: string): CountLine[] {
  const { byDate } = dailyUsage(data.sales.filter((s) => s.date <= date), data.recipes);
  return data.ingredients
    .filter((i) => i.trackDaily || data.counts.some((c) => c.ingredientId === i.id && c.date === date))
    .filter((i) => i.openingDate <= date)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((ingredient) => {
      const factor = correctionFactor(data.varianceLog, ingredient.id, addDays(date, -1));
      const stock = expectedStock({
        ingredient,
        counts: data.counts,
        purchases: data.purchases,
        usageByDate: byDate,
        asOf: date,
        correctionFactor: factor,
        ignoreCountOnDay: true,
      });
      const mine = data.counts.filter((c) => c.ingredientId === ingredient.id);
      const existing = mine.find((c) => c.date === date) ?? null;
      const previous = mine.filter((c) => c.date < date).sort((a, b) => (a.date < b.date ? 1 : -1))[0] ?? null;
      return { ingredient, expected: stock.expected, correctionFactor: factor, existing, previous };
    });
}

// ── Variance report ───────────────────────────────────────────────────────

export type VarianceSummary = {
  ingredient: Ingredient;
  /** Entries inside the report window, oldest first. */
  entries: VarianceEntry[];
  /** Σ variance in base units (positive = less on the shelf than expected). */
  totalVariance: number;
  /** Σ variance ÷ Σ expected usage over the counted periods × 100. */
  variancePct: number | null;
  correctionFactor: number;
  unitCost: number | null;
  /** totalVariance × unitCost, in ₹. null when no delivery has a cost. */
  estimatedLoss: number | null;
};

export type VarianceReport = { from: string; to: string; rows: VarianceSummary[]; totalLoss: number; costMissing: string[] };

/** Per ingredient, the counted variance over the last `days` days and what it cost. */
export function varianceReport(data: InventoryData, asOf: string, days = 30): VarianceReport {
  const from = addDays(asOf, -(days - 1));
  const rows = data.ingredients
    .map((ingredient): VarianceSummary => {
      const entries = data.varianceLog
        .filter((e) => e.ingredientId === ingredient.id && e.date >= from && e.date <= asOf)
        .sort((a, b) => (a.date < b.date ? -1 : 1));
      const totalVariance = entries.reduce((s, e) => s + e.variance, 0);
      // Expected usage of each counted period is recovered from variance and its %.
      const usage = entries.reduce((s, e) => s + (e.variancePct ? e.variance / (e.variancePct / 100) : 0), 0);
      const cost = unitCost(data.purchases, ingredient.id, asOf);
      return {
        ingredient,
        entries,
        totalVariance,
        variancePct: usage > 0 ? (totalVariance / usage) * 100 : null,
        correctionFactor: correctionFactor(data.varianceLog, ingredient.id, asOf),
        unitCost: cost,
        estimatedLoss: cost === null || entries.length === 0 ? null : totalVariance * cost,
      };
    })
    .filter((r) => r.entries.length > 0 || r.ingredient.trackDaily)
    .sort((a, b) => (b.estimatedLoss ?? -Infinity) - (a.estimatedLoss ?? -Infinity) || a.ingredient.name.localeCompare(b.ingredient.name));

  return {
    from,
    to: asOf,
    rows,
    totalLoss: rows.reduce((s, r) => s + (r.estimatedLoss ?? 0), 0),
    costMissing: rows.filter((r) => r.entries.length > 0 && r.estimatedLoss === null).map((r) => r.ingredient.name),
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

// ── 8. Forecast (Phase 3) ─────────────────────────────────────────────────
//
// Dish sales are forecast first, then turned into ingredient need through the recipes
// (and each ingredient's correction factor). Ingredients are never forecast directly.
//
//   forecast(dish, day)  = average servings of that dish on the last 4 same weekdays that
//                          have sales (a dish not sold on one of those days counts as 0)
//   need(ingredient,day) = Σ dishes forecast × qty_per_serving × correction_factor
//   suggested_order      = max(0, need over the lead time + safety_stock − expected_stock)
//                          (a negative expected stock counts as 0: the shelf can't hold less
//                          than nothing, and ordering the "deficit" would over-order);
//                          a shortfall under 1% of (need + safety_stock) counts as 0

export const FORECAST_MIN_SALES_DAYS = 28;
export const FORECAST_SAME_WEEKDAYS = 4;
export const FORECAST_HORIZON_DAYS = 7;

/** Distinct days with any sales, on or before `asOf`, oldest first. */
export function salesDays(sales: SaleRow[], asOf: string): string[] {
  const days = new Set<string>();
  for (const s of sales) if (s.qty > 0 && s.date <= asOf) days.add(s.date);
  return [...days].sort();
}

/**
 * Day-of-week moving average of servings per dish, for each date in `dates`.
 * The history is every day with sales on or before `asOf`. A weekday with no history at all
 * (say the café is closed on Mondays) is forecast as 0.
 */
export function forecastDishSales(
  sales: SaleRow[],
  dates: string[],
  asOf: string,
  sameWeekdays = FORECAST_SAME_WEEKDAYS,
): Map<string, { byDish: Map<string, number>; basedOn: string[] }> {
  const byDay = new Map<string, Map<string, number>>();
  for (const s of sales) {
    if (!(s.qty > 0) || s.date > asOf) continue;
    let day = byDay.get(s.date);
    if (!day) byDay.set(s.date, (day = new Map()));
    day.set(s.menuItemId, (day.get(s.menuItemId) ?? 0) + s.qty);
  }
  const history = [...byDay.keys()].sort().reverse(); // newest first

  const out = new Map<string, { byDish: Map<string, number>; basedOn: string[] }>();
  for (const date of dates) {
    const wd = weekday(date);
    const basedOn = history.filter((d) => weekday(d) === wd).slice(0, sameWeekdays);
    const byDish = new Map<string, number>();
    for (const d of basedOn) {
      for (const [dish, qty] of byDay.get(d)!) byDish.set(dish, (byDish.get(dish) ?? 0) + qty / basedOn.length);
    }
    out.set(date, { byDish, basedOn });
  }
  return out;
}

/** Turn forecast dish servings into ingredient need (× each ingredient's correction factor). */
export function ingredientNeed(byDish: Map<string, number>, recipes: Recipes, factors: Map<string, number>): Map<string, number> {
  const need = new Map<string, number>();
  for (const [dish, servings] of byDish) {
    for (const line of recipes[dish] ?? []) {
      const factor = factors.get(line.ingredientId) ?? 1;
      need.set(line.ingredientId, (need.get(line.ingredientId) ?? 0) + servings * line.qtyPerServing * factor);
    }
  }
  return need;
}

/**
 * A shortfall below this share of the target (need over the lead time + safety stock) isn't worth
 * an order: it's rounding left over from the forecast maths (e.g. 0.8 ml of a 26.9 L target), and
 * would otherwise show as a "1 ml · ₹0" line. It only ever dips that little into the safety stock.
 */
export const ORDER_TOLERANCE = 0.01;

/**
 * suggested_order = max(0, forecast need over the lead time + safety stock − expected stock),
 * or 0 when that shortfall is under ORDER_TOLERANCE of the target.
 */
export function suggestedOrder(needOverLeadTime: number, safetyStock: number, expectedStock: number): number {
  const target = needOverLeadTime + safetyStock;
  const shortfall = target - expectedStock;
  return shortfall > target * ORDER_TOLERANCE ? shortfall : 0;
}

export type IngredientForecast = {
  ingredient: Ingredient;
  correctionFactor: number;
  /** Expected stock from the sales entered so far (as on the dashboard). */
  expectedStock: number;
  /** Forecast use on days up to today whose sales aren't entered yet. */
  notEnteredUse: number;
  /** expectedStock − notEnteredUse: the best estimate of what is on the shelf tonight. */
  stockTonight: number;
  /** Forecast need for each day of the horizon (tomorrow onwards). */
  perDay: number[];
  totalNeed: number;
  /** Need over the next `lead time` days (tomorrow onwards). */
  needOverLeadTime: number;
  suggestedOrder: number;
  /** First horizon day on which the projected stock reaches 0, if any. */
  runsOutOn: string | null;
  /** Supplier of the latest delivery that names one. */
  supplier: string | null;
  /** Average ₹ per base unit, for an order estimate. */
  unitCost: number | null;
};

export type ForecastReport =
  | { enabled: false; salesDays: number; required: number }
  | {
      enabled: true;
      salesDays: number;
      required: number;
      lastSalesDate: string;
      /** Days up to today with no sales entered yet, filled in with the forecast. */
      notEntered: string[];
      /** The forecast days: tomorrow and the 6 after it. */
      horizon: string[];
      /** Per dish, forecast servings for each horizon day (dishes with any forecast). */
      dishes: { id: string; name: string; perDay: number[]; total: number; hasRecipe: boolean }[];
      /** For each horizon day, the past days its forecast averaged. */
      basedOn: string[][];
      rows: IngredientForecast[];
    };

/** The Forecast page: 7-day dish forecast, ingredient need and suggested orders, as of `asOf` (today). */
export function buildForecastReport(data: InventoryData, dishes: DishRef[], asOf: string): ForecastReport {
  const sales = data.sales.filter((s) => s.date <= asOf);
  const days = salesDays(sales, asOf);
  if (days.length < FORECAST_MIN_SALES_DAYS) return { enabled: false, salesDays: days.length, required: FORECAST_MIN_SALES_DAYS };

  const lastSalesDate = days[days.length - 1];
  const notEntered: string[] = [];
  for (let d = addDays(lastSalesDate, 1); d <= asOf; d = addDays(d, 1)) notEntered.push(d);
  const horizon = Array.from({ length: FORECAST_HORIZON_DAYS }, (_, i) => addDays(asOf, i + 1));
  const maxLead = Math.max(0, ...data.ingredients.map((i) => i.supplierLeadTimeDays));
  const lookahead = Array.from({ length: Math.max(FORECAST_HORIZON_DAYS, maxLead) }, (_, i) => addDays(asOf, i + 1));

  const dishForecast = forecastDishSales(sales, [...notEntered, ...lookahead], asOf);
  const factors = new Map(data.ingredients.map((i) => [i.id, correctionFactor(data.varianceLog, i.id, asOf)]));
  const needByDay = new Map([...dishForecast].map(([date, f]) => [date, ingredientNeed(f.byDish, data.recipes, factors)]));
  const { byDate } = dailyUsage(sales, data.recipes);
  const sum = (id: string, list: string[]) => list.reduce((s, d) => s + (needByDay.get(d)?.get(id) ?? 0), 0);

  const rows = data.ingredients.map((ingredient): IngredientForecast => {
    const factor = factors.get(ingredient.id)!;
    const expected = expectedStock({ ingredient, counts: data.counts, purchases: data.purchases, usageByDate: byDate, asOf, correctionFactor: factor }).expected;
    const notEnteredUse = sum(ingredient.id, notEntered.filter((d) => d >= ingredient.openingDate));
    const stockTonight = expected - notEnteredUse;
    const perDay = horizon.map((d) => needByDay.get(d)?.get(ingredient.id) ?? 0);
    const needOverLeadTime = sum(ingredient.id, lookahead.slice(0, ingredient.supplierLeadTimeDays));

    let left = stockTonight;
    let runsOutOn: string | null = stockTonight <= 0 ? asOf : null;
    for (let i = 0; i < horizon.length && !runsOutOn; i++) {
      left -= perDay[i];
      if (left <= 0 && perDay[i] > 0) runsOutOn = horizon[i];
    }
    const latest = data.purchases
      .filter((p) => p.ingredientId === ingredient.id && p.supplier && p.date <= asOf)
      .sort((a, b) => (a.date < b.date ? 1 : -1))[0];

    return {
      ingredient,
      correctionFactor: factor,
      expectedStock: expected,
      notEnteredUse,
      stockTonight,
      perDay,
      totalNeed: perDay.reduce((s, n) => s + n, 0),
      needOverLeadTime,
      suggestedOrder: suggestedOrder(needOverLeadTime, ingredient.safetyStock, Math.max(0, stockTonight)),
      runsOutOn,
      supplier: latest?.supplier ?? null,
      unitCost: unitCost(data.purchases, ingredient.id, asOf),
    };
  });
  rows.sort(
    (a, b) =>
      Number(b.suggestedOrder > 0) - Number(a.suggestedOrder > 0) ||
      (a.runsOutOn ?? "9999").localeCompare(b.runsOutOn ?? "9999") ||
      a.ingredient.name.localeCompare(b.ingredient.name),
  );

  const names = new Map(dishes.map((d) => [d.id, d.name]));
  const dishRows = new Map<string, number[]>();
  horizon.forEach((d, i) => {
    for (const [dish, qty] of dishForecast.get(d)!.byDish) {
      if (!dishRows.has(dish)) dishRows.set(dish, Array(horizon.length).fill(0));
      dishRows.get(dish)![i] = qty;
    }
  });
  const dishList = [...dishRows]
    .map(([id, perDay]) => ({
      id,
      name: names.get(id) ?? id,
      perDay,
      total: perDay.reduce((s, n) => s + n, 0),
      hasRecipe: (data.recipes[id]?.length ?? 0) > 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    enabled: true,
    salesDays: days.length,
    required: FORECAST_MIN_SALES_DAYS,
    lastSalesDate,
    notEntered,
    horizon,
    dishes: dishList,
    basedOn: horizon.map((d) => dishForecast.get(d)!.basedOn),
    rows,
  };
}
