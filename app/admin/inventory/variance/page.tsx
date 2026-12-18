import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { renderInventoryPage } from "@/components/admin/inventory/InventoryPage";
import { Card, PageTitle } from "@/components/admin/inventory/ui";
import { DailyVarianceChart, LossBars } from "@/components/admin/inventory/VarianceCharts";
import { varianceReport } from "@/lib/inventory/calculations";
import { formatDate } from "@/lib/inventory/dates";
import { formatINR, formatNumber, formatQty, round1 } from "@/lib/inventory/units";

export const metadata: Metadata = { title: "Variance" };

type Search = Promise<{ ing?: string | string[] }>;

export default function VariancePage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <PageTitle title="Variance report">
        Last 30 days of closing counts against what the sales say should be left. Variance is waste, spillage, over-portioning, staff meals
        or missing stock. Its average over the last 14 counts becomes each item&rsquo;s correction factor, which the dashboard uses to predict
        stock.
      </PageTitle>
      <Suspense fallback={<p className="text-muted">Loading the report…</p>}>
        <Body searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Search }) {
  const { ing } = await searchParams;
  return renderInventoryPage(({ data, today }) => {
    const report = varianceReport(data, today);
    const counted = report.rows.filter((r) => r.entries.length > 0);

    if (counted.length === 0) {
      return (
        <Card className="max-w-xl">
          <p className="text-sm text-muted">
            No closing counts in the last 30 days. Do a{" "}
            <Link href="/admin/inventory/count" className="text-ember hover:underline">
              closing count
            </Link>{" "}
            on a day with sales entered, and its variance shows up here.
          </p>
        </Card>
      );
    }

    const selected = counted.find((r) => r.ingredient.id === ing) ?? counted[0];
    const countDays = new Set(counted.flatMap((r) => r.entries.map((e) => e.date))).size;
    const worst = [...counted].filter((r) => r.variancePct !== null).sort((a, b) => (b.variancePct ?? 0) - (a.variancePct ?? 0))[0];

    return (
      <div className="space-y-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Tile label="Estimated loss, 30 days" value={formatINR(report.totalLoss)} note={`${formatDate(report.from)} – ${formatDate(report.to)}`} />
          <Tile label="Days counted" value={String(countDays)} note={`${counted.length} items counted`} />
          {worst && (
            <Tile
              label="Highest variance"
              value={`${worst.variancePct! > 0 ? "+" : ""}${round1(worst.variancePct!)}%`}
              note={`${worst.ingredient.name} · correction ×${worst.correctionFactor.toFixed(2)}`}
            />
          )}
        </div>

        <Card className="space-y-4">
          <h2 className="font-display text-2xl">Where the money goes</h2>
          <p className="text-xs text-muted">Estimated ₹ lost per item: variance × average price paid over the last 90 days. Select an item to see it day by day.</p>
          <LossBars
            rows={counted
              .filter((r) => r.estimatedLoss !== null)
              .map((r) => ({ id: r.ingredient.id, name: r.ingredient.name, loss: r.estimatedLoss!, selected: r.ingredient.id === selected.ingredient.id }))}
          />
          {report.costMissing.length > 0 && (
            <p className="text-xs text-egg">
              No delivery cost recorded for {report.costMissing.join(", ")}, so their loss isn&rsquo;t counted. Add the cost on{" "}
              <Link href="/admin/inventory/purchases" className="underline">
                Purchases
              </Link>
              .
            </p>
          )}
        </Card>

        <Card className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl">{selected.ingredient.name}, day by day</h2>
            <p className="text-sm text-muted">
              Correction factor <span className="font-semibold text-cream">×{selected.correctionFactor.toFixed(2)}</span>
            </p>
          </div>
          <DailyVarianceChart from={report.from} to={report.to} entries={selected.entries} unit={selected.ingredient.unit} />
          <details className="text-sm">
            <summary className="cursor-pointer text-muted hover:text-cream">Show as a table</summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[480px] text-left">
                <thead className="text-xs tracking-[0.08em] text-muted uppercase">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">Day</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">Expected</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">Counted</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">Variance</th>
                    <th scope="col" className="py-2 text-right font-semibold">% of usage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[...selected.entries].reverse().map((e) => (
                    <tr key={e.date}>
                      <th scope="row" className="py-2 pr-3 font-normal">
                        <Link href={`/admin/inventory/count?date=${e.date}`} className="hover:text-ember">
                          {formatDate(e.date)}
                        </Link>
                      </th>
                      <td className="py-2 pr-3 text-right tabular-nums text-muted">{formatQty(e.expected, selected.ingredient.unit)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatQty(e.actual, selected.ingredient.unit)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{signed(e.variance)} {selected.ingredient.unit}</td>
                      <td className="py-2 text-right tabular-nums">{e.variancePct === null ? "–" : `${signed(e.variancePct)}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-2xl">All counted items</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs tracking-[0.08em] text-muted uppercase">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">Item</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Counts</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Variance</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">% of usage</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Correction</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Avg price</th>
                  <th scope="col" className="py-2 text-right font-semibold">Est. loss</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {report.rows.map((r) => (
                  <tr key={r.ingredient.id} className={r.ingredient.id === selected.ingredient.id ? "bg-char" : ""}>
                    <th scope="row" className="py-2 pr-3 font-normal">
                      {r.entries.length ? (
                        <Link href={`/admin/inventory/variance?ing=${r.ingredient.id}`} scroll={false} className="hover:text-ember">
                          {r.ingredient.name}
                        </Link>
                      ) : (
                        <span className="text-muted">{r.ingredient.name}</span>
                      )}
                    </th>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.entries.length || <span className="text-egg">none</span>}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.entries.length ? `${signed(r.totalVariance)} ${r.ingredient.unit}` : "–"}</td>
                    <td className={`py-2 pr-3 text-right tabular-nums ${(r.variancePct ?? 0) > 10 ? "font-semibold text-chili" : ""}`}>
                      {r.variancePct === null ? "–" : `${signed(r.variancePct)}%`}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">×{r.correctionFactor.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums text-muted">{r.unitCost === null ? "–" : unitPrice(r.unitCost, r.ingredient.unit)}</td>
                    <td className="py-2 text-right tabular-nums">{r.estimatedLoss === null ? "–" : formatINR(r.estimatedLoss)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line font-semibold">
                  <th scope="row" colSpan={6} className="py-2 pr-3 text-right">
                    Total
                  </th>
                  <td className="py-2 text-right tabular-nums">{formatINR(report.totalLoss)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-xs leading-relaxed text-muted">
            % of usage = total variance ÷ the usage the sales explain over the counted days. Correction factor = 1 + the average variance % of the
            last 14 counts, kept between ×1.00 and ×1.50. Items marked &ldquo;none&rdquo; are set to be counted every evening but weren&rsquo;t.
          </p>
        </Card>
      </div>
    );
  });
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="border border-line bg-coal p-5">
      <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">{label}</p>
      <p className="mt-2 font-display text-3xl tabular-nums">{value}</p>
      <p className="mt-1 truncate text-xs text-muted">{note}</p>
    </div>
  );
}

function signed(n: number): string {
  return `${round1(n) > 0 ? "+" : ""}${formatNumber(n)}`;
}

/** ₹ per kg / L for weights and volumes (easier to read than per gram), ₹ per piece otherwise. */
function unitPrice(perBase: number, unit: string): string {
  if (unit === "pcs") return `${formatINR(perBase)}/pc`;
  return `${formatINR(perBase * 1000)}/${unit === "g" ? "kg" : "L"}`;
}
