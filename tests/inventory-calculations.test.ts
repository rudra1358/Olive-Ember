import { describe, expect, it } from "vitest";
import { defaultMenu } from "@/data/menu";
import {
  avgDailyUsage,
  buildInventoryReport,
  correctionFactor,
  dailyUsage,
  daysLeft,
  expectedStock,
  expectedUsage,
  reorderPoint,
  stockStatus,
  variance,
  varianceForCount,
} from "@/lib/inventory/calculations";
import { addDays, isValidDate, todayIST } from "@/lib/inventory/dates";
import { sampleInventory } from "@/lib/inventory/seed";
import type { DishRef, Ingredient, InventoryData, Purchase, Recipes, SaleRow, StockCount, VarianceEntry } from "@/lib/inventory/types";
import { emptyInventory } from "@/lib/inventory/types";
import { formatQty, parseAmount, toBaseUnit } from "@/lib/inventory/units";
import { parseIngredient, parsePurchase, parseRecipe, parseSalesDay } from "@/lib/inventory/validate";

const DAY = "2026-12-01";

const cheese: Ingredient = {
  id: "cheese",
  name: "Cheese",
  unit: "g",
  openingStock: 10_000,
  openingDate: DAY,
  safetyStock: 1_500,
  supplierLeadTimeDays: 1,
  trackDaily: true,
  createdAt: "2026-12-01T00:00:00.000Z",
};

const recipes: Recipes = {
  margherita: [{ ingredientId: "cheese", qtyPerServing: 100 }],
  "cheese-sandwich": [{ ingredientId: "cheese", qtyPerServing: 30 }],
};

const sales: SaleRow[] = [
  { date: DAY, menuItemId: "margherita", qty: 20, source: "manual" },
  { date: DAY, menuItemId: "cheese-sandwich", qty: 40, source: "manual" },
];

describe("the worked example from the brief (cheese)", () => {
  const { byDate } = dailyUsage(sales, recipes);

  it("expected usage = 20 × 100 g + 40 × 30 g = 3,200 g", () => {
    expect(expectedUsage(sales, recipes).get("cheese")).toBe(3_200);
  });

  it("expected closing = 10,000 − 3,200 = 6,800 g", () => {
    const s = expectedStock({ ingredient: cheese, counts: [], purchases: [], usageByDate: byDate, asOf: DAY });
    expect(s.expected).toBe(6_800);
    expect(s.baseline.kind).toBe("opening");
  });

  it("actual count 6,200 g → variance 600 g, 18.75 %", () => {
    expect(variance(6_800, 6_200, 3_200)).toEqual({ variance: 600, variancePct: 18.75 });
    const entry = varianceForCount({
      ingredient: cheese,
      count: { date: DAY, ingredientId: "cheese", actualQty: 6_200, countedBy: "Ravi" },
      counts: [],
      purchases: [],
      usageByDate: byDate,
    });
    expect(entry).toMatchObject({ expected: 6_800, actual: 6_200, variance: 600, variancePct: 18.75 });
  });

  it("avg daily usage 3,200 g, lead time 1 day, safety 1,500 g → reorder point 4,700 g", () => {
    const avg = avgDailyUsage({ ingredientId: "cheese", usageByDate: byDate, firstSalesDate: DAY, lastSalesDate: DAY });
    expect(avg).toBe(3_200);
    expect(reorderPoint(avg, 1, 1_500)).toBe(4_700);
  });
});

describe("expected stock", () => {
  const twoDays: SaleRow[] = [...sales, { date: addDays(DAY, 1), menuItemId: "margherita", qty: 10, source: "manual" }];
  const { byDate } = dailyUsage(twoDays, recipes);
  const purchase: Purchase = { id: "p1", date: addDays(DAY, 1), ingredientId: "cheese", qty: 2_000, cost: 900, supplier: "", createdAt: "" };

  it("adds purchases and subtracts usage since the opening stock", () => {
    const s = expectedStock({ ingredient: cheese, counts: [], purchases: [purchase], usageByDate: byDate, asOf: addDays(DAY, 1) });
    expect(s.expected).toBe(10_000 + 2_000 - 3_200 - 1_000);
  });

  it("starts from the latest closing count, counting only later activity", () => {
    const counts: StockCount[] = [{ date: DAY, ingredientId: "cheese", actualQty: 6_200, countedBy: "" }];
    const s = expectedStock({ ingredient: cheese, counts, purchases: [purchase], usageByDate: byDate, asOf: addDays(DAY, 1) });
    expect(s.baseline).toMatchObject({ kind: "count", qty: 6_200 });
    expect(s.expected).toBe(6_200 + 2_000 - 1_000);
  });

  it("continues from the last available count when days were not counted", () => {
    const counts: StockCount[] = [{ date: DAY, ingredientId: "cheese", actualQty: 6_000, countedBy: "" }];
    const s = expectedStock({ ingredient: cheese, counts, purchases: [], usageByDate: byDate, asOf: addDays(DAY, 5) });
    expect(s.expected).toBe(6_000 - 1_000);
  });

  it("ignores activity after the as-of date", () => {
    const s = expectedStock({ ingredient: cheese, counts: [], purchases: [purchase], usageByDate: byDate, asOf: DAY });
    expect(s.expected).toBe(6_800);
  });

  it("applies the correction factor to usage", () => {
    const s = expectedStock({ ingredient: cheese, counts: [], purchases: [], usageByDate: byDate, asOf: DAY, correctionFactor: 1.25 });
    expect(s.expected).toBe(10_000 - 4_000);
  });

  it("can go below zero without crashing, and that is OUT", () => {
    const big = dailyUsage([{ date: DAY, menuItemId: "margherita", qty: 500, source: "manual" }], recipes).byDate;
    const s = expectedStock({ ingredient: cheese, counts: [], purchases: [], usageByDate: big, asOf: DAY });
    expect(s.expected).toBe(-40_000);
    expect(stockStatus(s.expected, 4_700, 1_500)).toBe("OUT");
    expect(daysLeft(s.expected, 3_200)).toBe(0);
  });
});

describe("dishes without a recipe", () => {
  it("are skipped in usage and reported", () => {
    const withUnknown: SaleRow[] = [...sales, { date: DAY, menuItemId: "samosa", qty: 7, source: "manual" }];
    const res = dailyUsage(withUnknown, { ...recipes, samosa: [] });
    expect(res.byDate.get(DAY)?.get("cheese")).toBe(3_200);
    expect(res.noRecipe.get("samosa")).toBe(7);
  });
});

describe("variance and correction factor", () => {
  it("variance % is null when no usage was expected", () => {
    expect(variance(500, 500, 0).variancePct).toBeNull();
  });

  const entry = (date: string, pct: number | null, id = "cheese"): VarianceEntry => ({
    date,
    ingredientId: id,
    expected: 0,
    actual: 0,
    variance: 0,
    variancePct: pct,
  });

  it("is 1 with no counts", () => {
    expect(correctionFactor([], "cheese")).toBe(1);
  });

  it("is 1 + average % / 100", () => {
    expect(correctionFactor([entry(DAY, 10), entry(addDays(DAY, 1), 20)], "cheese")).toBeCloseTo(1.15);
  });

  it("is clamped between 1.0 and 1.5", () => {
    expect(correctionFactor([entry(DAY, -30)], "cheese")).toBe(1);
    expect(correctionFactor([entry(DAY, 90)], "cheese")).toBe(1.5);
  });

  it("uses only the last 14 counted days of that ingredient", () => {
    const old = Array.from({ length: 10 }, (_, i) => entry(addDays(DAY, i), 100));
    const recent = Array.from({ length: 14 }, (_, i) => entry(addDays(DAY, 20 + i), 10));
    const other = [entry(addDays(DAY, 40), 100, "paneer")];
    expect(correctionFactor([...old, ...recent, ...other, entry(addDays(DAY, 50), null)], "cheese")).toBeCloseTo(1.1);
  });

  it("covers the whole gap since the previous count", () => {
    const s: SaleRow[] = [0, 1, 2].map((i) => ({ date: addDays(DAY, i), menuItemId: "margherita", qty: 10, source: "manual" }));
    const { byDate } = dailyUsage(s, recipes);
    const counts: StockCount[] = [
      { date: DAY, ingredientId: "cheese", actualQty: 9_000, countedBy: "" },
      { date: addDays(DAY, 2), ingredientId: "cheese", actualQty: 6_500, countedBy: "" },
    ];
    const e = varianceForCount({ ingredient: cheese, count: counts[1], counts, purchases: [], usageByDate: byDate });
    // Expected: 9,000 − 2 days × 1,000 g = 7,000. Actual 6,500 → 500 g over 2,000 g = 25 %.
    expect(e).toMatchObject({ expected: 7_000, variance: 500, variancePct: 25 });
  });
});

describe("average usage, status and days left", () => {
  it("averages over the 14 days ending at the last sales day, including quiet days", () => {
    const s: SaleRow[] = Array.from({ length: 20 }, (_, i) => ({ date: addDays(DAY, i), menuItemId: "margherita", qty: i < 6 ? 50 : 10, source: "manual" as const }));
    s.splice(15, 1); // one day with no sales counts as 0
    const { byDate } = dailyUsage(s, recipes);
    const avg = avgDailyUsage({ ingredientId: "cheese", usageByDate: byDate, firstSalesDate: DAY, lastSalesDate: addDays(DAY, 19) });
    expect(avg).toBeCloseTo((13 * 1_000) / 14);
  });

  it("falls back to the days available", () => {
    const s: SaleRow[] = [0, 1, 2].map((i) => ({ date: addDays(DAY, i), menuItemId: "margherita", qty: 10 * (i + 1), source: "manual" }));
    const { byDate } = dailyUsage(s, recipes);
    expect(avgDailyUsage({ ingredientId: "cheese", usageByDate: byDate, firstSalesDate: DAY, lastSalesDate: addDays(DAY, 2) })).toBe(2_000);
  });

  it("is 0 with no sales, and days left is then unknown", () => {
    expect(avgDailyUsage({ ingredientId: "cheese", usageByDate: new Map(), firstSalesDate: null, lastSalesDate: null })).toBe(0);
    expect(daysLeft(5_000, 0)).toBeNull();
  });

  it("classifies OK / LOW / CRITICAL / OUT", () => {
    expect(stockStatus(6_800, 4_700, 1_500)).toBe("OK");
    expect(stockStatus(4_700, 4_700, 1_500)).toBe("LOW");
    expect(stockStatus(1_500, 4_700, 1_500)).toBe("CRITICAL");
    expect(stockStatus(0, 4_700, 1_500)).toBe("OUT");
  });

  it("days left = expected stock / average daily usage", () => {
    expect(daysLeft(6_800, 3_200)).toBeCloseTo(2.125);
  });
});

describe("dashboard report", () => {
  const dishes: DishRef[] = [
    { id: "margherita", name: "Margherita", category: "Pizza", hidden: false },
    { id: "samosa", name: "Samosa", category: "Small plates", hidden: false },
  ];
  const paneer: Ingredient = { ...cheese, id: "paneer", name: "Paneer", openingStock: 50_000 };

  it("sorts problems first and lists dishes sold without a recipe", () => {
    const data: InventoryData = {
      ...emptyInventory(),
      ingredients: [paneer, cheese],
      recipes,
      sales: [...sales, { date: DAY, menuItemId: "samosa", qty: 5, source: "manual" }],
    };
    const r = buildInventoryReport(data, dishes, DAY);
    expect(r.rows.map((x) => [x.ingredient.id, x.status])).toEqual([
      ["cheese", "OK"],
      ["paneer", "OK"],
    ]);
    const lowCheese = { ...cheese, openingStock: 7_000 };
    const r2 = buildInventoryReport({ ...data, ingredients: [paneer, lowCheese] }, dishes, DAY);
    expect(r2.rows[0]).toMatchObject({ status: "LOW", reorderPoint: 4_700 });
    expect(r.noRecipe).toEqual([{ id: "samosa", name: "Samosa", qty: 5, onMenu: true }]);
    expect(r.counts).toEqual({ OUT: 0, CRITICAL: 0, LOW: 0, OK: 2 });
  });
});

describe("units and number input", () => {
  it("converts kg and L to base units", () => {
    expect(toBaseUnit(2.5, "kg", "g")).toEqual({ ok: true, value: 2_500 });
    expect(toBaseUnit(1.2, "L", "ml")).toEqual({ ok: true, value: 1_200 });
  });

  it("rejects a unit from the wrong family", () => {
    expect(toBaseUnit(1, "kg", "ml").ok).toBe(false);
    expect(toBaseUnit(1, "L", "pcs").ok).toBe(false);
  });

  it("parses typed numbers", () => {
    expect(parseAmount("1,250.5")).toBe(1_250.5);
    expect(parseAmount(" 3 ")).toBe(3);
    expect(parseAmount("")).toBeNaN();
    expect(parseAmount("12abc")).toBeNaN();
  });

  it("rounds the display to 1 decimal, keeping precision underneath", () => {
    expect(formatQty(6_800, "g")).toBe("6,800 g");
    expect(formatQty(12.345, "ml")).toBe("12.3 ml");
    expect(formatQty(-0.01, "pcs")).toBe("0 pcs");
  });
});

describe("validation", () => {
  const today = "2026-12-19";

  it("accepts a good ingredient, converting kg", () => {
    const res = parseIngredient(
      { name: " Paneer ", unit: "g", openingStock: "5", openingStockUnit: "kg", openingDate: today, safetyStock: "1500", supplierLeadTimeDays: "1", trackDaily: "on" },
      today,
      [],
    );
    expect(res).toEqual({
      ok: true,
      value: { name: "Paneer", unit: "g", openingStock: 5_000, openingDate: today, safetyStock: 1_500, supplierLeadTimeDays: 1, trackDaily: true },
    });
  });

  it("rejects duplicates, bad units, future dates and fractional lead times", () => {
    const res = parseIngredient(
      { name: "cheese", unit: "ml", openingStock: "2", openingStockUnit: "kg", openingDate: "2027-01-01", safetyStock: "-1", supplierLeadTimeDays: "1.5" },
      today,
      [cheese],
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(Object.keys(res.errors).sort()).toEqual(["name", "openingDate", "openingStock", "safetyStock", "supplierLeadTimeDays"]);
  });

  it("allows renaming an ingredient to its own name", () => {
    const res = parseIngredient({ ...cheese, openingStock: "10000", safetyStock: "1500", supplierLeadTimeDays: "1" }, today, [cheese], "cheese");
    expect(res.ok).toBe(true);
  });

  it("validates recipe lines", () => {
    expect(parseRecipe([{ ingredientId: "cheese", qty: "0.1", unit: "kg" }], [cheese])).toEqual({
      ok: true,
      value: [{ ingredientId: "cheese", qtyPerServing: 100 }],
    });
    const bad = parseRecipe(
      [
        { ingredientId: "cheese", qty: "100", unit: "g" },
        { ingredientId: "cheese", qty: "5", unit: "g" },
        { ingredientId: "nope", qty: "1" },
        { ingredientId: "cheese", qty: "0" },
      ],
      [cheese],
    );
    expect(bad.ok).toBe(false);
  });

  it("validates a day of sales, ignoring dishes no longer on the menu", () => {
    const dishes: DishRef[] = [{ id: "margherita", name: "Margherita", category: "", hidden: false }];
    expect(parseSalesDay({ date: today, items: { margherita: "12", gone: "4", x: "" } }, today, dishes)).toEqual({
      ok: true,
      value: { date: today, items: [{ menuItemId: "margherita", qty: 12 }] },
    });
    expect(parseSalesDay({ date: today, items: { margherita: "1.5" } }, today, dishes).ok).toBe(false);
    expect(parseSalesDay({ date: "2026-02-30", items: {} }, today, dishes).ok).toBe(false);
  });

  it("validates a purchase, with optional cost", () => {
    expect(parsePurchase({ date: today, ingredientId: "cheese", qty: "2", unit: "kg", cost: "", supplier: "  Shree  Dairy " }, today, [cheese])).toEqual({
      ok: true,
      value: { date: today, ingredientId: "cheese", qty: 2_000, cost: null, supplier: "Shree Dairy" },
    });
    expect(parsePurchase({ date: today, ingredientId: "cheese", qty: "2", unit: "L" }, today, [cheese]).ok).toBe(false);
  });
});

describe("dates", () => {
  it("uses the IST calendar day", () => {
    // 20:00 UTC on 18 Dec is already 19 Dec in India (UTC+5:30).
    expect(todayIST(new Date("2026-12-18T20:00:00Z"))).toBe("2026-12-19");
    expect(isValidDate("2026-02-29")).toBe(false);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("sample data", () => {
  const today = "2026-12-19";
  const data = sampleInventory(today, new Date("2026-12-19T06:00:00Z"));
  const menuIds = new Set(defaultMenu.flatMap((c) => c.items.map((i) => i.id)));
  const dishes: DishRef[] = defaultMenu.flatMap((c) => c.items.map((i) => ({ id: i.id, name: i.name, category: c.name, hidden: i.hidden })));

  it("is a realistic cafe: 20+ ingredients, recipes on real menu dishes, 8 weeks of sales", () => {
    expect(data.ingredients.length).toBeGreaterThanOrEqual(20);
    expect(Object.keys(data.recipes).length).toBeGreaterThanOrEqual(20);
    for (const id of Object.keys(data.recipes)) expect(menuIds.has(id)).toBe(true);
    for (const lines of Object.values(data.recipes))
      for (const l of lines) expect(data.ingredients.some((i) => i.id === l.ingredientId)).toBe(true);
    expect(new Set(data.sales.map((s) => s.date)).size).toBeGreaterThanOrEqual(50);
    // The last days are left out on purpose: they're in the sample billing export.
    expect(data.sales.every((s) => s.date < addDays(today, -2))).toBe(true);
    expect(data.purchases.every((p) => p.cost !== null && p.cost > 0 && p.supplier)).toBe(true);
    expect(data.ingredients.every((i) => i.openingStock >= 0)).toBe(true);
  });

  it("leaves the thali without a recipe and shows alerts on the dashboard", () => {
    expect(data.recipes["ember-thali"]).toBeUndefined();
    const r = buildInventoryReport(data, dishes, today);
    expect(r.noRecipe.map((d) => d.id)).toContain("ember-thali");
    expect(r.counts.OUT).toBeGreaterThanOrEqual(1);
    expect(r.counts.OUT + r.counts.CRITICAL + r.counts.LOW).toBeGreaterThanOrEqual(2);
  });

  it("has closing counts with a variance log and correction factors in range", () => {
    expect(data.counts.length).toBeGreaterThan(100);
    expect(data.varianceLog).toHaveLength(data.counts.length);
    for (const i of data.ingredients.filter((x) => x.trackDaily)) {
      const f = correctionFactor(data.varianceLog, i.id);
      expect(f).toBeGreaterThanOrEqual(1);
      expect(f).toBeLessThanOrEqual(1.5);
    }
    // Some real-world waste shows up.
    expect(data.ingredients.some((i) => correctionFactor(data.varianceLog, i.id) > 1.02)).toBe(true);
  });

  it("is the same every time for the same day", () => {
    expect(sampleInventory(today, new Date(0)).sales).toEqual(data.sales);
  });
});
