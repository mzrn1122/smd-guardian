"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { MapPin, Loader2, Navigation } from "lucide-react";
import {
  sortByDistance,
  geocodeKlinik,
  haversineDistance,
  type KlinikWithDistance,
} from "@/lib/klinik-kesihatan";

// Leaflet touches window/document -> never SSR it.
const KlinikMap = dynamic(() => import("./klinik-map"), {
  ssr: false,
  loading: () => <div className="h-[320px] w-full animate-pulse rounded-xl bg-muted/40" />,
});

interface NominatimResp {
  display_name?: string;
  address?: { state?: string };
}

/**
 * Detects the user's location, reverse-geocodes it (Nominatim) and shows the
 * nearest klinik kesihatan on a Leaflet map + list. Controlled by `coords`:
 * when null it shows the detect button; once set it shows the map.
 */
export function LocationPicker({
  coords,
  onLocationDetected,
  onKlinikSelected,
  selectedKlinik,
}: {
  coords: { lat: number; lng: number } | null;
  onLocationDetected: (d: { address: string; state: string; lat: number; lng: number }) => void;
  onKlinikSelected: (name: string) => void;
  selectedKlinik?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // `nearby` starts as a rough centroid-based sort, then gets refined with real
  // geocoded coordinates so pins/distances actually match the user's area.
  const [nearby, setNearby] = useState<KlinikWithDistance[]>([]);
  const [refining, setRefining] = useState(false);

  useEffect(() => {
    if (!coords) {
      setNearby([]);
      return;
    }
    const { lat, lng } = coords;
    // Immediate rough list (state-centroid distances) so the UI isn't empty.
    const rough = sortByDistance(lat, lng).slice(0, 8);
    setNearby(rough.slice(0, 5));

    // Refine the top candidates with live geocoding, then re-rank.
    const ctrl = new AbortController();
    setRefining(true);
    (async () => {
      const refined = await Promise.all(
        rough.map(async (k) => {
          const c = await geocodeKlinik(k, ctrl.signal);
          return c
            ? { ...k, lat: c.lat, lng: c.lng, distance: haversineDistance(lat, lng, c.lat, c.lng) }
            : k;
        }),
      );
      if (ctrl.signal.aborted) return;
      refined.sort((a, b) => a.distance - b.distance);
      setNearby(refined.slice(0, 5));
      setRefining(false);
    })();

    return () => ctrl.abort();
  }, [coords]);

  function detect() {
    if (!navigator.geolocation) {
      setErr("Geolocation isn't supported on this device — enter the address manually.");
      return;
    }
    setLoading(true);
    setErr(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
            { headers: { Accept: "application/json" } },
          );
          const data = (await res.json()) as NominatimResp;
          onLocationDetected({
            address: data.display_name ?? "",
            state: data.address?.state ?? "",
            lat,
            lng,
          });
        } catch {
          onLocationDetected({ address: "", state: "", lat, lng });
        } finally {
          setLoading(false);
        }
      },
      (geoErr) => {
        setLoading(false);
        setErr(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? "Location access denied — enter the address manually."
            : "Couldn't get your location — enter the address manually.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={detect}
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
        {loading ? "Detecting…" : coords ? "Re-detect My Location" : "📍 Detect My Location"}
      </button>

      {err && <p className="text-xs text-amber-500">{err}</p>}

      {coords && (
        <>
          <KlinikMap
            userLat={coords.lat}
            userLng={coords.lng}
            kliniks={nearby}
            onSelect={onKlinikSelected}
          />
          <div className="space-y-1.5">
            <p className="terminal flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Nearest clinics
              {refining && <Loader2 className="h-3 w-3 animate-spin" />}
            </p>
            {nearby.map((k) => (
              <button
                key={k.name}
                type="button"
                onClick={() => onKlinikSelected(k.name)}
                className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                  selectedKlinik === k.name
                    ? "border-primary/50 bg-primary/10 text-primary"
                    : "border-border hover:border-primary/30 hover:bg-muted/50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5" /> {k.name}
                </span>
                <span className="terminal text-xs text-muted-foreground">
                  {Number.isFinite(k.distance) ? `${k.distance.toFixed(1)} km` : "—"}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
