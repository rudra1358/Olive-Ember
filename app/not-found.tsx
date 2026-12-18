import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EmberMark } from "@/components/icons";

export default function NotFound() {
  return (
    <main className="wrap flex min-h-dvh flex-col items-start justify-center py-24">
      <Link href="/" className="mb-16 flex items-center gap-2.5" aria-label="Olive & Ember, home">
        <EmberMark className="h-8 w-8 text-cream" />
        <span className="font-display text-[22px]">
          Olive <em className="text-ember">&amp;</em> Ember
        </span>
      </Link>
      <p className="eyebrow">404</p>
      <h1 className="h-display mt-6 max-w-3xl">
        This page went <em className="text-ember">up in smoke</em>.
      </h1>
      <p className="lede mt-6 max-w-lg">The link may be old or mistyped. The menu, at least, is exactly where we left it.</p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/menu" className="btn btn-ember">
          See the menu <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
        <Link href="/" className="btn btn-ghost">
          Back home
        </Link>
      </div>
    </main>
  );
}
