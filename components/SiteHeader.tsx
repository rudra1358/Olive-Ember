"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu as MenuIcon, Phone, X } from "lucide-react";
import { site } from "@/data/site";
import { EmberMark, WhatsAppIcon } from "./icons";

type Props = {
  whatsappLink: string | null;
  phoneLink: string | null;
  announcement: string;
};

export function SiteHeader({ whatsappLink, phoneLink, announcement }: Props) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [headerHeight, setHeaderHeight] = useState(120);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Publish the header's height as --header-h for sticky toolbars and anchor offsets.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--header-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Close the mobile menu on navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  // Mobile menu: lock scroll, Esc to close, keep focus inside.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const toggle = toggleRef.current;
    document.body.style.overflow = "hidden";
    setHeaderHeight(headerRef.current?.offsetHeight ?? 120);
    const focusables = () =>
      Array.from(panel?.querySelectorAll<HTMLElement>("a,button") ?? []).filter((el) => !el.hasAttribute("disabled"));
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle?.focus();
      }
      if (e.key === "Tab") {
        const list = [toggle!, ...focusables()];
        const i = list.indexOf(document.activeElement as HTMLElement);
        const next = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : i === list.length - 1 ? 0 : i + 1;
        e.preventDefault();
        list[next]?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const solid = scrolled || open;

  return (
    <header ref={headerRef} className="fixed inset-x-0 top-0 z-50">
      {site.demo.enabled && (
        <div className="bg-cream text-ink">
          <p className="wrap py-1.5 text-center text-[11px] font-semibold tracking-[0.12em] uppercase">
            <span className="hidden sm:inline">{site.demo.label}</span>
            <span className="sm:hidden">{site.demo.shortLabel}</span>
          </p>
        </div>
      )}
      {announcement && (
        <div className="border-b border-line bg-ember-deep text-white">
          <p className="wrap py-2 text-center text-[13px] font-medium">{announcement}</p>
        </div>
      )}

      <div
        className={`transition-[background-color,border-color,backdrop-filter] duration-500 ${
          solid ? "border-b border-line bg-ink/95 backdrop-blur-md" : "border-b border-transparent bg-gradient-to-b from-ink/70 to-transparent"
        }`}
      >
        <nav
          aria-label="Main"
          className={`wrap flex items-center justify-between gap-6 transition-[height] duration-500 ${scrolled ? "h-[68px]" : "h-[84px]"}`}
        >
          <Link href="/" className="flex items-center gap-2.5" aria-label={`${site.name}, home`}>
            <EmberMark className="h-8 w-8 text-cream" />
            <span className="font-display text-[22px] leading-none tracking-tight">
              Olive <em className="text-ember">&amp;</em> Ember
            </span>
          </Link>

          <ul className="hidden items-center gap-9 lg:flex">
            {site.nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`relative py-2 text-[13px] font-semibold tracking-[0.14em] uppercase transition-colors hover:text-cream ${
                    isActive(item.href) ? "text-cream" : "text-muted"
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute inset-x-0 -bottom-0.5 h-px origin-left bg-ember transition-transform duration-500 ${
                      isActive(item.href) ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            {phoneLink && (
              <a href={phoneLink} className="btn btn-ghost btn-sm hidden md:inline-flex" aria-label="Call us">
                <Phone className="h-4 w-4" aria-hidden /> Call
              </a>
            )}
            {whatsappLink ? (
              <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="btn btn-ember btn-sm hidden sm:inline-flex">
                <WhatsAppIcon className="h-4 w-4" /> Enquire
              </a>
            ) : (
              <Link href="/menu" className="btn btn-ember btn-sm hidden sm:inline-flex">
                View menu
              </Link>
            )}
            <button
              ref={toggleRef}
              type="button"
              className="-mr-2 grid h-11 w-11 place-items-center lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <X className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
            </button>
          </div>
        </nav>
      </div>

      {open && (
        <div
          id="mobile-menu"
          ref={panelRef}
          className="absolute inset-x-0 top-full overflow-y-auto overscroll-contain bg-ink lg:hidden"
          style={{ height: `calc(100dvh - ${headerHeight}px)` }}
        >
          <div className="wrap flex min-h-full flex-col pt-8 pb-10">
            <ul className="space-y-1">
              {site.nav.map((item, i) => (
                <li key={item.href} className="animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`flex items-baseline gap-4 border-b border-line py-4 font-display text-4xl ${
                      isActive(item.href) ? "text-ember" : "text-cream"
                    }`}
                  >
                    <span className="font-sans text-xs tracking-widest text-muted">0{i + 1}</span>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-auto grid gap-3 pt-10">
              {phoneLink && (
                <a href={phoneLink} className="btn btn-ghost">
                  <Phone className="h-4 w-4" aria-hidden /> Call us
                </a>
              )}
              {whatsappLink && (
                <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
                  <WhatsAppIcon className="h-5 w-5" /> Chat on WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
