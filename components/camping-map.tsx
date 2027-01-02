"use client";
import { useEffect, useRef, useState } from "react";
import type * as L from "leaflet";
import { withLocale, type SiteLocale } from "@/lib/i18n";
import {
  directions,
  translate,
  type Camp,
  type Point,
} from "@/lib/camping-options";
import "leaflet/dist/leaflet.css";
export type Bounds = [number, number, number, number];
type Props = {
  places: Camp[];
  lang: SiteLocale;
  position?: Point;
  hover?: string;
  focus?: Camp;
  choose?: (c: Camp) => void;
  area?: (b: Bounds) => void;
  keepBounds?: boolean;
};
export function CampingMap({
  places,
  lang,
  hover,
  focus,
  choose,
  area,
  position,
  keepBounds,
}: Props) {
  const t = translate(lang),
    root = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    markers = useRef(new Map<string, L.Marker>()),
    callback = useRef(choose);
  const [bounds, set] = useState<Bounds>(),
    [problem, fail] = useState(false);
  callback.current = choose;
  useEffect(() => {
    let cancel = false,
      watch: ResizeObserver;
    async function draw() {
      const [leaf, { MarkerClusterGroup }] = await Promise.all([
        import("leaflet"),
        import("leaflet.markercluster"),
      ]);
      if (cancel || !root.current) return;
      const m =
        map.current ||
        leaf.map(root.current, {
          scrollWheelZoom: false,
          maxZoom: 19,
          minZoom: 4,
          zoomControl: true,
          attributionControl: true,
        });
      if (!map.current) {
        map.current = m;
        const attribution =
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
        const layer = leaf
          .tileLayer(
            process.env.NEXT_PUBLIC_CAMPING_TILES ||
              "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
              maxZoom: 19,
              attribution:
                attribution +
                (process.env.NEXT_PUBLIC_CAMPING_ATTRIBUTION || ""),
              referrerPolicy: "strict-origin-when-cross-origin",
            },
          )
          .addTo(m);
        layer.on("tileerror", () => fail(true));
        layer.on("tileload", () => fail(false));
        m.on("moveend", () => {
          const b = m.getBounds();
          set([b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]);
        });
      }
      watch = new ResizeObserver(() => m.invalidateSize());
      watch.observe(root.current);
      m.eachLayer((l) => {
        if (!(l instanceof leaf.TileLayer)) m.removeLayer(l);
      });
      markers.current.clear();
      const cluster = new MarkerClusterGroup({
        maxClusterRadius: 43,
        showCoverageOnHover: false,
        animate: false,
        iconCreateFunction: (g) =>
          leaf.divIcon({
            html: String(g.getChildCount()),
            className: "cp-group",
            iconSize: [38, 38],
          }),
      });
      const group: L.Marker[] = [];
      for (const c of places) {
        const a = leaf.marker([c.lat, c.lng], {
          title: c.name,
          alt: c.name,
          icon: leaf.divIcon({
            className: "cp-pin",
            iconSize: [32, 36],
            iconAnchor: [16, 32],
            html: '<svg viewBox="0 0 32 37"><path d="M16 36C12 31 1 23 1 16a15 15 0 1 1 30 0c0 7-11 15-15 20Z" fill="currentColor" stroke="white" stroke-width="2"/><path d="m7 22 11-16m-4 0 11 16H7m6 0 3-6 3 6" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg>',
          }),
        });
        const box = document.createElement("div"),
          link = document.createElement("a"),
          route = document.createElement("a");
        box.className = "cp-preview";
        if (c.photos[0]) {
          const img = new Image();
          img.src = c.photos[0].url;
          img.alt = c.name;
          img.onerror = () => img.remove();
          box.append(img);
          const credit = document.createElement("a");
          credit.textContent =
            "© " + c.photos[0].author + " · " + c.photos[0].license;
          credit.href = c.photos[0].source;
          credit.target = "_blank";
          credit.rel = "noreferrer";
          box.append(credit);
        }
        link.textContent = c.name + " ↗";
        link.href = withLocale("/camping/" + c.slug, lang);
        route.href = directions(c);
        route.target = "_blank";
        route.rel = "noreferrer";
        route.textContent = translate(lang)(
          "Directions",
          "Itinéraire",
          "الاتجاهات",
        );
        box.append(link, route);
        a.bindPopup(box, { offset: [0, -24] }).on("click", () =>
          callback.current?.(c),
        );
        markers.current.set(c.slug, a);
        group.push(a);
      }
      if (!keepBounds || !m.getZoom()) {
        const points = places.map((p) => leaf.latLng(p.lat, p.lng));
        if (position) points.push(leaf.latLng(position.lat, position.lng));
        if (points.length)
          m.fitBounds(leaf.latLngBounds(points), {
            padding: [32, 35],
            maxZoom: places.length === 1 ? 14 : 12,
            animate: false,
          });
        else m.setView([30.8, -7.6], 5);
      }
      cluster.addLayers(group);
      m.addLayer(cluster as unknown as L.Layer);
      if (position)
        leaf
          .circleMarker(position, {
            color: "#fff",
            weight: 3,
            fillColor: "#007cce",
            fillOpacity: 1,
            radius: 8,
          })
          .addTo(m);
      if (focus && markers.current.has(focus.slug)) {
        m.setView([focus.lat, focus.lng], 16, { animate: false });
        const marker = markers.current.get(focus.slug)!;
        cluster.zoomToShowLayer(marker, () => marker.openPopup());
      }
    }
    draw().catch((e) => {
      console.error(e);
      fail(true);
    });
    return () => {
      cancel = true;
      watch?.disconnect();
    };
  }, [places, lang, position, focus, keepBounds]);
  useEffect(
    () => () => {
      map.current?.remove();
      map.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!hover) return;
    const marker = markers.current.get(hover);
    const el = marker?.getElement();
    marker?.setZIndexOffset(1000);
    el?.classList.add("over");
    return () => {
      el?.classList.remove("over");
      marker?.setZIndexOffset(0);
    };
  }, [hover]);
  return (
    <div className="cp-map-wrap">
      <div
        className="cp-map"
        ref={root}
        dir="ltr"
        role="region"
        aria-label={t("Campsite map", "Carte des campings", "خريطة المخيمات")}
      />
      {problem && (
        <small className="cp-warning">
          {t(
            "Map unavailable. Try the list.",
            "Carte indisponible. Voir la liste.",
            "الخريطة غير متاحة، جرب القائمة.",
          )}
        </small>
      )}
      {area && bounds && (
        <button className="cp-btn cp-area" onClick={() => area(bounds)}>
          {t("Search this area", "Rechercher ici", "ابحث في هذه المنطقة")}
        </button>
      )}
    </div>
  );
}
