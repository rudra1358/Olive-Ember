import { describe, expect, it } from "vitest";
import { defaultMenu } from "@/data/menu";
import {
  cleanImageUrl,
  cleanPhone,
  defaultContent,
  findMissing,
  restoreMissing,
  sanitizeContent,
  slugify,
} from "@/lib/site-content";
import { whatsappHref, priceText, displayPhone } from "@/lib/format";

const base = () => defaultContent();

describe("sanitizeContent", () => {
  it("accepts the starting content unchanged", () => {
    const res = sanitizeContent(base());
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.content.menu).toEqual(defaultMenu);
  });

  it("rejects non-objects and empty menus", () => {
    expect(sanitizeContent(null).ok).toBe(false);
    expect(sanitizeContent({ menu: [], settings: {} }).ok).toBe(false);
  });

  it("names the exact place of a missing price", () => {
    const c = base();
    c.menu[0].items[1].prices = [{ label: "", amount: 0 }];
    const res = sanitizeContent(c);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors[0]).toBe('Small Plates → "Ember Skewers" → price 1 must be a number above 0.');
  });

  it("requires size labels when an item has several prices", () => {
    const c = base();
    c.menu[1].items[0].prices = [
      { label: "", amount: 100 },
      { label: "Large", amount: 200 },
    ];
    const res = sanitizeContent(c);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join(" ")).toMatch(/needs a size label/);
  });

  it("rejects duplicate section and item names", () => {
    const c = base();
    c.menu[1].name = c.menu[0].name;
    c.menu[2].items[1].name = c.menu[2].items[0].name.toUpperCase();
    const res = sanitizeContent(c);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.includes("two sections"))).toBe(true);
      expect(res.errors.some((e) => e.includes("two items"))).toBe(true);
    }
  });

  it("rejects prices above the cap and non-https photos", () => {
    const c = base();
    c.menu[0].items[0].prices = [{ label: "", amount: 1_000_000 }];
    c.menu[0].items[1].image = "http://example.com/a.jpg";
    const res = sanitizeContent(c);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.includes("too high"))).toBe(true);
      expect(res.errors.some((e) => e.includes("https://"))).toBe(true);
    }
  });

  it("gives editor-made items readable, unique ids", () => {
    const c = base();
    c.menu[0].items.push({ ...c.menu[0].items[0], id: "tmp-abc", name: "Ember Skewers Two" });
    c.menu[0].items.push({ ...c.menu[0].items[0], id: "tmp-def", name: "Samosa-Trio!" });
    const res = sanitizeContent(c);
    expect(res.ok).toBe(true);
    if (res.ok) {
      const ids = res.content.menu[0].items.map((i) => i.id);
      expect(ids).toContain("ember-skewers-two");
      expect(ids).toContain("samosa-trio");
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("strips control characters, unknown tags and diets", () => {
    const c = base() as unknown as { menu: { items: Record<string, unknown>[] }[] };
    Object.assign(c.menu[0].items[0], { name: "Samosa\u0000 Trio\u0007", tags: ["spicy", "hacker"], diet: "carnivore" });
    const res = sanitizeContent(c);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.content.menu[0].items[0].name).toBe("Samosa Trio");
      expect(res.content.menu[0].items[0].tags).toEqual(["spicy"]);
      expect(res.content.menu[0].items[0].diet).toBeNull();
    }
  });

  it("validates contact settings", () => {
    const c = base();
    c.settings.phone = "12345";
    c.settings.email = "not-an-email";
    c.settings.instagram = "instagram.com/x";
    c.settings.hours = [{ days: "Mon", time: "" }];
    const res = sanitizeContent(c);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors).toHaveLength(4);
  });

  it("normalises phone numbers to digits", () => {
    const c = base();
    c.settings.phone = "+91 98765-43210";
    c.settings.whatsapp = "098765 43210";
    const res = sanitizeContent(c);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.content.settings.phone).toBe("+919876543210");
      expect(res.content.settings.whatsapp).toBe("09876543210");
    }
  });
});

describe("restore", () => {
  it("finds nothing missing in the starting menu", () => {
    expect(findMissing(defaultMenu)).toEqual([]);
  });

  it("restores a deleted item to its original position", () => {
    const menu = structuredClone(defaultMenu);
    const [removed] = menu[2].items.splice(1, 1);
    const missing = findMissing(menu);
    expect(missing).toHaveLength(1);
    const restored = restoreMissing(menu, missing[0]);
    expect(restored[2].items[1].id).toBe(removed.id);
  });

  it("offers a whole deleted section, and not its items separately", () => {
    const menu = structuredClone(defaultMenu);
    menu.splice(4, 1);
    const missing = findMissing(menu);
    expect(missing).toHaveLength(1);
    expect(missing[0].kind).toBe("category");
    expect(restoreMissing(menu, missing[0])[4].id).toBe(defaultMenu[4].id);
  });

  it("doesn't offer items that were moved to another section", () => {
    const menu = structuredClone(defaultMenu);
    const [moved] = menu[0].items.splice(0, 1);
    menu[1].items.push(moved);
    expect(findMissing(menu)).toEqual([]);
  });
});

describe("helpers", () => {
  it("slugify", () => {
    expect(slugify("Café Latte & Co.")).toBe("cafe-latte-co");
    expect(slugify("!!!")).toBe("item");
  });
  it("cleanImageUrl", () => {
    expect(cleanImageUrl("https://images.unsplash.com/x")).toBe("https://images.unsplash.com/x");
    expect(cleanImageUrl("/images/a.jpg")).toBe("/images/a.jpg");
    expect(cleanImageUrl("//evil.com/a.jpg")).toBe("");
    expect(cleanImageUrl("javascript:alert(1)")).toBe("");
  });
  it("cleanPhone", () => {
    expect(cleanPhone(" +91 (98765) 43210 ")).toBe("+919876543210");
    expect(cleanPhone("")).toBe("");
  });
  it("whatsappHref encodes the hello message", () => {
    expect(whatsappHref("+91 98765 43210", "Hi & hello")).toBe("https://wa.me/919876543210?text=Hi%20%26%20hello");
    expect(whatsappHref("919876543210", "")).toBe("https://wa.me/919876543210");
  });
  it("priceText and displayPhone", () => {
    expect(priceText([])).toBe("Ask today's price");
    expect(priceText([{ label: "", amount: 1195 }])).toBe("₹1,195");
    expect(displayPhone("+919876543210")).toBe("+91 98765 43210");
  });
});
