import { isAdmin } from "@/lib/admin-guard";
import { todayIST } from "@/lib/inventory/dates";
import { sampleBillingExport } from "@/lib/inventory/seed";

// GET /admin/inventory/import/sample-export → a sample billing-system CSV for the last 2 days,
// matching the sample data (which leaves those 2 days out), to try the Import page with.

export async function GET() {
  if (!(await isAdmin())) return new Response("Sign in at /admin first.", { status: 401 });
  const { filename, csv } = sampleBillingExport(todayIST());
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
