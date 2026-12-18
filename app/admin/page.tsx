import type { Metadata } from "next";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { Suspense } from "react";
import { AdminEditor } from "@/components/admin/AdminEditor";
import { SignInForm } from "@/components/admin/SignInForm";
import { EmberMark } from "@/components/icons";
import { MIN_PASSWORD_LENGTH, SESSION_COOKIE, adminPassword, verifySession } from "@/lib/admin-auth";
import { loadContent, storeKind, storeLabel } from "@/lib/content-store";

export const metadata: Metadata = {
  title: "Owner editor",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <Suspense fallback={<Shell><p className="text-muted">Loading…</p></Shell>}>
      <AdminGate />
    </Suspense>
  );
}

async function AdminGate() {
  await io(); // request-time only: reads the clock and the session cookie
  const signedIn = verifySession((await cookies()).get(SESSION_COOKIE)?.value);

  if (!adminPassword()) {
    return (
      <Shell>
        <h1 className="font-display text-4xl">Owner editor is switched off</h1>
        <p className="mt-4 max-w-lg leading-relaxed text-muted">
          Set an <code className="text-cream">ADMIN_PASSWORD</code> of at least {MIN_PASSWORD_LENGTH} characters in the website&rsquo;s
          environment variables (<code className="text-cream">.env.local</code> on your computer, or the hosting dashboard), then
          restart or redeploy.
        </p>
      </Shell>
    );
  }

  if (!signedIn) {
    return (
      <Shell>
        <SignInForm />
      </Shell>
    );
  }

  const kind = storeKind();
  const loaded = await loadContent().then(
    (r) => ({ ...r, error: null }),
    (err: Error) => ({ content: null, source: null, error: err }),
  );
  if (loaded.content) {
    return <AdminEditor initial={loaded.content} source={loaded.source} storeLabel={storeLabel(kind)} canSave={kind !== "none"} />;
  }
  {
    const err = loaded.error;
    return (
      <Shell>
        <h1 className="font-display text-4xl">Can&rsquo;t open the editor right now</h1>
        <p className="mt-4 max-w-lg leading-relaxed text-muted">
          The saved menu couldn&rsquo;t be read, so the editor won&rsquo;t open (to avoid overwriting it). The public site keeps showing the
          last good menu. Details: {(err as Error).message}
        </p>
      </Shell>
    );
  }
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 py-16">
      <div className="w-full max-w-md">
        <div className="mb-10 flex items-center gap-2.5">
          <EmberMark className="h-8 w-8 text-cream" />
          <span className="font-display text-xl">
            Olive <em className="text-ember">&amp;</em> Ember
          </span>
          <span className="ml-auto text-xs tracking-[0.2em] text-muted uppercase">Owner</span>
        </div>
        {children}
      </div>
    </main>
  );
}
