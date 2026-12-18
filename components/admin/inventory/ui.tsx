// Small presentational pieces shared by the inventory pages. No hooks, so they work in both
// server and client components.

import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { StockStatus } from "@/lib/inventory/calculations";

const STATUS_STYLE: Record<StockStatus, string> = {
  OUT: "bg-chili text-ink border-chili",
  CRITICAL: "border-chili text-chili",
  LOW: "border-egg text-egg",
  OK: "border-olive/60 text-olive",
};

const STATUS_TEXT: Record<StockStatus, string> = { OUT: "Out", CRITICAL: "Critical", LOW: "Low", OK: "OK" };

export function StatusBadge({ status }: { status: StockStatus }) {
  return (
    <span className={`inline-flex min-w-[4.5rem] justify-center rounded-sm border px-2 py-0.5 text-[11px] font-bold tracking-[0.12em] uppercase ${STATUS_STYLE[status]}`}>
      {STATUS_TEXT[status]}
    </span>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
      {children && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{children}</p>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`border border-line bg-coal p-5 ${className}`}>{children}</div>;
}

/** The outcome of an action: a green line, or a red box with the field errors listed. */
export function ResultMessage({ result }: { result: { ok: boolean; message?: string; error?: string; errors?: Record<string, string> } | null }) {
  if (!result) return null;
  if (result.ok) {
    return result.message ? (
      <p role="status" className="flex items-center gap-2 text-sm text-olive">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> {result.message}
      </p>
    ) : null;
  }
  const list = Object.values(result.errors ?? {});
  return (
    <div role="alert" className="border border-chili/50 bg-chili/10 p-3 text-sm">
      <p className="flex items-center gap-2 font-semibold text-chili">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> {result.error}
      </p>
      {list.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-6 text-cream">
          {list.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-xs text-chili">
      {message}
    </p>
  );
}
