"use client";

import { useId, useState } from "react";
import { ImageIcon, X } from "lucide-react";
import { photoLibrary } from "@/data/photos";
import { isValidImageInput } from "@/lib/site-content";

/** Photo picker: paste any https link, or pick from the bundled photo library. */
export function ImageField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  const [picking, setPicking] = useState(false);
  const valid = isValidImageInput(value);

  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="flex gap-3">
        <div className="relative h-[46px] w-[46px] shrink-0 overflow-hidden rounded-sm border border-line bg-ink">
          {value && valid ? (
            // eslint-disable-next-line @next/next/no-img-element -- tiny preview of an arbitrary owner-supplied URL
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="m-auto mt-3 h-5 w-5 text-muted" aria-hidden />
          )}
        </div>
        <input
          id={id}
          type="url"
          inputMode="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://… or choose a photo"
          aria-invalid={!valid}
          className="field min-w-0 flex-1"
        />
        <button type="button" onClick={() => setPicking((p) => !p)} className="btn btn-ghost btn-sm shrink-0" aria-expanded={picking}>
          Choose
        </button>
      </div>
      {!valid && <p className="mt-2 text-sm text-chili">Photo links must start with https://</p>}

      {picking && (
        <div className="mt-3 rounded-sm border border-line bg-ink p-3">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs text-muted">Pick a photo from the library</p>
            <div className="flex gap-2">
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setPicking(false);
                  }}
                  className="text-xs font-semibold text-chili hover:underline"
                >
                  No photo
                </button>
              )}
              <button type="button" onClick={() => setPicking(false)} aria-label="Close photo library" className="text-muted hover:text-cream">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <ul className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
            {photoLibrary.map((p) => (
              <li key={p.key}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(p.url);
                    setPicking(false);
                  }}
                  className={`block aspect-square w-full overflow-hidden rounded-sm border-2 ${value === p.url ? "border-ember" : "border-transparent hover:border-cream/40"}`}
                  title={p.key}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- small thumbnails in the owner editor */}
                  <img src={p.url.replace("w=1600", "w=160")} alt={p.key} loading="lazy" className="h-full w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
