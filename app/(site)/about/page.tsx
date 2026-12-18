import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Flame, Leaf, Users } from "lucide-react";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { photos } from "@/data/photos";
import { site } from "@/data/site";

export const metadata: Metadata = {
  title: "About",
  description: "The story of Olive & Ember: a wood-fired oven and a clay tandoor, side by side, in an open kitchen in Ahmedabad.",
  alternates: { canonical: "/about" },
  openGraph: { title: `About · ${site.name}`, url: "/about", images: ["/opengraph-image"] },
};

const pillars = [
  {
    icon: Flame,
    title: "Fire first",
    text: "Nearly everything on the menu meets the flame: the wood-fired oven, the tandoor or the charcoal grill. Fire adds the flavour that no shortcut can.",
  },
  {
    icon: Leaf,
    title: "Market-led",
    text: "Vegetables from growers around Gujarat, herbs picked for the day, dough and pasta made in-house every morning. When something is at its best, it goes on the board.",
  },
  {
    icon: Users,
    title: "Made to share",
    text: "Big tables, small plates, pizzas cut for the middle of the table. We cook the way families in both traditions eat: together, and a little too much.",
  },
];

const day = [
  { time: "07:00", title: "Dough & pasta", text: "Flour, water, salt, time. The pizza dough starts its long rest; pasta is rolled and cut by hand." },
  { time: "10:30", title: "The fires are lit", text: "Oak goes into the oven and charcoal into the tandoor. It takes two hours to reach 450°C." },
  { time: "12:00", title: "Doors open", text: "Lunch service from an open kitchen. Pull up a counter seat and watch the pass." },
  { time: "23:00", title: "Embers", text: "Last orders. The oven cools overnight, and tomorrow it starts again." },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Our story"
        title={
          <>
            Two traditions, <em className="text-ember">one flame</em>
          </>
        }
        intro="Olive & Ember began with a simple idea: a Neapolitan oven and a clay tandoor in the same open kitchen, run by cooks who love both."
        image={photos.kitchenLine}
        imageAlt="Cook working at a busy restaurant kitchen line"
      />

      {/* Story */}
      <section className="section">
        <div className="wrap grid gap-14 md:grid-cols-12">
          <Reveal className="md:col-span-5">
            <p className="eyebrow">How it started</p>
            <h2 className="h2 mt-5">
              A kitchen built around <em className="text-ember">heat</em>
            </h2>
          </Reveal>
          <Reveal delay={120} className="space-y-6 text-lg leading-relaxed text-muted md:col-span-6 md:col-start-7">
            <p>
              Both kitchens taught us the same lesson: the best food in Naples and the best food in old Ahmedabad comes from fire. A
              blistered crust, a smoky kebab, bread puffing against the walls of a tandoor.
            </p>
            <p>
              So we stopped choosing. Our menu moves easily between a margherita and a paneer tikka, between cacio e pepe and a
              chef&rsquo;s thali, because the same cooks are tending the same flame.
            </p>
            <p className="text-cream">The room is warm, the kitchen is open, and the coffee bar is pouring from noon.</p>
          </Reveal>
        </div>

        <div className="wrap mt-20 grid grid-cols-12 gap-4 md:mt-28">
          <Reveal variant="clip" className="frame relative col-span-12 aspect-[16/9] md:col-span-7 md:aspect-auto md:h-[560px]">
            <Image src={photos.diningRoomLamps} alt="Dining room with pendant lamps over long tables" fill sizes="(min-width: 768px) 58vw, 100vw" className="object-cover" />
          </Reveal>
          <div className="col-span-12 grid grid-cols-2 gap-4 md:col-span-5 md:grid-cols-1">
            <Reveal variant="clip" delay={150} className="frame relative aspect-square md:aspect-auto md:h-[272px]">
              <Image src={photos.sharingPlates} alt="Friends passing plates across a table" fill sizes="(min-width: 768px) 40vw, 50vw" className="object-cover" />
            </Reveal>
            <Reveal variant="clip" delay={300} className="frame relative aspect-square md:aspect-auto md:h-[272px]">
              <Image src={photos.barCounter} alt="The coffee bar counter" fill sizes="(min-width: 768px) 40vw, 50vw" className="object-cover" />
            </Reveal>
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="section bg-coal">
        <div className="wrap">
          <SectionHeading eyebrow="What we believe" title="Three things we won't compromise on" align="center" />
          <div className="grid gap-px bg-line md:grid-cols-3">
            {pillars.map((p, i) => (
              <Reveal key={p.title} delay={i * 120} className="bg-coal p-10 md:p-12">
                <p.icon className="h-8 w-8 text-ember" aria-hidden strokeWidth={1.4} />
                <h3 className="mt-8 text-3xl">{p.title}</h3>
                <p className="mt-4 leading-relaxed text-muted">{p.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* A day at the fire */}
      <section className="section">
        <div className="wrap grid gap-14 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="md:sticky md:top-[calc(var(--header-h,84px)+40px)]">
              <SectionHeading eyebrow="A day at the fire" title="From first dough to last ember" />
              <Reveal variant="clip" className="frame relative hidden aspect-[4/5] md:block">
                <Image src={photos.chefFire} alt="Chef cooking over a high flame" fill sizes="40vw" className="object-cover" />
              </Reveal>
            </div>
          </div>
          <ol className="relative md:col-span-6 md:col-start-7">
            <span aria-hidden className="absolute top-2 bottom-2 left-[5px] w-px bg-gradient-to-b from-ember via-line to-transparent" />
            {day.map((d, i) => (
              <Reveal as="li" key={d.time} delay={i * 100} className="relative pb-16 pl-12 last:pb-0">
                <span aria-hidden className="absolute top-2 left-0 h-[11px] w-[11px] rounded-full border-2 border-ember bg-ink" />
                <p className="font-display text-5xl text-ember/80 italic">{d.time}</p>
                <h3 className="mt-3 text-3xl">{d.title}</h3>
                <p className="mt-3 max-w-md leading-relaxed text-muted">{d.text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="relative isolate overflow-hidden py-32">
        <Image src={photos.plateOnTable} alt="" fill sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-ink/80" />
        <Reveal className="wrap text-center">
          <h2 className="h2 mx-auto max-w-3xl">
            Hungry yet? The menu is <em className="text-ember">one click</em> away.
          </h2>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/menu" className="btn btn-ember">
              See the menu <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link href="/contact" className="btn btn-ghost">
              Find us
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
