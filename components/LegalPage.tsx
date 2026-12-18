import type { ReactNode } from "react";
import { site } from "@/data/site";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="wrap max-w-3xl pt-44 pb-28">
      <p className="eyebrow">Legal</p>
      <h1 className="h2 mt-5">{title}</h1>
      <p className="mt-4 text-sm text-muted">Last updated {updated}</p>
      {site.demo.enabled && (
        <p className="mt-8 border-l-2 border-ember bg-coal p-5 text-sm leading-relaxed text-muted">
          This is a demo website. The text below describes how this site actually works, and is a starting draft for the restaurant
          owner to review with their own adviser before going live.
        </p>
      )}
      <div className="mt-12 space-y-10 leading-relaxed text-muted [&_h2]:mb-4 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-cream [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_strong]:text-cream [&_ul]:space-y-2">
        {children}
      </div>
    </article>
  );
}
