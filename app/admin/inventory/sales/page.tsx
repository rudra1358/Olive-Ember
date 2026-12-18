import type { Metadata } from "next";
import { Suspense } from "react";
import { renderInventoryPage } from "@/components/admin/inventory/InventoryPage";
import { SalesEntry } from "@/components/admin/inventory/SalesEntry";
import { PageTitle } from "@/components/admin/inventory/ui";
import { addDays, isValidDate } from "@/lib/inventory/dates";

export const metadata: Metadata = { title: "Sales" };

type Search = Promise<{ date?: string | string[] }>;

export default function SalesPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <PageTitle title="Daily sales">
        How many servings of each dish were sold. Saving a day replaces what was typed in for that day before, so you can also use it to fix
        mistakes.
      </PageTitle>
      <Suspense fallback={<p className="text-muted">Loading sales…</p>}>
        <Body searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Search }) {
  const { date: raw } = await searchParams;
  return renderInventoryPage(({ data, dishes, today }) => {
    const date = typeof raw === "string" && isValidDate(raw) && raw <= today ? raw : today;

    const manual: Record<string, number> = {};
    const other: Record<string, number> = {};
    for (const s of data.sales) {
      if (s.date !== date) continue;
      const bucket = s.source === "manual" ? manual : other;
      bucket[s.menuItemId] = (bucket[s.menuItemId] ?? 0) + s.qty;
    }

    const totals = new Map<string, number>();
    for (const s of data.sales) totals.set(s.date, (totals.get(s.date) ?? 0) + s.qty);
    const recent = Array.from({ length: 14 }, (_, i) => addDays(today, -i)).map((d) => ({ date: d, total: totals.get(d) ?? 0 }));

    const withRecipe = dishes.filter((d) => (data.recipes[d.id]?.length ?? 0) > 0).map((d) => d.id);

    return <SalesEntry key={date} date={date} today={today} dishes={dishes} manual={manual} other={other} withRecipe={withRecipe} recent={recent} />;
  });
}
