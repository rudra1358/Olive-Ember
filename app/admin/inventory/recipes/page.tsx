import type { Metadata } from "next";
import { Suspense } from "react";
import { renderInventoryPage } from "@/components/admin/inventory/InventoryPage";
import { RecipesEditor } from "@/components/admin/inventory/RecipesEditor";
import { PageTitle } from "@/components/admin/inventory/ui";

export const metadata: Metadata = { title: "Recipes" };

export default function RecipesPage({ searchParams }: { searchParams: Promise<{ dish?: string | string[] }> }) {
  return (
    <>
      <PageTitle title="Recipes">
        For each dish on the menu, how much of each ingredient ONE serving uses. Dishes without a recipe are left out of the stock numbers.
      </PageTitle>
      <Suspense fallback={<p className="text-muted">Loading recipes…</p>}>
        <Body searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Promise<{ dish?: string | string[] }> }) {
  const { dish } = await searchParams;
  return renderInventoryPage(({ data, dishes }) => {
    const onMenu = new Set(dishes.map((d) => d.id));
    const orphans = Object.keys(data.recipes).filter((id) => !onMenu.has(id));
    const first = typeof dish === "string" && onMenu.has(dish) ? dish : null;
    return <RecipesEditor dishes={dishes} ingredients={data.ingredients} recipes={data.recipes} orphans={orphans} initialDish={first} />;
  });
}
