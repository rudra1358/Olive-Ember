// Shared content types. Used by the public site, the /admin editor and the server.

export const DIETS = ["veg", "egg", "nonveg"] as const;
export type Diet = (typeof DIETS)[number];

export const TAGS = ["spicy", "vegan", "gf", "jain", "new"] as const;
export type Tag = (typeof TAGS)[number];

export const TAG_LABELS: Record<Tag, string> = {
  spicy: "Spicy",
  vegan: "Vegan",
  gf: "Gluten-free",
  jain: "Jain",
  new: "New",
};

export const DIET_LABELS: Record<Diet, string> = {
  veg: "Vegetarian",
  egg: "Contains egg",
  nonveg: "Non-vegetarian",
};

/** One price line. `label` is empty for a single price, or a size such as "10 inch". */
export type Price = { label: string; amount: number };

export type MenuItem = {
  id: string;
  name: string;
  description: string;
  /** Empty array = "Ask for today's price". */
  prices: Price[];
  /** null for drinks and anything where a food mark makes no sense. */
  diet: Diet | null;
  tags: Tag[];
  /** https URL or a /path inside public/. Empty = typographic placeholder. */
  image: string;
  chefsPick: boolean;
  soldOut: boolean;
  hidden: boolean;
};

export type MenuCategory = {
  id: string;
  name: string;
  tagline: string;
  image: string;
  items: MenuItem[];
};

export type OpeningHours = { days: string; time: string };

/** Contact settings the owner can change at /admin. Empty string = not set (hidden on the site). */
export type Settings = {
  phone: string;
  whatsapp: string;
  whatsappMessage: string;
  email: string;
  address: string;
  mapQuery: string;
  instagram: string;
  announcement: string;
  hours: OpeningHours[];
};

export type SiteContent = {
  menu: MenuCategory[];
  settings: Settings;
  /** ISO time of the last save; null while the site still shows the starting content. */
  updatedAt: string | null;
};
