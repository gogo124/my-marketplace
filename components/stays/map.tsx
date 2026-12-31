"use client";
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { SiteLocale } from "@/lib/i18n";
import { translate } from "@/lib/stays/copy";
export type Pin = { id: string; name: string; lat: number; lng: number; price: string; url: string };
export function StayMap({ pins, lang }: { pins: Pin[]; lang: SiteLocale }) {
  const node = useRef<HTMLDivElement>(null),
    [failed, setFailed] = useState(false);
  const t = translate(lang);
  useEffect(() => {
    let dispose: (() => void) | undefined,
      stopped = false;
    import("leaflet")
      .then((L) => {
        if (stopped || !node.current) return;
        const map = L.map(node.current, { scrollWheelZoom: false, zoomControl: true });
        const layer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map);
        let count = 0;
        layer.on("tileerror", () => {
          if (!stopped && ++count > 3) setFailed(true);
        });
        layer.on("tileload", () => {
          if (!stopped) setFailed(false);
        });
        const bounds = L.latLngBounds([]);
        for (const p of pins) {
          const point = L.latLng(p.lat, p.lng);
          bounds.extend(point);
          const price = document.createElement("span");
          price.textContent = p.price;
          const a = document.createElement("a");
          a.textContent = p.name + " · " + p.price;
          a.href = p.url;
          if (p.url.startsWith("https:")) {
            a.target = "_blank";
            a.rel = "noopener noreferrer";
          }
          L.marker(point, {
            title: p.name,
            icon: L.divIcon({ className: "st-pin", html: price, iconSize: [98, 35], iconAnchor: [49, 35] }),
          })
            .addTo(map)
            .bindPopup(a);
        }
        if (pins.length) map.fitBounds(bounds, { padding: [62, 58], maxZoom: 14 });
        else map.setView([31.3, -6.5], 5);
        const resize = new ResizeObserver(() => map.invalidateSize());
        resize.observe(node.current);
        dispose = () => {
          resize.disconnect();
          map.remove();
        };
      })
      .catch(() => {
        if (!stopped) setFailed(true);
      });
    return () => {
      stopped = true;
      dispose?.();
    };
  }, [pins]);
  return (
    <div>
      <div
        className="st-map"
        dir="ltr"
        ref={node}
        aria-label={t("خريطة الإقامات", "Carte des hébergements", "Stays map")}
      />
      {failed ? (
        <p role="status">
          {t(
            "تعذر تحميل الخريطة. استخدم لائحة الإقامات.",
            "Carte indisponible. Consultez la liste.",
            "Map unavailable. Use the list instead.",
          )}
        </p>
      ) : null}
    </div>
  );
}
