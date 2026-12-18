"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Lock } from "lucide-react";
import { signIn, type SignInState } from "@/app/admin/actions";

export function SignInForm() {
  const router = useRouter();
  const [state, action, pending] = useActionState<SignInState, FormData>(async (prev, fd) => {
    const res = await signIn(prev, fd);
    return { ...res, done: !res.error } as SignInState & { done?: boolean };
  }, {});

  useEffect(() => {
    if ((state as { done?: boolean }).done) router.refresh();
  }, [state, router]);

  return (
    <form action={action} className="border border-line bg-coal p-8">
      <h1 className="flex items-center gap-3 font-display text-3xl">
        <Lock className="h-6 w-6 text-ember" aria-hidden /> Sign in
      </h1>
      <p className="mt-3 text-sm text-muted">Edit the menu, prices, contact numbers and opening hours.</p>
      <label htmlFor="password" className="label mt-8">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        aria-invalid={!!state.error}
        aria-describedby={state.error ? "pw-error" : undefined}
        className="field"
      />
      {state.error && (
        <p id="pw-error" role="alert" className="mt-3 text-sm text-chili">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-ember mt-6 w-full disabled:opacity-60">
        {pending ? "Checking…" : "Sign in"}
      </button>
    </form>
  );
}
