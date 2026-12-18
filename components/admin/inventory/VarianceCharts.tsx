// Two small server-rendered charts for the variance report. One series each, so no legend;
// every mark has a native tooltip (<title>) and the page has the same numbers as tables.

import Link from "next/link";
import { addDays, daysBetween, formatDate } from "@/lib/inventory/dates";
import type { BaseUnit, VarianceEntry } from "@/lib/inventory/types";
import { formatINR, formatQty, round1 } from "@/lib/inventory/units";

/** Horizontal bars of ₹ lost per item. Losses grow right in ember, gains (negative) left in olive. */
export function LossBars({ rows }: { rows: { id: string; name: string; loss: number; selected: boolean }[] }) {
  if (rows.length === 0) return <p className="text-sm text-muted">No costs recorded yet.</p>;
  const maxPos = Math.max(0, ...rows.map((r) => r.loss));
  const maxNeg = Math.max(0, ...rows.map((r) => -r.loss));
  const span = maxPos + maxNeg || 1;
  const zero = (maxNeg / span) * 100; // where the baseline sits, in % of the bar track

  return (
    <ul className="space-y-1.5">
      {rows.map((r) => {
        const width = (Math.abs(r.loss) / span) * 100;
        const left = r.loss >= 0 ? zero : zero - width;
        return (
          <li key={r.id}>
            <Link
              href={`/admin/inventory/variance?ing=${r.id}`}
              scroll={false}
              aria-current={r.selected ? "true" : undefined}
              className={`grid grid-cols-[7.5rem_1fr_5.5rem] items-center gap-3 px-2 py-1 text-sm sm:grid-cols-[11rem_1fr_6rem] ${r.selected ? "bg-char" : "hover:bg-char/60"}`}
              title={`${r.name}: ${r.loss >= 0 ? "lost" : "gained"} about ${formatINR(Math.abs(r.loss))}`}
            >
              <span className={`truncate ${r.selected ? "font-semibold" : ""}`}>{r.name}</span>
              <span className="relative block h-3">
                {maxNeg > 0 && <span className="absolute inset-y-[-3px] w-px bg-line" style={{ left: `${zero}%` }} aria-hidden />}
                <span
                  className={`absolute inset-y-0 ${r.loss >= 0 ? "rounded-r bg-ember" : "rounded-l bg-olive"}`}
                  style={{ left: `${left}%`, width: `max(${width}%, 2px)` }}
                  aria-hidden
                />
              </span>
              <span className="text-right tabular-nums">{formatINR(r.loss)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const W = 720;
const H = 220;
const PAD = { top: 16, right: 72, bottom: 28, left: 44 };

/** Columns of variance % for each counted day across the report window, with the average as a dashed line. */
export function DailyVarianceChart({ from, to, entries, unit }: { from: string; to: string; entries: VarianceEntry[]; unit: BaseUnit }) {
  const days = daysBetween(from, to) + 1;
  const pts = entries.filter((e) => e.variancePct !== null) as (VarianceEntry & { variancePct: number })[];
  if (pts.length === 0) return <p className="text-sm text-muted">No counts with usage to compare against.</p>;

  const avg = pts.reduce((s, e) => s + e.variancePct, 0) / pts.length;
  const top = niceCeil(Math.max(5, ...pts.map((e) => e.variancePct)));
  const bottom = -niceCeil(Math.max(0, ...pts.map((e) => -e.variancePct)));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const y = (v: number) => PAD.top + ((top - v) / (top - bottom)) * plotH;
  const slot = plotW / days;
  const barW = Math.min(16, slot - 2);
  const x = (date: string) => PAD.left + daysBetween(from, date) * slot + (slot - barW) / 2;
  const ticks = tickValues(bottom, top);
  const labelEvery = Math.ceil(days / 6);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Variance per counted day, average ${round1(avg)}%`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={t === 0 ? 1.5 : 1} />
          <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--color-muted)">
            {t}%
          </text>
        </g>
      ))}
      {Array.from({ length: days }, (_, i) => i)
        .filter((i) => i % labelEvery === 0)
        .map((i) => {
          const d = addDays(from, i);
          return (
            <text key={d} x={PAD.left + i * slot + slot / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
              {formatDate(d).replace(/^\w+, /, "").replace(/,? \d{4}$/, "")}
            </text>
          );
        })}
      {pts.map((e) => {
        const pos = e.variancePct >= 0;
        const y0 = y(0);
        const y1 = y(e.variancePct);
        const h = Math.max(1, Math.abs(y1 - y0));
        return (
          <g key={e.date}>
            {/* One string: React renders a <title> with several text pieces as empty on the server. */}
            <title>{`${formatDate(e.date)}: ${e.variancePct > 0 ? "+" : ""}${round1(e.variancePct)}% (${round1(e.variance) > 0 ? "+" : ""}${formatQty(e.variance, unit)})`}</title>
            {/* wider invisible hit target */}
            <rect x={x(e.date) - (slot - barW) / 2} y={PAD.top} width={slot} height={plotH} fill="transparent" />
            <path d={columnPath(x(e.date), pos ? y1 : y0, barW, h, pos)} fill={pos ? "var(--color-ember)" : "var(--color-olive)"} />
          </g>
        );
      })}
      <line x1={PAD.left} x2={W - PAD.right} y1={y(avg)} y2={y(avg)} stroke="var(--color-cream)" strokeOpacity={0.7} strokeWidth={1.5} strokeDasharray="6 4" />
      <text x={W - PAD.right + 6} y={y(avg)} textAnchor="start" fontSize="11" fill="var(--color-cream)">
        <tspan dy="-0.2em">average</tspan>
        <tspan x={W - PAD.right + 6} dy="1.2em">
          {avg > 0 ? "+" : ""}
          {round1(avg)}%
        </tspan>
      </text>
    </svg>
  );
}

/** A column with a 4px rounded end away from the baseline and a square foot on it. */
function columnPath(x: number, yTop: number, w: number, h: number, up: boolean): string {
  const r = Math.min(4, w / 2, h);
  if (up) {
    return `M${x},${yTop + h} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + w - r} Q${x + w},${yTop} ${x + w},${yTop + r} V${yTop + h} Z`;
  }
  const yb = yTop + h;
  return `M${x},${yTop} V${yb - r} Q${x},${yb} ${x + r},${yb} H${x + w - r} Q${x + w},${yb} ${x + w},${yb - r} V${yTop} Z`;
}

function niceCeil(v: number): number {
  if (v <= 0) return 0;
  const step = v <= 10 ? 5 : v <= 40 ? 10 : 25;
  return Math.ceil(v / step) * step;
}

function tickValues(bottom: number, top: number): number[] {
  const range = top - bottom;
  const step = range <= 20 ? 5 : range <= 60 ? 10 : 25;
  const out: number[] = [];
  for (let v = Math.ceil(bottom / step) * step; v <= top; v += step) out.push(v);
  return out;
}
