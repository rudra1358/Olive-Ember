"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { saveSalesDay } from "@/app/admin/inventory/actions";
import { addDays, formatDate } from "@/lib/inventory/dates";
import type { DishRef } from "@/lib/inventory/types";
import { ResultMessage } from "./ui";
import { useInventoryAction } from "./useInventoryAction";

export function SalesEntry({
  date,
  today,
  dishes,
  manual,
  other,
  withRecipe,
  recent,
}: {
  date: string;
  today: string;
  dishes: DishRef[];
  /** Servings typed in by hand for this date (editable here). */
  manual: Record<string, number>;
  /** Servings from imports/online orders for this date (shown, not editable here). */
  other: Record<string, number>;
  withRecipe: string[];
  recent: { date: string; total: number }[];
}) {
  const router = useRouter();
  const initial = useMemo(() => Object.fromEntries(Object.entries(manual).map(([k, v]) => [k, String(v)])), [manual]);
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [query, setQuery] = useState("");
  const [showHidden, setShowHidden] = useState(() => dishes.some((d) => d.hidden && manual[d.id]));
  const save = useInventoryAction();
  const recipeSet = useMemo(() => new Set(withRecipe), [withRecipe]);
  const errors = save.result && !save.result.ok ? (save.result.errors ?? {}) : {};

  const dirty = dishes.some((d) => (values[d.id] ?? "").trim().replace(/^0+$/, "") !== (initial[d.id] ?? ""));
  const total = Object.values(values).reduce((s, v) => s + (Number(v) > 0 ? Number(v) : 0), 0);
  const hasSaved = Object.keys(manual).length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function go(d: string) {
    if (d > today) return;
    if (dirty && !confirm("You have unsaved numbers for this day. Leave without saving?")) return;
    router.push(`/admin/inventory/sales?date=${d}`);
  }

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, DishRef[]>();
    for (const d of dishes) {
      if (d.hidden && !showHidden) continue;
      if (q && !d.name.toLowerCase().includes(q)) continue;
      if (!map.has(d.category)) map.set(d.category, []);
      map.get(d.category)!.push(d);
    }
    return [...map];
  }, [dishes, query, showHidden]);
  const hiddenCount = dishes.filter((d) => d.hidden).length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    save.run(() => saveSalesDay({ date, items: values }));
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <form onSubmit={submit} noValidate>
        {/* Date picker */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => go(addDays(date, -1))} className="btn btn-ghost btn-sm px-3" aria-label="Previous day">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <label htmlFor="sales-date" className="sr-only">
            Date
          </label>
          <input id="sales-date" type="date" value={date} max={today} onChange={(e) => e.target.value && go(e.target.value)} className="field w-auto" />
          <button type="button" onClick={() => go(addDays(date, 1))} disabled={date >= today} className="btn btn-ghost btn-sm px-3 disabled:opacity-30" aria-label="Next day">
            <ChevronRight className="h-4 w-4" />
          </button>
          <p className="ml-1 text-sm text-muted">
            {formatDate(date)}
            {date === today && " (today)"}
            {hasSaved ? " · already entered, editing" : " · nothing entered yet"}
          </p>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[12rem] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a dish" aria-label="Find a dish" className="field pl-9" />
          </div>
          {hiddenCount > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} className="h-4 w-4 accent-ember" />
              Show {hiddenCount} hidden dish{hiddenCount === 1 ? "" : "es"}
            </label>
          )}
        </div>

        <div className="border border-line">
          {groups.length === 0 && <p className="p-4 text-sm text-muted">No dishes match.</p>}
          {groups.map(([category, list]) => (
            <fieldset key={category}>
              <legend className="w-full bg-coal px-4 py-2 text-xs font-semibold tracking-[0.12em] text-muted uppercase">{category}</legend>
              <ul className="divide-y divide-line">
                {list.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-4 py-2">
                    <label htmlFor={`qty-${d.id}`} className="min-w-0 flex-1 text-sm">
                      <span className="block truncate">{d.name}</span>
                      <span className="block text-xs">
                        {!recipeSet.has(d.id) && <span className="text-egg">No recipe · not counted in stock</span>}
                        {other[d.id] ? <span className="text-muted">{recipeSet.has(d.id) ? "" : " · "}+{other[d.id]} imported</span> : null}
                      </span>
                      {errors[d.id] && <span className="block text-xs text-chili">{errors[d.id]}</span>}
                    </label>
                    <input
                      id={`qty-${d.id}`}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={values[d.id] ?? ""}
                      onChange={(e) => setValues((v) => ({ ...v, [d.id]: e.target.value }))}
                      onFocus={(e) => e.target.select()}
                      placeholder="0"
                      aria-invalid={!!errors[d.id]}
                      className="field w-20 text-right tabular-nums"
                    />
                  </li>
                ))}
              </ul>
            </fieldset>
          ))}
        </div>

        {/* Sticky save bar */}
        <div className="sticky bottom-0 z-20 mt-4 border border-line bg-ink/95 p-3 backdrop-blur">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">
              <span className="font-display text-2xl tabular-nums">{total}</span> <span className="text-muted">servings</span>
            </p>
            <button type="submit" disabled={save.pending || !dirty} className="btn btn-ember btn-sm ml-auto disabled:opacity-50">
              {save.pending ? "Saving…" : `Save ${formatDate(date)}`}
            </button>
          </div>
          {save.result && (
            <div className="mt-3">
              <ResultMessage result={save.result} />
            </div>
          )}
        </div>
      </form>

      <aside aria-labelledby="recent-h" className="self-start lg:sticky lg:top-36">
        <h2 id="recent-h" className="mb-2 text-xs font-semibold tracking-[0.12em] text-muted uppercase">
          Last 14 days
        </h2>
        <ul className="border border-line text-sm">
          {recent.map((r) => (
            <li key={r.date}>
              <Link
                href={`/admin/inventory/sales?date=${r.date}`}
                onClick={(e) => {
                  if (dirty && !confirm("You have unsaved numbers for this day. Leave without saving?")) e.preventDefault();
                }}
                aria-current={r.date === date ? "date" : undefined}
                className={`flex justify-between gap-2 border-l-2 px-3 py-2 hover:bg-char ${r.date === date ? "border-ember bg-char" : "border-transparent"}`}
              >
                <span>{formatDate(r.date).replace(/,? \d{4}$/, "")}</span>
                <span className={r.total ? "tabular-nums" : "text-egg"}>{r.total || "not entered"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
