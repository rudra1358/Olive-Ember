import type { Price } from "./types";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export const formatInr = (amount: number) => inr.format(amount);

export function priceText(prices: Price[]): string {
  if (prices.length === 0) return "Ask today's price";
  return prices.map((p) => (p.label ? `${p.label} ${formatInr(p.amount)}` : formatInr(p.amount))).join(" · ");
}

/** tel: link from a cleaned number. */
export const telHref = (phone: string) => `tel:${phone}`;

/** Human-friendly display of an Indian number; falls back to the raw value. */
export function displayPhone(phone: string): string {
  const m = phone.match(/^\+?91(\d{5})(\d{5})$/);
  if (m) return `+91 ${m[1]} ${m[2]}`;
  return phone;
}

/** WhatsApp click-to-chat link with a pre-filled message. */
export function whatsappHref(number: string, message: string): string {
  const digits = number.replace(/\D/g, "");
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}

export function mapEmbedSrc(query: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}

export function directionsHref(query: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
}
