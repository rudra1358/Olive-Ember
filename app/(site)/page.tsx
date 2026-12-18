import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowDown, Clock, Flame } from "lucide-react";
import { ContactButtons, contactLinks } from "@/components/ContactButtons";
import { DietMark } from "@/components/icons";
import { Photo } from "@/components/Photo";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { gallery, sampleReviews, site } from "@/data/site";
import { photos } from "@/data/photos";
import { getSiteContent } from "@/lib/content-store";
import { priceText } from "@/lib/format";

export default async function HomePage() {
  const { menu, settings } = await getSiteContent();
  const visible = menu.flatMap((c) => c.items.filter((i) => !i.hidden).map((i) => ({ ...i, category: c.name })));
  const picks = visible.filter((i) => i.chefsPick).slice(0, 5);
  const signature = picks.length >= 3 ? picks : visible.filter((i) => i.image).slice(0, 5);
  const marquee = visible.slice(0, 14).map((i) => i.name);
  const links = contactLinks(settings);

  return (
    <>
      {/* ── Hero ── */}
      <section className="grain relative isolate flex min-h-[100svh] items-end overflow-hidden pt-36 pb-20 md:items-center md:pb-0">
        <Image
          src={site.hero.image}
          alt="Warmly lit dining room with wooden tables"
          fill
          priority
          sizes="100vw"
          className="-z-10 animate-settle object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_30%_60%,rgb(14_12_10/0.35),rgb(14_12_10/0.9)_70%)]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-ink to-transparent" />

        <div className="wrap">
          <p className="eyebrow animate-rise">{site.hero.eyebrow}</p>
          <h1 className="h-display mt-6 max-w-[15ch] animate-rise [animation-delay:120ms]">
            Cooked over <em className="text-ember">open flame</em>, served with heart
          </h1>
          <p className="lede mt-7 max-w-xl animate-rise text-cream/85 [animation-delay:240ms]">{site.hero.subtitle}</p>
          <div className="mt-10 flex flex-wrap gap-3 animate-rise [animation-delay:360ms]">
            <Link href="/menu" className="btn btn-ember">
              Explore the menu <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <ContactButtons settings={settings} whatsappLabel="Say hello" />
            {!links.whatsapp && !links.phone && (
              <Link href="/about" className="btn btn-ghost">
                Our story
              </Link>
            )}
          </div>
        </div>

        <a
          href="#story"
          aria-label="Scroll to our story"
          className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 animate-fade flex-col items-center gap-2 text-[11px] tracking-[0.3em] text-muted uppercase [animation-delay:900ms] md:flex"
        >
          Scroll
          <ArrowDown className="h-4 w-4 animate-bounce" aria-hidden />
        </a>
      </section>

      {/* ── Marquee of dishes ── */}
      <div className="overflow-hidden border-y border-line bg-coal py-5" aria-hidden>
        <div className="flex w-max animate-marquee gap-10 font-display text-2xl text-cream/70 italic md:text-3xl">
          {[...marquee, ...marquee].map((name, i) => (
            <span key={i} className="flex items-center gap-10 whitespace-nowrap">
              {name}
              <Flame className="h-5 w-5 text-ember" />
            </span>
          ))}
        </div>
      </div>

      {/* ── Story ── */}
      <section id="story" className="section overflow-hidden">
        <div className="wrap grid items-center gap-14 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Reveal variant="clip" className="frame aspect-[4/5] w-[78%]">
              <Image src={photos.chefPass} alt="Chef plating a dish under copper lamps" fill sizes="(min-width: 768px) 40vw, 78vw" className="object-cover" />
            </Reveal>
            <Reveal variant="clip" delay={200} className="frame absolute right-0 -bottom-10 aspect-square w-[46%] border-8 border-ink">
              <Image src={photos.choppingHerbs} alt="Fresh herbs being chopped" fill sizes="(min-width: 768px) 24vw, 46vw" className="object-cover" />
            </Reveal>
            <div className="absolute top-8 -left-3 hidden rotate-180 text-xs tracking-[0.4em] text-muted uppercase [writing-mode:vertical-rl] md:block">
              Since the first fire
            </div>
          </div>

          <Reveal className="md:col-span-5 md:col-start-8">
            <p className="eyebrow">Our story</p>
            <h2 className="h2 mt-5">
              One fire.
              <br />
              <em className="text-ember">Two kitchens.</em>
            </h2>
            <p className="lede mt-6">
              We built Olive &amp; Ember around a single wood-fired oven and a clay tandoor, side by side. Neapolitan dough and naan, smoked
              paneer and charred lemons. Two traditions that both believe fire makes food better.
            </p>
            <p className="mt-5 leading-relaxed text-muted">
              Everything is cooked to order in an open kitchen, so you can watch your pizza blister in ninety seconds or your tikka catch
              the coals.
            </p>
            <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-line pt-8">
              {[
                ["450°", "Oven temperature"],
                ["90s", "Per pizza"],
                ["8 hr", "Slow ragù"],
              ].map(([n, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-display text-4xl text-cream">{n}</dd>
                  <dd className="mt-1 text-xs tracking-wider text-muted uppercase">{l}</dd>
                </div>
              ))}
            </dl>
            <Link href="/about" className="mt-10 inline-flex items-center gap-2 text-sm font-bold tracking-[0.14em] text-ember uppercase">
              <span className="link-underline">Read our story</span> <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── Signature dishes ── */}
      <section className="section bg-coal">
        <div className="wrap">
          <SectionHeading
            eyebrow="Chef's selection"
            title={
              <>
                Plates we&rsquo;re <em className="text-ember">known for</em>
              </>
            }
            intro="A few favourites from the pass. The full menu has plenty more."
            action={
              <Link href="/menu" className="btn btn-ghost self-start md:self-auto">
                Full menu <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />

          <div className="grid gap-5 md:grid-cols-6 md:grid-rows-2">
            {signature.map((dish, i) => (
              <Reveal
                key={dish.id}
                delay={i * 90}
                className={`group relative overflow-hidden bg-char ${
                  i === 0 ? "md:col-span-3 md:row-span-2" : i < 3 ? "md:col-span-3" : "md:col-span-3 lg:col-span-3"
                } ${i > 2 ? "hidden lg:block" : ""}`}
              >
                <Link href={`/menu#${dish.id}`} className="block h-full">
                  <div className={`frame relative ${i === 0 ? "aspect-[4/5] md:aspect-auto md:h-full" : "aspect-[16/9]"}`}>
                    {dish.image ? (
                      <Photo src={dish.image} alt={dish.name} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center font-display text-5xl text-ember/40 italic">{dish.name}</div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
                      <p className="flex items-center gap-2 text-xs tracking-[0.18em] text-ember uppercase">
                        {dish.diet && <DietMark diet={dish.diet} />} {dish.category}
                      </p>
                      <h3 className={`mt-2 ${i === 0 ? "text-4xl md:text-5xl" : "text-2xl md:text-3xl"}`}>{dish.name}</h3>
                      {i === 0 && <p className="mt-3 max-w-md text-cream/80">{dish.description}</p>}
                      <p className="mt-3 text-sm font-semibold text-cream/90">{priceText(dish.prices)}</p>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Fire statement ── */}
      <section className="relative isolate overflow-hidden py-40 md:py-56">
        <Image src={photos.chefFire} alt="" fill sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-ink/75" />
        <Reveal className="wrap text-center">
          <Flame className="mx-auto h-8 w-8 text-ember" aria-hidden />
          <blockquote className="mx-auto mt-8 max-w-4xl font-display text-[clamp(32px,4.5vw,60px)] leading-[1.12]">
            &ldquo;If it hasn&rsquo;t met the flame, it isn&rsquo;t <em className="text-ember">finished</em> yet.&rdquo;
          </blockquote>
          <p className="mt-8 text-sm tracking-[0.24em] text-muted uppercase">The kitchen&rsquo;s only rule</p>
        </Reveal>
      </section>

      {/* ── Reviews (demo only, clearly labelled) ── */}
      {site.demo.enabled && (
        <section className="section">
          <div className="wrap">
            <SectionHeading
              eyebrow="Kind words"
              title="What guests tell us"
              intro="Sample reviews for this demo. A live site shows real, attributed reviews only."
              align="center"
            />
            <div className="grid gap-px bg-line md:grid-cols-3">
              {sampleReviews.map((r, i) => (
                <Reveal key={i} delay={i * 120} as="figure" className="flex flex-col bg-ink p-8 md:p-10">
                  <span aria-hidden className="font-display text-7xl leading-none text-ember">&ldquo;</span>
                  <blockquote className="mt-2 flex-1 text-lg leading-relaxed text-cream/90">{r.quote}</blockquote>
                  <figcaption className="mt-8 text-sm text-muted">
                    <span className="text-cream">{r.name}</span> · {r.source}
                  </figcaption>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Say hello ── */}
      <section className="section bg-coal">
        <div className="wrap grid items-center gap-14 md:grid-cols-2">
          <Reveal>
            <p className="eyebrow">Drop by or say hello</p>
            <h2 className="h2 mt-5">
              No forms. <em className="text-ember">Just talk to us.</em>
            </h2>
            <p className="lede mt-6 max-w-lg">
              Questions about the menu, a birthday table, a dietary need? Tap to call or send a WhatsApp, and you&rsquo;ll reach a real
              person in the restaurant.
            </p>
            <ContactButtons settings={settings} className="mt-9" />
            {!links.whatsapp && !links.phone && (
              <Link href="/contact" className="btn btn-ember mt-9">
                How to find us <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
          </Reveal>
          <Reveal delay={150} className="border border-line p-8 md:p-12">
            <p className="flex items-center gap-3 text-xs font-bold tracking-[0.2em] text-ember uppercase">
              <Clock className="h-4 w-4" aria-hidden /> Opening hours
            </p>
            <dl className="mt-6 divide-y divide-line">
              {settings.hours.map((h) => (
                <div key={h.days} className="flex flex-wrap items-baseline justify-between gap-2 py-4">
                  <dt className="font-display text-xl">{h.days}</dt>
                  <dd className="text-muted">{h.time}</dd>
                </div>
              ))}
            </dl>
            {settings.address && <p className="mt-6 text-sm text-muted">{settings.address}</p>}
          </Reveal>
        </div>
      </section>

      {/* ── Gallery teaser ── */}
      <section className="section">
        <div className="wrap">
          <SectionHeading
            eyebrow="Gallery"
            title="A look inside"
            action={
              <Link href="/gallery" className="btn btn-ghost self-start md:self-auto">
                View gallery <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />
          <div className="grid auto-rows-[160px] grid-cols-2 gap-3 md:auto-rows-[220px] md:grid-cols-4 md:gap-4">
            {gallery.slice(0, 6).map((g, i) => (
              <Reveal
                key={g.src}
                variant="clip"
                delay={i * 80}
                className={`frame ${i === 0 ? "col-span-2 row-span-2" : ""} ${i === 3 ? "md:row-span-2" : ""}`}
              >
                <Image src={g.src} alt={g.alt} fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover" />
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
