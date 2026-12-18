"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/admin/inventory/actions";

/**
 * Runs an inventory server action and keeps its result for display.
 * `run(() => saveX(...), onOk)` → pending while it runs, then `result` holds the outcome.
 */
export function useInventoryAction() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  function run(action: () => Promise<ActionResult>, onOk?: (r: Extract<ActionResult, { ok: true }>) => void) {
    startTransition(async () => {
      try {
        const r = await action();
        setResult(r);
        if (r.ok) onOk?.(r);
      } catch {
        setResult({ ok: false, error: "Couldn't reach the server. Check your connection and try again." });
      }
    });
  }

  return { pending, result, setResult, run };
}
