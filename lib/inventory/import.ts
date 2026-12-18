// Sales import from a billing system's export: pure functions, no React, no storage.
// Used by the Import page in the browser and covered by unit tests.
//
//   file → rows (parseCsv, or xlsx.ts for Excel) → pick header row and columns
//   → parse each row (date, item name, quantity) → match item names to menu dishes
//   → total servings per day per dish → sent to the server, which validates again.

import { IGNORE_ITEM, type DishRef, type ItemAliases } from "./types";
import { parseAmount } from "./units";

// ── CSV ──────────────────────────────────────────────────────────────────

/** Guess the delimiter from the first line: comma, semicolon, tab or pipe. */
export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  let best = ",";
  let bestCount = 0;
  for (const d of [",", ";", "\t", "|"]) {
    let count = 0;
    let quoted = false;
    for (const ch of firstLine) {
      if (ch === '"') quoted = !quoted;
      else if (ch === d && !quoted) count++;
    }
    if (count > bestCount) [best, bestCount] = [d, count];
  }
  return best;
}

/**
 * RFC 4180 CSV: quoted fields, "" inside quotes, line breaks inside quotes, CRLF or LF.
 * Cells are trimmed; empty rows are dropped.
 */
export function parseCsv(input: string, delimiter = detectDelimiter(input)): string[][] {
  const text = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell.trim() === "") {
      quoted = true;
      cell = "";
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  rows.push(row);
  return rows.filter((r) => r.some((c) => c !== ""));
}

// ── Header row and column guessing ───────────────────────────────────────

export type ColumnMap = { date: number; item: number; qty: number };

const HEADER_PATTERNS: Record<keyof ColumnMap, RegExp[]> = {
  date: [/^(bill|invoice|order|sale|txn|transaction)?\s*date$/i, /date/i, /^day$/i],
  item: [/^item\s*name$/i, /^(item|dish|product|menu item)$/i, /item|dish|product|description/i],
  qty: [/^(qty|quantity|qnty)$/i, /qty|quantity|qnty/i, /^(sold|units|count|nos)$/i],
};

function guessColumn(headers: string[], key: keyof ColumnMap, taken: number[]): number {
  for (const re of HEADER_PATTERNS[key]) {
    const i = headers.findIndex((h, idx) => !taken.includes(idx) && re.test(h.trim()) && !/category|group|code|id$/i.test(h));
    if (i >= 0) return i;
  }
  return -1;
}

/** Guess the three columns from header names (-1 where nothing fits). */
export function guessColumns(headers: string[]): ColumnMap {
  const date = guessColumn(headers, "date", []);
  const item = guessColumn(headers, "item", [date]);
  const qty = guessColumn(headers, "qty", [date, item]);
  return { date, item, qty };
}

/**
 * Exports often start with a title and a date range before the real header row.
 * Pick the row (of the first 15) whose cells look most like date / item / quantity headers.
 */
export function guessHeaderRow(rows: string[][]): number {
  let best = 0;
  let bestScore = -1;
  rows.slice(0, 15).forEach((r, i) => {
    const g = guessColumns(r);
    const score = [g.date, g.item, g.qty].filter((x) => x >= 0).length;
    if (score > bestScore) [best, bestScore] = [i, score];
  });
  return best;
}

// ── Dates ────────────────────────────────────────────────────────────────

export const DATE_FORMATS = {
  "YYYY-MM-DD": "2026-12-19",
  "DD/MM/YYYY": "19/12/2026 or 19-12-2026",
  "MM/DD/YYYY": "12/19/2026",
  "DD-MMM-YYYY": "19-Dec-2026 or 19 Dec 2026",
} as const;
export type DateFormat = keyof typeof DATE_FORMATS;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function ymd(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1) return null; // e.g. 31/02
  return date.toISOString().slice(0, 10);
}

/** Read one date cell in the given format; a time after the date is ignored. null if it doesn't fit. */
export function parseDateCell(raw: string, format: DateFormat): string | null {
  const v = raw.trim();
  if (!v) return null;
  let m: RegExpMatchArray | null;
  switch (format) {
    case "YYYY-MM-DD":
      m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:$|[T\s])/);
      return m ? ymd(+m[1], +m[2], +m[3]) : null;
    case "DD/MM/YYYY":
      m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?:$|[T\s,])/);
      return m ? ymd(+m[3], +m[2], +m[1]) : null;
    case "MM/DD/YYYY":
      m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?:$|[T\s,])/);
      return m ? ymd(+m[3], +m[1], +m[2]) : null;
    case "DD-MMM-YYYY": {
      m = v.match(/^(\d{1,2})[-\s/]([A-Za-z]{3,9})[-\s/,]+(\d{2}|\d{4})(?:$|[T\s,])/);
      if (!m) return null;
      const month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
      return month < 0 ? null : ymd(+m[3], month + 1, +m[1]);
    }
  }
}

/** The first format that reads every one of the sample values (Indian DD/MM before US MM/DD). */
export function guessDateFormat(values: string[]): DateFormat {
  const sample = values.filter((v) => v.trim()).slice(0, 200);
  const order: DateFormat[] = ["YYYY-MM-DD", "DD/MM/YYYY", "DD-MMM-YYYY", "MM/DD/YYYY"];
  return order.find((f) => sample.length > 0 && sample.every((v) => parseDateCell(v, f))) ?? "DD/MM/YYYY";
}

// ── Item names ───────────────────────────────────────────────────────────

const NUMBER_WORDS: Record<string, string> = { "1": "one", "2": "two", "3": "three", "4": "four", "5": "five" };
/** Words that say nothing about WHICH dish it is: sizes, portions, filler words. */
const NOISE = new Set(["the", "a", "an", "and", "with", "of", "regular", "large", "small", "medium", "half", "full", "r", "l", "m", "s", "inch", "pc", "pcs", "nos"]);

/** Lower-case, unaccented, "&" → "and", punctuation and sizes like 10" or (L) removed. Used as the alias key. */
export function normalizeName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\d+\s*(?:"|''|inch|in\b|cm\b|ml\b|l\b|g\b|gm\b|kg\b)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function nameTokens(name: string): Set<string> {
  return new Set(
    normalizeName(name)
      .split(" ")
      .map((t) => NUMBER_WORDS[t] ?? t)
      .filter((t) => t && !NOISE.has(t)),
  );
}

/** Dice similarity of the two names' word sets: 1 = same words, 0 = nothing shared. */
export function nameSimilarity(a: string, b: string): number {
  const A = nameTokens(a);
  const B = nameTokens(b);
  if (!A.size || !B.size) return 0;
  let shared = 0;
  for (const t of A) if (B.has(t)) shared++;
  return (2 * shared) / (A.size + B.size);
}

export type MatchKind = "saved" | "exact" | "suggested" | "none";
export type ItemMatch = { menuItemId: string | null; kind: MatchKind };

export const SUGGEST_THRESHOLD = 0.5;

/**
 * Match one billing name to a dish: a remembered match first, then the same words as a menu
 * dish, then the closest dish as a suggestion the owner must confirm.
 */
export function matchItem(name: string, dishes: DishRef[], aliases: ItemAliases): ItemMatch {
  const key = normalizeName(name);
  const saved = aliases[key];
  if (saved === IGNORE_ITEM || (saved && dishes.some((d) => d.id === saved))) return { menuItemId: saved, kind: "saved" };

  let best: DishRef | null = null;
  let bestScore = 0;
  for (const d of dishes) {
    const score = nameSimilarity(name, d.name);
    if (score > bestScore) [best, bestScore] = [d, score];
  }
  if (best && bestScore === 1) return { menuItemId: best.id, kind: "exact" };
  if (best && bestScore >= SUGGEST_THRESHOLD) return { menuItemId: best.id, kind: "suggested" };
  return { menuItemId: null, kind: "none" };
}

// ── Reading the rows ─────────────────────────────────────────────────────

export type ParsedLine = { date: string; name: string; qty: number };
export type RowProblem = { row: number; reason: string };

/**
 * Read the data rows below the header using the chosen columns. Bad rows are reported
 * (with their row number in the file), not silently dropped.
 */
export function readSalesRows(
  rows: string[][],
  headerRow: number,
  cols: ColumnMap,
  format: DateFormat,
  today: string,
): { lines: ParsedLine[]; problems: RowProblem[] } {
  const lines: ParsedLine[] = [];
  const problems: RowProblem[] = [];
  rows.slice(headerRow + 1).forEach((r, i) => {
    const rowNo = headerRow + i + 2;
    const rawDate = r[cols.date] ?? "";
    const name = (r[cols.item] ?? "").trim();
    const rawQty = r[cols.qty] ?? "";
    if (!rawDate && !name && !rawQty) return;
    // Totals lines at the bottom of a report ("Grand Total", "Total") are not sales.
    if (/^(grand\s*)?total\b/i.test(name) || (!name && /total/i.test(r.join(" ")))) return;
    const date = parseDateCell(rawDate, format);
    if (!date) return problems.push({ row: rowNo, reason: `date "${rawDate}" doesn't match ${format}` });
    if (date > today) return problems.push({ row: rowNo, reason: `date ${date} is in the future` });
    if (!name) return problems.push({ row: rowNo, reason: "no item name" });
    const qty = parseAmount(rawQty);
    if (!Number.isFinite(qty) || !Number.isInteger(qty)) return problems.push({ row: rowNo, reason: `quantity "${rawQty}" isn't a whole number` });
    if (qty === 0) return;
    lines.push({ date, name, qty });
  });
  return { lines, problems };
}

/** Distinct billing names with their total quantity, biggest first. */
export function distinctNames(lines: ParsedLine[]): { name: string; qty: number }[] {
  const byKey = new Map<string, { name: string; qty: number }>();
  for (const l of lines) {
    const key = normalizeName(l.name);
    const e = byKey.get(key);
    if (e) e.qty += l.qty;
    else byKey.set(key, { name: l.name, qty: l.qty });
  }
  return [...byKey.values()].sort((a, b) => b.qty - a.qty);
}

export type ImportRow = { date: string; menuItemId: string; qty: number };

/**
 * Servings per day per dish. `resolve` maps a billing name to a dish id, IGNORE_ITEM or null
 * (unresolved). Returns rows plus anything left unresolved. Returns (negative lines) reduce
 * the total; a total of 0 or less is dropped.
 */
export function totalByDayAndDish(lines: ParsedLine[], resolve: (name: string) => string | null): { rows: ImportRow[]; unresolved: string[] } {
  const totals = new Map<string, number>();
  const unresolved = new Set<string>();
  for (const l of lines) {
    const id = resolve(l.name);
    if (id === null) {
      unresolved.add(l.name);
      continue;
    }
    if (id === IGNORE_ITEM) continue;
    const key = `${l.date}|${id}`;
    totals.set(key, (totals.get(key) ?? 0) + l.qty);
  }
  const rows: ImportRow[] = [];
  for (const [key, qty] of totals) {
    if (qty <= 0) continue;
    const [date, menuItemId] = key.split("|");
    rows.push({ date, menuItemId, qty });
  }
  rows.sort((a, b) => (a.date === b.date ? a.menuItemId.localeCompare(b.menuItemId) : a.date < b.date ? -1 : 1));
  return { rows, unresolved: [...unresolved] };
}

// ── Excel cell helpers (used by xlsx.ts; pure so they can be tested) ─────

/** "B" → 1, "AA" → 26 (0-based column index from a cell reference like "AA12"). */
export function columnIndex(ref: string): number {
  const letters = ref.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? "A";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Excel stores dates as days since 30 Dec 1899 (or 1 Jan 1904 in old Mac files). */
export function excelSerialToDate(serial: number, date1904 = false): string {
  const base = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  return new Date(base + Math.floor(serial) * 86_400_000).toISOString().slice(0, 10);
}

const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 30, 36, 45, 46, 47, 50, 57]);

/** Whether an Excel number format shows a date (so the cell's number is a date serial). */
export function isDateFormat(numFmtId: number, formatCode?: string): boolean {
  if (BUILTIN_DATE_FORMATS.has(numFmtId)) return true;
  if (!formatCode) return false;
  const code = formatCode.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
  return /[dmy]/i.test(code) && !/^[#0.,%\s]+$/.test(code);
}
