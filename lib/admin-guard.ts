import "server-only";

import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "./admin-auth";

// The one place that answers "is the owner signed in?" for pages and server actions under
// /admin. Call it in EVERY page body and EVERY server action: a layout check alone is not
// enough, because layouts don't re-run on client-side navigation and server actions can be
// called directly.

export async function isAdmin(): Promise<boolean> {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}
