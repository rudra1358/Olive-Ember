import type { Metadata } from "next";
import { GalleryGrid } from "@/components/GalleryGrid";
import { PageHero } from "@/components/PageHero";
import { photos } from "@/data/photos";
import { gallery, galleryKinds, site } from "@/data/site";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Inside Olive & Ember: the dining room, the open kitchen, the food and the coffee bar.",
  alternates: { canonical: "/gallery" },
  openGraph: { title: `Gallery · ${site.name}`, url: "/gallery", images: ["/opengraph-image"] },
};

export default function GalleryPage() {
  return (
    <>
      <PageHero
        eyebrow="Gallery"
        title={
          <>
            A glimpse of the <em className="text-ember">glow</em>
          </>
        }
        intro="The room, the fire, the plates and the people. Tap any photo to see it larger."
        image={photos.diningRoomBright}
        imageAlt="Bright restaurant interior with long tables"
      />
      <section className="section pt-16 md:pt-20">
        <div className="wrap">
          <GalleryGrid shots={gallery} kinds={galleryKinds} />
          {site.demo.enabled && (
            <p className="mt-10 text-center text-sm text-muted">Demo photography from Unsplash. A live site uses the restaurant&rsquo;s own photos.</p>
          )}
        </div>
      </section>
    </>
  );
}
