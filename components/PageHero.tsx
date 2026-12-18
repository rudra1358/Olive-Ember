import Image from "next/image";
import type { ReactNode } from "react";

/** Banner at the top of inner pages: photo, eyebrow, title, short intro. */
export function PageHero({
  eyebrow,
  title,
  intro,
  image,
  imageAlt,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  intro?: string;
  image: string;
  imageAlt: string;
  children?: ReactNode;
}) {
  return (
    <section className="grain relative isolate flex min-h-[62vh] items-end overflow-hidden pt-40 pb-16 md:min-h-[68vh] md:pb-24">
      <Image
        src={image}
        alt={imageAlt}
        fill
        priority
        sizes="100vw"
        className="-z-10 animate-settle object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/70 to-ink/40" />
      <div className="wrap">
        <p className="eyebrow animate-rise">{eyebrow}</p>
        <h1 className="h-display mt-5 max-w-4xl animate-rise [animation-delay:120ms]">{title}</h1>
        {intro && <p className="lede mt-6 max-w-2xl animate-rise text-cream/80 [animation-delay:240ms]">{intro}</p>}
        {children && <div className="mt-8 animate-rise [animation-delay:360ms]">{children}</div>}
      </div>
    </section>
  );
}
