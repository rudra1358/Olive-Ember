// Unit handling. Everything is stored in base units (g, ml, pcs). Forms may accept kg or L,
// which are converted here. A unit from the wrong family (kg for an ingredient counted in ml)
// is rejected instead of guessed.

import type { BaseUnit } from "./types";

export const INPUT_UNITS = ["g", "kg", "ml", "L", "pcs"] as const;
export type InputUnit = (typeof INPUT_UNITS)[number];

const FACTOR: Record<InputUnit, { base: BaseUnit; times: number }> = {
  g: { base: "g", times: 1 },
  kg: { base: "g", times: 1000 },
  ml: { base: "ml", times: 1 },
  L: { base: "ml", times: 1000 },
  pcs: { base: "pcs", times: 1 },
};

export const UNIT_LABELS: Record<BaseUnit, string> = { g: "grams (g)", ml: "millilitres (ml)", pcs: "pieces (pcs)" };

/** The input units a form should offer for an ingredient stored in `base`. */
export function inputUnitsFor(base: BaseUnit): InputUnit[] {
  return INPUT_UNITS.filter((u) => FACTOR[u].base === base);
}

export function isInputUnit(value: unknown): value is InputUnit {
  return typeof value === "string" && (INPUT_UNITS as readonly string[]).includes(value);
}

export type Converted = { ok: true; value: number } | { ok: false; error: string };

/** Convert `value` given in `unit` to the ingredient's base unit. */
export function toBaseUnit(value: number, unit: InputUnit, base: BaseUnit): Converted {
  const f = FACTOR[unit];
  if (!f) return { ok: false, error: `Unknown unit "${unit}".` };
  if (f.base !== base) {
    return { ok: false, error: `This ingredient is measured in ${base}, so ${unit} can't be used. Use ${inputUnitsFor(base).join(" or ")}.` };
  }
  return { ok: true, value: value * f.times };
}

/**
 * Parse a number typed by a person: allows "1,250", "1250.5" and surrounding spaces.
 * Returns NaN for anything else (including empty input).
 */
export function parseAmount(raw: unknown): number {
  if (typeof raw === "number") return raw;
  if (typeof raw !== "string") return NaN;
  const t = raw.replace(/,/g, "").trim();
  if (t === "" || !/^-?\d*\.?\d+$/.test(t)) return NaN;
  return Number(t);
}

/** Round for display only (1 decimal place). Stored values keep full precision. */
export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

const nf = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/** e.g. formatQty(6800, "g") → "6,800 g". */
export function formatQty(n: number, unit: BaseUnit): string {
  return `${nf.format(round1(n) === 0 ? 0 : round1(n))} ${unit}`;
}

export function formatNumber(n: number): string {
  return nf.format(round1(n) === 0 ? 0 : round1(n));
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export function formatINR(n: number): string {
  return inr.format(n);
}
