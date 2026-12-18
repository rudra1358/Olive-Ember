import { Phone } from "lucide-react";
import type { Settings } from "@/lib/types";
import { displayPhone, telHref, whatsappHref } from "@/lib/format";
import { WhatsAppIcon } from "./icons";

export function contactLinks(settings: Settings) {
  return {
    phone: settings.phone ? telHref(settings.phone) : null,
    phoneLabel: settings.phone ? displayPhone(settings.phone) : null,
    whatsapp: settings.whatsapp ? whatsappHref(settings.whatsapp, settings.whatsappMessage) : null,
  };
}

/** Call + WhatsApp buttons. Renders nothing for a number that isn't set yet. */
export function ContactButtons({
  settings,
  className = "",
  callLabel = "Call us",
  whatsappLabel = "Say hello on WhatsApp",
}: {
  settings: Settings;
  className?: string;
  callLabel?: string;
  whatsappLabel?: string;
}) {
  const links = contactLinks(settings);
  if (!links.phone && !links.whatsapp) return null;
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {links.whatsapp && (
        <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
          <WhatsAppIcon className="h-5 w-5" /> {whatsappLabel}
        </a>
      )}
      {links.phone && (
        <a href={links.phone} className="btn btn-ghost">
          <Phone className="h-4 w-4" aria-hidden /> {callLabel}
        </a>
      )}
    </div>
  );
}
