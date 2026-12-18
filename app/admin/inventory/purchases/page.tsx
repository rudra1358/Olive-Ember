import type { Metadata } from "next";
import { Suspense } from "react";
import { renderInventoryPage } from "@/components/admin/inventory/InventoryPage";
import { PurchasesManager } from "@/components/admin/inventory/PurchasesManager";
import { PageTitle } from "@/components/admin/inventory/ui";
import { addDays } from "@/lib/inventory/dates";

export const metadata: Metadata = { title: "Purchases" };

const PURCHASE_HISTORY_DAYS = 60;

export default function PurchasesPage() {
  return (
    <>
      <PageTitle title="Purchases">Record each supplier delivery as it arrives. It&rsquo;s added to the expected stock straight away.</PageTitle>
      <Suspense fallback={<p className="text-muted">Loading purchases…</p>}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  return renderInventoryPage(({ data, today }) => {
    const since = addDays(today, -(PURCHASE_HISTORY_DAYS - 1));
    const recent = data.purchases
      .filter((p) => p.date >= since)
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : a.date < b.date ? 1 : -1));
    const suppliers = [...new Set(data.purchases.map((p) => p.supplier).filter(Boolean))].sort();
    const ingredients = [...data.ingredients].sort((a, b) => a.name.localeCompare(b.name));
    return <PurchasesManager ingredients={ingredients} purchases={recent} suppliers={suppliers} today={today} historyDays={PURCHASE_HISTORY_DAYS} />;
  });
}
