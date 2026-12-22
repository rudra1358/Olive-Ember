import { describe, expect, it } from "vitest";
import { defaultMenu } from "@/data/menu";
import {
  FORECAST_MIN_SALES_DAYS,
  buildForecastReport,
  forecastDishSales,
  ingredientNeed,
  salesDays,
  suggestedOrder,
} from "@/lib/inventory/calculations";
import { addDays, weekday } from "@/lib/inventory/dates";
import { sampleInventory } from "@/lib/inventory/seed";
import { emptyInventory, type DishRef, type Ingredient, type InventoryData, type Recipes, type SaleRow } from "@/lib/inventory/types";
import { formatAmount, roundUpForOrder } from "@/lib/inventory/units";

const recipes: Recipes = {
  margherita: [{ ingredientId: "cheese", qtyPerServing: 100 }],
  "cheese-sandwich": [{ ingredientId: "cheese", qtyPerServing: 30 }],
};
const dishes: DishRef[] = [
  { id: "margherita", name: "Margherita", category: "Pizza", hidden: false },
  { id: "cheese-sandwich", name: "Cheese Sandwich", category: "Snacks", hidden: false },
];

const sale = (date: string, menuItemId: string, qty: number): SaleRow => ({ date, menuItemId, qty, source: "csv" });

// 2026-12-05 is a Saturday.
const SAT = "2026-12-05";

describe("day-of-week moving average", () => {
  it("averages the last 4 same weekdays and counts a day the dish wasn't sold as 0", () => {
    const sales = [
      sale(addDays(SAT, -28), "margherita", 100), // 5th Saturday back: too old
      sale(addDays(SAT, -21), "margherita", 10),
      sale(addDays(SAT, -14), "margherita", 20),
      sale(addDays(SAT, -7), "margherita", 30),
      sale(SAT, "margherita", 40),
      sale(SAT, "cheese-sandwich", 8), // sold on only one of the 4 Saturdays
      sale(addDays(SAT, 1), "margherita", 999), // a Sunday: not used for Saturdays
    ];
    const next = addDays(SAT, 7);
    const f = forecastDishSales(sales, [next], addDays(SAT, 1)).get(next)!;
    expect(f.byDish.get("margherita")).toBe(25);
    expect(f.byDish.get("cheese-sandwich")).toBe(2);
    expect(f.basedOn).toEqual([SAT, addDays(SAT, -7), addDays(SAT, -14), addDays(SAT, -21)]);
  });

  it("skips weekdays with no sales at all and forecasts 0 for a weekday never open", () => {
    const sales = [
      sale(addDays(SAT, -21), "margherita", 10),
      sale(addDays(SAT, -14), "margherita", 20),
      // no sales at all on SAT − 7 (not entered): reach back instead
      sale(SAT, "margherita", 40),
      sale(addDays(SAT, -28), "margherita", 50),
    ];
    const next = addDays(SAT, 7);
    const monday = addDays(SAT, 2);
    const f = forecastDishSales(sales, [next, monday], SAT);
    expect(f.get(next)!.byDish.get("margherita")).toBe(30); // (40 + 20 + 10 + 50) / 4
    expect(f.get(monday)!.basedOn).toEqual([]);
    expect(f.get(monday)!.byDish.size).toBe(0);
  });

  it("ignores sales after the as-of day", () => {
    const sales = [sale(SAT, "margherita", 10), sale(addDays(SAT, 7), "margherita", 90)];
    expect(forecastDishSales(sales, [addDays(SAT, 14)], addDays(SAT, 6)).get(addDays(SAT, 14))!.byDish.get("margherita")).toBe(10);
    expect(salesDays(sales, addDays(SAT, 6))).toEqual([SAT]);
  });
});

describe("ingredient need and suggested order", () => {
  it("turns forecast servings into ingredient need through the recipes, with the correction factor", () => {
    const byDish = new Map([
      ["margherita", 20],
      ["cheese-sandwich", 40],
      ["no-recipe-dish", 5],
    ]);
    expect(ingredientNeed(byDish, recipes, new Map()).get("cheese")).toBe(3_200);
    expect(ingredientNeed(byDish, recipes, new Map([["cheese", 1.1875]])).get("cheese")).toBeCloseTo(3_800);
  });

  it("uses the brief's formula: max(0, need over lead time + safety stock − expected stock)", () => {
    // The cheese example: 3,200 g a day, 1-day lead time, 1,500 g safety stock.
    expect(suggestedOrder(3_200, 1_500, 6_800)).toBe(0);
    expect(suggestedOrder(3_200, 1_500, 4_000)).toBe(700);
    expect(suggestedOrder(3_200, 1_500, -500)).toBe(5_200);
  });

  it("suggests no order for a shortfall under 1% of need + safety stock", () => {
    // Seen with the sample data: milk 0.84 ml short of a 26.9 L target showed as "1 ml · ₹0".
    expect(suggestedOrder(16_873.2, 10_000, 26_872.4)).toBe(0);
    expect(suggestedOrder(3_200, 1_500, 4_700 - 47)).toBe(0); // exactly 1%
    expect(suggestedOrder(3_200, 1_500, 4_700 - 48)).toBeCloseTo(48); // just over
    expect(suggestedOrder(1_942.5, 1_000, 2_900)).toBeCloseTo(42.5); // olive oil, 1.4% short: still ordered
  });
});

const cheese: Ingredient = {
  id: "cheese",
  name: "Cheese",
  unit: "g",
  openingStock: 95_000,
  openingDate: "2026-11-01",
  safetyStock: 1_500,
  supplierLeadTimeDays: 1,
  trackDaily: true,
  createdAt: "",
};

/** `days` days of the cheese example's sales from 1 Nov, every day. */
function cheeseData(days: number): InventoryData {
  const data = emptyInventory();
  data.ingredients = [cheese];
  data.recipes = recipes;
  for (let i = 0; i < days; i++) {
    const d = addDays("2026-11-01", i);
    data.sales.push(sale(d, "margherita", 20), sale(d, "cheese-sandwich", 40));
  }
  data.purchases = [{ id: "p1", date: "2026-11-01", ingredientId: "cheese", qty: 0.0001, cost: null, supplier: "Sabarmati Dairy", createdAt: "" }];
  return data;
}

describe("forecast report", () => {
  it(`says "not enough data" below ${FORECAST_MIN_SALES_DAYS} days of sales`, () => {
    const r = buildForecastReport(cheeseData(27), dishes, "2026-11-28");
    expect(r).toEqual({ enabled: false, salesDays: 27, required: 28 });
  });

  it("forecasts the next 7 days and fills tonight's missing sales with the forecast", () => {
    // 28 days of sales, 1–28 Nov; today is 29 Nov and its sales aren't entered yet.
    const r = buildForecastReport(cheeseData(28), dishes, "2026-11-29");
    if (!r.enabled) throw new Error("expected the forecast to be on");
    expect(r.lastSalesDate).toBe("2026-11-28");
    expect(r.notEntered).toEqual(["2026-11-29"]);
    expect(r.horizon).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(r.dishes.map((d) => [d.id, d.perDay[0], d.total])).toEqual([
      ["cheese-sandwich", 40, 280],
      ["margherita", 20, 140],
    ]);

    const [row] = r.rows;
    expect(row.expectedStock).toBeCloseTo(95_000 - 28 * 3_200); // 5,400 g from the entered sales
    expect(row.notEnteredUse).toBeCloseTo(3_200);
    expect(row.stockTonight).toBeCloseTo(2_200);
    expect(row.perDay).toEqual(Array(7).fill(3_200));
    expect(row.totalNeed).toBe(22_400);
    expect(row.needOverLeadTime).toBe(3_200);
    expect(row.suggestedOrder).toBeCloseTo(3_200 + 1_500 - 2_200); // 2,500 g
    expect(row.runsOutOn).toBe("2026-11-30");
    expect(row.supplier).toBe("Sabarmati Dairy");
  });

  it("counts stock below zero as 0 when suggesting an order", () => {
    const data = cheeseData(28);
    data.ingredients = [{ ...cheese, openingStock: 80_000 }]; // 80,000 − 28 × 3,200 − 3,200 = −12,800
    const r = buildForecastReport(data, dishes, "2026-11-29");
    if (!r.enabled) throw new Error("expected the forecast to be on");
    expect(r.rows[0].stockTonight).toBeCloseTo(-12_800);
    expect(r.rows[0].suggestedOrder).toBeCloseTo(3_200 + 1_500);
    expect(r.rows[0].runsOutOn).toBe("2026-11-29");
  });

  it("applies the correction factor and covers longer lead times", () => {
    const data = cheeseData(28);
    data.ingredients = [{ ...cheese, openingStock: 200_000, supplierLeadTimeDays: 3 }];
    data.varianceLog = [{ date: "2026-11-10", ingredientId: "cheese", expected: 0, actual: 0, variance: 0, variancePct: 10 }];
    const r = buildForecastReport(data, dishes, "2026-11-28");
    if (!r.enabled) throw new Error("expected the forecast to be on");
    expect(r.notEntered).toEqual([]);
    expect(r.rows[0].perDay[0]).toBeCloseTo(3_520);
    expect(r.rows[0].needOverLeadTime).toBeCloseTo(3 * 3_520);
    expect(r.rows[0].suggestedOrder).toBe(0);
    expect(r.rows[0].runsOutOn).toBeNull();
  });
});

describe("order quantities", () => {
  it("rounds up to something a supplier can deliver and shows kg / L", () => {
    expect(roundUpForOrder(2_501, "g")).toBe(2_600);
    expect(roundUpForOrder(2_500, "g")).toBe(2_500);
    expect(roundUpForOrder(431, "ml")).toBe(440);
    expect(roundUpForOrder(12.2, "g")).toBe(13);
    expect(roundUpForOrder(3.2, "pcs")).toBe(4);
    expect(roundUpForOrder(0, "g")).toBe(0);
    expect(formatAmount(12_500, "g")).toBe("12.5 kg");
    expect(formatAmount(1_000, "ml")).toBe("1 L");
    expect(formatAmount(850, "g")).toBe("850 g");
    expect(formatAmount(24, "pcs")).toBe("24 pcs");
  });
});

describe("forecast on the sample data", () => {
  const today = "2026-12-19";
  const data = sampleInventory(today, new Date(0));
  const menu: DishRef[] = defaultMenu.flatMap((c) => c.items.map((i) => ({ id: i.id, name: i.name, category: c.name, hidden: i.hidden })));
  const r = buildForecastReport(data, menu, today);

  it("is on, and estimates the days left out of the sample", () => {
    if (!r.enabled) throw new Error("expected the forecast to be on");
    expect(r.notEntered).toEqual([addDays(today, -2), addDays(today, -1), today]);
    expect(r.dishes.length).toBeGreaterThan(25);
    expect(r.dishes.find((d) => d.id === "ember-thali")?.hasRecipe).toBe(false);
  });

  it("forecasts weekends busier than midweek, and suggests some orders", () => {
    if (!r.enabled) throw new Error("expected the forecast to be on");
    const total = (i: number) => r.dishes.reduce((s, d) => s + d.perDay[i], 0);
    const sat = r.horizon.findIndex((d) => weekday(d) === 6);
    const tue = r.horizon.findIndex((d) => weekday(d) === 2);
    expect(total(sat)).toBeGreaterThan(total(tue));
    expect(r.rows.some((x) => x.suggestedOrder > 0)).toBe(true);
    expect(r.rows.every((x) => x.suggestedOrder >= 0 && Number.isFinite(x.suggestedOrder))).toBe(true);
  });
});
