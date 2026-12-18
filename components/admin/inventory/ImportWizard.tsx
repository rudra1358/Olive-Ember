"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Download, FileUp, RotateCcw } from "lucide-react";
import { forgetAlias, importSales } from "@/app/admin/inventory/actions";
import { formatDate } from "@/lib/inventory/dates";
import {
  DATE_FORMATS,
  distinctNames,
  guessColumns,
  guessDateFormat,
  guessHeaderRow,
  matchItem,
  normalizeName,
  parseCsv,
  readSalesRows,
  totalByDayAndDish,
  type ColumnMap,
  type DateFormat,
  type MatchKind,
} from "@/lib/inventory/import";
import { IGNORE_ITEM, type DishRef, type ItemAliases, type SaleSource } from "@/lib/inventory/types";
import { readXlsx } from "@/lib/inventory/xlsx";
import { Card, ResultMessage } from "./ui";
import { useInventoryAction } from "./useInventoryAction";

export type DaySummary = { total: number; sources: SaleSource[] };

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const SOURCE_LABEL: Record<SaleSource, string> = { csv: "imported", manual: "typed in", online_order: "online orders" };
const KIND_LABEL: Record<MatchKind, string> = { saved: "Remembered", exact: "Same name", suggested: "Suggested: check", none: "Choose a dish" };

type Loaded = { fileName: string; rows: string[][] };

export function ImportWizard({
  dishes,
  aliases,
  days,
  today,
  withRecipe,
}: {
  dishes: DishRef[];
  aliases: ItemAliases;
  days: Record<string, DaySummary>;
  today: string;
  withRecipe: string[];
}) {
  const [file, setFile] = useState<Loaded | null>(null);
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const [headerRow, setHeaderRow] = useState(0);
  const [cols, setCols] = useState<ColumnMap>({ date: -1, item: -1, qty: -1 });
  const [dateFormat, setDateFormat] = useState<DateFormat>("DD/MM/YYYY");
  const [choices, setChoices] = useState<Record<string, string>>({}); // normalised name → dish id / IGNORE_ITEM
  const [remember, setRemember] = useState(true);
  const [dayChoice, setDayChoice] = useState<Record<string, "replace" | "skip">>({});
  const save = useInventoryAction();
  const forget = useInventoryAction();
  const recipeSet = useMemo(() => new Set(withRecipe), [withRecipe]);

  const categories = useMemo(() => {
    const map = new Map<string, DishRef[]>();
    for (const d of dishes) {
      if (!map.has(d.category)) map.set(d.category, []);
      map.get(d.category)!.push(d);
    }
    return [...map];
  }, [dishes]);
  const dishName = useMemo(() => new Map(dishes.map((d) => [d.id, d.name])), [dishes]);

  // ── Step 1: read the file ──
  async function onFile(f: File | undefined) {
    setFileError("");
    save.setResult(null);
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) return setFileError("That file is over 10 MB. Export a shorter period.");
    if (/\.xls$/i.test(f.name)) return setFileError("Old Excel files (.xls) can't be read. Open it in Excel and save as .xlsx or CSV.");
    setReading(true);
    try {
      const rows = /\.xlsx$/i.test(f.name) ? await readXlsx(f) : parseCsv(await f.text());
      if (rows.length < 2) throw new Error("The file has no data rows.");
      const h = guessHeaderRow(rows);
      const c = guessColumns(rows[h]);
      setFile({ fileName: f.name, rows });
      setHeaderRow(h);
      setCols(c);
      setDateFormat(c.date >= 0 ? guessDateFormat(rows.slice(h + 1).map((r) => r[c.date] ?? "")) : "DD/MM/YYYY");
      setChoices({});
      setDayChoice({});
    } catch (err) {
      setFile(null);
      setFileError((err as Error).message || "Couldn't read that file.");
    } finally {
      setReading(false);
    }
  }

  function changeHeaderRow(h: number) {
    if (!file) return;
    const c = guessColumns(file.rows[h] ?? []);
    setHeaderRow(h);
    setCols(c);
    if (c.date >= 0) setDateFormat(guessDateFormat(file.rows.slice(h + 1).map((r) => r[c.date] ?? "")));
  }

  function reset() {
    setFile(null);
    setFileError("");
    setChoices({});
    setDayChoice({});
    save.setResult(null);
  }

  // ── Step 2–4: everything below is worked out from the file and the choices ──
  const headers = file?.rows[headerRow] ?? [];
  const colsReady = cols.date >= 0 && cols.item >= 0 && cols.qty >= 0 && new Set([cols.date, cols.item, cols.qty]).size === 3;
  const width = Math.max(0, ...(file?.rows.slice(headerRow, headerRow + 20).map((r) => r.length) ?? [0]));

  const parsed = useMemo(
    () => (file && colsReady ? readSalesRows(file.rows, headerRow, cols, dateFormat, today) : null),
    [file, colsReady, headerRow, cols, dateFormat, today],
  );

  const names = useMemo(() => {
    if (!parsed) return [];
    return distinctNames(parsed.lines).map((n) => {
      const key = normalizeName(n.name);
      const match = matchItem(n.name, dishes, aliases);
      const chosen = choices[key];
      return { ...n, key, match, value: chosen ?? match.menuItemId ?? "" };
    });
  }, [parsed, dishes, aliases, choices]);

  const resolve = useMemo(() => {
    const byKey = new Map(names.map((n) => [n.key, n.value || null]));
    return (name: string) => byKey.get(normalizeName(name)) ?? null;
  }, [names]);

  const totals = useMemo(() => (parsed ? totalByDayAndDish(parsed.lines, resolve) : null), [parsed, resolve]);

  const fileDays = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of totals?.rows ?? []) map.set(r.date, (map.get(r.date) ?? 0) + r.qty);
    return [...map].sort(([a], [b]) => (a < b ? -1 : 1));
  }, [totals]);
  const conflicts = fileDays.filter(([d]) => days[d]);
  const undecidedDays = conflicts.filter(([d]) => !dayChoice[d]).length;
  const unresolved = names.filter((n) => !n.value).length;
  const suggested = names.filter((n) => n.match.kind === "suggested" && !choices[n.key]).length;
  const importing = (totals?.rows ?? []).filter((r) => !(days[r.date] && dayChoice[r.date] === "skip"));
  const servings = importing.reduce((s, r) => s + r.qty, 0);
  const noRecipeDishes = [...new Set(importing.map((r) => r.menuItemId))].filter((id) => !recipeSet.has(id));

  function setAllDays(choice: "replace" | "skip") {
    setDayChoice((c) => ({ ...c, ...Object.fromEntries(conflicts.map(([d]) => [d, choice])) }));
  }

  function submit() {
    if (!totals) return;
    const remembered: ItemAliases = {};
    if (remember) {
      for (const n of names) {
        // Same-name matches will match again by themselves; remember the rest.
        if (n.value && (choices[n.key] || n.match.kind === "suggested")) remembered[n.key] = n.value;
      }
    }
    const payload = {
      rows: totals.rows.map((r) => ({ d: r.date, i: r.menuItemId, q: r.qty })),
      replaceDates: conflicts.filter(([d]) => dayChoice[d] === "replace").map(([d]) => d),
      skipDates: conflicts.filter(([d]) => dayChoice[d] === "skip").map(([d]) => d),
      aliases: remembered,
    };
    save.run(async () => {
      const r = await importSales(payload);
      // Another device added sales for these days meanwhile: ask about them too.
      if (!r.ok && r.conflicts) setDayChoice((c) => Object.fromEntries(Object.entries(c).filter(([d]) => !r.conflicts!.includes(d))));
      return r;
    });
  }

  const colOptions = (label: string, key: keyof ColumnMap) => (
    <div>
      <label htmlFor={`col-${key}`} className="label">
        {label}
      </label>
      <select id={`col-${key}`} value={cols[key]} onChange={(e) => setCols((c) => ({ ...c, [key]: Number(e.target.value) }))} className="field" aria-invalid={cols[key] < 0}>
        <option value={-1}>Choose a column…</option>
        {Array.from({ length: width }, (_, i) => (
          <option key={i} value={i}>
            {columnLetter(i)}: {headers[i] || "(no heading)"}
          </option>
        ))}
      </select>
    </div>
  );

  // ── After a successful import ──
  if (save.result?.ok) {
    return (
      <Card className="max-w-2xl space-y-4">
        <ResultMessage result={save.result} />
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/inventory" className="btn btn-ember btn-sm">
            See the stock dashboard
          </Link>
          <button type="button" onClick={reset} className="btn btn-ghost btn-sm">
            <RotateCcw className="h-4 w-4" aria-hidden /> Import another file
          </button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. File */}
      <Card className="space-y-4">
        <h2 className="font-display text-2xl">1. Choose the export file</h2>
        <div className="flex flex-wrap items-center gap-3">
          <label className="btn btn-ember btn-sm cursor-pointer">
            <FileUp className="h-4 w-4" aria-hidden /> {reading ? "Reading…" : file ? "Choose a different file" : "Choose a file"}
            <input type="file" accept=".csv,.txt,.xlsx,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {file && (
            <p className="text-sm text-muted">
              {file.fileName} · {file.rows.length.toLocaleString("en-IN")} rows
            </p>
          )}
          <a href="/admin/inventory/import/sample-export" className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-ember hover:underline">
            <Download className="h-4 w-4" aria-hidden /> Sample billing export (CSV)
          </a>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          The file is read on this device; only the daily totals per dish are sent to the server. Any layout works as long as each row has a
          date, an item name and a quantity. Title lines, totals lines, add-ons and charges are fine: you can mark them &ldquo;not a dish&rdquo;.
        </p>
        {fileError && (
          <p role="alert" className="flex items-center gap-2 text-sm text-chili">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> {fileError}
          </p>
        )}
      </Card>

      {file && (
        <Card className="space-y-5">
          <h2 className="font-display text-2xl">2. Which columns are which</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="header-row" className="label">
                Heading row
              </label>
              <select id="header-row" value={headerRow} onChange={(e) => changeHeaderRow(Number(e.target.value))} className="field">
                {file.rows.slice(0, 15).map((r, i) => (
                  <option key={i} value={i}>
                    Row {i + 1}: {r.filter(Boolean).slice(0, 2).join(", ").slice(0, 30)}
                  </option>
                ))}
              </select>
            </div>
            {colOptions("Date", "date")}
            {colOptions("Item name", "item")}
            {colOptions("Quantity", "qty")}
            <div>
              <label htmlFor="date-format" className="label">
                Date format
              </label>
              <select id="date-format" value={dateFormat} onChange={(e) => setDateFormat(e.target.value as DateFormat)} className="field">
                {(Object.keys(DATE_FORMATS) as DateFormat[]).map((f) => (
                  <option key={f} value={f}>
                    {f} (e.g. {DATE_FORMATS[f]})
                  </option>
                ))}
              </select>
            </div>
          </div>
          {!colsReady && <p className="text-sm text-egg">Choose three different columns for date, item name and quantity.</p>}

          <div className="overflow-x-auto border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-coal text-muted">
                <tr>
                  {Array.from({ length: width }, (_, i) => (
                    <th key={i} scope="col" className={`px-3 py-2 font-semibold whitespace-nowrap ${[cols.date, cols.item, cols.qty].includes(i) ? "text-ember" : ""}`}>
                      {columnLetter(i)} · {headers[i] || "—"}
                      {i === cols.date ? " (date)" : i === cols.item ? " (item)" : i === cols.qty ? " (qty)" : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {file.rows.slice(headerRow + 1, headerRow + 6).map((r, ri) => (
                  <tr key={ri}>
                    {Array.from({ length: width }, (_, i) => (
                      <td key={i} className={`px-3 py-1.5 whitespace-nowrap ${[cols.date, cols.item, cols.qty].includes(i) ? "text-cream" : "text-muted"}`}>
                        {r[i] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {parsed && (
            <p className="text-sm text-muted">
              {parsed.lines.length.toLocaleString("en-IN")} sales lines read
              {parsed.problems.length > 0 && (
                <>
                  , <span className="text-egg">{parsed.problems.length} skipped</span>
                </>
              )}
              .
            </p>
          )}
          {parsed && parsed.problems.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-egg">Show skipped rows</summary>
              <ul className="mt-2 space-y-1 text-xs text-muted">
                {parsed.problems.slice(0, 20).map((p) => (
                  <li key={p.row}>
                    Row {p.row}: {p.reason}
                  </li>
                ))}
                {parsed.problems.length > 20 && <li>…and {parsed.problems.length - 20} more.</li>}
              </ul>
              <p className="mt-2 text-xs text-muted">If most rows are skipped, check the date format and the columns above.</p>
            </details>
          )}
        </Card>
      )}

      {parsed && names.length > 0 && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl">3. Match item names to dishes</h2>
            <p className={`text-sm ${unresolved ? "text-egg" : "text-olive"}`}>
              {unresolved ? `${unresolved} still to match` : "All matched"}
              {suggested > 0 && ` · ${suggested} suggestion${suggested === 1 ? "" : "s"} to check`}
            </p>
          </div>
          <div className="overflow-x-auto border border-line">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-coal text-xs tracking-[0.08em] text-muted uppercase">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">In the file</th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">Qty</th>
                  <th scope="col" className="px-4 py-2 font-semibold">Menu dish</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...names]
                  .sort((a, b) => rank(a) - rank(b) || b.qty - a.qty)
                  .map((n) => {
                    const kind: MatchKind = choices[n.key] ? "saved" : n.match.kind;
                    const tone = !n.value ? "text-chili" : kind === "suggested" ? "text-egg" : "text-muted";
                    return (
                      <tr key={n.key} className={!n.value ? "bg-chili/[0.05]" : kind === "suggested" ? "bg-egg/[0.05]" : ""}>
                        <th scope="row" className="px-4 py-2 font-normal">
                          {n.name}
                          <span className={`block text-xs ${tone}`}>{choices[n.key] ? "Your choice" : KIND_LABEL[n.match.kind]}</span>
                        </th>
                        <td className="px-4 py-2 text-right tabular-nums">{n.qty}</td>
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Menu dish for ${n.name}`}
                              value={n.value}
                              onChange={(e) => setChoices((c) => ({ ...c, [n.key]: e.target.value }))}
                              className="field py-2"
                              aria-invalid={!n.value}
                            >
                              <option value="">Choose…</option>
                              <option value={IGNORE_ITEM}>Not a dish: ignore (charges, add-ons…)</option>
                              {categories.map(([cat, list]) => (
                                <optgroup key={cat} label={cat}>
                                  {list.map((d) => (
                                    <option key={d.id} value={d.id}>
                                      {d.name}
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                            {n.match.kind === "saved" && !choices[n.key] && (
                              <button
                                type="button"
                                disabled={forget.pending}
                                onClick={() => forget.run(() => forgetAlias(n.key))}
                                className="shrink-0 text-xs text-muted hover:text-chili"
                                title="Forget this remembered match"
                              >
                                Forget
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-ember" />
            Remember these matches for the next import
          </label>
          {forget.result && !forget.result.ok && <ResultMessage result={forget.result} />}
        </Card>
      )}

      {conflicts.length > 0 && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl">4. Days that already have sales</h2>
            <div className="flex gap-2">
              <button type="button" onClick={() => setAllDays("replace")} className="btn btn-ghost btn-sm">
                Replace all
              </button>
              <button type="button" onClick={() => setAllDays("skip")} className="btn btn-ghost btn-sm">
                Skip all
              </button>
            </div>
          </div>
          <p className="text-sm text-muted">
            Importing the same day twice would count its sales twice. <strong className="text-cream">Replace</strong> deletes that day&rsquo;s
            sales (typed in or imported) and uses the file. <strong className="text-cream">Skip</strong> keeps what&rsquo;s there and ignores the
            file for that day.
          </p>
          <ul className="divide-y divide-line border border-line text-sm">
            {conflicts.map(([d, inFile]) => (
              <li key={d} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <span className="min-w-[9rem] font-semibold">{formatDate(d)}</span>
                <span className="text-muted">
                  saved: {days[d].total} ({days[d].sources.map((s) => SOURCE_LABEL[s]).join(", ")}) · in file: {inFile}
                </span>
                <span className="ml-auto flex gap-4" role="radiogroup" aria-label={`What to do with ${formatDate(d)}`}>
                  {(["replace", "skip"] as const).map((c) => (
                    <label key={c} className="flex items-center gap-1.5">
                      <input type="radio" name={`day-${d}`} checked={dayChoice[d] === c} onChange={() => setDayChoice((x) => ({ ...x, [d]: c }))} className="accent-ember" />
                      {c === "replace" ? "Replace" : "Skip"}
                    </label>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {totals && (
        <Card className="space-y-4">
          <h2 className="font-display text-2xl">{conflicts.length ? "5" : "4"}. Import</h2>
          {importing.length > 0 ? (
            <p className="text-sm">
              <span className="font-display text-2xl">{servings.toLocaleString("en-IN")}</span> servings over{" "}
              {new Set(importing.map((r) => r.date)).size} day(s), {formatDate(importing[0].date)} to {formatDate(importing[importing.length - 1].date)}.
            </p>
          ) : (
            <p className="text-sm text-muted">{fileDays.length ? "Nothing to import: every day in the file is skipped." : "Nothing to import yet."}</p>
          )}
          {noRecipeDishes.length > 0 && (
            <p className="text-xs text-egg">
              No recipe yet for {noRecipeDishes.map((id) => dishName.get(id)).join(", ")}. The sales are saved, but they won&rsquo;t reduce stock
              until a recipe is added.
            </p>
          )}
          <ResultMessage result={save.result} />
          <button
            type="button"
            onClick={submit}
            disabled={save.pending || unresolved > 0 || undecidedDays > 0 || importing.length === 0}
            className="btn btn-ember btn-sm disabled:opacity-50"
          >
            {save.pending ? "Importing…" : "Import sales"}
          </button>
          {(unresolved > 0 || undecidedDays > 0) && (
            <p className="text-xs text-muted">
              {unresolved > 0 && `Match the ${unresolved} remaining item name(s). `}
              {undecidedDays > 0 && `Choose Replace or Skip for ${undecidedDays} day(s).`}
            </p>
          )}
        </Card>
      )}
    </div>
  );
}

/** Unmatched first, then suggestions, then the rest. */
function rank(n: { value: string; match: { kind: MatchKind } }): number {
  return !n.value ? 0 : n.match.kind === "suggested" ? 1 : 2;
}

function columnLetter(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
