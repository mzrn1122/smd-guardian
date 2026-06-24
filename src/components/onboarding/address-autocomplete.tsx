"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Loader2, Search } from "lucide-react";

interface NominatimHit {
  display_name: string;
  lat: string;
  lon: string;
  address?: { state?: string };
}

export interface AddressSelection {
  address: string;
  state: string;
  lat: number;
  lng: number;
}

/**
 * Google-style address search: the user types a keyword, we query Nominatim
 * (OpenStreetMap, scoped to Malaysia) and show live suggestions. Picking one
 * fills the address + state + coordinates — no geolocation permission needed,
 * so it works even when "Detect my location" is blocked.
 */
export function AddressAutocomplete({
  value,
  onTextChange,
  onSelect,
  placeholder = "Start typing an address, area or building…",
}: {
  value: string;
  onTextChange: (text: string) => void;
  onSelect: (d: AddressSelection) => void;
  placeholder?: string;
}) {
  const [hits, setHits] = useState<NominatimHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  // Set true right after a pick so the resulting value change doesn't re-search.
  const justPicked = useRef(false);

  // Debounced search whenever the typed value changes.
  useEffect(() => {
    if (justPicked.current) {
      justPicked.current = false;
      return;
    }
    const q = value.trim();
    if (q.length < 3) {
      setHits([]);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
            q,
          )}&format=json&addressdetails=1&countrycodes=my&limit=6`,
          { headers: { Accept: "application/json" }, signal: ctrl.signal },
        );
        const data = (await res.json()) as NominatimHit[];
        setHits(data);
        setOpen(true);
      } catch {
        /* aborted or network error — ignore, manual entry still works */
      } finally {
        setLoading(false);
      }
    }, 400);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value]);

  // Close the dropdown when clicking outside.
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function pick(hit: NominatimHit) {
    justPicked.current = true;
    onSelect({
      address: hit.display_name,
      state: hit.address?.state ?? "",
      lat: Number(hit.lat),
      lng: Number(hit.lon),
    });
    setOpen(false);
    setHits([]);
  }

  return (
    <div ref={boxRef} className="relative">
      <div className="group relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70 transition-colors group-focus-within:text-primary" />
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onTextChange(e.target.value)}
          onFocus={() => hits.length > 0 && setOpen(true)}
          className="flex h-11 w-full rounded-lg border border-input bg-background/40 pl-10 pr-9 py-2 text-sm transition-shadow focus-visible:outline-none focus-visible:shadow-[0_0_0_1px_hsl(var(--guardian-cyan)/0.5),0_0_22px_-6px_hsl(var(--guardian-cyan)/0.6)]"
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground/70" />
        )}
      </div>

      {open && hits.length > 0 && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-lg border border-border bg-card shadow-lg">
          {hits.map((hit, i) => (
            <button
              key={`${hit.lat}-${hit.lon}-${i}`}
              type="button"
              onClick={() => pick(hit)}
              className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm transition-colors hover:bg-primary/10"
            >
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="leading-snug">{hit.display_name}</span>
            </button>
          ))}
          <p className="border-t border-border/60 px-3 py-1.5 text-[10px] text-muted-foreground">
            Results from OpenStreetMap
          </p>
        </div>
      )}
    </div>
  );
}
