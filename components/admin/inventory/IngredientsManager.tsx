"use client";

import { useRef, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { deleteIngredient, saveIngredient } from "@/app/admin/inventory/actions";
import { formatDate } from "@/lib/inventory/dates";
import { BASE_UNITS, type BaseUnit, type Ingredient } from "@/lib/inventory/types";
import { UNIT_LABELS, formatQty, inputUnitsFor, type InputUnit } from "@/lib/inventory/units";
import { Card, FieldError, ResultMessage } from "./ui";
import { useInventoryAction } from "./useInventoryAction";

export type IngredientUse = { dishes: string[]; records: number };

type Form = {
  name: string;
  unit: BaseUnit;
  openingStock: string;
  openingStockUnit: InputUnit;
  openingDate: string;
  safetyStock: string;
  safetyStockUnit: InputUnit;
  supplierLeadTimeDays: string;
  trackDaily: boolean;
};

const blank = (today: string): Form => ({
  name: "",
  unit: "g",
  openingStock: "",
  openingStockUnit: "g",
  openingDate: today,
  safetyStock: "",
  safetyStockUnit: "g",
  supplierLeadTimeDays: "1",
  trackDaily: false,
});

const fromIngredient = (i: Ingredient): Form => ({
  name: i.name,
  unit: i.unit,
  openingStock: String(i.openingStock),
  openingStockUnit: i.unit,
  openingDate: i.openingDate,
  safetyStock: String(i.safetyStock),
  safetyStockUnit: i.unit,
  supplierLeadTimeDays: String(i.supplierLeadTimeDays),
  trackDaily: i.trackDaily,
});

export function IngredientsManager({ ingredients, use, today }: { ingredients: Ingredient[]; use: Record<string, IngredientUse>; today: string }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(() => blank(today));
  const save = useInventoryAction();
  const del = useInventoryAction();
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; name: string; dishes: string[]; purchases: number; counts: number } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const errors = !save.result?.ok ? (save.result?.errors ?? {}) : {};
  const editing = editingId ? ingredients.find((i) => i.id === editingId) : undefined;
  const unitLocked = !!editing && ((use[editing.id]?.dishes.length ?? 0) > 0 || (use[editing.id]?.records ?? 0) > 0);
  const trackedCount = ingredients.filter((i) => i.trackDaily).length;

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  function startEdit(i: Ingredient) {
    setEditingId(i.id);
    setForm(fromIngredient(i));
    save.setResult(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function reset() {
    setEditingId(null);
    setForm(blank(today));
  }

  function changeUnit(unit: BaseUnit) {
    setForm((f) => ({ ...f, unit, openingStockUnit: unit, safetyStockUnit: unit }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    save.run(() => saveIngredient(form, editingId), () => reset());
  }

  function remove(i: Ingredient, confirmed: boolean) {
    if (!confirmed && !confirm(`Delete ${i.name}?`)) return;
    del.run(
      async () => {
        const r = await deleteIngredient(i.id, confirmed);
        if (!r.ok && r.confirm) setConfirmDelete({ id: i.id, name: i.name, ...r.confirm });
        return r.ok || !r.confirm ? r : { ...r, error: "" };
      },
      () => {
        setConfirmDelete(null);
        if (editingId === i.id) reset();
      },
    );
  }

  const qtyField = (key: "openingStock" | "safetyStock", unitKey: "openingStockUnit" | "safetyStockUnit", label: string, hint: string) => (
    <div>
      <label htmlFor={`ing-${key}`} className="label">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={`ing-${key}`}
          inputMode="decimal"
          value={form[key]}
          onChange={(e) => set(key, e.target.value)}
          aria-invalid={!!errors[key]}
          aria-describedby={`ing-${key}-hint ing-${key}-err`}
          className="field"
          required
        />
        <select aria-label={`${label} unit`} value={form[unitKey]} onChange={(e) => set(unitKey, e.target.value as InputUnit)} className="field w-24 shrink-0">
          {inputUnitsFor(form.unit).map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </div>
      <p id={`ing-${key}-hint`} className="mt-1.5 text-xs text-muted">
        {hint}
      </p>
      <FieldError id={`ing-${key}-err`} message={errors[key]} />
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      {/* ── Add / edit form ── */}
      <form ref={formRef} onSubmit={submit} noValidate className="scroll-mt-32 self-start">
        <Card className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl">{editing ? `Edit ${editing.name}` : "Add an ingredient"}</h2>
            {editing && (
              <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-sm text-muted hover:text-cream">
                <X className="h-4 w-4" aria-hidden /> Cancel
              </button>
            )}
          </div>

          <div>
            <label htmlFor="ing-name" className="label">
              Name
            </label>
            <input
              id="ing-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Mozzarella cheese"
              aria-invalid={!!errors.name}
              aria-describedby="ing-name-err"
              className="field"
              maxLength={60}
              required
            />
            <FieldError id="ing-name-err" message={errors.name} />
          </div>

          <div>
            <label htmlFor="ing-unit" className="label">
              Measured in
            </label>
            <select
              id="ing-unit"
              value={form.unit}
              onChange={(e) => changeUnit(e.target.value as BaseUnit)}
              disabled={unitLocked}
              aria-describedby="ing-unit-hint ing-unit-err"
              className="field disabled:opacity-60"
            >
              {BASE_UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u]}
                </option>
              ))}
            </select>
            <p id="ing-unit-hint" className="mt-1.5 text-xs text-muted">
              {unitLocked ? "Locked: recipes, deliveries or counts already use this unit." : "Weight in g, liquids in ml, countable items in pcs."}
            </p>
            <FieldError id="ing-unit-err" message={errors.unit} />
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {qtyField("openingStock", "openingStockUnit", "Opening stock", "What's on the shelf at the start of the opening date.")}
            <div>
              <label htmlFor="ing-openingDate" className="label">
                Opening date
              </label>
              <input
                id="ing-openingDate"
                type="date"
                max={today}
                value={form.openingDate}
                onChange={(e) => set("openingDate", e.target.value)}
                aria-invalid={!!errors.openingDate}
                aria-describedby="ing-openingDate-hint ing-openingDate-err"
                className="field"
                required
              />
              <p id="ing-openingDate-hint" className="mt-1.5 text-xs text-muted">
                Sales and deliveries from this day on are counted.
              </p>
              <FieldError id="ing-openingDate-err" message={errors.openingDate} />
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {qtyField("safetyStock", "safetyStockUnit", "Safety stock", "The minimum to keep as a buffer. Below it = Critical.")}
            <div>
              <label htmlFor="ing-lead" className="label">
                Supplier lead time (days)
              </label>
              <input
                id="ing-lead"
                inputMode="numeric"
                value={form.supplierLeadTimeDays}
                onChange={(e) => set("supplierLeadTimeDays", e.target.value)}
                aria-invalid={!!errors.supplierLeadTimeDays}
                aria-describedby="ing-lead-hint ing-lead-err"
                className="field"
                required
              />
              <p id="ing-lead-hint" className="mt-1.5 text-xs text-muted">
                Days from ordering to delivery. 0 = same day.
              </p>
              <FieldError id="ing-lead-err" message={errors.supplierLeadTimeDays} />
            </div>
          </div>

          <label className="flex cursor-pointer gap-3 border border-line p-3">
            <input type="checkbox" checked={form.trackDaily} onChange={(e) => set("trackDaily", e.target.checked)} className="mt-1 h-4 w-4 accent-ember" />
            <span>
              <span className="block text-sm font-semibold">Count it every evening</span>
              <span className="block text-xs text-muted">
                For expensive or fast-moving items. Keep the list to 10–15 so the count takes under 2 minutes ({trackedCount} chosen now).
              </span>
            </span>
          </label>

          <ResultMessage result={save.result} />

          <button type="submit" disabled={save.pending} className="btn btn-ember btn-sm w-full disabled:opacity-60">
            {save.pending ? "Saving…" : editing ? "Save changes" : (
              <>
                <Plus className="h-4 w-4" aria-hidden /> Add ingredient
              </>
            )}
          </button>
        </Card>
      </form>

      {/* ── List ── */}
      <section aria-labelledby="ing-list-h">
        <h2 id="ing-list-h" className="mb-3 font-display text-2xl">
          {ingredients.length} ingredient{ingredients.length === 1 ? "" : "s"}
        </h2>

        {confirmDelete && (
          <div role="alertdialog" aria-labelledby="del-h" className="mb-4 border border-chili/50 bg-chili/10 p-4 text-sm">
            <p id="del-h" className="font-semibold">
              {confirmDelete.name} is still in use.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-6 text-muted">
              {confirmDelete.dishes.length > 0 && <li>It will be removed from {confirmDelete.dishes.length} recipe(s): {confirmDelete.dishes.join(", ")}.</li>}
              {confirmDelete.purchases > 0 && <li>{confirmDelete.purchases} recorded deliver{confirmDelete.purchases === 1 ? "y" : "ies"} will be deleted.</li>}
              {confirmDelete.counts > 0 && <li>{confirmDelete.counts} stock count(s) will be deleted.</li>}
            </ul>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={del.pending}
                onClick={() => {
                  const i = ingredients.find((x) => x.id === confirmDelete.id);
                  if (i) remove(i, true);
                }}
                className="btn btn-sm border-chili/50 text-chili hover:bg-chili/10"
              >
                Delete anyway
              </button>
              <button type="button" onClick={() => setConfirmDelete(null)} className="btn btn-ghost btn-sm">
                Keep it
              </button>
            </div>
          </div>
        )}
        {del.result && (del.result.ok || del.result.error) && (
          <div className="mb-4">
            <ResultMessage result={del.result} />
          </div>
        )}

        {ingredients.length === 0 ? (
          <p className="border border-dashed border-line p-6 text-sm text-muted">No ingredients yet. Add the first one with the form.</p>
        ) : (
          <ul className="divide-y divide-line border border-line">
            {ingredients.map((i) => {
              const u = use[i.id];
              return (
                <li key={i.id} className={`flex flex-wrap items-start gap-3 p-4 ${editingId === i.id ? "bg-char" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {i.name} <span className="text-xs font-normal text-muted">({i.unit})</span>
                      {i.trackDaily && <span className="ml-2 rounded-sm border border-ember/50 px-1.5 py-0.5 text-[10px] tracking-[0.1em] text-ember uppercase">Daily count</span>}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Opening {formatQty(i.openingStock, i.unit)} on {formatDate(i.openingDate)} · Safety {formatQty(i.safetyStock, i.unit)} · Lead time{" "}
                      {i.supplierLeadTimeDays} day{i.supplierLeadTimeDays === 1 ? "" : "s"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{u?.dishes.length ? `Used in: ${u.dishes.join(", ")}` : "Not in any recipe yet."}</p>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => startEdit(i)} className="grid h-10 w-10 place-items-center text-muted hover:text-cream" aria-label={`Edit ${i.name}`}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={del.pending}
                      onClick={() => remove(i, false)}
                      className="grid h-10 w-10 place-items-center text-muted hover:text-chili"
                      aria-label={`Delete ${i.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
