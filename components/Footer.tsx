import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { site } from "@/data/site";
import type { Settings } from "@/lib/types";
import { directionsHref } from "@/lib/format";
import { contactLinks } from "./ContactButtons";
import { EmberMark, InstagramIcon, WhatsAppIcon } from "./icons";

export function Footer({ settings, year }: { settings: Settings; year: number }) {
  const links = contactLinks(settings);
  return (
    <footer className="relative overflow-hidden border-t border-line bg-coal">
      {/* Oversized wordmark, decorative */}
      <div aria-hidden className="pointer-events-none absolute -bottom-[0.18em] left-1/2 -translate-x-1/2 font-display text-[22vw] leading-none whitespace-nowrap text-cream/[0.03] select-none">
        Olive &amp; Ember
      </div>

      <div className="wrap relative grid gap-12 py-20 md:grid-cols-12">
        <div className="md:col-span-4">
          <Link href="/" className="flex items-center gap-2.5">
            <EmberMark className="h-9 w-9 text-cream" />
            <span className="font-display text-2xl">
              Olive <em className="text-ember">&amp;</em> Ember
            </span>
          </Link>
          <p className="mt-5 max-w-xs leading-relaxed text-muted">{site.tagline}. One fire, two kitchens, in the heart of {site.city}.</p>
          <div className="mt-6 flex gap-3">
            {links.whatsapp && (
              <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="grid h-11 w-11 place-items-center rounded-full border border-line transition-colors hover:border-ember hover:text-ember">
                <WhatsAppIcon className="h-5 w-5" />
              </a>
            )}
            {settings.instagram && (
              <a href={settings.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="grid h-11 w-11 place-items-center rounded-full border border-line transition-colors hover:border-ember hover:text-ember">
                <InstagramIcon className="h-5 w-5" />
              </a>
            )}
          </div>
        </div>

        <nav aria-label="Footer" className="md:col-span-2">
          <h2 className="mb-5 font-sans text-xs font-bold tracking-[0.2em] text-cream uppercase">Explore</h2>
          <ul className="space-y-3 text-muted">
            {site.nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="link-underline hover:text-cream">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="md:col-span-3">
          <h2 className="mb-5 font-sans text-xs font-bold tracking-[0.2em] text-cream uppercase">Hours</h2>
          <dl className="space-y-3 text-muted">
            {settings.hours.map((h) => (
              <div key={h.days}>
                <dt className="text-cream/90">{h.days}</dt>
                <dd>{h.time}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="md:col-span-3">
          <h2 className="mb-5 font-sans text-xs font-bold tracking-[0.2em] text-cream uppercase">Find us</h2>
          <ul className="space-y-4 text-muted">
            {settings.address && (
              <li>
                <a href={directionsHref(settings.mapQuery || settings.address)} target="_blank" rel="noopener noreferrer" className="flex gap-3 hover:text-cream">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ember" aria-hidden />
                  {settings.address}
                </a>
              </li>
            )}
            {links.phone && (
              <li>
                <a href={links.phone} className="flex gap-3 hover:text-cream">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-ember" aria-hidden />
                  {links.phoneLabel}
                </a>
              </li>
            )}
            {settings.email && (
              <li>
                <a href={`mailto:${settings.email}`} className="flex gap-3 break-all hover:text-cream">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-ember" aria-hidden />
                  {settings.email}
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="relative border-t border-line">
        <div className="wrap flex flex-col gap-3 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {site.name}.{site.demo.enabled && " Demo website with sample content."}
          </p>
          <ul className="flex gap-6">
            <li>
              <Link href="/privacy-policy" className="link-underline hover:text-cream">Privacy</Link>
            </li>
            <li>
              <Link href="/terms" className="link-underline hover:text-cream">Terms</Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
