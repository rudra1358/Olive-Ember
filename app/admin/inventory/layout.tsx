import type { Metadata } from "next";
import { InventoryHeader } from "@/components/admin/inventory/InventoryHeader";

// Static frame only (no session read here). Each page checks the session itself, because a
// layout doesn't re-run when moving between pages. See components/admin/inventory/InventoryPage.tsx.

export const metadata: Metadata = {
  title: { template: "%s · Inventory", default: "Inventory" },
  robots: { index: false, follow: false },
};

export default function InventoryLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-32">
      <InventoryHeader />
      <main className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">{children}</main>
    </div>
  );
}
