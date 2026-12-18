import type { Metadata } from "next";
import { Suspense } from "react";
import { IngredientsManager, type IngredientUse } from "@/components/admin/inventory/IngredientsManager";
import { renderInventoryPage } from "@/components/admin/inventory/InventoryPage";
import { PageTitle } from "@/components/admin/inventory/ui";

export const metadata: Metadata = { title: "Ingredients" };

export default function IngredientsPage() {
  return (
    <>
      <PageTitle title="Ingredients">
        The raw materials to keep track of. Quantities are kept in grams, millilitres or pieces; you can type kg or L and they&rsquo;re
        converted.
      </PageTitle>
      <Suspense fallback={<p className="text-muted">Loading ingredients…</p>}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  return renderInventoryPage(({ data, dishes, today }) => {
    const names = new Map(dishes.map((d) => [d.id, d.name]));
    const use: Record<string, IngredientUse> = {};
    for (const i of data.ingredients) {
      use[i.id] = {
        dishes: Object.entries(data.recipes)
          .filter(([, lines]) => lines.some((l) => l.ingredientId === i.id))
          .map(([id]) => names.get(id) ?? id),
        records: data.purchases.filter((p) => p.ingredientId === i.id).length + data.counts.filter((c) => c.ingredientId === i.id).length,
      };
    }
    const sorted = [...data.ingredients].sort((a, b) => a.name.localeCompare(b.name));
    return <IngredientsManager ingredients={sorted} use={use} today={today} />;
  });
}
