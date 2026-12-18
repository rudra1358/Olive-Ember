"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Sparkles, X } from "lucide-react";
import { DietMark, WhatsAppIcon } from "@/components/icons";
import { Photo } from "@/components/Photo";
import { formatInr, whatsappHref } from "@/lib/format";
import { DIET_LABELS, TAG_LABELS, type MenuCategory, type MenuItem, type Tag } from "@/lib/types";

type Filter = "veg" | "picks" | Tag;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "veg", label: "Pure veg" },
  { id: "picks", label: "Chef's picks" },
  { id: "spicy", label: "Spicy" },
  { id: "vegan", label: "Vegan" },
  { id: "gf", label: "Gluten-free" },
  { id: "jain", label: "Jain" },
];

function matches(item: MenuItem, query: string, filters: Set<Filter>): boolean {
  if (query) {
    const q = query.toLowerCase();
    if (!item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) return false;
  }
  for (const f of filters) {
    if (f === "veg" && (item.diet === "nonveg" || item.diet === "egg")) return false;
    if (f === "picks" && !item.chefsPick) return false;
    if (f !== "veg" && f !== "picks" && !item.tags.includes(f)) return false;
  }
  return true;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function MenuExplorer({
  menu,
  whatsapp,
  priceNote,
}: {
  menu: MenuCategory[];
  whatsapp: string;
  priceNote: string;
}) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Set<Filter>>(new Set());
  const [activeCat, setActiveCat] = useState(menu[0]?.id ?? "");
  const chipRail = useRef<HTMLDivElement>(null);

  // Only offer filters that at least one dish can match.
  const availableFilters = useMemo(
    () => FILTERS.filter((f) => menu.some((c) => c.items.some((i) => matches(i, "", new Set([f.id]))))),
    [menu],
  );

  const filtered = useMemo(
    () => menu.map((c) => ({ ...c, items: c.items.filter((i) => matches(i, query.trim(), filters)) })),
    [menu, query, filters],
  );
  const total = filtered.reduce((n, c) => n + c.items.length, 0);
  const isFiltering = query.trim() !== "" || filters.size > 0;

  const toggle = (f: Filter) =>
    setFilters((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });

  const clear = () => {
    setQuery("");
    setFilters(new Set());
  };

  // Scroll-spy: highlight the section currently in view.
  useEffect(() => {
    const sections = menu.map((c) => document.getElementById(`cat-${c.id}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveCat(visible[0].target.id.replace("cat-", ""));
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    // At the very bottom a short last section never reaches the band: select it explicitly.
    const onScroll = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
        const last = sections.filter((s) => s.offsetHeight > 0).at(-1);
        if (last) setActiveCat(last.id.replace("cat-", ""));
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [menu, filtered]);

  // Keep the active chip visible in the horizontal rail.
  useEffect(() => {
    const chip = chipRail.current?.querySelector<HTMLElement>(`[data-cat="${activeCat}"]`);
    chip?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [activeCat]);

  const picks = menu.flatMap((c) => c.items.filter((i) => i.chefsPick && !i.soldOut));

  return (
    <>
      {/* ── Tonight's picks rail ── */}
      {picks.length > 0 && (
        <section aria-labelledby="picks-title" className="border-b border-line bg-coal py-14 md:py-20">
          <div className="wrap flex items-end justify-between gap-6">
            <div>
              <p className="eyebrow">Straight from the pass</p>
              <h2 id="picks-title" className="mt-4 text-3xl md:text-4xl">
                Chef&rsquo;s picks
              </h2>
            </div>
            <p className="hidden max-w-xs text-sm text-muted md:block">Swipe through the plates our kitchen is proudest of right now.</p>
          </div>
          <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-[max(20px,calc((100vw-1240px)/2+48px))] px-[max(20px,calc((100vw-1240px)/2+48px))] pb-2">
            {picks.map((item, i) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="group relative w-[72vw] max-w-[300px] shrink-0 snap-start overflow-hidden bg-char sm:w-[300px]"
              >
                <div className="frame relative aspect-[3/4]">
                  {item.image ? (
                    <Photo src={item.image} alt={item.name} fill sizes="300px" className="object-cover" />
                  ) : (
                    <Placeholder name={item.name} />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
                  <span className="absolute top-4 left-4 font-display text-5xl text-cream/25 italic">{pad(i + 1)}</span>
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <h3 className="text-2xl leading-tight">{item.name}</h3>
                    <p className="mt-2 text-sm font-semibold text-ember">{shortPrice(item)}</p>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ── Sticky toolbar: sections + search + filters ── */}
      <div className="sticky top-[var(--header-h,84px)] z-30 border-b border-line bg-ink/95 backdrop-blur-md">
        <nav aria-label="Menu sections" className="wrap">
          <div ref={chipRail} className="no-scrollbar -mx-2 flex gap-1 overflow-x-auto py-3">
            {menu.map((c, i) => {
              const count = filtered.find((f) => f.id === c.id)?.items.length ?? 0;
              const active = activeCat === c.id;
              return (
                <a
                  key={c.id}
                  data-cat={c.id}
                  href={`#cat-${c.id}`}
                  aria-current={active ? "true" : undefined}
                  className={`flex shrink-0 items-baseline gap-2 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                    active ? "bg-cream text-ink" : "text-muted hover:text-cream"
                  } ${count === 0 ? "opacity-40" : ""}`}
                >
                  <span className={`font-display text-xs italic ${active ? "text-ember-deep" : "text-ember"}`}>{pad(i + 1)}</span>
                  {c.name}
                </a>
              );
            })}
          </div>
        </nav>
        <div className="border-t border-line">
          <div className="wrap flex items-center gap-3 py-3">
            <label className="relative w-[42%] max-w-xs shrink-0 sm:w-64">
              <span className="sr-only">Search the menu</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search dishes"
                className="h-10 w-full rounded-full border border-line bg-coal pr-4 pl-10 text-sm text-cream placeholder:text-muted/70 focus:border-ember focus:outline-none"
              />
            </label>
            <div className="no-scrollbar -mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1" role="group" aria-label="Filter dishes">
              {availableFilters.map((f) => {
                const on = filters.has(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(f.id)}
                    className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-bold tracking-wider uppercase transition-colors ${
                      on ? "border-ember bg-ember/15 text-ember" : "border-line text-muted hover:border-cream/40 hover:text-cream"
                    }`}
                  >
                    {f.id === "veg" && <DietMark diet="veg" />}
                    {f.id === "picks" && <Sparkles className="h-3.5 w-3.5" aria-hidden />}
                    {f.label}
                  </button>
                );
              })}
            </div>
            <p className="sr-only shrink-0 text-xs text-muted lg:not-sr-only" aria-live="polite">
              {isFiltering ? (
                <>
                  {total} {total === 1 ? "dish" : "dishes"} ·{" "}
                  <button type="button" onClick={clear} className="font-semibold text-ember underline-offset-4 hover:underline">
                    Clear
                  </button>
                </>
              ) : (
                <>{total} dishes</>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* ── Sections ── */}
      <div className="wrap">
        {total === 0 && (
          <div className="py-32 text-center">
            <p className="font-display text-4xl">Nothing matches that.</p>
            <p className="mt-4 text-muted">Try a different word, or clear the filters.</p>
            <button type="button" onClick={clear} className="btn btn-ghost mt-8">
              <X className="h-4 w-4" aria-hidden /> Clear filters
            </button>
          </div>
        )}

        {filtered.map((cat, ci) =>
          cat.items.length === 0 ? null : (
            <CategorySection key={cat.id} category={cat} index={ci} whatsapp={whatsapp} />
          ),
        )}
      </div>

      {/* ── Legend ── */}
      <section aria-label="Menu key" className="border-t border-line bg-coal">
        <div className="wrap flex flex-col gap-6 py-10 text-sm text-muted md:flex-row md:items-center md:justify-between">
          <ul className="flex flex-wrap gap-x-6 gap-y-3">
            {(["veg", "egg", "nonveg"] as const).map((d) => (
              <li key={d} className="flex items-center gap-2">
                <DietMark diet={d} /> {DIET_LABELS[d]}
              </li>
            ))}
            <li className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-ember" aria-hidden /> Chef&rsquo;s pick
            </li>
          </ul>
          <p>{priceNote} Tell us about allergies before you order.</p>
        </div>
      </section>
    </>
  );
}

function CategorySection({ category, index, whatsapp }: { category: MenuCategory; index: number; whatsapp: string }) {
  const firstWithImage = category.items.find((i) => i.image);
  const [preview, setPreview] = useState<MenuItem | null>(null);
  const shown = preview?.image ? preview : null;
  const image = shown?.image || category.image || firstWithImage?.image || "";

  return (
    <section id={`cat-${category.id}`} style={{ scrollMarginTop: "calc(var(--header-h, 100px) + 110px)" }} aria-labelledby={`h-${category.id}`} className="grid gap-10 border-b border-line py-20 last:border-b-0 md:grid-cols-12 md:gap-14 md:py-28">
      {/* Left: sticky title + preview plate */}
      <div className="md:col-span-5">
        <div className="md:sticky md:top-[calc(var(--header-h,84px)+140px)]">
          <div className="flex items-start gap-5">
            <span
              aria-hidden
              className="font-display text-[88px] leading-[0.8] text-transparent italic [-webkit-text-stroke:1px_var(--color-ember)] md:text-[120px]"
            >
              {pad(index + 1)}
            </span>
            <div className="pt-2">
              <h2 id={`h-${category.id}`} className="text-4xl md:text-5xl">
                {category.name}
              </h2>
              {category.tagline && <p className="mt-3 text-muted italic">{category.tagline}</p>}
            </div>
          </div>
          {image && (
            <div className="frame relative mt-10 hidden aspect-[4/5] md:block">
              <Photo
                key={image}
                src={image}
                alt={shown ? shown.name : category.name}
                fill
                sizes="(min-width: 768px) 38vw, 0px"
                className="animate-fade object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" />
              <p className="absolute right-5 bottom-5 left-5 font-display text-xl italic transition-opacity" aria-hidden>
                {shown ? shown.name : "Hover a dish to see it"}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Right: dishes */}
      <ul className="md:col-span-7" onMouseLeave={() => setPreview(null)}>
        {category.items.map((item) => (
          <DishRow key={item.id} item={item} whatsapp={whatsapp} onPreview={() => setPreview(item)} />
        ))}
      </ul>
    </section>
  );
}

function DishRow({ item, whatsapp, onPreview }: { item: MenuItem; whatsapp: string; onPreview: () => void }) {
  const ask = whatsapp
    ? whatsappHref(whatsapp, `Hi Olive & Ember! I'd like to ask about the "${item.name}" on your menu.`)
    : null;

  return (
    <li
      id={item.id}
      style={{ scrollMarginTop: "calc(var(--header-h, 100px) + 130px)" }}
      onMouseEnter={onPreview}
      onFocus={onPreview}
      className={`group relative -mx-4 flex gap-4 rounded-sm border-b border-line/60 px-4 py-6 transition-colors last:border-b-0 hover:bg-char/60 focus-within:bg-char/60 ${
        item.soldOut ? "opacity-55" : ""
      }`}
    >
      {/* Mobile thumbnail */}
      <div className="frame relative h-20 w-20 shrink-0 overflow-hidden rounded-full md:hidden">
        {item.image ? (
          <Photo src={item.image} alt="" fill sizes="80px" className="object-cover" />
        ) : (
          <Placeholder name={item.name} small />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <h3 className="flex min-w-0 items-center gap-2 font-display text-[22px] leading-tight md:text-2xl">
            {item.diet && (
              <span title={DIET_LABELS[item.diet]}>
                <DietMark diet={item.diet} className="translate-y-[1px]" />
                <span className="sr-only">{DIET_LABELS[item.diet]}</span>
              </span>
            )}
            <span className={item.soldOut ? "line-through decoration-muted/60" : ""}>{item.name}</span>
          </h3>
          <span className="leader hidden sm:block" aria-hidden />
          <Prices item={item} className="hidden sm:flex" />
        </div>

        {item.description && <p className="mt-2 max-w-xl leading-relaxed text-muted">{item.description}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Prices item={item} className="flex sm:hidden" />
          {item.chefsPick && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ember/15 px-2.5 py-1 text-[11px] font-bold tracking-wider text-ember uppercase">
              <Sparkles className="h-3 w-3" aria-hidden /> Chef&rsquo;s pick
            </span>
          )}
          {item.soldOut && (
            <span className="rounded-full border border-chili/60 px-2.5 py-1 text-[11px] font-bold tracking-wider text-chili uppercase">
              Sold out today
            </span>
          )}
          {item.tags.map((t) => (
            <span key={t} className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold tracking-wider text-muted uppercase">
              {TAG_LABELS[t]}
            </span>
          ))}
          {ask && !item.soldOut && (
            <a
              href={ask}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-olive opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
            >
              <WhatsAppIcon className="h-4 w-4" /> Ask about this
              <span className="sr-only"> dish: {item.name}</span>
            </a>
          )}
        </div>
      </div>
    </li>
  );
}

function Prices({ item, className = "" }: { item: MenuItem; className?: string }) {
  if (item.prices.length === 0)
    return <span className={`shrink-0 text-sm font-semibold whitespace-nowrap text-ember italic ${className}`}>Ask today&rsquo;s price</span>;
  return (
    <span className={`shrink-0 items-baseline gap-3 whitespace-nowrap ${className}`}>
      {item.prices.map((p) => (
        <span key={p.label || "one"} className="flex items-baseline gap-1.5">
          {p.label && <span className="text-[11px] font-semibold tracking-wider text-muted uppercase">{p.label}</span>}
          <span className="font-display text-xl text-cream">{formatInr(p.amount)}</span>
        </span>
      ))}
    </span>
  );
}

function shortPrice(item: MenuItem) {
  if (item.prices.length === 0) return "Ask today's price";
  const min = Math.min(...item.prices.map((p) => p.amount));
  return item.prices.length > 1 ? `from ${formatInr(min)}` : formatInr(min);
}

function Placeholder({ name, small = false }: { name: string; small?: boolean }) {
  // Typographic plate for dishes without a photo.
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_30%,#3a2618,#16120f)]">
      <span className={`font-display text-ember italic ${small ? "text-2xl" : "text-6xl"}`}>{initials}</span>
    </div>
  );
}
