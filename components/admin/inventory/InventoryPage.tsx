import "server-only";

import type { ReactNode } from "react";
import { io } from "next/cache";
import { AlertTriangle } from "lucide-react";
import { SignInForm } from "@/components/admin/SignInForm";
import { MIN_PASSWORD_LENGTH, adminPassword } from "@/lib/admin-auth";
import { isAdmin } from "@/lib/admin-guard";
import { storeKind } from "@/lib/json-store";
import { todayIST } from "@/lib/inventory/dates";
import { loadDishes, loadInventory } from "@/lib/inventory/store";
import type { DishRef, InventoryData } from "@/lib/inventory/types";

export type InventoryContext = { data: InventoryData; dishes: DishRef[]; today: string };

/**
 * Every /admin/inventory page body goes through this: it checks the owner is signed in
 * BEFORE any inventory data is read, loads the data, and shows a clear message instead of
 * crashing if storage can't be reached. Render it inside a <Suspense> boundary.
 */
export async function renderInventoryPage(render: (ctx: InventoryContext) => ReactNode): Promise<ReactNode> {
  await io(); // request-time only: reads the session cookie and today's date

  if (!adminPassword()) {
    return (
      <Message title="The owner area is switched off">
        Set an <code className="text-cream">ADMIN_PASSWORD</code> of at least {MIN_PASSWORD_LENGTH} characters in the website&rsquo;s
        environment variables, then restart or redeploy.
      </Message>
    );
  }

  if (!(await isAdmin())) {
    return (
      <div className="mx-auto max-w-md py-6">
        <SignInForm />
      </div>
    );
  }

  let ctx: InventoryContext;
  try {
    const [data, dishes] = await Promise.all([loadInventory(), loadDishes()]);
    ctx = { data, dishes, today: todayIST() };
  } catch (err) {
    console.error("[inventory] load failed:", (err as Error).message);
    return (
      <Message title="Can&rsquo;t open the inventory right now">
        The saved inventory or menu couldn&rsquo;t be read, so nothing is shown (to avoid saving over it). Try again in a minute.
        Details: {(err as Error).message}
      </Message>
    );
  }

  return (
    <>
      {storeKind() === "none" && (
        <p className="mb-6 flex gap-3 border border-chili/50 bg-chili/10 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 text-chili" aria-hidden />
          Saving is switched off on this host: add an Upstash Redis database (UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN) and
          redeploy.
        </p>
      )}
      {render(ctx)}
    </>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-xl py-6">
      <h1 className="font-display text-3xl">{title}</h1>
      <p className="mt-4 leading-relaxed text-muted">{children}</p>
    </div>
  );
}
