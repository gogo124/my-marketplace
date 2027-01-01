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
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  const [failed, setFailed] = useState(false);
  const [outside, setOutside] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const t = translate(lang);

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationError(t("المتصفح ما كيدعمش تحديد الموقع. اختَر المكان من الخريطة.", "Votre navigateur ne prend pas en charge la localisation. Choisissez sur la carte.", "Location is unavailable in this browser. Select it on the map."));
      return;
    }
    setLocating(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLocating(false);
      const point = { lat: Number(coords.latitude.toFixed(6)), lng: Number(coords.longitude.toFixed(6)) };
      if (!withinMorocco(point)) {
        setLocationError(t("موقع الجهاز باين خارج المغرب. اختَر موقع المؤسسة من الخريطة.", "Votre appareil semble hors du Maroc. Choisissez l'hébergement sur la carte.", "Your device appears outside Morocco. Select the property on the map."));
        return;
      }
      onSelectRef.current(point);
      mapRef.current?.setView([point.lat, point.lng], 16);
    }, (error) => {
      setLocating(false);
      setLocationError(error.code === 1
        ? t("إذن الموقع مرفوض. فعّلو من إعدادات المتصفح أو اختَر المكان من الخريطة.", "Autorisez la localisation dans le navigateur ou choisissez sur la carte.", "Allow location in your browser or select it on the map.")
        : t("ما قدرناش نحددو موقع الجهاز. اختَر المكان من الخريطة.", "Position introuvable. Choisissez sur la carte.", "Could not find your device location. Select it on the map."));
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }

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
      if (selected) markerRef.current = makeMarker(L, map, { lat, lng }, onSelectRef);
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
      else markerRef.current = makeMarker(L, map, { lat, lng }, onSelectRef);
      map.panTo(point);
    }).catch(() => setFailed(true));
  }, [lat, lng]);

  return <div className="st-wide">
    <div className="st-location-actions">
      <button type="button" className="st-btn" disabled={locating} onClick={useCurrentLocation}>
        {locating ? t("كنحددو موقعك...", "Localisation en cours...", "Finding your location...") : t("📍 استعمل موقعي الحالي", "📍 Utiliser ma position", "📍 Use my current location")}
      </button>
      <small>{t("إلا كنت فالمؤسسة، سمح للموقع ثم تأكد من مكان الدبوس.", "Si vous êtes sur place, autorisez la localisation puis vérifiez l'épingle.", "If you're at the property, allow location and check the pin.")}</small>
    </div>
    <div ref={element} className="st-location-picker" dir="ltr" role="application"
      aria-label={t("حدّد موقع المؤسسة على الخريطة", "Placez votre hébergement sur la carte", "Select your property's location on the map")} />
    {locationError && <p role="status" className="st-alert">{locationError}</p>}
    {outside && <p role="status" className="st-alert">{t("اختَر موقعاً داخل المغرب.", "Choisissez un emplacement au Maroc.", "Select a location in Morocco.")}</p>}
    {failed && <p role="status" className="st-alert">{t("تعذر تحميل الخريطة. أدخل الإحداثيات يدوياً.", "Carte indisponible. Saisissez les coordonnées manuellement.", "Map unavailable. Enter the coordinates manually.")}</p>}
  </div>;
}

function makeMarker(L: typeof import("leaflet"), map: import("leaflet").Map, point: Point,
  onSelect: { current: (point: Point) => void }) {
  const marker = L.marker([point.lat, point.lng], {
    draggable: true,
    icon: L.divIcon({ className: "st-location-pin", html: "<span></span>", iconSize: [28, 28], iconAnchor: [14, 14] }),
  }).addTo(map);
  let previous = marker.getLatLng();
  marker.on("dragstart", () => { previous = marker.getLatLng(); });
  marker.on("dragend", () => {
    const position = marker.getLatLng();
    const next = { lat: Number(position.lat.toFixed(6)), lng: Number(position.lng.toFixed(6)) };
    if (withinMorocco(next)) onSelect.current(next);
    else marker.setLatLng(previous);
  });
  return marker;
}
