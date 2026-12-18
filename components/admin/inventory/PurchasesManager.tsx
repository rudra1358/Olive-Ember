"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { addPurchase, deletePurchase } from "@/app/admin/inventory/actions";
import { formatDate } from "@/lib/inventory/dates";
import type { Ingredient, Purchase } from "@/lib/inventory/types";
import { formatINR, formatQty, inputUnitsFor, type InputUnit } from "@/lib/inventory/units";
import { Card, FieldError, ResultMessage } from "./ui";
import { useInventoryAction } from "./useInventoryAction";

type Form = { date: string; ingredientId: string; qty: string; unit: InputUnit | ""; cost: string; supplier: string };

export function PurchasesManager({
  ingredients,
  purchases,
  suppliers,
  today,
  historyDays,
}: {
  ingredients: Ingredient[];
  purchases: Purchase[];
  suppliers: string[];
  today: string;
  historyDays: number;
}) {
  const [form, setForm] = useState<Form>({ date: today, ingredientId: "", qty: "", unit: "", cost: "", supplier: "" });
  const [filter, setFilter] = useState("");
  const add = useInventoryAction();
  const del = useInventoryAction();
  const byId = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const ing = byId.get(form.ingredientId);
  const errors = add.result && !add.result.ok ? (add.result.errors ?? {}) : {};
  const shown = filter ? purchases.filter((p) => p.ingredientId === filter) : purchases;
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  if (ingredients.length === 0) {
    return (
      <Card className="max-w-xl">
        <p className="text-sm">
          Add ingredients first on the{" "}
          <Link href="/admin/inventory/ingredients" className="font-semibold text-ember hover:underline">
            Ingredients
          </Link>{" "}
          page.
        </p>
      </Card>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // Keep the date and supplier: deliveries often come in batches from one supplier.
    add.run(() => addPurchase(form), () => setForm((f) => ({ ...f, ingredientId: "", qty: "", unit: "", cost: "" })));
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <form onSubmit={submit} noValidate className="self-start">
        <Card className="space-y-5">
          <h2 className="font-display text-2xl">Record a delivery</h2>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div>
              <label htmlFor="pur-date" className="label">
                Date received
              </label>
              <input
                id="pur-date"
                type="date"
                max={today}
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
                aria-invalid={!!errors.date}
                aria-describedby="pur-date-err"
                className="field"
                required
              />
              <FieldError id="pur-date-err" message={errors.date} />
            </div>
            <div>
              <label htmlFor="pur-ing" className="label">
                Ingredient
              </label>
              <select
                id="pur-ing"
                value={form.ingredientId}
                onChange={(e) => {
                  const next = byId.get(e.target.value);
                  setForm((f) => ({ ...f, ingredientId: e.target.value, unit: next?.unit ?? "" }));
                }}
                aria-invalid={!!errors.ingredientId}
                aria-describedby="pur-ing-err"
                className="field"
                required
              >
                <option value="">Choose…</option>
                {ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
              <FieldError id="pur-ing-err" message={errors.ingredientId} />
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div>
              <label htmlFor="pur-qty" className="label">
                Quantity
              </label>
              <div className="flex gap-2">
                <input
                  id="pur-qty"
                  inputMode="decimal"
                  value={form.qty}
                  onChange={(e) => set("qty", e.target.value)}
                  aria-invalid={!!errors.qty}
                  aria-describedby="pur-qty-err"
                  className="field"
                  required
                />
                <select aria-label="Quantity unit" value={form.unit} disabled={!ing} onChange={(e) => set("unit", e.target.value as InputUnit)} className="field w-24 shrink-0">
                  {ing ? inputUnitsFor(ing.unit).map((u) => <option key={u}>{u}</option>) : <option value="">—</option>}
                </select>
              </div>
              <FieldError id="pur-qty-err" message={errors.qty} />
            </div>
            <div>
              <label htmlFor="pur-cost" className="label">
                Total cost ₹ (optional)
              </label>
              <input
                id="pur-cost"
                inputMode="decimal"
                value={form.cost}
                onChange={(e) => set("cost", e.target.value)}
                aria-invalid={!!errors.cost}
                aria-describedby="pur-cost-hint pur-cost-err"
                className="field"
              />
              <p id="pur-cost-hint" className="mt-1.5 text-xs text-muted">
                Used later to value stock losses.
              </p>
              <FieldError id="pur-cost-err" message={errors.cost} />
            </div>
          </div>

          <div>
            <label htmlFor="pur-supplier" className="label">
              Supplier (optional)
            </label>
            <input id="pur-supplier" list="pur-suppliers" value={form.supplier} onChange={(e) => set("supplier", e.target.value)} maxLength={80} className="field" />
            <datalist id="pur-suppliers">
              {suppliers.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <ResultMessage result={add.result} />

          <button type="submit" disabled={add.pending} className="btn btn-ember btn-sm w-full disabled:opacity-60">
            {add.pending ? (
              "Saving…"
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden /> Add delivery
              </>
            )}
          </button>
        </Card>
      </form>

      <section aria-labelledby="pur-list-h">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="pur-list-h" className="font-display text-2xl">
            Last {historyDays} days
          </h2>
          <select aria-label="Show deliveries of" value={filter} onChange={(e) => setFilter(e.target.value)} className="field w-auto">
            <option value="">All ingredients</option>
            {ingredients.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </div>
        {del.result && !del.result.ok && (
          <div className="mb-3">
            <ResultMessage result={del.result} />
          </div>
        )}
        {shown.length === 0 ? (
          <p className="border border-dashed border-line p-6 text-sm text-muted">No deliveries recorded.</p>
        ) : (
          <ul className="divide-y divide-line border border-line">
            {shown.map((p) => {
              const i = byId.get(p.ingredientId);
              return (
                <li key={p.id} className="flex items-start gap-3 p-4 text-sm">
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className="font-semibold">{i?.name ?? "Deleted ingredient"}</span>{" "}
                      <span className="tabular-nums">{i ? formatQty(p.qty, i.unit) : p.qty}</span>
                      {p.cost !== null && <span className="text-muted"> · {formatINR(p.cost)}</span>}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatDate(p.date)}
                      {p.supplier && ` · ${p.supplier}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={del.pending}
                    onClick={() => confirm(`Delete this ${i?.name ?? ""} delivery of ${formatDate(p.date)}?`) && del.run(() => deletePurchase(p.id))}
                    aria-label={`Delete ${i?.name ?? ""} delivery of ${formatDate(p.date)}`}
                    className="grid h-9 w-9 shrink-0 place-items-center text-muted hover:text-chili"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
