"use client";
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { SiteLocale } from "@/lib/i18n";
import { translate } from "@/lib/stays/copy";

type Point = { lat: number; lng: number };
const withinMorocco = ({ lat, lng }: Point) => lat >= 20 && lat <= 36.3 && lng >= -17.5 && lng <= -0.8;

export function LocationPicker({ lat, lng, lang, onSelect }: Point & {
  lang: SiteLocale;
  onSelect: (point: Point) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").CircleMarker | null>(null);
  const onSelectRef = useRef(onSelect);
  const [failed, setFailed] = useState(false);
  const [outside, setOutside] = useState(false);
  const t = translate(lang);

  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);
  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    import("leaflet").then((L) => {
      if (cancelled || !element.current) return;
      const selected = withinMorocco({ lat, lng });
      const map = L.map(element.current, { scrollWheelZoom: false })
        .setView(selected ? [lat, lng] : [31.8, -7.1], selected ? 14 : 6);
      mapRef.current = map;
      const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      let errors = 0;
      tiles.on("tileerror", () => { if (++errors > 3) setFailed(true); });
      tiles.on("tileload", () => { errors = 0; setFailed(false); });
      map.on("click", ({ latlng }) => {
        const point = { lat: Number(latlng.lat.toFixed(6)), lng: Number(latlng.lng.toFixed(6)) };
        if (!withinMorocco(point)) { setOutside(true); return; }
        setOutside(false);
        onSelectRef.current(point);
      });
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(element.current);
      // Show an existing selection immediately without changing saved coordinates.
      if (selected) markerRef.current = L.circleMarker([lat, lng], {
        radius: 9, color: "#fff", weight: 3, fillColor: "#b44820", fillOpacity: 1,
      }).addTo(map);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; observer?.disconnect(); mapRef.current?.remove(); mapRef.current = null; markerRef.current = null; };
    // One map instance per form. Coordinate changes are handled in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !withinMorocco({ lat, lng })) return;
    import("leaflet").then((L) => {
      if (mapRef.current !== map) return;
      const point: [number, number] = [lat, lng];
      if (markerRef.current) markerRef.current.setLatLng(point);
      else markerRef.current = L.circleMarker(point, {
        radius: 9, color: "#fff", weight: 3, fillColor: "#b44820", fillOpacity: 1,
      }).addTo(map);
      map.panTo(point);
    }).catch(() => setFailed(true));
  }, [lat, lng]);

  return <div className="st-wide">
    <div ref={element} className="st-location-picker" dir="ltr" role="application"
      aria-label={t("حدّد موقع المؤسسة على الخريطة", "Placez votre hébergement sur la carte", "Select your property's location on the map")} />
    {outside && <p role="status" className="st-alert">{t("اختَر موقعاً داخل المغرب.", "Choisissez un emplacement au Maroc.", "Select a location in Morocco.")}</p>}
    {failed && <p role="status" className="st-alert">{t("تعذر تحميل الخريطة. أدخل الإحداثيات يدوياً.", "Carte indisponible. Saisissez les coordonnées manuellement.", "Map unavailable. Enter the coordinates manually.")}</p>}
  </div>;
}
