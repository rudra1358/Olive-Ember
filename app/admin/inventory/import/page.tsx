import type { Metadata } from "next";
import { Suspense } from "react";
import { ImportWizard, type DaySummary } from "@/components/admin/inventory/ImportWizard";
import { renderInventoryPage } from "@/components/admin/inventory/InventoryPage";
import { PageTitle } from "@/components/admin/inventory/ui";

export const metadata: Metadata = { title: "Import sales" };

export default function ImportPage() {
  return (
    <>
      <PageTitle title="Import sales">
        Upload the item-wise sales export from your billing system (CSV or Excel .xlsx). You choose which columns hold the date, item and
        quantity, then match item names to menu dishes. Matches are remembered for next time.
      </PageTitle>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  return renderInventoryPage(({ data, dishes, today }) => {
    const days: Record<string, DaySummary> = {};
    for (const s of data.sales) {
      const d = (days[s.date] ??= { total: 0, sources: [] });
      d.total += s.qty;
      if (!d.sources.includes(s.source)) d.sources.push(s.source);
    }
    const withRecipe = dishes.filter((d) => (data.recipes[d.id]?.length ?? 0) > 0).map((d) => d.id);
    return <ImportWizard dishes={dishes} aliases={data.aliases} days={days} today={today} withRecipe={withRecipe} />;
  });
}
