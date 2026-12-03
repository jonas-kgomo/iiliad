"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import { MapPinOff } from "lucide-react";
import { getLocation } from "@/lib/destinations";
import type { Trip } from "@/lib/wonderful/types";

const GLYPHS = {
  plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  bed: '<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>',
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="9" cy="17" r="2"/><circle cx="15" cy="17" r="2"/>',
};

function pin(kind: keyof typeof GLYPHS | "day", opts: { label?: string; dim?: boolean; selected?: boolean } = {}) {
  const size = kind === "day" ? 26 : opts.selected ? 40 : 34;
  const bg = opts.dim ? "#ffffff" : "#0b5d46";
  const fg = opts.dim ? "#0b5d46" : "#ffffff";
  const border = opts.dim ? "#0b5d46" : "#ffffff";
  const inner =
    kind === "day"
      ? `<span style="font:600 12px Inter,system-ui,sans-serif;color:${fg}">${opts.label ?? ""}</span>`
      : `<svg width="${size * 0.5}" height="${size * 0.5}" viewBox="0 0 24 24" fill="none" stroke="${fg}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[kind]}</svg>`;
  return L.divIcon({
    className: "travello-pin",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${bg};border:${opts.dim ? 2 : 3}px solid ${border};box-shadow:0 4px 12px rgba(5,42,32,.35);display:flex;align-items:center;justify-content:center;transition:all .2s">${inner}</div>`,
  });
}

interface Point {
  id: string;
  kind: keyof typeof GLYPHS | "day";
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  label?: string;
  dim?: boolean;
  selected?: boolean;
}

function FitBounds({ points }: { points: Point[] }) {
  const map = useMap();
  const key = points.map((p) => `${p.id}:${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join("|");
  useEffect(() => {
    if (!points.length) return;
    const b = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
    map.invalidateSize();
    map.fitBounds(b, { padding: [48, 48], maxZoom: 12, animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function buildPoints(trip: Trip): { points: Point[]; line: [number, number][] } {
  const pts: Point[] = [];
  const sel = new Set(trip.selection.optionIds);
  const origin = getLocation(trip.preferences.departureCity);
  const dest = getLocation(trip.preferences.destination);
  if (origin) pts.push({ id: "origin", kind: "plane", lat: origin.lat, lng: origin.lng, title: origin.name, subtitle: `Depart · ${origin.code}` });
  if (dest) pts.push({ id: "dest", kind: "plane", lat: dest.lat, lng: dest.lng, title: dest.name, subtitle: `Arrive · ${dest.code}` });
  for (const h of trip.hotels?.options ?? []) {
    const selected = sel.has(h.id);
    pts.push({ id: h.id, kind: "bed", lat: h.lat, lng: h.lng, title: h.name, subtitle: `${h.stars}★ · ${h.area}`, dim: !selected, selected });
  }
  for (const c of trip.cars?.options ?? []) {
    if (sel.has(c.id)) pts.push({ id: c.id, kind: "car", lat: c.lat, lng: c.lng, title: `Pick-up · ${c.model}`, subtitle: c.pickupName, selected: true });
  }
  trip.itinerary.forEach((d) =>
    d.items.forEach((it, i) => {
      if (it.lat !== undefined && it.lng !== undefined)
        pts.push({ id: it.id, kind: "day", lat: it.lat, lng: it.lng, title: it.title, subtitle: `Day ${d.day}${it.time ? ` · ${it.time}` : ""}`, label: String(d.day), dim: i % 2 === 1 });
    }),
  );
  return { points: pts, line: origin && dest ? [[origin.lat, origin.lng], [dest.lat, dest.lng]] : [] };
}

export default function ItineraryMap({ trip, className }: { trip: Trip; className?: string }) {
  const { points, line } = useMemo(() => buildPoints(trip), [trip]);
  const [tileErrors, setTileErrors] = useState(0);
  const failed = tileErrors > 6;

  return (
    <div className={`relative isolate overflow-hidden rounded-3xl ${className ?? ""}`}>
      <MapContainer center={[-29, 25]} zoom={5} scrollWheelZoom={false} className="size-full" zoomControl attributionControl>
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          subdomains="abcd"
          maxZoom={19}
          eventHandlers={{ tileerror: () => setTileErrors((n) => n + 1), tileload: () => setTileErrors(0) }}
        />
        {line.length === 2 && <Polyline positions={line} pathOptions={{ color: "#0b5d46", weight: 2, dashArray: "6 8", opacity: 0.7 }} />}
        {points.map((p) => (
          <Marker key={p.id + (p.selected ? "s" : "")} position={[p.lat, p.lng]} icon={pin(p.kind, { label: p.label, dim: p.dim, selected: p.selected })} zIndexOffset={p.selected ? 500 : p.kind === "plane" ? 300 : 0}>
            <Popup>
              <strong className="block text-[13px]">{p.title}</strong>
              {p.subtitle && <span className="text-xs text-neutral-500">{p.subtitle}</span>}
            </Popup>
          </Marker>
        ))}
        <FitBounds points={points} />
      </MapContainer>
      {failed && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-[1000] flex items-center gap-2 rounded-2xl bg-white/95 px-3 py-2 text-xs text-muted-foreground shadow-soft">
          <MapPinOff className="size-4 shrink-0 text-amber-600" />
          Map tiles couldn't load — your pins are still plotted. Check your connection.
        </div>
      )}
      {!points.length && (
        <div className="pointer-events-none absolute inset-0 z-[1000] flex items-center justify-center bg-white/55 text-sm text-muted-foreground backdrop-blur-[1px]">
          Pins appear here as your trip takes shape
        </div>
      )}
    </div>
  );
}
