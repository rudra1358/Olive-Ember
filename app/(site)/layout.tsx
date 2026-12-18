import { contactLinks } from "@/components/ContactButtons";
import { Footer } from "@/components/Footer";
import { SiteHeader } from "@/components/SiteHeader";
import { WhatsAppIcon } from "@/components/icons";
import { cacheLife } from "next/cache";
import { getSiteContent } from "@/lib/content-store";

async function currentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const { settings } = await getSiteContent();
  const links = contactLinks(settings);
  const year = await currentYear();

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:bg-cream focus:px-4 focus:py-2 focus:text-ink">
        Skip to content
      </a>
      <SiteHeader whatsappLink={links.whatsapp} phoneLink={links.phone} announcement={settings.announcement} />
      <main id="main">{children}</main>
      <Footer settings={settings} year={year} />

      {links.whatsapp && (
        <a
          href={links.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with us on WhatsApp"
          className="group fixed right-5 bottom-5 z-40 flex h-14 items-center gap-0 overflow-hidden rounded-full bg-[#1f7a4a] pr-0 pl-4 text-white shadow-[0_10px_30px_-10px_rgb(0_0_0/0.8)] transition-all duration-500 hover:gap-2 hover:pr-5"
        >
          <WhatsAppIcon className="h-6 w-6 shrink-0" />
          <span className="max-w-0 overflow-hidden text-sm font-semibold whitespace-nowrap transition-[max-width] duration-500 group-hover:max-w-40">
            Say hello
          </span>
          <span className="w-4 shrink-0 group-hover:w-0" />
        </a>
      )}
    </>
  );
}
