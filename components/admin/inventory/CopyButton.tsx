"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copies prepared text (an order list) to the clipboard, to paste into a message or email. */
export function CopyButton({ text, label = "Copy list" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <button type="button" onClick={copy} className="btn btn-ghost btn-sm" aria-live="polite">
      {state === "copied" ? <Check className="h-4 w-4 text-olive" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      {state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : label}
    </button>
  );
}
