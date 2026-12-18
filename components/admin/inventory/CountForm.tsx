"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { saveCounts } from "@/app/admin/inventory/actions";
import { addDays, formatDate } from "@/lib/inventory/dates";
import type { BaseUnit, VarianceEntry } from "@/lib/inventory/types";
import { formatQty, round1 } from "@/lib/inventory/units";
import { Card, ResultMessage } from "./ui";
import { useInventoryAction } from "./useInventoryAction";

export type CountFormLine = {
  id: string;
  name: string;
  unit: BaseUnit;
  expected: number;
  correctionFactor: number;
  existing: number | null;
  countedBy: string;
  previousDate: string | null;
};

const COUNTED_BY_KEY = "oe-inventory-counted-by";

/** The expected stock as a countable amount, never below 0: whole pieces, whole g / ml from 100 up, 0.1 g / ml below (saffron). */
function prefill(l: CountFormLine): number {
  const v = Math.max(0, l.expected);
  return l.unit === "pcs" || v >= 100 ? Math.round(v) : round1(v);
}

/** What goes in a box to start with: the saved count, else the expected stock. */
function startValue(l: CountFormLine): string {
  return String(l.existing ?? prefill(l));
}

export function CountForm({
  date,
  today,
  lines,
  results,
  hasSales,
  lastSales,
}: {
  date: string;
  today: string;
  lines: CountFormLine[];
  results: VarianceEntry[];
  hasSales: boolean;
  lastSales: string | null;
}) {
  const router = useRouter();
  const initial = useMemo(() => Object.fromEntries(lines.map((l) => [l.id, startValue(l)])), [lines]);
  const [values, setValues] = useState<Record<string, string>>(initial);
  // Who counted: what was typed here, else the name saved with this day's counts, else the name
  // last used on this device (read after hydration, so server and browser render the same).
  const [typedName, setCountedBy] = useState<string | null>(null);
  const deviceName = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(COUNTED_BY_KEY) ?? "",
    () => "",
  );
  const countedBy = typedName ?? (lines.find((l) => l.countedBy)?.countedBy || deviceName);
  const save = useInventoryAction();
  const errors = save.result && !save.result.ok ? (save.result.errors ?? {}) : {};
  const alreadySaved = lines.some((l) => l.existing !== null);
  const dirty = lines.some((l) => (values[l.id] ?? "").trim() !== initial[l.id]);


  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function go(d: string) {
    if (d > today) return;
    if (dirty && !confirm("You have unsaved counts. Leave without saving?")) return;
    router.push(`/admin/inventory/count?date=${d}`);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const who = countedBy.trim();
    if (who) localStorage.setItem(COUNTED_BY_KEY, who);
    save.run(() => saveCounts({ date, countedBy: who, counts: Object.fromEntries(lines.map((l) => [l.id, (values[l.id] ?? "").trim()])) }));
  }

  const byId = new Map(lines.map((l) => [l.id, l]));
  const filled = lines.filter((l) => (values[l.id] ?? "").trim() !== "").length;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <nav className="flex items-center justify-between gap-2" aria-label="Choose the day">
        <button type="button" onClick={() => go(addDays(date, -1))} className="btn btn-ghost btn-sm" aria-label="Previous day">
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <p className="text-center">
          <span className="block font-display text-2xl">{date === today ? "Tonight" : formatDate(date)}</span>
          {date === today && <span className="text-xs text-muted">{formatDate(date)}</span>}
        </p>
        <button type="button" onClick={() => go(addDays(date, 1))} disabled={date >= today} className="btn btn-ghost btn-sm disabled:opacity-30" aria-label="Next day">
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </nav>

      {!hasSales && lines.length > 0 && (
        <p className="flex gap-3 border border-egg/50 bg-egg/10 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 text-egg" aria-hidden />
          <span>
            No sales are entered for this day yet{lastSales ? ` (latest: ${formatDate(lastSales)})` : ""}, so the expected amounts don&rsquo;t
            include today&rsquo;s usage. Count anyway, then{" "}
            <Link href="/admin/inventory/import" className="font-semibold text-ember hover:underline">
              import
            </Link>{" "}
            or{" "}
            <Link href={`/admin/inventory/sales?date=${date}`} className="font-semibold text-ember hover:underline">
              type in
            </Link>{" "}
            the sales: the variance is worked out again when they arrive.
          </span>
        </p>
      )}

      {lines.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">
            Nothing is set to be counted every evening. On{" "}
            <Link href="/admin/inventory/ingredients" className="text-ember hover:underline">
              Ingredients
            </Link>
            , tick &ldquo;Count it every evening&rdquo; for the costly or perishable items (cheese, meat, dairy, coffee).
          </p>
        </Card>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <ul className="divide-y divide-line border border-line bg-coal">
            {lines.map((l) => {
              const v = values[l.id] ?? "";
              const changed = v.trim() !== "" && Number(v) !== prefill(l);
              return (
                <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                  <label htmlFor={`c-${l.id}`} className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">{l.name}</span>
                    <span className="block text-xs text-muted">
                      Expected {formatQty(Math.max(0, l.expected), l.unit)}
                      {l.correctionFactor > 1.001 && ` (×${l.correctionFactor.toFixed(2)})`}
                      {l.expected < 0 && " · ran short"}
                    </span>
                  </label>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {changed && (
                      <button
                        type="button"
                        onClick={() => setValues((x) => ({ ...x, [l.id]: String(prefill(l)) }))}
                        className="p-1 text-muted hover:text-cream"
                        aria-label={`Put ${l.name} back to the expected amount`}
                        title="Back to expected"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden />
                      </button>
                    )}
                    <input
                      id={`c-${l.id}`}
                      inputMode="decimal"
                      autoComplete="off"
                      value={v}
                      onChange={(e) => setValues((x) => ({ ...x, [l.id]: e.target.value }))}
                      onFocus={(e) => e.target.select()}
                      className={`field w-24 py-2 text-right text-base tabular-nums sm:w-28 ${changed ? "border-ember" : ""} ${v.trim() === "" ? "opacity-60" : ""}`}
                      placeholder="skip"
                      aria-invalid={Boolean(errors[l.id])}
                      aria-describedby={errors[l.id] ? `e-${l.id}` : undefined}
                    />
                    <span className="w-8 text-sm text-muted">{l.unit}</span>
                  </div>
                  {errors[l.id] && (
                    <span id={`e-${l.id}`} className="sr-only">
                      {errors[l.id]}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="sticky bottom-0 -mx-4 space-y-3 border-t border-line bg-ink/95 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
            <ResultMessage result={save.result} />
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-0 flex-1">
                <label htmlFor="counted-by" className="label">
                  Counted by
                </label>
                <input id="counted-by" value={countedBy} onChange={(e) => setCountedBy(e.target.value)} maxLength={40} className="field py-2" placeholder="Your name" autoComplete="name" />
              </div>
              <button type="submit" disabled={save.pending || filled === 0} className="btn btn-ember disabled:opacity-50">
                {save.pending ? "Saving…" : alreadySaved ? `Update ${filled} count${filled === 1 ? "" : "s"}` : `Save ${filled} count${filled === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        </form>
      )}

      {results.length > 0 && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl">Variance for {formatDate(date)}</h2>
            <Link href="/admin/inventory/variance" className="text-sm font-semibold text-ember hover:underline">
              30-day report
            </Link>
          </div>
          <p className="text-xs text-muted">Expected without the correction factor, against what was counted. A positive number means less on the shelf than the sales explain.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="text-xs tracking-[0.08em] text-muted uppercase">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">Item</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Expected</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Counted</th>
                  <th scope="col" className="py-2 text-right font-semibold">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {results.map((e) => {
                  const unit = byId.get(e.ingredientId)?.unit ?? "g";
                  const high = (e.variancePct ?? 0) > 10;
                  return (
                    <tr key={e.ingredientId}>
                      <th scope="row" className="py-2 pr-3 font-normal">{byId.get(e.ingredientId)?.name ?? e.ingredientId}</th>
                      <td className="py-2 pr-3 text-right tabular-nums text-muted">{formatQty(e.expected, unit)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatQty(e.actual, unit)}</td>
                      <td className={`py-2 text-right tabular-nums ${high ? "font-semibold text-chili" : ""}`}>
                        {round1(e.variance) > 0 ? "+" : ""}
                        {formatQty(e.variance, unit)}
                        {e.variancePct !== null && <span className="block text-xs text-muted">{e.variancePct > 0 ? "+" : ""}{round1(e.variancePct)}%</span>}
                        {high && <span className="sr-only"> (high)</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
