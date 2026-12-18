"use client";

import { useState } from "react";
import { clearInventory, loadSampleData } from "@/app/admin/inventory/actions";
import { ResultMessage } from "./ui";
import { useInventoryAction } from "./useInventoryAction";

/**
 * mode="sample": a "Load sample data" button (only offered when the inventory is empty).
 * mode="clear": a tucked-away "delete all inventory data" panel, for when the owner is done
 * testing and wants to start with real numbers. Typing DELETE is required.
 */
export function InventoryDataTools({ mode }: { mode: "sample" | "clear" }) {
  const { pending, result, run } = useInventoryAction();
  const [word, setWord] = useState("");

  if (mode === "sample") {
    return (
      <div className="space-y-3">
        <button type="button" disabled={pending} onClick={() => run(loadSampleData)} className="btn btn-ghost btn-sm disabled:opacity-50">
          {pending ? "Loading…" : "Load sample data"}
        </button>
        <ResultMessage result={result} />
      </div>
    );
  }

  return (
    <details className="mt-10 max-w-xl border border-line p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-muted">Start over: delete all inventory data</summary>
      <p className="mt-3 leading-relaxed text-muted">
        Removes every ingredient, recipe, sales entry, purchase, count and remembered import match. The menu and the public site are not touched. This can&rsquo;t be
        undone.
      </p>
      <label htmlFor="clear-word" className="label mt-4">
        Type DELETE to confirm
      </label>
      <div className="flex gap-2">
        <input id="clear-word" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" className="field max-w-[12rem]" />
        <button
          type="button"
          disabled={pending || word !== "DELETE"}
          onClick={() => run(() => clearInventory(word), () => setWord(""))}
          className="btn btn-sm border-chili/50 text-chili hover:bg-chili/10 disabled:opacity-40"
        >
          {pending ? "Deleting…" : "Delete all"}
        </button>
      </div>
      <div className="mt-3">
        <ResultMessage result={result} />
      </div>
    </details>
  );
}
