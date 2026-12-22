import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Info, PackageCheck } from "lucide-react";
import { CopyButton } from "@/components/admin/inventory/CopyButton";
import { renderInventoryPage } from "@/components/admin/inventory/InventoryPage";
import { Card, PageTitle } from "@/components/admin/inventory/ui";
import { buildForecastReport, FORECAST_SAME_WEEKDAYS, type IngredientForecast } from "@/lib/inventory/calculations";
import { formatDate } from "@/lib/inventory/dates";
import { formatAmount, formatINR, formatNumber, roundUpForOrder } from "@/lib/inventory/units";

export const metadata: Metadata = { title: "Forecast" };

export default function ForecastPage() {
  return (
    <>
      <PageTitle title="Forecast & orders">
        What the next 7 days will probably sell, what that needs from the store room, and what to order today so nothing runs out before
        the delivery arrives.
      </PageTitle>
      <Suspense fallback={<p className="text-muted">Working out the forecast…</p>}>
        <Body />
      </Suspense>
    </>
  );
}

/** "13 Dec" */
const dayMonth = (d: string) => formatDate(d).replace(/^\w+, /, "").replace(/,? \d{4}$/, "");
/** "Sun 20" */
const shortDay = (d: string) => formatDate(d).replace(/,? \d{4}$/, "").replace(/ \w+$/, "").replace(",", "");

async function Body() {
  return renderInventoryPage(({ data, dishes, today }) => {
    const report = buildForecastReport(data, dishes, today);

    if (!report.enabled) {
      const pct = Math.min(100, (report.salesDays / report.required) * 100);
      return (
        <Card className="max-w-xl space-y-4">
          <h2 className="font-display text-2xl">Not enough data yet</h2>
          <p className="text-sm leading-relaxed text-muted">
            The forecast compares each day with the same weekday in earlier weeks, so it needs at least {report.required} days of sales. So
            far there {report.salesDays === 1 ? "is 1 day" : `are ${report.salesDays} days`}.
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-char" role="progressbar" aria-valuemin={0} aria-valuemax={report.required} aria-valuenow={report.salesDays} aria-label="Days of sales">
            <div className="h-full rounded-full bg-ember" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-sm">
            <Link href="/admin/inventory/import" className="font-semibold text-ember hover:underline">
              Import past sales
            </Link>{" "}
            from the billing system to get there sooner.
          </p>
        </Card>
      );
    }

    const toOrder = report.rows.filter((r) => r.suggestedOrder > 0);
    const bySupplier = new Map<string, IngredientForecast[]>();
    for (const r of toOrder) {
      const key = r.supplier ?? "No supplier recorded";
      if (!bySupplier.has(key)) bySupplier.set(key, []);
      bySupplier.get(key)!.push(r);
    }
    const orderCost = (r: IngredientForecast) => (r.unitCost === null ? null : roundUpForOrder(r.suggestedOrder, r.ingredient.unit) * r.unitCost);
    const totalCost = toOrder.reduce((s, r) => s + (orderCost(r) ?? 0), 0);
    const needRows = report.rows.filter((r) => r.totalNeed > 0 || r.suggestedOrder > 0);
    const dayTotals = report.horizon.map((_, i) => report.dishes.reduce((s, d) => s + d.perDay[i], 0));
    const stale = report.notEntered.filter((d) => d !== today);

    return (
      <div className="space-y-8">
        <p className={`flex gap-3 border p-4 text-sm ${stale.length ? "border-egg/50 bg-egg/10" : "border-line bg-coal"}`}>
          <Info className={`h-5 w-5 shrink-0 ${stale.length ? "text-egg" : "text-muted"}`} aria-hidden />
          <span>
            Based on {report.salesDays} days of sales up to {formatDate(report.lastSalesDate)}.{" "}
            {report.notEntered.length > 0 && (
              <>
                {report.notEntered.length === 1 && report.notEntered[0] === today ? "Tonight's" : `${report.notEntered.length} days'`} sales{" "}
                aren&rsquo;t entered yet, so the stock tonight is estimated with the forecast for{" "}
                {report.notEntered.length === 1 ? "that day" : "those days"}.{" "}
              </>
            )}
            {stale.length > 0 && (
              <Link href="/admin/inventory/import" className="font-semibold text-ember hover:underline">
                Import the missing days
              </Link>
            )}
          </span>
        </p>

        {/* Order today */}
        <section aria-labelledby="order-h" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="order-h" className="font-display text-3xl">
              Order today
            </h2>
            {toOrder.length > 0 && (
              <p className="text-sm text-muted">
                {toOrder.length} item{toOrder.length === 1 ? "" : "s"}
                {totalCost > 0 && <> · about {formatINR(totalCost)}</>}
              </p>
            )}
          </div>
          {toOrder.length === 0 ? (
            <Card>
              <p className="flex items-center gap-2 text-sm">
                <PackageCheck className="h-5 w-5 text-olive" aria-hidden /> Nothing needs ordering today: everything lasts until a delivery
                ordered tomorrow could arrive, with the safety stock untouched.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {[...bySupplier].map(([supplier, rows]) => (
                <Card key={supplier} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">{supplier}</h3>
                    <CopyButton text={orderText(supplier, rows, today)} />
                  </div>
                  <ul className="divide-y divide-line text-sm">
                    {rows.map((r) => {
                      const u = r.ingredient.unit;
                      const cost = orderCost(r);
                      return (
                        <li key={r.ingredient.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2.5">
                          <span className="min-w-0 flex-1 font-semibold">{r.ingredient.name}</span>
                          <span className="font-display text-xl tabular-nums">{formatAmount(roundUpForOrder(r.suggestedOrder, u), u)}</span>
                          {cost !== null && <span className="w-20 text-right text-muted tabular-nums">{formatINR(cost)}</span>}
                          <span className="basis-full text-xs text-muted">
                            Tonight ~{formatAmount(Math.max(0, r.stockTonight), u)}
                            {r.stockTonight < 0 && " (ran short)"}. Needs {formatAmount(r.needOverLeadTime, u)} over the {r.ingredient.supplierLeadTimeDays}-day
                            lead time + {formatAmount(r.ingredient.safetyStock, u)} safety stock.
                            {r.runsOutOn && <span className="text-chili"> {r.runsOutOn === today ? "Already out." : `Runs out ${formatDate(r.runsOutOn)}.`}</span>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              ))}
            </div>
          )}
          <p className="text-xs leading-relaxed text-muted">
            Suggested order = max(0, forecast need over the supplier&rsquo;s lead time + safety stock − stock tonight), rounded up to a whole
            piece or the next 1 / 10 / 100 g or ml. Stock that works out below zero counts as 0, and a shortfall under 1% of need + safety
            stock isn&rsquo;t worth an order. It covers the wait for this delivery; if you order
            less often than daily, order more.
          </p>
        </section>

        {/* Ingredient need */}
        <section aria-labelledby="need-h" className="space-y-4">
          <h2 id="need-h" className="font-display text-3xl">
            Expected ingredient need, next 7 days
          </h2>
          <div className="overflow-x-auto border border-line">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-coal text-xs tracking-[0.08em] text-muted uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Ingredient</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Tonight</th>
                  {report.horizon.map((d) => (
                    <th key={d} scope="col" className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      {shortDay(d)}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-3 text-right font-semibold">7 days</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Runs out</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {needRows.map((r) => {
                  const u = r.ingredient.unit;
                  return (
                    <tr key={r.ingredient.id}>
                      <th scope="row" className="min-w-[11rem] px-4 py-2.5 font-normal">
                        {r.ingredient.name}
                        {r.correctionFactor > 1.001 && <span className="block text-xs text-muted">incl. ×{r.correctionFactor.toFixed(2)} for waste</span>}
                      </th>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">{formatAmount(Math.max(0, r.stockTonight), u)}</td>
                      {r.perDay.map((n, i) => (
                        <td key={i} className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-muted">
                          {n > 0 ? formatAmount(n, u) : "–"}
                        </td>
                      ))}
                      <td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums">{formatAmount(r.totalNeed, u)}</td>
                      <td className={`px-4 py-2.5 whitespace-nowrap ${r.runsOutOn ? "text-chili" : "text-muted"}`}>
                        {r.runsOutOn ? (r.runsOutOn === today ? "Already out" : shortDay(r.runsOutOn)) : "Lasts the week"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">
            &ldquo;Runs out&rdquo; counts only stock on hand tonight, not deliveries still to come. Ingredients that no forecast dish uses are
            left out.
          </p>
        </section>

        {/* Dish forecast */}
        <section aria-labelledby="dish-h" className="space-y-4">
          <h2 id="dish-h" className="font-display text-3xl">
            Dish forecast
          </h2>
          <div className="overflow-x-auto border border-line">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-coal text-xs tracking-[0.08em] text-muted uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Dish</th>
                  {report.horizon.map((d, i) => (
                    <th
                      key={d}
                      scope="col"
                      className="px-3 py-3 text-right font-semibold whitespace-nowrap"
                      title={`Average of ${report.basedOn[i].map(dayMonth).join(", ") || "no past days"}`}
                    >
                      {shortDay(d)}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-3 text-right font-semibold">7 days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr className="bg-char font-semibold">
                  <th scope="row" className="px-4 py-2.5">All dishes</th>
                  {dayTotals.map((n, i) => (
                    <td key={i} className="px-3 py-2.5 text-right tabular-nums">
                      {formatNumber(n)}
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(dayTotals.reduce((s, n) => s + n, 0))}</td>
                </tr>
                {report.dishes.map((d) => (
                  <tr key={d.id}>
                    <th scope="row" className="px-4 py-2 font-normal">
                      {d.name}
                      {!d.hasRecipe && (
                        <Link href={`/admin/inventory/recipes?dish=${encodeURIComponent(d.id)}`} className="ml-2 text-xs text-egg hover:underline">
                          no recipe
                        </Link>
                      )}
                    </th>
                    {d.perDay.map((n, i) => (
                      <td key={i} className="px-3 py-2 text-right tabular-nums text-muted">
                        {n > 0 ? formatNumber(n) : "–"}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right tabular-nums">{formatNumber(d.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <details className="text-sm text-muted">
          <summary className="cursor-pointer font-semibold text-cream">How the forecast is worked out</summary>
          <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-6 leading-relaxed">
            <li>
              Each dish on each day = the average servings on the last {FORECAST_SAME_WEEKDAYS} same weekdays with sales (so a Saturday is
              compared with Saturdays). A day it wasn&rsquo;t sold counts as 0. Hover a day&rsquo;s heading to see which dates it used.
            </li>
            <li>Ingredient need = forecast servings × the recipe × the ingredient&rsquo;s correction factor (from the closing counts).</li>
            <li>
              Stock tonight = expected stock from the sales entered, minus the forecast for days whose sales aren&rsquo;t entered yet.
            </li>
            <li>
              Suggested order = max(0, need over the lead time + safety stock − stock tonight), with stock below zero counted as 0 and a
              shortfall under 1% of need + safety stock counted as no order. Lead time is counted from tomorrow, so a 1-day lead time covers tomorrow.
            </li>
            <li>It&rsquo;s an average, not a promise: festivals, events and weather aren&rsquo;t known to it. Adjust for them by eye.</li>
          </ul>
        </details>
      </div>
    );
  });
}

/** Plain-text order for one supplier, to paste into a message or email. */
function orderText(supplier: string, rows: IngredientForecast[], today: string): string {
  const lines = rows.map((r) => `- ${r.ingredient.name}: ${formatAmount(roundUpForOrder(r.suggestedOrder, r.ingredient.unit), r.ingredient.unit)}`);
  return [`Order for ${supplier}, ${formatDate(today)}`, "", ...lines].join("\n");
}
