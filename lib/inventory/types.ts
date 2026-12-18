// Inventory data types. Shared by the calculation module, the store, the server actions
// and the /admin/inventory pages.
//
// Every quantity is stored in its ingredient's BASE unit (g, ml or pcs) at full precision.
// Dates are IST calendar days written as "YYYY-MM-DD".

export const BASE_UNITS = ["g", "ml", "pcs"] as const;
export type BaseUnit = (typeof BASE_UNITS)[number];

export const SALE_SOURCES = ["csv", "manual", "online_order"] as const;
export type SaleSource = (typeof SALE_SOURCES)[number];

export type Ingredient = {
  id: string;
  name: string;
  unit: BaseUnit;
  /** Stock on hand at the start of `openingDate`. */
  openingStock: number;
  openingDate: string;
  safetyStock: number;
  supplierLeadTimeDays: number;
  /** Shown on the daily closing count form. */
  trackDaily: boolean;
  createdAt: string;
};

/** One ingredient line of a dish's recipe: how much one serving uses. */
export type RecipeLine = { ingredientId: string; qtyPerServing: number };

/** Recipes keyed by the menu item id from the existing menu (lib/types.ts → MenuItem.id). */
export type Recipes = Record<string, RecipeLine[]>;

/** Servings of one dish sold on one day from one source. */
export type SaleRow = { date: string; menuItemId: string; qty: number; source: SaleSource };

export type Purchase = {
  id: string;
  date: string;
  ingredientId: string;
  qty: number;
  /** Total paid for this delivery in ₹, if known. */
  cost: number | null;
  supplier: string;
  createdAt: string;
};

/** A physical closing count: what was actually on the shelf at the end of `date`. */
export type StockCount = { date: string; ingredientId: string; actualQty: number; countedBy: string };

/** One closing count compared with the expected closing stock (see calculations.ts). */
export type VarianceEntry = {
  date: string;
  ingredientId: string;
  expected: number;
  actual: number;
  variance: number;
  /** null when no usage was expected for that period (a % would be meaningless). */
  variancePct: number | null;
};

/**
 * Remembered billing-system item names (normalised, see lib/inventory/import.ts) →
 * menu item id, or IGNORE_ITEM for lines that aren't dishes (packing charge, add-ons…).
 */
export type ItemAliases = Record<string, string>;
export const IGNORE_ITEM = "__ignore__";

export type InventoryData = {
  ingredients: Ingredient[];
  recipes: Recipes;
  sales: SaleRow[];
  purchases: Purchase[];
  counts: StockCount[];
  varianceLog: VarianceEntry[];
  aliases: ItemAliases;
};

/** A dish from the existing menu, flattened for inventory screens. */
export type DishRef = { id: string; name: string; category: string; hidden: boolean };

export const emptyInventory = (): InventoryData => ({
  ingredients: [],
  recipes: {},
  sales: [],
  purchases: [],
  counts: [],
  varianceLog: [],
  aliases: {},
});
