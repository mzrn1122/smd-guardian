/**
 * Malaysian Klinik Kesihatan data — auto-suggest based on patient address.
 * Organised by state for easy filtering.
 */

export interface KlinikKesihatan {
  name: string;
  district: string;
  state: string;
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
