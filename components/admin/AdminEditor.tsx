"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  LogOut,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import { saveSiteContent, signOut } from "@/app/admin/actions";
import { EmberMark, WhatsAppIcon } from "@/components/icons";
import { whatsappHref } from "@/lib/format";
import { findMissing, LIMITS, restoreMissing, sanitizeContent, TEMP_ID_PREFIX } from "@/lib/site-content";
import type { MenuCategory, MenuItem, SiteContent } from "@/lib/types";
import { ImageField } from "./ImageField";
import { ItemEditor } from "./ItemEditor";

const tmpId = () => `${TEMP_ID_PREFIX}${Math.random().toString(36).slice(2, 10)}`;

const newItem = (): MenuItem => ({
  id: tmpId(),
  name: "",
  description: "",
  prices: [{ label: "", amount: 0 }],
  diet: "veg",
  tags: [],
  image: "",
  chefsPick: false,
  soldOut: false,
  hidden: false,
});

type Status =
  | { kind: "idle" }
  | { kind: "saved" }
  | { kind: "error"; message: string; errors?: string[]; conflict?: boolean; signedOut?: boolean };

export function AdminEditor({
  initial,
  source,
  storeLabel,
  canSave,
}: {
  initial: SiteContent;
  source: "saved" | "default";
  storeLabel: string;
  canSave: boolean;
}) {
  const [saved, setSaved] = useState<SiteContent>(initial);
  const [draft, setDraft] = useState<SiteContent>(initial);
  const [tab, setTab] = useState<"menu" | "contact">("menu");
  const [openSections, setOpenSections] = useState<Set<string>>(new Set([initial.menu[0]?.id]));
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [pending, startTransition] = useTransition();

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);
  const missing = useMemo(() => findMissing(draft.menu), [draft.menu]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const edit = (fn: (d: SiteContent) => void) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
    if (status.kind !== "idle") setStatus({ kind: "idle" });
  };

  const editSection = (ci: number, fn: (c: MenuCategory) => void) => edit((d) => fn(d.menu[ci]));
  const toggleSection = (id: string) =>
    setOpenSections((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const save = () => {
    const check = sanitizeContent(draft);
    if (!check.ok) {
      setStatus({ kind: "error", message: "Please fix these before saving:", errors: check.errors });
      return;
    }
    startTransition(async () => {
      const res = await saveSiteContent(draft, saved.updatedAt);
      if (res.ok) {
        // New sections/items get readable ids on save: keep the same ones open.
        const sectionIds = res.content.menu.map((c, i) => [draft.menu[i]?.id, c.id] as const);
        setOpenSections((open) => new Set(sectionIds.filter(([before]) => before && open.has(before)).map(([, after]) => after)));
        const before = draft.menu.flatMap((c) => c.items.map((i) => i.id));
        const after = res.content.menu.flatMap((c) => c.items.map((i) => i.id));
        setOpenItem((o) => (o && before.indexOf(o) >= 0 ? after[before.indexOf(o)] ?? null : o));
        setSaved(res.content);
        setDraft(res.content);
        setStatus({ kind: "saved" });
      } else {
        setStatus({ kind: "error", message: res.error, errors: res.errors, conflict: res.conflict, signedOut: res.signedOut });
      }
    });
  };

  const discard = () => {
    if (confirm("Throw away all changes since your last save?")) {
      setDraft(saved);
      setStatus({ kind: "idle" });
    }
  };

  const itemCount = draft.menu.reduce((n, c) => n + c.items.length, 0);

  return (
    <div className="min-h-dvh pb-40">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-ink/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3 sm:px-6">
          <EmberMark className="h-7 w-7 text-cream" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg leading-tight">Owner editor</p>
            <p className="truncate text-xs text-muted">Olive &amp; Ember</p>
          </div>
          {/* A plain link (not <Link>) so the unsaved-changes warning still fires. */}
          <a href="/admin/inventory" className="btn btn-ghost btn-sm ml-auto">
            <Boxes className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Inventory</span>
          </a>
          <Link href="/menu" target="_blank" className="btn btn-ghost btn-sm">
            <ExternalLink className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">View site</span>
          </Link>
          <form
            action={async () => {
              if (dirty && !confirm("You have unsaved changes. Sign out anyway?")) return;
              await signOut();
              window.location.reload();
            }}
          >
            <button type="submit" className="btn btn-ghost btn-sm" aria-label="Sign out">
              <LogOut className="h-4 w-4" aria-hidden />
            </button>
          </form>
        </div>
        <div className="mx-auto flex max-w-4xl gap-1 px-4 sm:px-6" role="tablist" aria-label="Editor sections">
          {(
            [
              ["menu", `Menu (${itemCount})`],
              ["contact", "Contact & hours"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              id={`tab-${id}`}
              onClick={() => setTab(id)}
              className={`border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${tab === id ? "border-ember text-cream" : "border-transparent text-muted hover:text-cream"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        <p className="mb-6 text-sm text-muted">
          {source === "default" && saved.updatedAt === null ? "Showing the starting menu. " : ""}
          Changes are saved to {storeLabel}.
          {saved.updatedAt && <> Last saved {new Date(saved.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.</>}
        </p>
        {!canSave && (
          <p className="mb-6 flex gap-3 border border-chili/50 bg-chili/10 p-4 text-sm">
            <AlertTriangle className="h-5 w-5 shrink-0 text-chili" aria-hidden />
            Saving is switched off on this host: add an Upstash Redis database (UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN) and redeploy.
          </p>
        )}

        {tab === "menu" ? (
          <section id="panel-menu" role="tabpanel" aria-labelledby="tab-menu">
            {/* Restore deleted starting content */}
            {missing.length > 0 && (
              <div className="mb-6 border border-line bg-coal p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Undo2 className="h-4 w-4 text-ember" aria-hidden /> Deleted from the starting menu ({missing.length})
                  </p>
                  <button type="button" onClick={() => edit((d) => (d.menu = missing.reduceRight((m, x) => restoreMissing(m, x), d.menu)))} className="text-xs font-semibold text-ember hover:underline">
                    Restore all
                  </button>
                </div>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {missing.map((m) => (
                    <li key={m.kind === "category" ? `c-${m.category.id}` : `i-${m.item.id}`}>
                      <button
                        type="button"
                        onClick={() => edit((d) => (d.menu = restoreMissing(d.menu, m)))}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs hover:border-ember"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden />
                        {m.kind === "category" ? `Section: ${m.category.name}` : `${m.item.name} (${m.categoryName})`}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <ol className="space-y-4">
              {draft.menu.map((cat, ci) => {
                const open = openSections.has(cat.id);
                return (
                  <li key={cat.id} className="border border-line bg-coal">
                    <div className="flex items-center gap-2 p-3 sm:p-4">
                      <button
                        type="button"
                        onClick={() => toggleSection(cat.id)}
                        aria-expanded={open}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span className="font-display text-2xl text-ember italic">{String(ci + 1).padStart(2, "0")}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-display text-xl">{cat.name || <em className="text-chili">Unnamed section</em>}</span>
                          <span className="text-xs text-muted">
                            {cat.items.length} {cat.items.length === 1 ? "item" : "items"}
                            {cat.items.some((i) => i.hidden) && ` · ${cat.items.filter((i) => i.hidden).length} hidden`}
                          </span>
                        </span>
                        <ChevronDown className={`ml-auto h-5 w-5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
                      </button>
                      <button type="button" disabled={ci === 0} onClick={() => edit((d) => d.menu.splice(ci - 1, 0, ...d.menu.splice(ci, 1)))} aria-label={`Move ${cat.name} up`} className="grid h-10 w-10 place-items-center text-muted hover:text-cream disabled:opacity-25">
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button type="button" disabled={ci === draft.menu.length - 1} onClick={() => edit((d) => d.menu.splice(ci + 1, 0, ...d.menu.splice(ci, 1)))} aria-label={`Move ${cat.name} down`} className="grid h-10 w-10 place-items-center text-muted hover:text-cream disabled:opacity-25">
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </div>

                    {open && (
                      <div className="space-y-5 border-t border-line p-4 sm:p-5">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label htmlFor={`sec-name-${cat.id}`} className="label">
                              Section name
                            </label>
                            <input
                              id={`sec-name-${cat.id}`}
                              value={cat.name}
                              maxLength={LIMITS.name}
                              onChange={(e) => editSection(ci, (c) => (c.name = e.target.value))}
                              aria-invalid={!cat.name.trim()}
                              className="field"
                            />
                          </div>
                          <div>
                            <label htmlFor={`sec-tag-${cat.id}`} className="label">
                              One-line tagline
                            </label>
                            <input
                              id={`sec-tag-${cat.id}`}
                              value={cat.tagline}
                              maxLength={LIMITS.tagline}
                              onChange={(e) => editSection(ci, (c) => (c.tagline = e.target.value))}
                              className="field"
                            />
                          </div>
                        </div>
                        <ImageField label="Section photo" value={cat.image} onChange={(v) => editSection(ci, (c) => (c.image = v))} />

                        <ul className="space-y-2">
                          {cat.items.map((item, ii) => (
                            <ItemEditor
                              key={item.id}
                              item={item}
                              open={openItem === item.id}
                              onToggle={() => setOpenItem((o) => (o === item.id ? null : item.id))}
                              onChange={(patch) => editSection(ci, (c) => Object.assign(c.items[ii], patch))}
                              onMove={(dir) => editSection(ci, (c) => c.items.splice(ii + dir, 0, ...c.items.splice(ii, 1)))}
                              onDuplicate={() => {
                                const copy = { ...structuredClone(item), id: tmpId(), name: `${item.name} (copy)` };
                                editSection(ci, (c) => c.items.splice(ii + 1, 0, copy));
                                setOpenItem(copy.id);
                              }}
                              onDelete={() => editSection(ci, (c) => c.items.splice(ii, 1))}
                              onMoveTo={(targetId) =>
                                edit((d) => {
                                  const [moved] = d.menu[ci].items.splice(ii, 1);
                                  d.menu.find((c) => c.id === targetId)?.items.push(moved);
                                })
                              }
                              sections={draft.menu.map((c) => ({ id: c.id, name: c.name, current: c.id === cat.id }))}
                              isFirst={ii === 0}
                              isLast={ii === cat.items.length - 1}
                            />
                          ))}
                        </ul>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={cat.items.length >= LIMITS.itemsPerCategory}
                            onClick={() => {
                              const it = newItem();
                              editSection(ci, (c) => c.items.push(it));
                              setOpenItem(it.id);
                            }}
                            className="btn btn-ember btn-sm"
                          >
                            <Plus className="h-4 w-4" aria-hidden /> Add item
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Delete the whole "${cat.name || "unnamed"}" section and its ${cat.items.length} items?`))
                                edit((d) => d.menu.splice(ci, 1));
                            }}
                            className="btn btn-sm ml-auto border-chili/50 text-chili hover:bg-chili/10"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden /> Delete section
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>

            <button
              type="button"
              disabled={draft.menu.length >= LIMITS.categories}
              onClick={() => {
                const id = tmpId();
                edit((d) => d.menu.push({ id, name: "", tagline: "", image: "", items: [] }));
                setOpenSections((s) => new Set(s).add(id));
              }}
              className="mt-4 flex w-full items-center justify-center gap-2 border border-dashed border-line py-5 text-sm font-semibold text-muted hover:border-ember hover:text-cream"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add a new section (e.g. Breakfast, Specials)
            </button>
          </section>
        ) : (
          <SettingsPanel draft={draft} edit={edit} />
        )}
      </main>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/95 backdrop-blur">
        <div className="mx-auto max-w-4xl px-4 py-3 sm:px-6">
          {status.kind === "error" && (
            <div role="alert" className="mb-3 max-h-40 overflow-y-auto border border-chili/50 bg-chili/10 p-3 text-sm">
              <p className="font-semibold">{status.message}</p>
              {status.errors && (
                <ul className="mt-1 list-disc pl-5 text-muted">
                  {status.errors.slice(0, 8).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                  {status.errors.length > 8 && <li>…and {status.errors.length - 8} more</li>}
                </ul>
              )}
              {(status.conflict || status.signedOut) && (
                <button type="button" onClick={() => window.location.reload()} className="mt-2 text-xs font-semibold text-ember underline">
                  Reload the editor
                </button>
              )}
            </div>
          )}
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-sm" aria-live="polite">
              {pending ? (
                <span className="text-muted">Saving…</span>
              ) : status.kind === "saved" && !dirty ? (
                <span className="flex items-center gap-2 text-olive">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> Saved. Guests see the new version now.
                </span>
              ) : dirty ? (
                <span className="text-ember">Unsaved changes</span>
              ) : (
                <span className="text-muted">All changes saved</span>
              )}
            </p>
            <button type="button" onClick={discard} disabled={!dirty || pending} className="btn btn-ghost btn-sm disabled:opacity-30">
              Discard
            </button>
            <button type="button" onClick={save} disabled={!dirty || pending || !canSave} className="btn btn-ember btn-sm disabled:opacity-40">
              {pending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsPanel({ draft, edit }: { draft: SiteContent; edit: (fn: (d: SiteContent) => void) => void }) {
  const s = draft.settings;
  const set = <K extends keyof SiteContent["settings"]>(key: K, value: SiteContent["settings"][K]) => edit((d) => (d.settings[key] = value));
  const waPreview = s.whatsapp.replace(/\D/g, "").length >= 10 ? whatsappHref(s.whatsapp, s.whatsappMessage) : null;

  const text = (key: "phone" | "whatsapp" | "email" | "address" | "mapQuery" | "instagram" | "announcement", label: string, hint: string, type = "text") => (
    <div>
      <label htmlFor={`set-${key}`} className="label">
        {label}
      </label>
      <input
        id={`set-${key}`}
        type={type}
        inputMode={type === "tel" ? "tel" : undefined}
        value={s[key]}
        onChange={(e) => set(key, e.target.value)}
        className="field"
        aria-describedby={`hint-${key}`}
      />
      <p id={`hint-${key}`} className="mt-1.5 text-xs text-muted">
        {hint}
      </p>
    </div>
  );

  return (
    <section id="panel-contact" role="tabpanel" aria-labelledby="tab-contact" className="space-y-8">
      <div className="space-y-5 border border-line bg-coal p-5">
        <h2 className="font-display text-2xl">Call &amp; WhatsApp</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {text("phone", "Phone number", "With country code, e.g. +91 98765 43210. Tapping it opens the phone app. Leave empty to hide.", "tel")}
          {text("whatsapp", "WhatsApp number", "With country code. Every WhatsApp button opens a chat with this number.", "tel")}
        </div>
        <div>
          <label htmlFor="set-wamsg" className="label">
            WhatsApp hello message
          </label>
          <textarea
            id="set-wamsg"
            rows={3}
            maxLength={LIMITS.message}
            value={s.whatsappMessage}
            onChange={(e) => set("whatsappMessage", e.target.value)}
            className="field resize-y"
          />
          <p className="mt-1.5 text-xs text-muted">Typed in for the guest when they tap a WhatsApp button. They can edit it before sending.</p>
          {waPreview && (
            <a href={waPreview} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm mt-3">
              <WhatsAppIcon className="h-4 w-4" /> Test this link
            </a>
          )}
        </div>
      </div>

      <div className="space-y-5 border border-line bg-coal p-5">
        <h2 className="font-display text-2xl">Location &amp; links</h2>
        {text("address", "Address", "Shown in the footer and on the Contact page.")}
        {text("mapQuery", "Map search", "What Google Maps should look for (address, or the business name once it's listed).")}
        <div className="grid gap-5 sm:grid-cols-2">
          {text("email", "Email (optional)", "Leave empty to hide.", "email")}
          {text("instagram", "Instagram link (optional)", "e.g. https://instagram.com/yourpage", "url")}
        </div>
      </div>

      <div className="space-y-5 border border-line bg-coal p-5">
        <h2 className="font-display text-2xl">Opening hours</h2>
        <ul className="space-y-2">
          {s.hours.map((h, i) => (
            <li key={i} className="flex gap-2">
              <input
                aria-label={`Days, line ${i + 1}`}
                value={h.days}
                placeholder="e.g. Monday – Friday"
                onChange={(e) => edit((d) => (d.settings.hours[i].days = e.target.value))}
                className="field"
              />
              <input
                aria-label={`Time, line ${i + 1}`}
                value={h.time}
                placeholder="e.g. 12:00 pm – 11:00 pm"
                onChange={(e) => edit((d) => (d.settings.hours[i].time = e.target.value))}
                className="field"
              />
              <button type="button" onClick={() => edit((d) => d.settings.hours.splice(i, 1))} aria-label={`Remove line ${i + 1}`} className="grid h-[46px] w-11 shrink-0 place-items-center text-muted hover:text-chili">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        {s.hours.length < LIMITS.hours && (
          <button type="button" onClick={() => edit((d) => d.settings.hours.push({ days: "", time: "" }))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ember hover:underline">
            <Plus className="h-4 w-4" aria-hidden /> Add a line
          </button>
        )}
      </div>

      <div className="space-y-5 border border-line bg-coal p-5">
        <h2 className="font-display text-2xl">Announcement bar</h2>
        {text("announcement", "Message at the top of every page", "e.g. \"Closed on Diwali, 1 Nov\" or \"New: wood-fired breakfast every Sunday\". Leave empty to hide.")}
      </div>
    </section>
  );
}
