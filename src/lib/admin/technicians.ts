// Field-service roster for the partner dispatch network. On a hardware fault the
// operator sends the nearest available responder: a certified technician for
// repairs, or a community volunteer for simple on-site checks. Roster and
// distances are static sample values; in production they come from the dispatch
// provider, keyed on the device's registered address.

export type TechRole = "technician" | "volunteer";
export type TechStatus = "available" | "on_job" | "off_duty";

export interface Technician {
  id: string;
  name: string;
  role: TechRole;
  area: string;
  distanceKm: number; // from the reporting device
  etaMin: number;
  rating: number; // out of 5
  jobs: number; // completed
  status: TechStatus;
  phone: string;
  skills: string[];
}

export const TECHNICIANS: Technician[] = [
  {
    id: "tech-01",
    name: "Arif Zulkifli",
    role: "technician",
    area: "Petaling Jaya",
    distanceKm: 2.4,
    etaMin: 14,
    rating: 4.9,
    jobs: 212,
    status: "available",
    phone: "+60 12-345 6781",
    skills: ["Stepper/carousel", "Load cell", "Power"],
  },
  {
    id: "vol-01",
    name: "Mei Ling Tan",
    role: "volunteer",
    area: "Kelana Jaya",
    distanceKm: 3.1,
    etaMin: 18,
    rating: 4.8,
    jobs: 47,
    status: "available",
    phone: "+60 16-720 1183",
    skills: ["Tray reseat", "Wi-Fi check", "Power-cycle"],
  },
  {
    id: "tech-02",
    name: "Suresh Kumar",
    role: "technician",
    area: "Subang Jaya",
    distanceKm: 5.6,
    etaMin: 22,
    rating: 4.7,
    jobs: 168,
    status: "available",
    phone: "+60 13-889 4402",
    skills: ["HuskyLens/camera", "I2C bus", "Firmware flash"],
  },
  {
    id: "vol-02",
    name: "Nurul Hidayah",
    role: "volunteer",
    area: "Shah Alam",
    distanceKm: 8.9,
    etaMin: 31,
    rating: 4.6,
    jobs: 33,
    status: "on_job",
    phone: "+60 17-554 9210",
    skills: ["Tray reseat", "Refill assist"],
  },
  {
    id: "tech-03",
    name: "Daniel Wong",
    role: "technician",
    area: "Cheras",
    distanceKm: 12.3,
    etaMin: 38,
    rating: 4.9,
    jobs: 301,
    status: "available",
    phone: "+60 11-2098 7745",
    skills: ["Full teardown", "Load cell", "RTC/clock", "Power"],
  },
  {
    id: "vol-03",
    name: "Faizal Rahman",
    role: "volunteer",
    area: "Ampang",
    distanceKm: 14.0,
    etaMin: 42,
    rating: 4.4,
    jobs: 21,
    status: "available",
    phone: "+60 19-330 6628",
    skills: ["Wi-Fi check", "Power-cycle"],
  },
  {
    id: "tech-04",
    name: "Priya Nair",
    role: "technician",
    area: "Puchong",
    distanceKm: 15.7,
    etaMin: 46,
    rating: 4.8,
    jobs: 139,
    status: "off_duty",
    phone: "+60 12-661 5093",
    skills: ["Stepper/carousel", "Firmware flash", "Sensors"],
  },
];

const STATUS_ORDER: Record<TechStatus, number> = {
  available: 0,
  on_job: 1,
  off_duty: 2,
};

// Dispatch order: available responders first, then nearest.
export function rankForDispatch(techs: Technician[] = TECHNICIANS): Technician[] {
  return [...techs].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      a.distanceKm - b.distanceKm,
  );
}

export const STATUS_LABEL: Record<TechStatus, string> = {
  available: "Available",
  on_job: "On a job",
  off_duty: "Off duty",
};
