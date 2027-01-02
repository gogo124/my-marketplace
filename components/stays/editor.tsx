"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { ImagePlus, Plus, Trash2, X, ArrowUp, MapPin } from "lucide-react";
import type { SiteLocale } from "@/lib/i18n";
import { compressImageIfPossible } from "@/lib/client-image";
import { uploadImage } from "@/lib/image-upload";
import {
  amenities,
  kinds,
  today,
  shift,
  type Stay,
  type Room,
  type Listing,
  type Rule,
} from "@/lib/stays/domain";
import { terms, translate, message } from "@/lib/stays/copy";
import { useMutation } from "./shared";
import { LocationPicker } from "./location-picker";

type Draft = Listing & { contact: string };
const newRoom = (): Room => ({
  id: crypto.randomUUID(),
  name: "",
  beds: "",
  stock: 1,
  capacity: 2,
  rate: 0,
  photos: [],
  rules: [],
});
const blank = (): Draft => ({
  name: "",
  kind: "auberge",
  town: "",
  address: "",
  lat: 0,
  lng: 0,
  contact: "",
  description: "",
  photos: [],
  amenities: [],
  arrival: "15:00",
  departure: "11:00",
  cancellationDays: 1,
  fee: 0,
  rooms: [newRoom()],
});
function Photos({
  value,
  update,
  lang,
  lock,
}: {
  value: string[];
  update: (next: string[]) => void;
  lang: SiteLocale;
  lock: (loading: boolean) => void;
}) {
  const [problem, error] = useState(""),
    [uploading, start] = useState(false),
    t = translate(lang);
  async function add(files: File[]) {
    if (!files.length) return;
    if (
      files.length + value.length > 12 ||
      files.some(
        (f) => !["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 10 * 1024 * 1024,
      )
    ) {
      error(message(lang, "photo"));
      return;
    }
    start(true);
    lock(true);
    error("");
    try {
      const urls: string[] = [];
      for (const f of files) urls.push(await uploadImage(await compressImageIfPossible(f)));
      update([...value, ...urls]);
    } catch {
      error(message(lang, "photo"));
    } finally {
      start(false);
      lock(false);
    }
  }
  return (
    <div className="st-stack">
      <div className="st-row">
        {value.map((src, i) => (
          <div key={src + i} className="st-thumb">
            <Image src={src} width={135} height={94} alt={String(i + 1)} />
            <button
              className="st-icon"
              type="button"
              aria-label={t("حذف", "Supprimer", "Remove")}
              onClick={() => update(value.filter((_, idx) => idx !== i))}
            >
              <X size={15} />
            </button>
            {i > 0 ? (
              <button
                className="st-icon"
                type="button"
                aria-label={t("صورة رئيسية", "Photo principale", "Set cover")}
                onClick={() => update([src, ...value.filter((_, idx) => idx !== i)])}
              >
                <ArrowUp size={15} />
              </button>
            ) : null}
          </div>
        ))}
        <label className="st-upload">
          <span>
            <ImagePlus size={20} /> {uploading ? "…" : t("إضافة صور", "Ajouter des photos", "Add photos")}
          </span>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              add(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <small>
        {t(
          "من صورة إلى 12 صورة. الأولى هي الغلاف.",
          "1 à 12 photos. La première sert de couverture.",
          "1–12 photos. The first is the cover.",
        )}{" "}
        · JPG, PNG, WebP · 10 MB
      </small>
      {problem ? (
        <p role="alert" className="st-alert">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
export function Editor({
  current,
  lang,
  finish,
}: {
  current: Stay | null;
  lang: SiteLocale;
  finish: (saved: boolean) => void;
}) {
  type Place = { slug: string; name: string; city: string; lat: number; lng: number };
  const [sites, available] = useState<Place[]>([]),
    [campSlug, link] = useState(current?.campSlug || ""),
    [only, restrict] = useState(false);
  useEffect(() => {
    if (current) return;
    let active = true;
    fetch("/api/camping/mine")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        available(data.sites);
        restrict(data.only);
        if (data.only && data.sites.length) {
          const p = data.sites[0];
          link(p.slug);
          set((old) => ({ ...old, kind: "camp", name: p.name, town: p.city, lat: p.lat, lng: p.lng }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [current]);
  function choose(p?: Place) {
    link(p?.slug || "");
    if (p) set((old) => ({ ...old, kind: "camp", name: p.name, town: p.city, lat: p.lat, lng: p.lng }));
  }
  const [saved, setSaved] = useState(false);
  const [s, set] = useState<Draft>(() => current ?? blank()),
    [uploading, lock] = useState(false),
    { post, busy, error, setError } = useMutation(lang);
  const t = translate(lang),
    c = terms(lang);
  const change = (update: Partial<Draft>) => set((old) => ({ ...old, ...update }));
  const room = (i: number, fields: Partial<Room>) =>
    set((old) => ({ ...old, rooms: old.rooms.map((r, j) => (j === i ? { ...r, ...fields } : r)) }));
  const period = (i: number, j: number, fields: Partial<Rule>) =>
    room(i, { rules: s.rooms[i].rules.map((r, k) => (k === j ? { ...r, ...fields } : r)) });
  const remove = t("حذف", "Retirer", "Remove");
  async function save() {
    if (!s.photos.length || s.rooms.some((r) => !r.photos.length)) {
      setError(
        t(
          "صورة واحدة على الأقل للمؤسسة ولكل نوع غرفة.",
          "Ajoutez une photo par établissement et type de chambre.",
          "Add at least one property photo and one per room type.",
        ),
      );
      return;
    }
    if (s.rooms.some((r) => r.rules.some((rule) => rule.end <= rule.start || r.stock < rule.stock))) {
      setError(message(lang, "period"));
      return;
    }
    const done = await post({
      action: "save",
      campSlug,
      id: current?._id,
      revision: current?.revision,
      stay: s,
    });
    if (done) {
      setSaved(true);
      finish(true);
    }
  }
  const position = t(
    "استعمل موقعي الحالي إلا كنت فالمؤسسة، أو اختَر المكان فالخريطة وجرّ الدبوس للتدقيق.",
    "Utilisez votre position si vous êtes sur place, ou choisissez sur la carte et déplacez l'épingle.",
    "Use your location if you're at the property, or select it on the map and drag the pin to adjust.",
  );
  return (
    <form
      className="st-stack st-editor"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="st-row st-between">
        <h2>{current ? current.name : c.list}</h2>
        <button
          type="button"
          className="st-line"
          disabled={uploading || busy || saved}
          onClick={() => finish(false)}
        >
          {c.back}
        </button>
      </div>
      <fieldset className="st-stack" disabled={busy || uploading || saved}>
        <section className="st-box st-stack">
          <h3>{t("بيانات المؤسسة", "L’hébergement", "Property details")}</h3>
          <div className="st-fields">
            {!current && (only || sites.length > 0) && (
              <label>
                {t("المخيم المعتمد", "Camping approuvé", "Approved campsite")}
                <select
                  value={campSlug}
                  required={only}
                  onChange={(e) => choose(sites.find((x) => x.slug === e.target.value))}
                >
                  <option value="">
                    {only
                      ? t("اختر مخيماً معتمداً", "Choisir un camping", "Choose approved campsite")
                      : t("إقامة مستقلة", "Autre hébergement", "Separate property")}
                  </option>
                  {sites.map((x) => (
                    <option key={x.slug} value={x.slug}>
                      {x.name} · {x.city}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {t("الاسم", "Nom", "Property name")}
              <input
                required
                minLength={2}
                maxLength={100}
                value={s.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <label>
              {t("النوع", "Type", "Type")}
              <select
                disabled={!!campSlug || only}
                value={s.kind}
                onChange={(e) => change({ kind: e.target.value as Draft["kind"] })}
              >
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {c.kinds[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("المدينة أو القرية", "Ville ou village", "Town or village")}
              <input
                required
                minLength={2}
                maxLength={90}
                value={s.town}
                onChange={(e) => change({ town: e.target.value })}
              />
            </label>
            <label>
              {c.contact}
              <input
                dir="ltr"
                type="tel"
                required
                minLength={8}
                maxLength={22}
                value={s.contact}
                onChange={(e) => change({ contact: e.target.value })}
              />
            </label>
            <label className="st-wide">
              {t("العنوان", "Adresse", "Address")}
              <input
                minLength={3}
                required
                maxLength={210}
                value={s.address}
                onChange={(e) => change({ address: e.target.value })}
              />
            </label>
            <label>
              {t("خط العرض", "Latitude", "Latitude")}
              <input
                required
                type="number"
                min="20"
                max="36.3"
                step="any"
                value={s.lat || ""}
                onChange={(e) => change({ lat: Number(e.target.value) })}
              />
            </label>
            <label>
              {t("خط الطول", "Longitude", "Longitude")}
              <input
                required
                type="number"
                min="-17.5"
                max="-0.8"
                step="any"
                value={s.lng || ""}
                onChange={(e) => change({ lng: Number(e.target.value) })}
              />
            </label>
            <div className="st-row st-wide">
              <MapPin size={17} />
              <small>{position}</small>
              <a
                className="st-link"
                href={
                  "https://www.google.com/maps/search/?api=1&query=" +
                  encodeURIComponent(s.lat && s.lng ? s.lat + "," + s.lng : s.name + " " + s.town + " Maroc")
                }
                rel="noreferrer"
                target="_blank"
              >
                Google Maps
              </a>
            </div>
            <LocationPicker lat={s.lat} lng={s.lng} lang={lang} onSelect={(point) => change(point)} />
            <label className="st-wide">
              {t("وصف الإقامة", "Description", "Description")}
              <textarea
                required
                minLength={25}
                maxLength={3500}
                dir="auto"
                value={s.description}
                onChange={(e) => change({ description: e.target.value })}
              />
            </label>
          </div>
          <Photos value={s.photos} lang={lang} lock={lock} update={(photos) => change({ photos })} />
          <h3>{t("الخدمات", "Équipements", "Amenities")}</h3>
          <div className="st-row">
            {amenities.map((a) => (
              <button
                type="button"
                className="st-line"
                key={a}
                aria-pressed={s.amenities.includes(a)}
                onClick={() =>
                  change({
                    amenities: s.amenities.includes(a)
                      ? s.amenities.filter((v) => v !== a)
                      : [...s.amenities, a],
                  })
                }
              >
                {c.amenities[a]}
              </button>
            ))}
          </div>
          <div className="st-fields">
            <label>
              {c.arrival}
              <input
                type="time"
                required
                value={s.arrival}
                onChange={(e) => change({ arrival: e.target.value })}
              />
            </label>
            <label>
              {c.departure}
              <input
                type="time"
                required
                value={s.departure}
                onChange={(e) => change({ departure: e.target.value })}
              />
            </label>
            <label>
              {t(
                "أجل الإلغاء بالأيام قبل الوصول",
                "Annulation, jours avant arrivée",
                "Cancellation deadline in days before arrival",
              )}
              <input
                type="number"
                required
                min={0}
                max={30}
                value={s.cancellationDays}
                onChange={(e) => change({ cancellationDays: +e.target.value })}
              />
            </label>
            <label>
              {c.fee} (MAD)
              <input
                type="number"
                required
                min={0}
                max={10000}
                value={s.fee}
                onChange={(e) => change({ fee: +e.target.value })}
              />
            </label>
          </div>
        </section>
        {s.rooms.map((r, i) => (
          <section key={r.id} className="st-box st-stack">
            <div className="st-row st-between">
              <h3>
                {t("نوع الغرفة", "Type de chambre", "Room type")} {i + 1}
              </h3>
              {s.rooms.length > 1 ? (
                <button
                  type="button"
                  className="st-link"
                  onClick={() => change({ rooms: s.rooms.filter((_, idx) => i !== idx) })}
                >
                  <Trash2 size={16} />
                  {remove}
                </button>
              ) : null}
            </div>
            <div className="st-fields">
              <label>
                {t("اسم الغرفة", "Nom de la chambre", "Room name")}
                <input
                  value={r.name}
                  minLength={2}
                  maxLength={90}
                  required
                  onChange={(e) => room(i, { name: e.target.value })}
                />
              </label>
              <label>
                {t("نوع وعدد الأسرّة", "Literie", "Bed configuration")}
                <input
                  value={r.beds}
                  minLength={2}
                  maxLength={90}
                  required
                  onChange={(e) => room(i, { beds: e.target.value })}
                />
              </label>
              <label>
                {t("الأشخاص لكل غرفة", "Personnes par chambre", "Guests per room")}
                <input
                  type="number"
                  value={r.capacity || ""}
                  required
                  min={1}
                  max={12}
                  onChange={(e) => room(i, { capacity: +e.target.value })}
                />
              </label>
              <label>
                {t("العدد الإجمالي للغرف", "Nombre de chambres", "Total rooms")}
                <input
                  type="number"
                  value={r.stock || ""}
                  required
                  min={1}
                  max={300}
                  onChange={(e) => room(i, { stock: +e.target.value })}
                />
              </label>
              <label className="st-wide">
                {c.rate}
                <input
                  type="number"
                  required
                  min={1}
                  max={100000}
                  value={r.rate || ""}
                  onChange={(e) => room(i, { rate: +e.target.value })}
                />
              </label>
            </div>
            <Photos lang={lang} value={r.photos} lock={lock} update={(photos) => room(i, { photos })} />
            <h3>
              {t("فترات خاصة وإغلاق", "Tarifs saisonniers et fermetures", "Seasonal rates and closures")}
            </h3>
            <p>
              {t(
                "تاريخ النهاية غير مشمول. حدّد العدد بصفر لإغلاق الفترة. ما تجمعش بين فترتين متداخلتين.",
                "La date de fin est exclue. Mettez 0 chambre pour fermer la période. Évitez les chevauchements.",
                "The end date is excluded. Set stock to 0 to close a period. Dates cannot overlap.",
              )}
            </p>
            {r.rules.map((rule, j) => (
              <div key={j} className="st-fields st-period">
                <label>
                  {t("من", "Du", "From")}
                  <input
                    required
                    type="date"
                    value={rule.start}
                    onChange={(e) => period(i, j, { start: e.target.value })}
                  />
                </label>
                <label>
                  {t("إلى", "Au", "Until")}
                  <input
                    required
                    type="date"
                    min={rule.start ? shift(rule.start, 1) : today()}
                    value={rule.end}
                    onChange={(e) => period(i, j, { end: e.target.value })}
                  />
                </label>
                <label>
                  {c.rate}
                  <input
                    type="number"
                    required
                    min={1}
                    max={100000}
                    value={rule.rate || ""}
                    onChange={(e) => period(i, j, { rate: +e.target.value })}
                  />
                </label>
                <label>
                  {t("عدد الغرف قبل الحجوزات", "Stock avant réservations", "Stock before bookings")}
                  <input
                    type="number"
                    required
                    min={0}
                    max={r.stock}
                    value={rule.stock}
                    onChange={(e) => period(i, j, { stock: +e.target.value })}
                  />
                </label>
                <label>
                  {t("التخفيض", "Remise", "Discount")} %
                  <input
                    type="number"
                    min={0}
                    max={90}
                    required
                    value={rule.discount}
                    onChange={(e) => period(i, j, { discount: +e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  className="st-link"
                  onClick={() => room(i, { rules: r.rules.filter((_, k) => j !== k) })}
                >
                  {remove}
                </button>
              </div>
            ))}
            <button
              type="button"
              className="st-line"
              onClick={() => {
                const start = r.rules.at(-1)?.end || today();
                room(i, {
                  rules: [
                    ...r.rules,
                    { start, end: shift(start, 1), rate: r.rate, stock: r.stock, discount: 0 },
                  ],
                });
              }}
            >
              <Plus size={16} />
              {t("إضافة فترة", "Ajouter une période", "Add period")}
            </button>
          </section>
        ))}
        {s.rooms.length < 24 ? (
          <button
            type="button"
            className="st-line"
            onClick={() => change({ rooms: [...s.rooms, newRoom()] })}
          >
            <Plus size={16} />
            {t("إضافة نوع آخر", "Ajouter un type de chambre", "Add room type")}
          </button>
        ) : null}
        <p>
          {t(
            "المعلومات والصور كتدوز من المراجعة. الأثمنة والتوفر كيتحدّثو مباشرة للمؤسسات المنشورة.",
            "Les modifications du contenu passent en vérification. Les changements de prix et de stock seuls sont immédiats.",
            "Content changes require review. Price and availability changes alone take effect immediately.",
          )}
        </p>
        {error ? (
          <p className="st-alert" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="st-btn">
          {busy || uploading
            ? "…"
            : current
              ? c.save
              : t("إرسال للمراجعة", "Envoyer pour vérification", "Submit for review")}
        </button>
      </fieldset>
    </form>
  );
}
