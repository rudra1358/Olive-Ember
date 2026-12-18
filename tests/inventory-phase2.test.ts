import { describe, expect, it } from "vitest";
import { defaultMenu } from "@/data/menu";
import { computeVarianceLog, countSheet, correctionFactor, unitCost, varianceReport } from "@/lib/inventory/calculations";
import { addDays } from "@/lib/inventory/dates";
import {
  columnIndex,
  detectDelimiter,
  distinctNames,
  excelSerialToDate,
  guessColumns,
  guessDateFormat,
  guessHeaderRow,
  isDateFormat,
  matchItem,
  normalizeName,
  parseCsv,
  parseDateCell,
  readSalesRows,
  totalByDayAndDish,
} from "@/lib/inventory/import";
import { sampleBillingExport, samplePendingSales } from "@/lib/inventory/seed";
import { IGNORE_ITEM, emptyInventory, type DishRef, type Ingredient, type InventoryData } from "@/lib/inventory/types";
import { parseCounts, parseImport } from "@/lib/inventory/validate";

const dishes: DishRef[] = defaultMenu.flatMap((c) => c.items.map((i) => ({ id: i.id, name: i.name, category: c.name, hidden: i.hidden })));

// ── CSV ──────────────────────────────────────────────────────────────────

describe("CSV reading", () => {
  it("handles quotes, doubled quotes, line breaks in quotes, CRLF and a BOM", () => {
    const text = '﻿Item,Qty\r\n"Margherita Pizza 10""",3\r\n"Note, with comma",1\n"two\nlines",2\n\n';
    expect(parseCsv(text)).toEqual([
      ["Item", "Qty"],
      ['Margherita Pizza 10"', "3"],
      ["Note, with comma", "1"],
      ["two\nlines", "2"],
    ]);
  });

  it("detects semicolon, tab and pipe delimiters", () => {
    expect(detectDelimiter("Date;Item;Qty\n")).toBe(";");
    expect(detectDelimiter("Date\tItem\tQty")).toBe("\t");
    expect(detectDelimiter("Date|Item|Qty")).toBe("|");
    expect(detectDelimiter('"a,b";c;d')).toBe(";");
    expect(parseCsv("a;b\n1;2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("header row and column guessing", () => {
  it("skips title lines and finds date, item and quantity", () => {
    const rows = [
      ["Olive & Ember"],
      ["Item wise sales report", "", ""],
      ["Invoice No", "Invoice Date", "Time", "Item Name", "Category", "Qty", "Rate", "Amount"],
      ["OE/1", "17/12/2026", "13:05", "Flat White (R)", "Coffee", "2", "180", "360"],
    ];
    const h = guessHeaderRow(rows);
    expect(h).toBe(2);
    expect(guessColumns(rows[h])).toEqual({ date: 1, item: 3, qty: 5 });
  });

  it("doesn't take Category or Item Code for the item column", () => {
    expect(guessColumns(["Date", "Item Code", "Category", "Product", "Quantity"])).toEqual({ date: 0, item: 3, qty: 4 });
    expect(guessColumns(["foo", "bar"])).toEqual({ date: -1, item: -1, qty: -1 });
  });
});

describe("dates in exports", () => {
  it("reads each supported format and ignores a time after the date", () => {
    expect(parseDateCell("2026-12-17", "YYYY-MM-DD")).toBe("2026-12-17");
    expect(parseDateCell("2026-12-17T21:30:00", "YYYY-MM-DD")).toBe("2026-12-17");
    expect(parseDateCell("17/12/2026", "DD/MM/YYYY")).toBe("2026-12-17");
    expect(parseDateCell("17-12-26 21:30", "DD/MM/YYYY")).toBe("2026-12-17");
    expect(parseDateCell("12/17/2026", "MM/DD/YYYY")).toBe("2026-12-17");
    expect(parseDateCell("17-Dec-2026", "DD-MMM-YYYY")).toBe("2026-12-17");
    expect(parseDateCell("17 December 2026", "DD-MMM-YYYY")).toBe("2026-12-17");
  });

  it("rejects impossible dates and the wrong format", () => {
    expect(parseDateCell("31/02/2026", "DD/MM/YYYY")).toBeNull();
    expect(parseDateCell("12/17/2026", "DD/MM/YYYY")).toBeNull();
    expect(parseDateCell("", "DD/MM/YYYY")).toBeNull();
    expect(parseDateCell("Grand Total", "DD/MM/YYYY")).toBeNull();
  });

  it("guesses Indian DD/MM before US MM/DD when both fit", () => {
    expect(guessDateFormat(["01/02/2026", "03/04/2026"])).toBe("DD/MM/YYYY");
    expect(guessDateFormat(["12/17/2026", "12/18/2026"])).toBe("MM/DD/YYYY");
    expect(guessDateFormat(["2026-12-17"])).toBe("YYYY-MM-DD");
    expect(guessDateFormat(["17-Dec-2026"])).toBe("DD-MMM-YYYY");
  });
});

describe("matching billing names to dishes", () => {
  it("normalises sizes, punctuation and &", () => {
    expect(normalizeName('Margherita Pizza 10"')).toBe("margherita pizza");
    expect(normalizeName("4 Cheese & Rosemary")).toBe("4 cheese and rosemary");
    expect(normalizeName("Café Latte (L)")).toBe("cafe latte l");
  });

  it("prefers a remembered match, then the same name, then a suggestion", () => {
    expect(matchItem("Flat White", dishes, {})).toEqual({ menuItemId: "flat-white", kind: "exact" });
    expect(matchItem("Flat White (L)", dishes, {})).toEqual({ menuItemId: "flat-white", kind: "exact" });
    expect(matchItem("Smoked Chicken Diavola 12\"", dishes, {}).menuItemId).toBe("chicken-diavola");
    expect(matchItem("Packing Charge", dishes, {})).toEqual({ menuItemId: null, kind: "none" });
    expect(matchItem("Packing Charge", dishes, { "packing charge": IGNORE_ITEM })).toEqual({ menuItemId: IGNORE_ITEM, kind: "saved" });
    // A remembered dish that has since left the menu is not used.
    expect(matchItem("Old Special", dishes, { "old special": "not-a-dish" }).kind).toBe("none");
  });
});

describe("reading rows and totalling by day and dish", () => {
  const rows = [
    ["Date", "Item", "Qty"],
    ["17/12/2026", "Flat White (R)", "2"],
    ["17/12/2026", "Flat White (L)", "1"],
    ["17/12/2026", "Packing Charge", "1"],
    ["18/12/2026", "Flat White (R)", "3"],
    ["18/12/2026", "Flat White (R)", "-1"],
    ["18/12/2026", "Margherita Pizza", "1.5"],
    ["bad", "Cafe Latte", "1"],
    ["25/12/2026", "Cafe Latte", "1"],
    ["", "Grand Total", "7"],
  ];

  it("reports bad rows with their row number and skips totals lines", () => {
    const { lines, problems } = readSalesRows(rows, 0, { date: 0, item: 1, qty: 2 }, "DD/MM/YYYY", "2026-12-19");
    expect(lines).toHaveLength(5);
    expect(problems.map((p) => p.row)).toEqual([7, 8, 9]);
    expect(problems[0].reason).toMatch(/whole number/);
    expect(problems[2].reason).toMatch(/future/);
  });

  it("adds up sizes, takes off returns and leaves out ignored lines", () => {
    const { lines } = readSalesRows(rows, 0, { date: 0, item: 1, qty: 2 }, "DD/MM/YYYY", "2026-12-19");
    expect(distinctNames(lines).map((n) => n.name)).toEqual(["Flat White (R)", "Flat White (L)", "Packing Charge"]);
    const resolve = (name: string) => (name.startsWith("Flat White") ? "flat-white" : name === "Packing Charge" ? IGNORE_ITEM : null);
    expect(totalByDayAndDish(lines, resolve)).toEqual({
      rows: [
        { date: "2026-12-17", menuItemId: "flat-white", qty: 3 },
        { date: "2026-12-18", menuItemId: "flat-white", qty: 2 },
      ],
      unresolved: [],
    });
    expect(totalByDayAndDish(lines, () => null).unresolved).toHaveLength(3);
  });
});

describe("Excel helpers", () => {
  it("turns cell references into column numbers", () => {
    expect(columnIndex("A1")).toBe(0);
    expect(columnIndex("F12")).toBe(5);
    expect(columnIndex("AA3")).toBe(26);
  });

  it("converts date serials (1900 and 1904 systems)", () => {
    expect(excelSerialToDate(46008)).toBe("2025-12-17");
    expect(excelSerialToDate(46008.75)).toBe("2025-12-17");
    expect(excelSerialToDate(0, true)).toBe("1904-01-01");
  });

  it("knows which number formats are dates", () => {
    expect(isDateFormat(14)).toBe(true);
    expect(isDateFormat(0)).toBe(false);
    expect(isDateFormat(164, "dd/mm/yyyy")).toBe(true);
    expect(isDateFormat(165, '"Rs" #,##0.00')).toBe(false);
    expect(isDateFormat(166, "[$-409]d-mmm-yy;@")).toBe(true);
  });
});

// ── The sample billing export, end to end ────────────────────────────────

describe("sample billing export → import", () => {
  const today = "2026-12-19";
  const { csv, from, to } = sampleBillingExport(today);

  it("goes through guessing, matching and totalling to exactly the simulated sales", () => {
    const rows = parseCsv(csv);
    const h = guessHeaderRow(rows);
    const cols = guessColumns(rows[h]);
    expect(cols.date).toBeGreaterThanOrEqual(0);
    const format = guessDateFormat(rows.slice(h + 1).map((r) => r[cols.date] ?? "").filter((v) => /\d/.test(v)));
    expect(format).toBe("DD/MM/YYYY");
    const { lines, problems } = readSalesRows(rows, h, cols, format, today);
    expect(problems).toEqual([]);

    // What the owner would do: accept every match and suggestion, mark the rest "not a dish".
    const resolve = (name: string) => matchItem(name, dishes, {}).menuItemId ?? IGNORE_ITEM;
    const ignored = distinctNames(lines).filter((n) => resolve(n.name) === IGNORE_ITEM).map((n) => n.name);
    expect(ignored.sort()).toEqual(["Delivery Charges", "Extra Cheese", "Mineral Water 500ml", "Packing Charge"]);

    const { rows: totals } = totalByDayAndDish(lines, resolve);
    const expected = new Map<string, number>();
    for (const s of samplePendingSales(today)) expected.set(`${s.date}|${s.menuItemId}`, (expected.get(`${s.date}|${s.menuItemId}`) ?? 0) + s.qty);
    expect(new Map(totals.map((r) => [`${r.date}|${r.menuItemId}`, r.qty]))).toEqual(expected);
    expect(new Set(totals.map((r) => r.date))).toEqual(new Set([from, to]));
  });

  it("passes the server-side validation", () => {
    const rows = parseCsv(csv);
    const h = guessHeaderRow(rows);
    const { lines } = readSalesRows(rows, h, guessColumns(rows[h]), "DD/MM/YYYY", today);
    const { rows: totals } = totalByDayAndDish(lines, (n) => matchItem(n, dishes, {}).menuItemId ?? IGNORE_ITEM);
    const parsed = parseImport(
      { rows: totals.map((r) => ({ d: r.date, i: r.menuItemId, q: r.qty })), replaceDates: [], skipDates: [], aliases: { "Packing Charge": IGNORE_ITEM } },
      today,
      dishes,
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.aliases).toEqual({ "packing charge": IGNORE_ITEM });
  });
});

// ── Server-side validation ───────────────────────────────────────────────

describe("import validation", () => {
  const ok = { rows: [{ d: "2026-12-18", i: "flat-white", q: 4 }], replaceDates: [], skipDates: [], aliases: {} };

  it("accepts a good import", () => {
    expect(parseImport(ok, "2026-12-19", dishes)).toEqual({
      ok: true,
      value: { rows: [{ date: "2026-12-18", menuItemId: "flat-white", qty: 4 }], replaceDates: [], skipDates: [], aliases: {} },
    });
  });

  it("rejects unknown dishes, future dates, bad quantities, duplicates and a day both replaced and skipped", () => {
    const bad = (patch: object) => parseImport({ ...ok, ...patch }, "2026-12-19", dishes).ok;
    expect(bad({ rows: [] })).toBe(false);
    expect(bad({ rows: [{ d: "2026-12-18", i: "nope", q: 1 }] })).toBe(false);
    expect(bad({ rows: [{ d: "2026-12-20", i: "flat-white", q: 1 }] })).toBe(false);
    expect(bad({ rows: [{ d: "2026-12-18", i: "flat-white", q: 1.5 }] })).toBe(false);
    expect(bad({ rows: [{ d: "2026-12-18", i: "flat-white", q: 0 }] })).toBe(false);
    expect(bad({ rows: [ok.rows[0], ok.rows[0]] })).toBe(false);
    expect(bad({ replaceDates: ["2026-12-18"], skipDates: ["2026-12-18"] })).toBe(false);
  });

  it("drops remembered matches that point nowhere", () => {
    const r = parseImport({ ...ok, aliases: { "Flat White (R)": "flat-white", Junk: "not-a-dish", Fee: IGNORE_ITEM } }, "2026-12-19", dishes);
    expect(r.ok && r.value.aliases).toEqual({ "flat white r": "flat-white", fee: IGNORE_ITEM });
  });
});

const mozz: Ingredient = {
  id: "mozz",
  name: "Mozzarella",
  unit: "g",
  openingStock: 10_000,
  openingDate: "2026-12-01",
  safetyStock: 1_500,
  supplierLeadTimeDays: 1,
  trackDaily: true,
  createdAt: "",
};

describe("closing count validation", () => {
  it("takes base-unit numbers, treats an empty box as 'not counted' and rejects bad values", () => {
    const r = parseCounts({ date: "2026-12-02", countedBy: " Ravi ", counts: { mozz: "6200", other: "1" } }, "2026-12-19", [mozz]);
    expect(r).toEqual({ ok: true, value: { date: "2026-12-02", countedBy: "Ravi", entries: [{ ingredientId: "mozz", actualQty: 6200 }] } });
    const empty = parseCounts({ date: "2026-12-02", counts: { mozz: "" } }, "2026-12-19", [mozz]);
    expect(empty.ok && empty.value.entries).toEqual([{ ingredientId: "mozz", actualQty: null }]);
    expect(parseCounts({ date: "2026-12-02", counts: { mozz: "-5" } }, "2026-12-19", [mozz]).ok).toBe(false);
    expect(parseCounts({ date: "2026-12-02", counts: { mozz: "abc" } }, "2026-12-19", [mozz]).ok).toBe(false);
    expect(parseCounts({ date: "2026-12-20", counts: { mozz: "1" } }, "2026-12-19", [mozz]).ok).toBe(false);
    expect(parseCounts({ date: "2026-11-30", counts: { mozz: "1" } }, "2026-12-19", [mozz]).ok).toBe(false);
  });
});

// ── Variance log, count sheet, cost and report ───────────────────────────

/** The cheese example spread over days: 3,200 g used a day, counts come in 600 g short. */
function cheeseData(): InventoryData {
  const data = emptyInventory();
  data.ingredients = [mozz];
  data.recipes = { margherita: [{ ingredientId: "mozz", qtyPerServing: 100 }], "cheese-sandwich": [{ ingredientId: "mozz", qtyPerServing: 30 }] };
  for (let i = 0; i < 3; i++) {
    const date = addDays("2026-12-01", i);
    data.sales.push({ date, menuItemId: "margherita", qty: 20, source: "csv" }, { date, menuItemId: "cheese-sandwich", qty: 40, source: "csv" });
  }
  data.purchases = [{ id: "p1", date: "2026-12-02", ingredientId: "mozz", qty: 5_000, cost: 2_250, supplier: "Sabarmati Dairy", createdAt: "" }];
  data.counts = [
    { date: "2026-12-01", ingredientId: "mozz", actualQty: 6_200, countedBy: "Ravi" }, // expected 6,800
    { date: "2026-12-02", ingredientId: "mozz", actualQty: 7_400, countedBy: "Meera" }, // 6,200 + 5,000 − 3,200 = 8,000
  ];
  data.varianceLog = computeVarianceLog(data);
  return data;
}

describe("variance log", () => {
  it("has one entry per count, each measured from the count before", () => {
    const log = cheeseData().varianceLog;
    expect(log.map((e) => [e.date, e.expected, e.actual, e.variance, e.variancePct])).toEqual([
      ["2026-12-01", 6_800, 6_200, 600, 18.75],
      ["2026-12-02", 8_000, 7_400, 600, 18.75],
    ]);
    expect(correctionFactor(log, "mozz")).toBeCloseTo(1.1875);
  });

  it("ignores counts from before the ingredient's opening date", () => {
    const data = cheeseData();
    data.counts.push({ date: "2026-11-20", ingredientId: "mozz", actualQty: 1, countedBy: "" });
    expect(computeVarianceLog(data)).toHaveLength(2);
  });
});

describe("count sheet", () => {
  it("pre-fills tonight's expected stock with the correction factor, ignoring tonight's own count", () => {
    const data = cheeseData();
    const [line] = countSheet(data, "2026-12-03");
    // From the 2 Dec count (7,400 g) − 3,200 g × 1.1875
    expect(line.expected).toBeCloseTo(7_400 - 3_800);
    expect(line.previous?.date).toBe("2026-12-02");
    expect(line.existing).toBeNull();

    const [again] = countSheet(data, "2026-12-02");
    expect(again.existing?.actualQty).toBe(7_400);
    expect(again.expected).toBeCloseTo(6_200 + 5_000 - 3_200 * 1.1875); // factor as of the day before
  });

  it("lists only items counted every evening (plus any counted that day)", () => {
    const data = cheeseData();
    data.ingredients.push({ ...mozz, id: "salt", name: "Salt", trackDaily: false });
    expect(countSheet(data, "2026-12-03").map((l) => l.ingredient.id)).toEqual(["mozz"]);
    data.counts.push({ date: "2026-12-03", ingredientId: "salt", actualQty: 500, countedBy: "" });
    expect(countSheet(data, "2026-12-03").map((l) => l.ingredient.id)).toEqual(["mozz", "salt"]);
  });
});

describe("cost and variance report", () => {
  it("prices stock from deliveries with a cost", () => {
    const data = cheeseData();
    expect(unitCost(data.purchases, "mozz", "2026-12-19")).toBeCloseTo(0.45);
    expect(unitCost(data.purchases, "mozz", "2026-12-01")).toBeNull();
  });

  it("totals variance, % of usage and ₹ loss over the window", () => {
    const report = varianceReport(cheeseData(), "2026-12-19", 30);
    const [row] = report.rows;
    expect(row.entries).toHaveLength(2);
    expect(row.totalVariance).toBe(1_200);
    expect(row.variancePct).toBeCloseTo(18.75);
    expect(row.estimatedLoss).toBeCloseTo(540);
    expect(report.totalLoss).toBeCloseTo(540);
    expect(report.costMissing).toEqual([]);
  });

  it("flags counted items with no cost and leaves old entries out", () => {
    const data = cheeseData();
    data.purchases = data.purchases.map((p) => ({ ...p, cost: null }));
    expect(varianceReport(data, "2026-12-19").costMissing).toEqual(["Mozzarella"]);
    expect(varianceReport(data, "2027-02-01").rows[0].entries).toEqual([]);
  });
});
