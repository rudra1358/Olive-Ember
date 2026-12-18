"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Plus, Search, Trash2 } from "lucide-react";
import { saveRecipe } from "@/app/admin/inventory/actions";
import type { DishRef, Ingredient, Recipes } from "@/lib/inventory/types";
import { formatQty, inputUnitsFor, type InputUnit } from "@/lib/inventory/units";
import { Card, ResultMessage } from "./ui";
import { useInventoryAction } from "./useInventoryAction";

type Line = { key: string; ingredientId: string; qty: string; unit: InputUnit | "" };

let keySeq = 0;
const newKey = () => `l${++keySeq}`;

function linesFor(dishId: string | null, recipes: Recipes, ingredients: Ingredient[]): Line[] {
  if (!dishId) return [];
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  return (recipes[dishId] ?? []).map((l) => ({
    key: newKey(),
    ingredientId: l.ingredientId,
    qty: String(l.qtyPerServing),
    unit: byId.get(l.ingredientId)?.unit ?? "",
  }));
}

export function RecipesEditor({
  dishes,
  ingredients,
  recipes,
  orphans,
  initialDish,
}: {
  dishes: DishRef[];
  ingredients: Ingredient[];
  recipes: Recipes;
  orphans: string[];
  initialDish: string | null;
}) {
  const [dishId, setDishId] = useState<string | null>(initialDish);
  const [lines, setLines] = useState<Line[]>(() => linesFor(initialDish, recipes, ingredients));
  const [query, setQuery] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const save = useInventoryAction();
  const editorRef = useRef<HTMLDivElement>(null);

  const byId = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const sortedIngredients = useMemo(() => [...ingredients].sort((a, b) => a.name.localeCompare(b.name)), [ingredients]);
  const missingCount = dishes.filter((d) => !recipes[d.id]?.length).length;
  const dish = dishes.find((d) => d.id === dishId);
  const errors = save.result && !save.result.ok ? (save.result.errors ?? {}) : {};

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, DishRef[]>();
    for (const d of dishes) {
      if (onlyMissing && recipes[d.id]?.length) continue;
      if (q && !d.name.toLowerCase().includes(q)) continue;
      if (!map.has(d.category)) map.set(d.category, []);
      map.get(d.category)!.push(d);
    }
    return [...map];
  }, [dishes, recipes, query, onlyMissing]);

  function pick(id: string) {
    if (id === dishId) return;
    if (dirty && !confirm("You have unsaved changes to this recipe. Switch dish anyway?")) return;
    setDishId(id);
    setLines(linesFor(id, recipes, ingredients));
    setDirty(false);
    save.setResult(null);
    window.history.replaceState(null, "", `?dish=${encodeURIComponent(id)}`);
    if (window.matchMedia("(max-width: 1023px)").matches) editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function edit(fn: (l: Line[]) => Line[]) {
    setLines(fn);
    setDirty(true);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!dishId) return;
    const payload = lines.map(({ ingredientId, qty, unit }) => ({ ingredientId, qty, unit }));
    save.run(() => saveRecipe(dishId, payload), () => setDirty(false));
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      {/* ── Dish list ── */}
      <section aria-labelledby="dish-list-h">
        <h2 id="dish-list-h" className="sr-only">
          Dishes
        </h2>
        <p className={`mb-3 text-sm ${missingCount ? "text-egg" : "text-olive"}`}>
          {missingCount ? `${missingCount} of ${dishes.length} dishes have no recipe yet.` : "Every dish has a recipe."}
        </p>
        <div className="mb-3 flex flex-wrap gap-3">
          <div className="relative min-w-[12rem] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a dish" aria-label="Find a dish" className="field pl-9" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} className="h-4 w-4 accent-ember" />
            Only without a recipe
          </label>
        </div>
        <div className="max-h-[70vh] overflow-y-auto border border-line">
          {groups.length === 0 && <p className="p-4 text-sm text-muted">No dishes match.</p>}
          {groups.map(([category, list]) => (
            <div key={category}>
              <p className="sticky top-0 bg-coal px-4 py-2 text-xs font-semibold tracking-[0.12em] text-muted uppercase">{category}</p>
              <ul>
                {list.map((d) => {
                  const n = recipes[d.id]?.length ?? 0;
                  return (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() => pick(d.id)}
                        aria-current={d.id === dishId ? "true" : undefined}
                        className={`flex w-full items-center gap-3 border-l-2 px-4 py-2.5 text-left text-sm hover:bg-char ${d.id === dishId ? "border-ember bg-char" : "border-transparent"}`}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {d.name}
                          {d.hidden && <span className="ml-1 text-xs text-muted">(hidden)</span>}
                        </span>
                        {n ? (
                          <span className="flex shrink-0 items-center gap-1 text-xs text-olive">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> {n}
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-sm border border-egg/60 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.1em] text-egg uppercase">No recipe</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {orphans.length > 0 && (
          <div className="mt-4 border border-line p-4 text-sm">
            <p className="font-semibold">Recipes for dishes no longer on the menu</p>
            <p className="mt-1 text-xs text-muted">Kept so past sales still count. Remove them once you no longer need them.</p>
            <ul className="mt-2 space-y-1">
              {orphans.map((id) => (
                <li key={id} className="flex items-center justify-between gap-2">
                  <code className="text-xs text-muted">{id}</code>
                  <button
                    type="button"
                    disabled={save.pending}
                    onClick={() => confirm(`Remove the recipe for "${id}"?`) && save.run(() => saveRecipe(id, []))}
                    className="text-xs font-semibold text-chili hover:underline"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* ── Recipe editor ── */}
      <div ref={editorRef} className="scroll-mt-32 self-start">
        {!dish ? (
          <Card>
            <p className="text-sm text-muted">Pick a dish on the left to add or change its recipe.</p>
          </Card>
        ) : (
          <form onSubmit={submit} noValidate>
            <Card className="space-y-5">
              <div>
                <p className="text-xs tracking-[0.12em] text-muted uppercase">{dish.category}</p>
                <h2 className="font-display text-2xl">{dish.name}</h2>
                <p className="mt-1 text-sm text-muted">Amounts for one serving.</p>
              </div>

              {ingredients.length === 0 ? (
                <p className="text-sm">
                  Add ingredients first on the{" "}
                  <Link href="/admin/inventory/ingredients" className="font-semibold text-ember hover:underline">
                    Ingredients
                  </Link>{" "}
                  page.
                </p>
              ) : (
                <>
                  {lines.length === 0 && <p className="text-sm text-muted">No ingredients in this recipe yet.</p>}
                  <ul className="space-y-3">
                    {lines.map((line, idx) => {
                      const ing = byId.get(line.ingredientId);
                      const err = errors[`line${idx}`];
                      return (
                        <li key={line.key}>
                          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                            <select
                              aria-label={`Ingredient ${idx + 1}`}
                              value={line.ingredientId}
                              onChange={(e) => {
                                const next = byId.get(e.target.value);
                                edit((ls) => ls.map((l) => (l.key === line.key ? { ...l, ingredientId: e.target.value, unit: next?.unit ?? "" } : l)));
                              }}
                              aria-invalid={!!err}
                              className="field min-w-0 basis-full sm:basis-auto sm:flex-1"
                            >
                              <option value="">Choose…</option>
                              {sortedIngredients.map((i) => (
                                <option key={i.id} value={i.id}>
                                  {i.name}
                                </option>
                              ))}
                            </select>
                            <input
                              aria-label={`Amount of ${ing?.name ?? `ingredient ${idx + 1}`} per serving`}
                              inputMode="decimal"
                              value={line.qty}
                              onChange={(e) => edit((ls) => ls.map((l) => (l.key === line.key ? { ...l, qty: e.target.value } : l)))}
                              aria-invalid={!!err}
                              placeholder="0"
                              className="field w-28 flex-1 sm:flex-none"
                            />
                            <select
                              aria-label="Unit"
                              value={line.unit}
                              disabled={!ing}
                              onChange={(e) => edit((ls) => ls.map((l) => (l.key === line.key ? { ...l, unit: e.target.value as InputUnit } : l)))}
                              className="field w-20 shrink-0"
                            >
                              {ing ? inputUnitsFor(ing.unit).map((u) => <option key={u}>{u}</option>) : <option value="">—</option>}
                            </select>
                            <button
                              type="button"
                              onClick={() => edit((ls) => ls.filter((l) => l.key !== line.key))}
                              aria-label={`Remove ${ing?.name ?? `line ${idx + 1}`}`}
                              className="grid h-[46px] w-11 shrink-0 place-items-center text-muted hover:text-chili"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          {err && <p className="mt-1 text-xs text-chili">{err}</p>}
                        </li>
                      );
                    })}
                  </ul>
                  <button
                    type="button"
                    onClick={() => edit((ls) => [...ls, { key: newKey(), ingredientId: "", qty: "", unit: "" }])}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-ember hover:underline"
                  >
                    <Plus className="h-4 w-4" aria-hidden /> Add ingredient
                  </button>

                  {recipes[dish.id]?.length ? (
                    <p className="text-xs text-muted">
                      Saved: {recipes[dish.id].map((l) => `${byId.get(l.ingredientId)?.name ?? "?"} ${formatQty(l.qtyPerServing, byId.get(l.ingredientId)?.unit ?? "g")}`).join(" · ")}
                    </p>
                  ) : null}

                  <ResultMessage result={save.result} />

                  <div className="flex flex-wrap gap-3">
                    <button type="submit" disabled={save.pending || !dirty} className="btn btn-ember btn-sm disabled:opacity-50">
                      {save.pending ? "Saving…" : "Save recipe"}
                    </button>
                    {dirty && (
                      <button
                        type="button"
                        onClick={() => {
                          setLines(linesFor(dish.id, recipes, ingredients));
                          setDirty(false);
                        }}
                        className="btn btn-ghost btn-sm"
                      >
                        Discard changes
                      </button>
                    )}
                  </div>
                </>
              )}
            </Card>
          </form>
        )}
      </div>
    </div>
  );
}
