import type { Metadata } from "next";
import { Suspense } from "react";
import { CountForm } from "@/components/admin/inventory/CountForm";
import { renderInventoryPage } from "@/components/admin/inventory/InventoryPage";
import { PageTitle } from "@/components/admin/inventory/ui";
import { countSheet } from "@/lib/inventory/calculations";
import { isValidDate } from "@/lib/inventory/dates";

export const metadata: Metadata = { title: "Daily count" };

type Search = Promise<{ date?: string | string[] }>;

export default function CountPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <PageTitle title="Closing count">
        At closing, weigh or count what&rsquo;s left of each item. Every box starts at what the system expects; change only the ones that
        differ. Clear a box to skip that item today.
      </PageTitle>
      <Suspense fallback={<p className="text-muted">Loading the count sheet…</p>}>
        <Body searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Search }) {
  const { date: raw } = await searchParams;
  return renderInventoryPage(({ data, today }) => {
    const date = typeof raw === "string" && isValidDate(raw) && raw <= today ? raw : today;
    const lines = countSheet(data, date).map((l) => ({
      id: l.ingredient.id,
      name: l.ingredient.name,
      unit: l.ingredient.unit,
      expected: l.expected,
      correctionFactor: l.correctionFactor,
      existing: l.existing?.actualQty ?? null,
      countedBy: l.existing?.countedBy ?? "",
      previousDate: l.previous?.date ?? null,
    }));
    const results = data.varianceLog.filter((e) => e.date === date);
    const hasSales = data.sales.some((s) => s.date === date);
    const lastSales = data.sales.reduce<string | null>((m, s) => (s.date <= date && (!m || s.date > m) ? s.date : m), null);
    return <CountForm key={date} date={date} today={today} lines={lines} results={results} hasSales={hasSales} lastSales={lastSales} />;
  });
}
