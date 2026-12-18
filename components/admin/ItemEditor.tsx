"use client";

import { useId } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Copy, EyeOff, Plus, Sparkles, Trash2, X } from "lucide-react";
import { DietMark } from "@/components/icons";
import { priceText } from "@/lib/format";
import { LIMITS } from "@/lib/site-content";
import { DIET_LABELS, DIETS, TAG_LABELS, TAGS, type Diet, type MenuItem } from "@/lib/types";
import { ImageField } from "./ImageField";

type PriceMode = "one" | "sizes" | "ask";
const modeOf = (item: MenuItem): PriceMode => (item.prices.length === 0 ? "ask" : item.prices.length === 1 ? "one" : "sizes");

export function ItemEditor({
  item,
  open,
  onToggle,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
  onMoveTo,
  sections,
  isFirst,
  isLast,
}: {
  item: MenuItem;
  open: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<MenuItem>) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMoveTo: (sectionId: string) => void;
  sections: { id: string; name: string; current: boolean }[];
  isFirst: boolean;
  isLast: boolean;
}) {
  const uid = useId();
  const mode = modeOf(item);

  const setMode = (m: PriceMode) => {
    if (m === mode) return;
    const first = item.prices[0]?.amount ?? 0;
    if (m === "ask") onChange({ prices: [] });
    if (m === "one") onChange({ prices: [{ label: "", amount: first }] });
    if (m === "sizes")
      onChange({
        prices: [
          { label: "Regular", amount: first },
          { label: "Large", amount: 0 },
        ],
      });
  };

  return (
    <li className={`border border-line ${open ? "bg-coal" : "bg-ink"} ${item.hidden ? "border-dashed" : ""}`}>
      {/* Summary row */}
      <div className="flex items-center gap-3 p-3">
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`${uid}-body`} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-sm bg-char">
            {item.image && (
              // eslint-disable-next-line @next/next/no-img-element -- tiny preview in the owner editor
              <img src={item.image.replace("w=1600", "w=120")} alt="" className="h-full w-full object-cover" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className={`flex items-center gap-2 font-semibold ${item.hidden || item.soldOut ? "text-muted" : "text-cream"}`}>
              {item.diet && <DietMark diet={item.diet} />}
              <span className="truncate">{item.name || <em className="text-chili">Unnamed item</em>}</span>
              {item.chefsPick && <Sparkles className="h-3.5 w-3.5 shrink-0 text-ember" aria-label="Chef's pick" />}
            </span>
            <span className="mt-0.5 block truncate text-xs text-muted">
              {priceText(item.prices)}
              {item.soldOut && " · Sold out"}
              {item.hidden && " · Hidden"}
            </span>
          </span>
          <ChevronDown className={`h-5 w-5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {/* Quick daily toggles */}
        <label className="hidden cursor-pointer items-center gap-2 text-xs text-muted sm:flex" title="Mark as sold out for today">
          <input type="checkbox" checked={item.soldOut} onChange={(e) => onChange({ soldOut: e.target.checked })} className="h-4 w-4 accent-[var(--color-chili)]" />
          Sold out
        </label>
      </div>

      {open && (
        <div id={`${uid}-body`} className="space-y-5 border-t border-line p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${uid}-name`} className="label">
                Name
              </label>
              <input
                id={`${uid}-name`}
                value={item.name}
                maxLength={LIMITS.name}
                onChange={(e) => onChange({ name: e.target.value })}
                aria-invalid={!item.name.trim()}
                className="field"
              />
            </div>
            <fieldset>
              <legend className="label">Food type</legend>
              <div className="flex flex-wrap gap-1.5">
                {[...DIETS, null].map((d) => (
                  <button
                    key={d ?? "none"}
                    type="button"
                    aria-pressed={item.diet === d}
                    onClick={() => onChange({ diet: d as Diet | null })}
                    className={`flex h-10 items-center gap-2 rounded-sm border px-3 text-xs font-semibold ${
                      item.diet === d ? "border-ember bg-ember/10 text-cream" : "border-line text-muted hover:text-cream"
                    }`}
                  >
                    {d && <DietMark diet={d} />}
                    {d ? DIET_LABELS[d].replace("Contains egg", "Egg").replace("Vegetarian", "Veg").replace("Non-vegetarian", "Non-veg") : "No mark"}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <div>
            <label htmlFor={`${uid}-desc`} className="label">
              Description <span className="font-normal tracking-normal normal-case">({item.description.length}/{LIMITS.description})</span>
            </label>
            <textarea
              id={`${uid}-desc`}
              rows={2}
              value={item.description}
              maxLength={LIMITS.description}
              onChange={(e) => onChange({ description: e.target.value })}
              className="field resize-y"
            />
          </div>

          <fieldset>
            <legend className="label">Price (₹)</legend>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {(
                [
                  ["one", "One price"],
                  ["sizes", "Sizes"],
                  ["ask", "Ask today's price"],
                ] as const
              ).map(([m, l]) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                  className={`h-9 rounded-sm border px-3 text-xs font-semibold ${mode === m ? "border-ember bg-ember/10 text-cream" : "border-line text-muted hover:text-cream"}`}
                >
                  {l}
                </button>
              ))}
            </div>
            {mode !== "ask" && (
              <ul className="space-y-2">
                {item.prices.map((p, pi) => (
                  <li key={pi} className="flex items-center gap-2">
                    {mode === "sizes" && (
                      <input
                        aria-label={`Size ${pi + 1} label`}
                        value={p.label}
                        maxLength={LIMITS.priceLabel}
                        placeholder='e.g. Regular, 12"'
                        onChange={(e) => onChange({ prices: item.prices.map((x, i) => (i === pi ? { ...x, label: e.target.value } : x)) })}
                        aria-invalid={!p.label.trim()}
                        className="field w-36"
                      />
                    )}
                    <div className="relative w-36">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">₹</span>
                      <input
                        aria-label={mode === "sizes" ? `Size ${pi + 1} price` : "Price"}
                        type="number"
                        inputMode="decimal"
                        min={1}
                        max={LIMITS.maxPrice}
                        step="any"
                        value={p.amount || ""}
                        onChange={(e) => onChange({ prices: item.prices.map((x, i) => (i === pi ? { ...x, amount: Number(e.target.value) } : x)) })}
                        aria-invalid={!(p.amount > 0)}
                        className="field pl-7"
                      />
                    </div>
                    {mode === "sizes" && item.prices.length > 2 && (
                      <button
                        type="button"
                        onClick={() => onChange({ prices: item.prices.filter((_, i) => i !== pi) })}
                        aria-label={`Remove size ${pi + 1}`}
                        className="grid h-10 w-10 place-items-center text-muted hover:text-chili"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {mode === "sizes" && item.prices.length < LIMITS.pricesPerItem && (
              <button
                type="button"
                onClick={() => onChange({ prices: [...item.prices, { label: "", amount: 0 }] })}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-ember hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add a size
              </button>
            )}
          </fieldset>

          <fieldset>
            <legend className="label">Labels</legend>
            <div className="flex flex-wrap gap-1.5">
              {TAGS.map((t) => {
                const on = item.tags.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange({ tags: on ? item.tags.filter((x) => x !== t) : [...item.tags, t] })}
                    className={`h-9 rounded-full border px-3.5 text-xs font-semibold ${on ? "border-ember bg-ember/10 text-cream" : "border-line text-muted hover:text-cream"}`}
                  >
                    {TAG_LABELS[t]}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <ImageField label="Photo" value={item.image} onChange={(image) => onChange({ image })} />

          <div className="grid gap-2 sm:grid-cols-3">
            {(
              [
                ["chefsPick", "Chef's pick", "Featured on the home page and at the top of the menu"],
                ["soldOut", "Sold out today", "Still listed, marked as sold out"],
                ["hidden", "Hide from menu", "Guests won't see it at all"],
              ] as const
            ).map(([key, label, hint]) => (
              <label key={key} className={`flex cursor-pointer gap-3 rounded-sm border p-3 ${item[key] ? "border-ember bg-ember/5" : "border-line"}`}>
                <input type="checkbox" checked={item[key]} onChange={(e) => onChange({ [key]: e.target.checked })} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-ember)]" />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {key === "hidden" && <EyeOff className="h-3.5 w-3.5" aria-hidden />}
                    {label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <button type="button" disabled={isFirst} onClick={() => onMove(-1)} className="btn btn-ghost btn-sm disabled:opacity-30" aria-label="Move item up">
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" disabled={isLast} onClick={() => onMove(1)} className="btn btn-ghost btn-sm disabled:opacity-30" aria-label="Move item down">
              <ArrowDown className="h-4 w-4" />
            </button>
            {sections.length > 1 && (
              <select
                aria-label="Move to another section"
                value=""
                onChange={(e) => e.target.value && onMoveTo(e.target.value)}
                className="field h-[42px] w-auto py-0 text-sm"
              >
                <option value="">Move to section…</option>
                {sections
                  .filter((s) => !s.current)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name || "Unnamed section"}
                    </option>
                  ))}
              </select>
            )}
            <button type="button" onClick={onDuplicate} className="btn btn-ghost btn-sm">
              <Copy className="h-4 w-4" aria-hidden /> Duplicate
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm(`Delete "${item.name || "this item"}"? You can undo with Discard (before saving) or Restore.`)) onDelete();
              }}
              className="btn btn-sm ml-auto border-chili/50 text-chili hover:bg-chili/10"
            >
              <Trash2 className="h-4 w-4" aria-hidden /> Delete
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
