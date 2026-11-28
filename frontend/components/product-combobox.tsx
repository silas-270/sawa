"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/sawa/client";
import { useDebounced, useLoader } from "@/lib/sawa/hooks";
import type { Product } from "@/lib/sawa/api";

/** Search the WHO medicine catalogue and pick exactly one product (needed for matching). */
export function ProductCombobox({ value, onChange }: { value: Product | null; onChange: (p: Product | null) => void }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const query = useDebounced(text.trim(), 250);
  const results = useLoader(() => (query.length >= 2 ? api.listProducts(query, 12) : Promise.resolve([])), [query]);
  const options = results.data ?? [];

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border bg-emerald-50/60 px-3 py-2 text-sm">
        <span>
          <span className="font-medium">{value.name}</span>
          <span className="text-muted-foreground"> · counted in {value.base_unit}</span>
        </span>
        <button type="button" className="text-sm text-emerald-800 underline underline-offset-2" onClick={() => { onChange(null); setText(""); }}>
          Change
        </button>
      </div>
    );
  }

  function pick(p: Product) {
    onChange(p);
    setOpen(false);
  }

  return (
    <div className="relative">
      <Input
        role="combobox"
        aria-expanded={open && options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder="Type at least 2 letters, e.g. amox"
        value={text}
        onChange={(e) => { setText(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, options.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter" && open && options[active]) { e.preventDefault(); pick(options[active]); }
          if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && query.length >= 2 && (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border bg-popover p-1 shadow-md">
          {results.loading && options.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Searching…</li>}
          {!results.loading && options.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No medicine found in the WHO list.</li>}
          {options.map((p, i) => (
            <li
              key={p.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(p); }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded-md px-3 py-2 text-sm ${i === active ? "bg-muted" : ""}`}
            >
              {p.name} <span className="text-muted-foreground">· {p.base_unit}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
