// Brand facts and settings that only a developer changes.
// Contact details, hours and the announcement are owner-editable at /admin
// (starting values: `defaultSettings` below).

import type { Settings } from "@/lib/types";
import { photos } from "./photos";

export const site = {
  name: "Olive & Ember",
  shortName: "Olive & Ember",
  tagline: "Wood-fire kitchen & coffee bar",
  description:
    "Olive & Ember is a wood-fire kitchen in Ahmedabad where Mediterranean and Indian cooking share one open flame: hand-rolled pasta, 90-second pizza, tandoor plates and zero-proof coolers.",
  city: "Ahmedabad",
  locale: "en_IN",
  currency: "INR",
  timeZone: "Asia/Kolkata",
  priceNote: "All prices in ₹ and exclusive of GST.",

  /** Concept / portfolio build: shows a slim banner and labels sample content. */
  demo: {
    enabled: true,
    label: "Concept website: a working demo with sample content",
    shortLabel: "Demo website · sample content",
  },

  hero: {
    eyebrow: "Wood-fire kitchen · Ahmedabad",
    title: "Cooked over open flame, served with heart",
    subtitle:
      "One fire, two kitchens. Mediterranean classics and Indian favourites, from the same 450°C oven to your table.",
    image: photos.diningRoomDark,
  },

  nav: [
    { href: "/", label: "Home" },
    { href: "/menu", label: "Menu" },
    { href: "/about", label: "About" },
    { href: "/gallery", label: "Gallery" },
    { href: "/contact", label: "Contact" },
  ],
} as const;

export const defaultSettings: Settings = {
  // Left empty on purpose: set real numbers at /admin → Contact & hours.
  // While empty, Call and WhatsApp buttons stay hidden rather than dialling a stranger.
  phone: "",
  whatsapp: "",
  whatsappMessage:
    "Hello Olive & Ember! 👋 I found you on your website and would like to know more about your menu and timings.",
  email: "",
  address: "Sindhu Bhavan Road, Bodakdev, Ahmedabad, Gujarat",
  mapQuery: "Sindhu Bhavan Road, Bodakdev, Ahmedabad",
  instagram: "",
  announcement: "",
  hours: [
    { days: "Monday – Thursday", time: "12:00 pm – 11:00 pm" },
    { days: "Friday – Sunday", time: "11:00 am – 11:30 pm" },
  ],
};

export const gallery = [
  { src: photos.diningRoomLamps, alt: "Dining room lit by low pendant lamps", kind: "Interior" },
  { src: photos.margherita, alt: "Wood-fired margherita pizza with fresh basil", kind: "Food" },
  { src: photos.chefFire, alt: "Chef working beside a flaring flame in the kitchen", kind: "Kitchen" },
  { src: photos.orangeTonic, alt: "Amber zero-proof cooler garnished with herbs", kind: "Drinks" },
  { src: photos.sharingPlates, alt: "Friends sharing plates around a table", kind: "Interior" },
  { src: photos.ragu, alt: "Tagliatelle with slow-cooked ragù", kind: "Food" },
  { src: photos.barCounter, alt: "Coffee bar counter with warm lighting", kind: "Interior" },
  { src: photos.choppingHerbs, alt: "Fresh herbs being chopped on a board", kind: "Kitchen" },
  { src: photos.tiramisu, alt: "Slice of tiramisu dusted with cocoa", kind: "Food" },
  { src: photos.latteCups, alt: "Hands holding cups of latte with latte art", kind: "Drinks" },
  { src: photos.terrace, alt: "Open-air terrace seating", kind: "Interior" },
  { src: photos.tikka, alt: "Skewers charring over hot coals", kind: "Kitchen" },
  { src: photos.thali, alt: "Indian thali with breads and curries", kind: "Food" },
  { src: photos.mojito, alt: "Virgin mojito with lime and mint", kind: "Drinks" },
  { src: photos.chefPass, alt: "Chef plating under copper lamps", kind: "Kitchen" },
  { src: photos.guestDining, alt: "Guest enjoying a meal in the warm evening light", kind: "Interior" },
] as const;

export const galleryKinds = ["All", "Interior", "Food", "Kitchen", "Drinks"] as const;

/** Sample reviews: shown only while demo mode is on, and labelled as samples. */
export const sampleReviews = [
  {
    quote:
      "The truffle cacio e pepe is ridiculous in the best way. Sat at the counter and watched the pizzas go in and out of the oven in under two minutes.",
    name: "Sample guest",
    source: "Sample review",
  },
  {
    quote:
      "Rare to find a place that does tandoori tikka and a proper margherita equally well. The smoked orange tonic is my new favourite.",
    name: "Sample guest",
    source: "Sample review",
  },
  {
    quote:
      "Warm room, kind staff, and the tiramisu is worth the drive across town. Our go-to for family dinners now.",
    name: "Sample guest",
    source: "Sample review",
  },
] as const;
