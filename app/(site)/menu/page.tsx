import type { Metadata } from "next";
import { MenuExplorer } from "@/components/menu/MenuExplorer";
import { PageHero } from "@/components/PageHero";
import { photos } from "@/data/photos";
import { site } from "@/data/site";
import { getSiteContent } from "@/lib/content-store";

export const metadata: Metadata = {
  title: "Menu",
  description: "Small plates, wood-fired pizza, hand-rolled pasta, tandoor and grill, desserts and zero-proof coolers at Olive & Ember.",
  alternates: { canonical: "/menu" },
  openGraph: { title: `Menu · ${site.name}`, url: "/menu", images: ["/opengraph-image"] },
};

export default async function MenuPage() {
  const { menu, settings } = await getSiteContent();
  // Hidden dishes and empty sections never reach the browser.
  const visible = menu
    .map((c) => ({ ...c, items: c.items.filter((i) => !i.hidden) }))
    .filter((c) => c.items.length > 0);

  return (
    <>
      <PageHero
        eyebrow="The menu"
        title={
          <>
            One fire, <em className="text-ember">many plates</em>
          </>
        }
        intro="Mediterranean and Indian cooking from the same flame. Hover a dish to see it, filter by what you fancy, or ask us anything on WhatsApp."
        image={photos.fourCheese}
        imageAlt="Wood-fired pizza fresh from the oven"
      />
      <MenuExplorer menu={visible} whatsapp={settings.whatsapp} priceNote={site.priceNote} />
    </>
  );
}
