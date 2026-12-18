import type { Metadata } from "next";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { contactLinks } from "@/components/ContactButtons";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { InstagramIcon, WhatsAppIcon } from "@/components/icons";
import { photos } from "@/data/photos";
import { site } from "@/data/site";
import { getSiteContent } from "@/lib/content-store";
import { directionsHref, mapEmbedSrc } from "@/lib/format";

export const metadata: Metadata = {
  title: "Contact",
  description: "Call or WhatsApp Olive & Ember, check opening hours and get directions.",
  alternates: { canonical: "/contact" },
  openGraph: { title: `Contact · ${site.name}`, url: "/contact", images: ["/opengraph-image"] },
};

export default async function ContactPage() {
  const { settings } = await getSiteContent();
  const links = contactLinks(settings);
  const mapQuery = settings.mapQuery || settings.address;

  const channels = [
    links.whatsapp && {
      href: links.whatsapp,
      external: true,
      icon: <WhatsAppIcon className="h-7 w-7" />,
      label: "WhatsApp",
      value: "Say hello",
      note: "Opens WhatsApp with a hello message ready to send.",
      accent: "group-hover:border-[#2fae6c] group-hover:text-[#5fd394]",
    },
    links.phone && {
      href: links.phone,
      external: false,
      icon: <Phone className="h-7 w-7" strokeWidth={1.5} />,
      label: "Call us",
      value: links.phoneLabel,
      note: "Tap to call. We pick up during opening hours.",
      accent: "group-hover:border-ember group-hover:text-ember",
    },
    settings.email && {
      href: `mailto:${settings.email}`,
      external: false,
      icon: <Mail className="h-7 w-7" strokeWidth={1.5} />,
      label: "Email",
      value: settings.email,
      note: "For events, collaborations and anything longer.",
      accent: "group-hover:border-ember group-hover:text-ember",
    },
    settings.instagram && {
      href: settings.instagram,
      external: true,
      icon: <InstagramIcon className="h-7 w-7" />,
      label: "Instagram",
      value: "Follow along",
      note: "Specials, new dishes and the occasional oven selfie.",
      accent: "group-hover:border-ember group-hover:text-ember",
    },
  ].filter(Boolean) as {
    href: string;
    external: boolean;
    icon: React.ReactNode;
    label: string;
    value: string;
    note: string;
    accent: string;
  }[];

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title={
          <>
            Come in, or <em className="text-ember">just say hello</em>
          </>
        }
        intro="No forms to fill. Tap to call us or send a WhatsApp, and you'll reach a real person at the restaurant."
        image={photos.guestDining}
        imageAlt="Guest dining in warm evening light"
      />

      <section className="section pt-16 md:pt-24">
        <div className="wrap">
          {channels.length > 0 ? (
            <div className={`grid gap-4 ${channels.length > 2 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-2"}`}>
              {channels.map((c, i) => (
                <Reveal key={c.label} delay={i * 90}>
                  <a
                    href={c.href}
                    {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="group flex h-full flex-col border border-line bg-coal p-8 transition-colors hover:bg-char"
                  >
                    <span className={`grid h-14 w-14 place-items-center rounded-full border border-line transition-colors ${c.accent}`}>{c.icon}</span>
                    <span className="mt-8 text-xs font-bold tracking-[0.2em] text-muted uppercase">{c.label}</span>
                    <span className="mt-2 flex items-center gap-2 font-display text-2xl break-all">
                      {c.value}
                      <ArrowUpRight className="h-5 w-5 shrink-0 text-ember transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" aria-hidden />
                    </span>
                    <span className="mt-3 text-sm leading-relaxed text-muted">{c.note}</span>
                  </a>
                </Reveal>
              ))}
            </div>
          ) : (
            <p className="border border-line bg-coal p-8 text-muted">Phone and WhatsApp details will appear here shortly.</p>
          )}

          <div className="mt-20 grid gap-12 md:grid-cols-12">
            <Reveal className="md:col-span-5">
              <p className="eyebrow">Visit</p>
              <h2 className="h2 mt-5">Find the fire</h2>
              {settings.address && (
                <p className="mt-6 flex gap-3 text-lg text-muted">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-ember" aria-hidden /> {settings.address}
                </p>
              )}
              {mapQuery && (
                <a href={directionsHref(mapQuery)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-8">
                  Get directions <ArrowUpRight className="h-4 w-4" aria-hidden />
                </a>
              )}

              <div className="mt-14 border-t border-line pt-10">
                <p className="flex items-center gap-3 text-xs font-bold tracking-[0.2em] text-ember uppercase">
                  <Clock className="h-4 w-4" aria-hidden /> Opening hours
                </p>
                <dl className="mt-4 divide-y divide-line">
                  {settings.hours.map((h) => (
                    <div key={h.days} className="flex flex-wrap items-baseline justify-between gap-2 py-4">
                      <dt className="font-display text-xl">{h.days}</dt>
                      <dd className="text-muted">{h.time}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Reveal>

            {mapQuery && (
              <Reveal delay={150} className="md:col-span-7">
                <div className="relative h-[420px] overflow-hidden border border-line bg-coal md:h-full md:min-h-[520px]">
                  <iframe
                    title={`Map: ${mapQuery}`}
                    src={mapEmbedSrc(mapQuery)}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="absolute inset-0 h-full w-full grayscale-[0.6] invert-[0.92] hue-rotate-180"
                  />
                </div>
                {site.demo.enabled && <p className="mt-3 text-xs text-muted">Demo location: the map shows the approximate area only.</p>}
              </Reveal>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
