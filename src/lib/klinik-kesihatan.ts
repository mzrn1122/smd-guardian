/**
 * Malaysian Klinik Kesihatan data — auto-suggest based on patient address.
 * Organised by state for easy filtering.
 */

export interface KlinikKesihatan {
  name: string;
  district: string;
  state: string;
  lat?: number;
  lng?: number;
}

export const KLINIK_KESIHATAN: KlinikKesihatan[] = [
  // ── JOHOR ──
  { name: "Klinik Kesihatan Johor Bahru", district: "Johor Bahru", state: "Johor" },
  { name: "Klinik Kesihatan Pasir Gudang", district: "Johor Bahru", state: "Johor" },
  { name: "Klinik Kesihatan Kempas", district: "Johor Bahru", state: "Johor" },
  { name: "Klinik Kesihatan Masai", district: "Johor Bahru", state: "Johor" },
  { name: "Klinik Kesihatan Tampoi", district: "Johor Bahru", state: "Johor" },
  { name: "Klinik Kesihatan Skudai", district: "Johor Bahru", state: "Johor" },
  { name: "Klinik Kesihatan Mahmoodiah", district: "Johor Bahru", state: "Johor" },
  { name: "Klinik Kesihatan Batu Pahat", district: "Batu Pahat", state: "Johor" },
  { name: "Klinik Kesihatan Kluang", district: "Kluang", state: "Johor" },
  { name: "Klinik Kesihatan Muar", district: "Muar", state: "Johor" },
  { name: "Klinik Kesihatan Segamat", district: "Segamat", state: "Johor" },
  { name: "Klinik Kesihatan Pontian", district: "Pontian", state: "Johor" },
  { name: "Klinik Kesihatan Kulai", district: "Kulai", state: "Johor" },
  { name: "Klinik Kesihatan Mersing", district: "Mersing", state: "Johor" },
  { name: "Klinik Kesihatan Tangkak", district: "Tangkak", state: "Johor" },

  // ── KEDAH ──
  { name: "Klinik Kesihatan Alor Setar", district: "Kota Setar", state: "Kedah" },
  { name: "Klinik Kesihatan Sungai Petani", district: "Kuala Muda", state: "Kedah" },
  { name: "Klinik Kesihatan Kulim", district: "Kulim", state: "Kedah" },
  { name: "Klinik Kesihatan Langkawi", district: "Langkawi", state: "Kedah" },
  { name: "Klinik Kesihatan Jitra", district: "Kubang Pasu", state: "Kedah" },

  // ── KELANTAN ──
  { name: "Klinik Kesihatan Kota Bharu", district: "Kota Bharu", state: "Kelantan" },
  { name: "Klinik Kesihatan Tanah Merah", district: "Tanah Merah", state: "Kelantan" },
  { name: "Klinik Kesihatan Pasir Mas", district: "Pasir Mas", state: "Kelantan" },
  { name: "Klinik Kesihatan Machang", district: "Machang", state: "Kelantan" },

  // ── MELAKA ──
  { name: "Klinik Kesihatan Melaka Tengah", district: "Melaka Tengah", state: "Melaka" },
  { name: "Klinik Kesihatan Alor Gajah", district: "Alor Gajah", state: "Melaka" },
  { name: "Klinik Kesihatan Jasin", district: "Jasin", state: "Melaka" },
  { name: "Klinik Kesihatan Bukit Baru", district: "Melaka Tengah", state: "Melaka" },

  // ── NEGERI SEMBILAN ──
  { name: "Klinik Kesihatan Seremban", district: "Seremban", state: "Negeri Sembilan" },
  { name: "Klinik Kesihatan Senawang", district: "Seremban", state: "Negeri Sembilan" },
  { name: "Klinik Kesihatan Port Dickson", district: "Port Dickson", state: "Negeri Sembilan" },
  { name: "Klinik Kesihatan Nilai", district: "Seremban", state: "Negeri Sembilan" },

  // ── PAHANG ──
  { name: "Klinik Kesihatan Kuantan", district: "Kuantan", state: "Pahang" },
  { name: "Klinik Kesihatan Temerloh", district: "Temerloh", state: "Pahang" },
  { name: "Klinik Kesihatan Bentong", district: "Bentong", state: "Pahang" },
  { name: "Klinik Kesihatan Pekan", district: "Pekan", state: "Pahang" },

  // ── PERAK ──
  { name: "Klinik Kesihatan Ipoh", district: "Kinta", state: "Perak" },
  { name: "Klinik Kesihatan Taiping", district: "Larut, Matang & Selama", state: "Perak" },
  { name: "Klinik Kesihatan Teluk Intan", district: "Hilir Perak", state: "Perak" },
  { name: "Klinik Kesihatan Seri Manjung", district: "Manjung", state: "Perak" },
  { name: "Klinik Kesihatan Kampar", district: "Kinta", state: "Perak" },

  // ── PERLIS ──
  { name: "Klinik Kesihatan Kangar", district: "Kangar", state: "Perlis" },
  { name: "Klinik Kesihatan Padang Besar", district: "Kangar", state: "Perlis" },

  // ── PULAU PINANG ──
  { name: "Klinik Kesihatan Bayan Lepas", district: "Barat Daya", state: "Pulau Pinang" },
  { name: "Klinik Kesihatan Georgetown", district: "Timur Laut", state: "Pulau Pinang" },
  { name: "Klinik Kesihatan Bukit Mertajam", district: "Seberang Perai Tengah", state: "Pulau Pinang" },
  { name: "Klinik Kesihatan Kepala Batas", district: "Seberang Perai Utara", state: "Pulau Pinang" },

  // ── SABAH ──
  { name: "Klinik Kesihatan Kota Kinabalu", district: "Kota Kinabalu", state: "Sabah" },
  { name: "Klinik Kesihatan Sandakan", district: "Sandakan", state: "Sabah" },
  { name: "Klinik Kesihatan Tawau", district: "Tawau", state: "Sabah" },
  { name: "Klinik Kesihatan Keningau", district: "Keningau", state: "Sabah" },

  // ── SARAWAK ──
  { name: "Klinik Kesihatan Kuching", district: "Kuching", state: "Sarawak" },
  { name: "Klinik Kesihatan Sibu", district: "Sibu", state: "Sarawak" },
  { name: "Klinik Kesihatan Miri", district: "Miri", state: "Sarawak" },
  { name: "Klinik Kesihatan Bintulu", district: "Bintulu", state: "Sarawak" },

  // ── SELANGOR ──
  { name: "Klinik Kesihatan Shah Alam", district: "Petaling", state: "Selangor" },
  { name: "Klinik Kesihatan Kelana Jaya", district: "Petaling", state: "Selangor" },
  { name: "Klinik Kesihatan Bandar Baru Bangi", district: "Hulu Langat", state: "Selangor" },
  { name: "Klinik Kesihatan Kajang", district: "Hulu Langat", state: "Selangor" },
  { name: "Klinik Kesihatan Klang", district: "Klang", state: "Selangor" },
  { name: "Klinik Kesihatan Subang Jaya", district: "Petaling", state: "Selangor" },
  { name: "Klinik Kesihatan Rawang", district: "Gombak", state: "Selangor" },
  { name: "Klinik Kesihatan Seri Kembangan", district: "Petaling", state: "Selangor" },
  { name: "Klinik Kesihatan Dengkil", district: "Sepang", state: "Selangor" },
  { name: "Klinik Kesihatan Cyberjaya", district: "Sepang", state: "Selangor" },

  // ── TERENGGANU ──
  { name: "Klinik Kesihatan Kuala Terengganu", district: "Kuala Terengganu", state: "Terengganu" },
  { name: "Klinik Kesihatan Kemaman", district: "Kemaman", state: "Terengganu" },
  { name: "Klinik Kesihatan Dungun", district: "Dungun", state: "Terengganu" },

  // ── W.P. KUALA LUMPUR ──
  { name: "Klinik Kesihatan Cheras", district: "Kuala Lumpur", state: "W.P. Kuala Lumpur" },
  { name: "Klinik Kesihatan Setapak", district: "Kuala Lumpur", state: "W.P. Kuala Lumpur" },
  { name: "Klinik Kesihatan Jalan Masjid India", district: "Kuala Lumpur", state: "W.P. Kuala Lumpur" },
  { name: "Klinik Kesihatan Kepong", district: "Kuala Lumpur", state: "W.P. Kuala Lumpur" },
  { name: "Klinik Kesihatan Bandar Tun Razak", district: "Kuala Lumpur", state: "W.P. Kuala Lumpur" },

  // ── W.P. PUTRAJAYA ──
  { name: "Klinik Kesihatan Putrajaya Presint 9", district: "Putrajaya", state: "W.P. Putrajaya" },
  { name: "Klinik Kesihatan Putrajaya Presint 18", district: "Putrajaya", state: "W.P. Putrajaya" },

  // ── W.P. LABUAN ──
  { name: "Klinik Kesihatan Labuan", district: "Labuan", state: "W.P. Labuan" },
];

/** All unique Malaysian states for the address state dropdown */
export const STATES = [
  "Johor",
  "Kedah",
  "Kelantan",
  "Melaka",
  "Negeri Sembilan",
  "Pahang",
  "Perak",
  "Perlis",
  "Pulau Pinang",
  "Sabah",
  "Sarawak",
  "Selangor",
  "Terengganu",
  "W.P. Kuala Lumpur",
  "W.P. Putrajaya",
  "W.P. Labuan",
] as const;

/** Filter clinics by state keyword found in address string */
export function filterKlinikByAddress(address: string): KlinikKesihatan[] {
  const lower = address.toLowerCase();
  return KLINIK_KESIHATAN.filter(
    (k) =>
      lower.includes(k.state.toLowerCase()) ||
      lower.includes(k.district.toLowerCase()),
  );
}

// ── Geolocation support ──────────────────────────────────────────────────
// Exact-ish coordinates for the Klang Valley clinics (most relevant for a live
// demo); every other clinic falls back to its state centroid, so distance
// sorting is always meaningful even without per-clinic GPS data.
const KLINIK_COORDS: Record<string, { lat: number; lng: number }> = {
  "Klinik Kesihatan Cheras": { lat: 3.1077, lng: 101.7351 },
  "Klinik Kesihatan Setapak": { lat: 3.1979, lng: 101.7256 },
  "Klinik Kesihatan Jalan Masjid India": { lat: 3.1568, lng: 101.6975 },
  "Klinik Kesihatan Kepong": { lat: 3.2128, lng: 101.636 },
  "Klinik Kesihatan Bandar Tun Razak": { lat: 3.093, lng: 101.717 },
  "Klinik Kesihatan Putrajaya Presint 9": { lat: 2.93, lng: 101.676 },
  "Klinik Kesihatan Putrajaya Presint 18": { lat: 2.945, lng: 101.705 },
  "Klinik Kesihatan Shah Alam": { lat: 3.073, lng: 101.518 },
  "Klinik Kesihatan Kelana Jaya": { lat: 3.101, lng: 101.599 },
  "Klinik Kesihatan Bandar Baru Bangi": { lat: 2.97, lng: 101.76 },
  "Klinik Kesihatan Kajang": { lat: 2.993, lng: 101.79 },
  "Klinik Kesihatan Klang": { lat: 3.044, lng: 101.445 },
  "Klinik Kesihatan Subang Jaya": { lat: 3.057, lng: 101.586 },
  "Klinik Kesihatan Rawang": { lat: 3.321, lng: 101.576 },
  "Klinik Kesihatan Seri Kembangan": { lat: 3.025, lng: 101.708 },
  "Klinik Kesihatan Dengkil": { lat: 2.854, lng: 101.67 },
  "Klinik Kesihatan Cyberjaya": { lat: 2.922, lng: 101.65 },
};

const STATE_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  Johor: { lat: 1.4927, lng: 103.7414 },
  Kedah: { lat: 6.1184, lng: 100.3685 },
  Kelantan: { lat: 6.1254, lng: 102.2386 },
  Melaka: { lat: 2.1896, lng: 102.2501 },
  "Negeri Sembilan": { lat: 2.7258, lng: 101.9424 },
  Pahang: { lat: 3.8077, lng: 103.326 },
  Perak: { lat: 4.5975, lng: 101.0901 },
  Perlis: { lat: 6.4414, lng: 100.1986 },
  "Pulau Pinang": { lat: 5.4164, lng: 100.3327 },
  Sabah: { lat: 5.9804, lng: 116.0735 },
  Sarawak: { lat: 1.5533, lng: 110.3592 },
  Selangor: { lat: 3.0738, lng: 101.5183 },
  Terengganu: { lat: 5.3302, lng: 103.1408 },
  "W.P. Kuala Lumpur": { lat: 3.139, lng: 101.6869 },
  "W.P. Putrajaya": { lat: 2.9264, lng: 101.6964 },
  "W.P. Labuan": { lat: 5.2831, lng: 115.2308 },
};

/** Best-known coordinates for a clinic (explicit -> override map -> state centroid). */
export function klinikCoords(k: KlinikKesihatan): { lat: number; lng: number } | null {
  if (k.lat != null && k.lng != null) return { lat: k.lat, lng: k.lng };
  return KLINIK_COORDS[k.name] ?? STATE_CENTROIDS[k.state] ?? null;
}

/** True when we already hold a precise (non-centroid) coordinate for a clinic. */
export function hasPreciseCoords(k: KlinikKesihatan): boolean {
  return (k.lat != null && k.lng != null) || k.name in KLINIK_COORDS;
}

/**
 * Resolve a clinic's real-world position. If we already have a precise coord
 * we use it; otherwise we geocode the clinic name via Nominatim so the map pin
 * isn't stuck at the state centroid. Falls back to the centroid on any failure
 * so the caller always gets *something* plottable.
 */
export async function geocodeKlinik(
  k: KlinikKesihatan,
  signal?: AbortSignal,
): Promise<{ lat: number; lng: number } | null> {
  if (hasPreciseCoords(k)) return klinikCoords(k);
  try {
    const q = `${k.name}, ${k.district}, ${k.state}, Malaysia`;
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        q,
      )}&format=json&countrycodes=my&limit=1`,
      { headers: { Accept: "application/json" }, signal },
    );
    const data = (await res.json()) as { lat: string; lon: string }[];
    if (data?.[0]) return { lat: Number(data[0].lat), lng: Number(data[0].lon) };
  } catch {
    /* network/abort — fall through to centroid */
  }
  return klinikCoords(k);
}

/** Great-circle distance between two coordinates, in kilometres. */
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export type KlinikWithDistance = KlinikKesihatan & { distance: number };

/** All clinics sorted nearest-first relative to the given coordinates. */
export function sortByDistance(userLat: number, userLng: number): KlinikWithDistance[] {
  return KLINIK_KESIHATAN.map((k) => {
    const c = klinikCoords(k);
    const distance = c
      ? haversineDistance(userLat, userLng, c.lat, c.lng)
      : Number.POSITIVE_INFINITY;
    return { ...k, distance };
  }).sort((a, b) => a.distance - b.distance);
}
