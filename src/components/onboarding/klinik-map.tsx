"use client";

import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { klinikCoords, type KlinikWithDistance } from "@/lib/klinik-kesihatan";

const userIcon = L.divIcon({
  className: "",
  html: `<div style="width:18px;height:18px;border-radius:50%;background:#17C3CE;border:3px solid #fff;box-shadow:0 0 0 3px rgba(23,195,206,.5)"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const klinikIcon = L.divIcon({
  className: "",
  html: `<div style="width:14px;height:14px;border-radius:50%;background:#ef4444;border:2px solid #fff"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

/**
 * Leaflet map of the patient location + nearest clinics. Must be loaded via
 * next/dynamic with { ssr: false } (Leaflet needs window/document).
 */
export default function KlinikMap({
  userLat,
  userLng,
  kliniks,
  onSelect,
}: {
  userLat: number;
  userLng: number;
  kliniks: KlinikWithDistance[];
  onSelect: (name: string) => void;
}) {
  return (
    <MapContainer
      center={[userLat, userLng]}
      zoom={14}
      scrollWheelZoom={false}
      style={{ height: "320px", width: "100%", borderRadius: "12px" }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Marker position={[userLat, userLng]} icon={userIcon}>
        <Popup>You are here</Popup>
      </Marker>
      {kliniks.map((k) => {
        const c = klinikCoords(k);
        if (!c) return null;
        return (
          <Marker
            key={k.name}
            position={[c.lat, c.lng]}
            icon={klinikIcon}
            eventHandlers={{ click: () => onSelect(k.name) }}
          >
            <Popup>
              <strong>{k.name}</strong>
              <br />
              {Number.isFinite(k.distance) ? `${k.distance.toFixed(1)} km away` : ""}
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
