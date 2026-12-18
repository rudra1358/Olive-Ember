"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, UtensilsCrossed } from "lucide-react";
import { signOut } from "@/app/admin/actions";
import { EmberMark } from "@/components/icons";

const TABS = [
  { href: "/admin/inventory", label: "Dashboard" },
  { href: "/admin/inventory/forecast", label: "Forecast" },
  { href: "/admin/inventory/ingredients", label: "Ingredients" },
  { href: "/admin/inventory/recipes", label: "Recipes" },
  { href: "/admin/inventory/count", label: "Daily count" },
  { href: "/admin/inventory/sales", label: "Sales" },
  { href: "/admin/inventory/import", label: "Import" },
  { href: "/admin/inventory/purchases", label: "Purchases" },
  { href: "/admin/inventory/variance", label: "Variance" },
] as const;

/** Top bar for every /admin/inventory page: brand, section tabs, back to the menu editor, sign out. */
export function InventoryHeader() {
  const pathname = usePathname();
  const activeRef = useRef<HTMLAnchorElement>(null);

  // On a phone the tabs scroll sideways: keep the current one in view.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ink/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        <EmberMark className="h-7 w-7 shrink-0 text-cream" />
        <div className="min-w-0">
          <p className="truncate font-display text-lg leading-tight">Inventory</p>
          <p className="truncate text-xs text-muted">Olive &amp; Ember</p>
        </div>
        <a href="/admin" className="btn btn-ghost btn-sm ml-auto">
          <UtensilsCrossed className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Menu editor</span>
        </a>
        <form
          action={async () => {
            await signOut();
            window.location.reload();
          }}
        >
          <button type="submit" className="btn btn-ghost btn-sm" aria-label="Sign out">
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </form>
      </div>
      <nav aria-label="Inventory sections" className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
        {TABS.map((t) => {
          const active = t.href === "/admin/inventory" ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              ref={active ? activeRef : undefined}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${active ? "border-ember text-cream" : "border-transparent text-muted hover:text-cream"}`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
