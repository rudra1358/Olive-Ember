"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

type Shot = { src: string; alt: string; kind: string };

export function GalleryGrid({ shots, kinds }: { shots: readonly Shot[]; kinds: readonly string[] }) {
  const [kind, setKind] = useState("All");
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastTrigger = useRef<HTMLElement | null>(null);

  const list = kind === "All" ? shots : shots.filter((s) => s.kind === kind);

  const close = useCallback(() => {
    setOpen(null);
    lastTrigger.current?.focus();
  }, []);
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + list.length) % list.length)), [list.length]);

  useEffect(() => {
    if (open === null) return;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "Tab") {
        // Keep focus inside the lightbox.
        const els = Array.from(document.querySelectorAll<HTMLElement>("[data-lightbox] button"));
        const i = els.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        els[(i + (e.shiftKey ? -1 : 1) + els.length) % els.length]?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close, step]);

  const current = open !== null ? list[open] : null;

  return (
    <>
      <div role="group" aria-label="Filter photos" className="no-scrollbar mb-12 flex gap-2 overflow-x-auto">
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={`h-11 shrink-0 rounded-full border px-5 text-xs font-bold tracking-[0.14em] uppercase transition-colors ${
              kind === k ? "border-cream bg-cream text-ink" : "border-line text-muted hover:border-cream/50 hover:text-cream"
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      <p className="sr-only" aria-live="polite">
        Showing {list.length} photos
      </p>

      <ul className="columns-1 gap-4 sm:columns-2 lg:columns-3">
        {list.map((s, i) => (
          <li key={s.src} className="mb-4 break-inside-avoid animate-fade">
            <button
              type="button"
              onClick={(e) => {
                lastTrigger.current = e.currentTarget;
                setOpen(i);
              }}
              className="group frame relative block w-full cursor-zoom-in"
              aria-label={`Open photo: ${s.alt}`}
            >
              <Image
                src={s.src}
                alt={s.alt}
                width={800}
                height={i % 3 === 0 ? 1000 : i % 3 === 1 ? 600 : 800}
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="h-auto w-full object-cover"
                style={{ aspectRatio: i % 3 === 0 ? "4/5" : i % 3 === 1 ? "4/3" : "1/1" }}
              />
              <span className="absolute inset-x-0 bottom-0 translate-y-2 bg-gradient-to-t from-ink/90 to-transparent p-5 pt-12 text-left text-sm opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                <span className="block text-[11px] tracking-[0.2em] text-ember uppercase">{s.kind}</span>
                {s.alt}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {current && (
        <div
          data-lightbox
          role="dialog"
          aria-modal="true"
          aria-label={current.alt}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/95 p-4 backdrop-blur-sm animate-fade"
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          <div className="relative h-[80vh] w-full max-w-5xl">
            <Image src={current.src} alt={current.alt} fill sizes="100vw" className="object-contain" />
          </div>
          <p className="absolute bottom-6 left-1/2 w-[90%] -translate-x-1/2 text-center text-sm text-muted">
            {current.alt} · {open! + 1} / {list.length}
          </p>
          <button ref={closeRef} type="button" onClick={close} aria-label="Close" className="absolute top-5 right-5 grid h-12 w-12 place-items-center rounded-full border border-line hover:border-cream">
            <X className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className="absolute top-1/2 left-3 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-line bg-ink/60 hover:border-cream md:left-6">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="Next photo" className="absolute top-1/2 right-3 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-line bg-ink/60 hover:border-cream md:right-6">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </>
  );
}
