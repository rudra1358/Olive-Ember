import type { SVGProps } from "react";

/** WhatsApp glyph (lucide has no brand icons). */
export function WhatsAppIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44a9.4 9.4 0 0 1 6.68 2.77 9.38 9.38 0 0 1 2.76 6.68c0 5.2-4.24 9.43-9.46 9.43m8.04-17.47A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.65l6.04-1.58a11.33 11.33 0 0 0 5.42 1.38h.01c6.27 0 11.37-5.1 11.37-11.37 0-3.04-1.18-5.9-3.33-8.05" />
    </svg>
  );
}

/** Brand mark: a flame inside an olive leaf outline. */
export function EmberMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
      <path
        d="M16 2.5c5.8 5 9 10.2 9 15.4C25 23.5 21 28 16 28S7 23.5 7 17.9C7 12.7 10.2 7.5 16 2.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M16 12c2.5 2.6 3.8 4.9 3.8 7.1 0 2.4-1.7 4.2-3.8 4.2s-3.8-1.8-3.8-4.2c0-1.4.6-2.6 1.6-3.6.3 1.2 1 1.9 1.8 1.9-.6-1.8-.2-3.6.4-5.4Z"
        fill="#ec7a43"
      />
    </svg>
  );
}

export function DietMark({ diet, className = "" }: { diet: "veg" | "egg" | "nonveg"; className?: string }) {
  // Indian food marks: square outline with a dot (veg green, egg yellow) or triangle (non-veg).
  const color = diet === "veg" ? "var(--color-olive)" : diet === "egg" ? "var(--color-egg)" : "var(--color-chili)";
  return (
    <svg viewBox="0 0 14 14" className={`h-3.5 w-3.5 shrink-0 ${className}`} aria-hidden="true">
      <rect x="0.75" y="0.75" width="12.5" height="12.5" rx="1.5" fill="none" stroke={color} strokeWidth="1.5" />
      {diet === "nonveg" ? (
        <path d="M7 3.6 10.3 9.6H3.7Z" fill={color} />
      ) : (
        <circle cx="7" cy="7" r="3" fill={color} />
      )}
    </svg>
  );
}

export function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
