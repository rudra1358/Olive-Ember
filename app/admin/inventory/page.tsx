import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, ClipboardCheck, FileUp, Info, Truck } from "lucide-react";
import { InventoryDataTools } from "@/components/admin/inventory/InventoryDataTools";
import { renderInventoryPage } from "@/components/admin/inventory/InventoryPage";
import { Card, PageTitle, StatusBadge } from "@/components/admin/inventory/ui";
import { buildForecastReport, buildInventoryReport, type IngredientReport, type StockStatus } from "@/lib/inventory/calculations";
import { addDays, formatDate } from "@/lib/inventory/dates";
import { formatNumber, formatQty } from "@/lib/inventory/units";

// The layout's "%s · Inventory" template applies to child pages, not this one.
export const metadata: Metadata = { title: "Inventory" };

export default function InventoryDashboardPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading stock…</p>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  return renderInventoryPage(({ data, dishes, today }) => {
    if (data.ingredients.length === 0) {
      const anyData = Object.keys(data.recipes).length || data.sales.length || data.purchases.length;
      return (
        <>
          <PageTitle title="Stock dashboard">See which ingredients are running low, worked out from what you sell.</PageTitle>
          <Card className="max-w-2xl">
            <h2 className="font-display text-2xl">No ingredients yet</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Start by adding the raw materials you want to keep an eye on (milk, cheese, paneer…), then add a recipe for each dish and
              enter daily sales. Or load sample data to try it out first: 32 ingredients from local suppliers, recipes for the menu, 8 weeks of
              sales, deliveries and closing counts, and a billing export to practise importing.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/admin/inventory/ingredients" className="btn btn-ember btn-sm">
                Add an ingredient
              </Link>
              {!anyData && <InventoryDataTools mode="sample" />}
            </div>
          </Card>
          {anyData ? <InventoryDataTools mode="clear" /> : null}
        </>
      );
    }

    const report = buildInventoryReport(data, dishes, today);
    const alerts = report.rows.filter((r) => r.status !== "OK");
    const yesterday = addDays(today, -1);
    const salesBehind = !report.lastSalesDate || report.lastSalesDate < yesterday;
    const dishesWithRecipe = dishes.filter((d) => (data.recipes[d.id]?.length ?? 0) > 0).length;
    const toCount = data.ingredients.filter((i) => i.trackDaily).length;
    const countedToday = new Set(data.counts.filter((c) => c.date === today).map((c) => c.ingredientId)).size;
    const forecast = buildForecastReport(data, dishes, today);
    const toOrder = forecast.enabled ? forecast.rows.filter((r) => r.suggestedOrder > 0).length : 0;

    return (
      <>
        <PageTitle title="Stock dashboard">
          Expected stock at the end of {formatDate(today)}, worked out from sales × recipes, plus deliveries, since the opening stock or the
          last count.
        </PageTitle>

        <div className="mb-6 flex flex-wrap gap-3">
          {toCount > 0 && (
            <Link href="/admin/inventory/count" className={`btn btn-sm ${countedToday ? "btn-ghost" : "btn-ember"}`}>
              <ClipboardCheck className="h-4 w-4" aria-hidden />
              {countedToday ? `Tonight's count: ${countedToday} of ${toCount} done` : `Tonight's closing count (${toCount} items)`}
            </Link>
          )}
          <Link href="/admin/inventory/forecast" className={`btn btn-sm ${toOrder ? "btn-ember" : "btn-ghost"}`}>
            <Truck className="h-4 w-4" aria-hidden />
            {!forecast.enabled
              ? `Forecast: ${forecast.salesDays} of ${forecast.required} days of sales`
              : toOrder
                ? `Order today: ${toOrder} item${toOrder === 1 ? "" : "s"}`
                : "Forecast: nothing to order"}
          </Link>
          <Link href="/admin/inventory/import" className="btn btn-ghost btn-sm">
            <FileUp className="h-4 w-4" aria-hidden /> Import sales
          </Link>
        </div>

        {/* Status summary */}
        <ul className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(["OUT", "CRITICAL", "LOW", "OK"] as StockStatus[]).map((s) => (
            <li key={s} className="flex items-center justify-between border border-line bg-coal px-4 py-3">
              <StatusBadge status={s} />
              <span className="font-display text-3xl">{report.counts[s]}</span>
            </li>
          ))}
        </ul>

        {salesBehind && (
          <p className="mb-4 flex gap-3 border border-egg/50 bg-egg/10 p-4 text-sm">
            <Info className="h-5 w-5 shrink-0 text-egg" aria-hidden />
            <span>
              {report.lastSalesDate ? (
                <>Sales are entered up to {formatDate(report.lastSalesDate)}. </>
              ) : (
                <>No sales entered yet. </>
              )}
              Until the missing days are in, stock will look higher than it really is.{" "}
              <Link href="/admin/inventory/import" className="font-semibold text-ember hover:underline">
                Import
              </Link>{" "}
              or{" "}
              <Link href="/admin/inventory/sales" className="font-semibold text-ember hover:underline">
                type in
              </Link>{" "}
              the missing days.
            </span>
          </p>
        )}

        {alerts.length > 0 && (
          <section aria-labelledby="alerts-h" className="mb-6 border border-chili/40 bg-chili/5 p-5">
            <h2 id="alerts-h" className="flex items-center gap-2 font-display text-2xl">
              <AlertTriangle className="h-5 w-5 text-chili" aria-hidden /> Reorder alerts
            </h2>
            <ul className="mt-4 space-y-3">
              {alerts.map((r) => (
                <li key={r.ingredient.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                  <StatusBadge status={r.status} />
                  <span className="font-semibold">{r.ingredient.name}</span>
                  <span className="text-muted">{alertText(r)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {report.noRecipe.length > 0 && (
          <section aria-labelledby="norecipe-h" className="mb-6 border border-egg/40 bg-egg/5 p-5 text-sm">
            <h2 id="norecipe-h" className="flex items-center gap-2 font-semibold text-egg">
              <AlertTriangle className="h-4 w-4" aria-hidden /> Sold without a recipe (left out of the stock numbers)
            </h2>
            <p className="mt-2 text-muted">
              These dishes sold in the last 30 days, but no recipe says what they use, so their ingredients aren&rsquo;t being subtracted.
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {report.noRecipe.map((d) => (
                <li key={d.id}>
                  {d.onMenu ? (
                    <Link href={`/admin/inventory/recipes?dish=${encodeURIComponent(d.id)}`} className="inline-block border border-line px-3 py-1.5 hover:border-ember">
                      {d.name} <span className="text-muted">· {d.qty} sold</span>
                    </Link>
                  ) : (
                    <span className="inline-block border border-line px-3 py-1.5 text-muted">
                      {d.name} (no longer on the menu) · {d.qty} sold
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Main table */}
        <div className="overflow-x-auto border border-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-coal text-xs tracking-[0.08em] text-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Ingredient</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Expected stock</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Days left</th>
                <th scope="col" className="hidden px-4 py-3 text-right font-semibold md:table-cell">Avg / day</th>
                <th scope="col" className="hidden px-4 py-3 text-right font-semibold md:table-cell">Reorder at</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {report.rows.map((r) => (
                <tr key={r.ingredient.id} className={r.status === "OK" ? "" : "bg-chili/[0.04]"}>
                  <th scope="row" className="px-4 py-3 font-normal">
                    <span className="font-semibold">{r.ingredient.name}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {r.stock.baseline.kind === "count" ? "From count on " : "From opening stock on "}
                      {formatDate(r.stock.baseline.date)}
                      {r.usedIn === 0 && " · in no recipe yet"}
                      {r.correctionFactor > 1.001 && (
                        <span title="Usage is multiplied by this to allow for the waste seen in recent closing counts.">
                          {" "}· usage ×{r.correctionFactor.toFixed(2)}
                        </span>
                      )}
                    </span>
                  </th>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                    {r.stock.expected < 0 ? (
                      <span title={`Calculated ${formatQty(r.stock.expected, r.ingredient.unit)}: more was used than recorded as bought.`}>
                        0 {r.ingredient.unit}
                        <span className="block text-xs text-chili">short {formatQty(-r.stock.expected, r.ingredient.unit)}</span>
                      </span>
                    ) : (
                      formatQty(r.stock.expected, r.ingredient.unit)
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.daysLeft === null ? "—" : formatNumber(r.daysLeft)}</td>
                  <td className="hidden px-4 py-3 text-right whitespace-nowrap tabular-nums md:table-cell">
                    {r.avgDailyUsage > 0 ? formatQty(r.avgDailyUsage, r.ingredient.unit) : "—"}
                  </td>
                  <td className="hidden px-4 py-3 text-right whitespace-nowrap tabular-nums md:table-cell">
                    {formatQty(r.reorderPoint, r.ingredient.unit)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <details className="mt-6 text-sm text-muted">
          <summary className="cursor-pointer font-semibold text-cream">How these numbers are worked out</summary>
          <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-6 leading-relaxed">
            <li>Usage = servings sold × the amount in each dish&rsquo;s recipe. {dishesWithRecipe} of {dishes.length} dishes have a recipe.</li>
            <li>Expected stock = opening stock (or the last physical count) + deliveries since − usage since.</li>
            <li>
              Usage ×1.07 and similar = the correction factor: 1 + the average variance of the last 14 closing counts, kept between ×1.00 and
              ×1.50, so the predictions allow for the waste and over-portioning that actually happens. See{" "}
              <Link href="/admin/inventory/variance" className="text-ember hover:underline">
                Variance
              </Link>
              .
            </li>
            <li>
              Avg / day = usage over the last 14 days of sales
              {report.firstSalesDate && report.lastSalesDate && (
                <> (sales on record: {formatDate(report.firstSalesDate)} to {formatDate(report.lastSalesDate)})</>
              )}
              .
            </li>
            <li>Reorder at = avg / day × supplier lead time + safety stock. Low = at or below that. Critical = at or below safety stock.</li>
            <li>Days left = expected stock ÷ avg / day (&ldquo;—&rdquo; when nothing has been used).</li>
          </ul>
        </details>

        <InventoryDataTools mode="clear" />
      </>
    );
  });
}

function alertText(r: IngredientReport): string {
  const u = r.ingredient.unit;
  const lead = r.ingredient.supplierLeadTimeDays;
  const left = r.daysLeft === null ? "" : `, about ${formatNumber(r.daysLeft)} days`;
  if (r.status === "OUT") return `Expected to be out. Order now (supplier takes ${lead} day${lead === 1 ? "" : "s"}).`;
  if (r.status === "CRITICAL")
    return `${formatQty(r.stock.expected, u)} left${left}. Below the ${formatQty(r.ingredient.safetyStock, u)} safety stock: order today.`;
  return `${formatQty(r.stock.expected, u)} left${left}. At or below the reorder point (${formatQty(r.reorderPoint, u)}): order within the lead time of ${lead} day${lead === 1 ? "" : "s"}.`;
}
