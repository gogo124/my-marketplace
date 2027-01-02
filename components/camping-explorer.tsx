"use client";
import { useMemo, useRef, useState } from "react";
import {
  Search,
  Heart,
  LocateFixed,
  Map,
  List,
  SlidersHorizontal,
  Check,
  X,
  TreePine,
  Tent,
  Caravan,
  Waves,
  Mountain,
  Sun,
  ChevronDown,
} from "lucide-react";
import {
  translate,
  options,
  regions,
  cityName,
  regionName,
  norm,
  lookup,
  distance,
  type Camp,
  type Facility,
  type Point,
} from "@/lib/camping-options";
import type { SiteLocale } from "@/lib/i18n";
import { CampingMap, type Bounds } from "./camping-map";
import { Card, useSaved } from "./camping-card";
import { CampingForm } from "./camping-form";

export function Explorer({ places, initial, lang }: { places: Camp[]; initial: string; lang: SiteLocale }) {
  const t = translate(lang),
    labels = options(lang),
    save = useSaved(),
    anchor = useRef<HTMLDivElement>(null);
  const [q, query] = useState(initial),
    [suggest, show] = useState(false),
    [region, setRegion] = useState(""),
    [city, setCity] = useState(""),
    [only, filter] = useState<string[]>([]),
    [min, low] = useState(""),
    [max, high] = useState(""),
    [radius, setDistance] = useState(""),
    [position, gps] = useState<Point>(),
    [msg, notice] = useState("");
  const [hover, highlight] = useState(""),
    [map, view] = useState(false),
    [area, bound] = useState<Bounds>(),
    [limit, more] = useState(12),
    [focus, pick] = useState<Camp>(),
    [open, expand] = useState(false),
    [active, select] = useState("");
  const index = useMemo(() => places.map((c) => ({ c, text: lookup(c) })), [places]);
  const matches = useMemo(
    () =>
      index
        .filter((x) =>
          norm(q)
            .split(" ")
            .every((w) => x.text.includes(w)),
        )
        .map((x) => x.c),
    [q, index],
  );
  const cities = useMemo(
    () =>
      Array.from(new Set(places.filter((c) => !region || c.region === +region).map((c) => c.city))).sort(),
    [places, region],
  );
  const results = useMemo(() => {
    const list = matches.filter(
      (c) =>
        (!city || city === c.city) &&
        (!region || c.region === +region) &&
        (!area || (c.lat >= area[0] && c.lat <= area[2] && c.lng >= area[1] && c.lng <= area[3])) &&
        (!position || !radius || distance(position, c) <= +radius) &&
        ((!min && !max) || c.rates.some((r) => (!min || r.amount >= +min) && (!max || r.amount <= +max))) &&
        only.every((o) =>
          o === "photos"
            ? c.photos.length
            : o === "official"
              ? c.official
              : o === "bookable"
                ? !!c.bookingId
                : o === "verified"
                  ? c.verified
                  : o === "saved"
                    ? save.saved.includes(c.slug)
                    : o === "phone"
                      ? c.phoneVerified
                      : c.features.includes(o as Facility),
        ),
    );
    if (position) list.sort((a, b) => distance(position, a) - distance(position, b));
    return list;
  }, [matches, city, region, area, position, radius, min, max, only, save.saved]);
  function reset() {
    more(12);
    highlight("");
    pick(undefined);
    select("");
  }
  function clear() {
    reset();
    query("");
    filter([]);
    setRegion("");
    setCity("");
    low("");
    high("");
    setDistance("");
    gps(undefined);
    bound(undefined);
    notice("");
    show(false);
  }
  function toggle(f: string) {
    reset();
    filter(only.includes(f) ? only.filter((v) => v !== f) : [...only, f]);
  }
  function locate() {
    if (position) {
      gps(undefined);
      setDistance("");
      reset();
      return;
    }
    const error = () =>
      notice(
        t(
          "Location unavailable. Search by city.",
          "Position indisponible. Recherchez une ville.",
          "تعذر تحديد موقعك. ابحث بالمدينة.",
        ),
      );
    if (!navigator.geolocation) return error();
    notice(t("Locating…", "Localisation…", "تحديد الموقع…"));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        gps({ lat: coords.latitude, lng: coords.longitude });
        setDistance("100");
        reset();
        bound(undefined);
        notice("");
      },
      error,
      { timeout: 10000, maximumAge: 120000 },
    );
  }
  const chips = [
    ["tent", Tent],
    ["caravan", Caravan],
    ["beach", Waves],
    ["mountain", Mountain],
    ["desert", Sun],
    ["forest", TreePine],
  ] as const;
  const go = () => anchor.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  const suggestions = [
    ...new Set([
      ...cities.filter((c) => norm(c).startsWith(norm(q))),
      ...regions.flat().filter((c) => norm(c).startsWith(norm(q))),
      ...matches.map((c) => c.name),
    ]),
  ].slice(0, 7);
  const filterExtra = {
    bookable: t("Bookable online", "Réservable en ligne", "قابل للحجز"),
    official: t("Official partners", "Partenaires officiels", "الشركاء الرسميون"),
    ...labels,
    photos: t("Has photos", "Avec photos", "مع صور"),
    verified: t("Cross-checked", "Recoupé", "تمت المطابقة"),
    phone: t("Business phone", "Téléphone professionnel", "هاتف مهني"),
  };
  return (
    <>
      <header className="cp-hero">
        <div>
          <span className="cp-kicker">Moroccan Trip &nbsp; / &nbsp; {t("Camping", "Camping", "تخييم")}</span>
          <h1>{t("Where will you camp?", "Où allez-vous camper ?", "أين ستخيّم؟")}</h1>
          <p>
            {t(
              "From the Atlantic coast to the dunes of Merzouga",
              "De la côte atlantique aux dunes de Merzouga",
              "من شواطئ الأطلسي إلى كثبان مرزوكة",
            )}
          </p>
        </div>
        <form
          className="cp-search"
          onSubmit={(e) => {
            e.preventDefault();
            show(false);
            go();
          }}
        >
          <Search />
          <input
            aria-label={t("Search campsites", "Chercher un camping", "البحث عن مخيم")}
            placeholder={t(
              "Campsite, city or region",
              "Camping, ville ou région",
              "اسم المخيم، المدينة أو الجهة",
            )}
            value={q}
            onChange={(e) => {
              query(e.target.value);
              show(true);
              reset();
            }}
            onFocus={() => show(true)}
            onBlur={() => show(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") show(false);
            }}
            list="cp-suggest"
            autoComplete="off"
          />
          {suggest && q && (
            <datalist id="cp-suggest">
              {suggestions.map((s) => (
                <option value={s} key={s} />
              ))}
            </datalist>
          )}
          {q && (
            <button
              type="button"
              aria-label={t("Clear", "Effacer", "مسح")}
              onClick={() => {
                query("");
                reset();
              }}
            >
              <X />
            </button>
          )}
          <button
            className="cp-locate"
            aria-pressed={!!position}
            aria-label={t("Near me", "À proximité", "قريب مني")}
            type="button"
            onClick={locate}
          >
            <LocateFixed size={18} />
            <span>{t("Near me", "À proximité", "قريب مني")}</span>
          </button>
          <button aria-label={t("Search", "Chercher", "بحث")} className="cp-btn orange">
            <Search size={17} />
            <span>{t("Explore", "Explorer", "اكتشف")}</span>
          </button>
        </form>
      </header>
      <div className="cp-tools" ref={anchor}>
        <div className="cp-row cp-scroll">
          <button className="cp-btn" aria-expanded={open} onClick={() => expand(!open)}>
            <SlidersHorizontal size={17} />
            {t("Filters", "Filtres", "تصفية")} <ChevronDown size={15} />
          </button>
          {chips.map(([f, Icon]) => (
            <button className="cp-chip" key={f} aria-pressed={only.includes(f)} onClick={() => toggle(f)}>
              <Icon size={17} />
              {labels[f]}
            </button>
          ))}
          <button className="cp-chip" aria-pressed={only.includes("saved")} onClick={() => toggle("saved")}>
            <Heart size={16} />
            {t("Saved", "Favoris", "المحفوظات")} {save.saved.length || ""}
          </button>
        </div>
        {msg && <p role="status">{msg}</p>}
        {position && (
          <label>
            {t("Distance", "Distance", "المسافة")}{" "}
            <select
              value={radius}
              onChange={(e) => {
                reset();
                setDistance(e.target.value);
              }}
            >
              <option value="">{t("Any", "Toutes", "الكل")}</option>
              {[10, 25, 50, 100, 200, 500].map((x) => (
                <option key={x} value={x}>
                  {x} km
                </option>
              ))}
            </select>
          </label>
        )}
        {open && (
          <div className="cp-panel">
            <div className="cp-fields">
              <label>
                {t("Region", "Région", "الجهة")}
                <select
                  value={region}
                  onChange={(e) => {
                    setRegion(e.target.value);
                    setCity("");
                    reset();
                  }}
                >
                  <option value="">{t("All regions", "Toutes les régions", "كل الجهات")}</option>
                  {regions.map((r, i) => (
                    <option key={r[0]} value={i + 1}>
                      {regionName(i + 1, lang)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("City or locality", "Ville ou localité", "المدينة أو البلدة")}
                <select
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    reset();
                  }}
                >
                  <option value="">{t("All cities", "Toutes les villes", "كل المدن")}</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {cityName(
                        places.find((p) => p.city === c)!,
                        lang,
                      )}
                    </option>
                  ))}
                </select>
              </label>
              {(
                [
                  ["Min", min, low],
                  ["Max", max, high],
                ] as const
              ).map(([title, v, fn]) => (
                <label key={title}>
                  {title} · MAD
                  <input
                    type="number"
                    min="0"
                    value={v}
                    onChange={(e) => {
                      reset();
                      fn(e.target.value);
                    }}
                  />
                </label>
              ))}
            </div>
            <div className="cp-row">
              {Object.entries(filterExtra).map(([k, v]) => (
                <button key={k} className="cp-chip" aria-pressed={only.includes(k)} onClick={() => toggle(k)}>
                  {only.includes(k) && <Check size={14} />}
                  {v}
                </button>
              ))}
            </div>
            <p>
              {t(
                "Only documented amenities and prices match. Check the rate unit on the listing.",
                "Seuls les services et tarifs documentés sont filtrés. Vérifiez l’unité sur la fiche.",
                "التصفية حسب الخدمات والأثمان الموثقة فقط. تحقق من وحدة السعر في تفاصيل المخيم.",
              )}
            </p>
          </div>
        )}
      </div>
      <div className="cp-row" style={{ marginBlock: 14 }}>
        {[
          ["", t("All campsites", "Tous les campings", "كل المخيمات")],
          ["official", filterExtra.official],
          ["bookable", filterExtra.bookable],
        ].map(([key, name]) => {
          const active = key ? only.includes(key) : !only.some((x) => x === "bookable" || x === "official");
          return (
            <button
              key={key}
              className="cp-chip"
              aria-pressed={active}
              style={active ? { color: "white", background: "#103e32" } : {}}
              onClick={() =>
                filter([...only.filter((x) => x !== "official" && x !== "bookable"), ...(key ? [key] : [])])
              }
            >
              {name}
            </button>
          );
        })}
      </div>
      <div className="cp-between">
        <h2 aria-live="polite">
          {results.length} {t("campsites", "campings", "موقع تخييم")}
        </h2>
        <div className="cp-row">
          {area && (
            <button
              className="cp-chip"
              onClick={() => {
                bound(undefined);
                reset();
              }}
            >
              {t("Map area", "Zone", "النطاق")} <X size={14} />
            </button>
          )}
          {(only.length > 0 || q || city || region || position || min || max || area) && (
            <button className="cp-reset" onClick={clear}>
              {t("Reset", "Effacer", "مسح الفلاتر")}
            </button>
          )}
          <button className="cp-btn cp-toggle" onClick={() => view(!map)}>
            {map ? <List size={16} /> : <Map size={16} />}
            {map ? t("List", "Liste", "القائمة") : t("Map", "Carte", "الخريطة")}
          </button>
        </div>
      </div>
      <section className={"cp-split" + (map ? " showing-map" : "")}>
        <div className="cp-list">
          {!results.length ? (
            <div className="cp-empty">
              <Tent size={42} />
              <h3>{t("No matching campsites", "Aucun résultat", "لا توجد مخيمات مطابقة")}</h3>
              <button className="cp-btn" onClick={clear}>
                {t("Show all", "Tout afficher", "عرض الكل")}
              </button>
            </div>
          ) : (
            <div className="cp-grid">
              {results.slice(0, limit).map((c) => (
                <Card
                  key={c.slug}
                  {...{ c, lang, ...save }}
                  active={active === c.slug}
                  onHover={highlight}
                  onChoose={() => {
                    select(c.slug);
                    pick({ ...c });
                    view(true);
                    if (innerWidth < 961) go();
                  }}
                  km={position ? distance(c, position) : undefined}
                />
              ))}
            </div>
          )}
          {limit < results.length && (
            <button className="cp-btn cp-more" onClick={() => more(limit + 12)}>
              {t("Show more", "Voir plus", "عرض المزيد")} · {limit} / {results.length}
            </button>
          )}
        </div>
        <aside>
          <CampingMap
            lang={lang}
            places={results}
            hover={hover}
            focus={focus}
            position={position}
            area={(b) => {
              reset();
              bound(b);
            }}
            keepBounds={!!area}
            choose={(c) => {
              select(c.slug);
              more(Math.max(limit, results.indexOf(c) + 1));
              setTimeout(() => {
                if (innerWidth > 960)
                  document.getElementById("cp-" + c.slug)?.scrollIntoView({ block: "nearest" });
              }, 70);
            }}
          />
        </aside>
      </section>
      <p className="cp-credit">
        © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> ·{" "}
        <a href="/api/camping/data">ODbL ↧</a> ·{" "}
        {t(
          "Localities can be approximate. Confirm access and prices before travelling.",
          "Localités parfois approximatives. Confirmez accès et tarifs avant le départ.",
          "بعض أسماء البلدات تقريبية. تأكد من إمكانية الدخول والسعر قبل السفر.",
        )}
      </p>
      <section className="cp-join">
        <span className="cp-kicker">Moroccan Trip</span>
        <h2>
          {t(
            "Own a campsite? Join Moroccan Trip",
            "Vous gérez un camping ? Rejoignez Moroccan Trip",
            "كتسيّر مخيم؟ انضم إلى Moroccan Trip",
          )}
        </h2>
        <p>
          {t(
            "Introduce your campsite, caravan park or desert camp to travellers looking for their next stop.",
            "Faites découvrir votre camping, aire de caravanes ou bivouac aux voyageurs.",
            "عرّف المسافرين بمخيمك أو موقع الكرفانات أو التخييم الصحراوي.",
          )}
        </p>
        <CampingForm lang={lang} kind="partner" />
      </section>
    </>
  );
}
