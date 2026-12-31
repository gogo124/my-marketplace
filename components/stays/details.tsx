"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useEffect, useMemo } from "react";
import {
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Images,
  MapPin,
  Star,
  Users,
} from "lucide-react";
import { buildLoginPath } from "@/lib/auth-flow";
import { withLocale, type SiteLocale } from "@/lib/i18n";
import {
  type Search,
  type PublicStay,
  queryString,
  minQuote,
  nightlyFrom,
  quote,
  mad,
  shift,
  shortDate,
  datesOk,
  today,
} from "@/lib/stays/domain";
import { translate, terms, message } from "@/lib/stays/copy";
import { StayMap } from "./map";
import { Card, Dates } from "./explore";
import { Share, Save, useSaved, Dialog, useMutation } from "./shared";

export function Detail({
  s,
  initial,
  lang,
  user,
  nearby,
}: {
  s: PublicStay;
  initial: Search;
  lang: SiteLocale;
  user: { name: string; email: string } | null;
  nearby: PublicStay[];
}) {
  const t = translate(lang),
    c = terms(lang),
    { saved, toggle } = useSaved();
  const [query, set] = useState(initial),
    [roomId, select] = useState(s.rooms.find((r) => quote(r, s, initial, s.busy))?.id || s.rooms[0].id);
  const [pic, view] = useState(-1),
    [step, go] = useState(0),
    [ref, remember] = useState("");
  const [guest, setGuest] = useState(user?.name ?? ""),
    [phone, setPhone] = useState(""),
    [note, setNote] = useState("");
  const { busy, error, post, setError } = useMutation(lang),
    key = useRef("");
  const room = s.rooms.find((r) => r.id === roomId)!;
  const plan = quote(room, s, query, s.busy);
  const aside = useRef<HTMLElement>(null);
  const [floating, setFloating] = useState(false);
  useEffect(() => {
    if (!aside.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setFloating(!entry.isIntersecting));
    observer.observe(aside.current);
    return () => observer.disconnect();
  }, []);
  const directions = "https://www.google.com/maps/search/?api=1&query=" + s.lat + "," + s.lng;
  const marker = useMemo(
    () => [{ id: s._id, name: s.name, price: s.town, lat: s.lat, lng: s.lng, url: directions }],
    [s, directions],
  );
  const alternatives = nearby
    .flatMap((v) => {
      const price = minQuote(v, query);
      return price === null ? [] : [{ v, price }];
    })
    .slice(0, 3);
  const dates = datesOk(query.start, query.end);
  const unavailable = (capacity: number) =>
    query.guests > capacity * query.units
      ? t(
          `عدد المسافرين أكبر من السعة. الحد الأقصى لكل غرفة هو ${capacity}.`,
          `Capacité dépassée. Maximum par chambre : ${capacity}.`,
          `Too many guests. Maximum per room: ${capacity}.`,
        )
      : message(lang, "sold");
  const shots = Array.from(new Set([...s.photos, ...s.rooms.flatMap((r) => r.photos)]));
  const shown = shots.slice(0, 5);
  const path = "/stays/" + s._id;
  const submit = async () => {
    if (!plan || busy) return;
    if (!key.current) key.current = crypto.randomUUID();
    const res = await post({
      action: "book",
      id: s._id,
      roomId,
      revision: s.revision,
      guest,
      phone,
      note,
      key: key.current,
      total: plan.total,
      start: query.start,
      end: query.end,
      units: query.units,
      guests: query.guests,
    });
    if (res) {
      remember(res.id);
      go(3);
    }
  };
  const review = t("مراجعة الطلب", "Vérifier la demande", "Review request"),
    request = t("طلب الحجز", "Demander une réservation", "Request to book");
  const summary = plan ? (
    <div className="st-stack">
      <div className="st-row st-between">
        <span>
          {room.name} × {query.units}
        </span>
        <strong>{mad(plan.total - plan.fee, lang)}</strong>
      </div>
      <details>
        <summary>
          {c.nightCount} · {plan.prices.length}
        </summary>
        {plan.prices.map((v, i) => (
          <div className="st-row st-between" key={i}>
            <small>{shortDate(shift(query.start, i), lang)}</small>
            <small>
              {mad(v, lang)} × {query.units}
            </small>
          </div>
        ))}
      </details>
      {plan.fee > 0 ? (
        <div className="st-row st-between">
          <span>{c.fee}</span>
          <span>{mad(plan.fee, lang)}</span>
        </div>
      ) : null}
      <div className="st-row st-between st-total">
        <strong>{c.total}</strong>
        <strong>{mad(plan.total, lang)}</strong>
      </div>
      <p>
        {c.pay} · {t("بدون تسبيق", "Sans acompte", "No deposit")}
      </p>
      <small>
        {shift(query.start, -s.cancellationDays) >= today()
          ? t("إلغاء حتى ", "Annulation jusqu’au ", "Cancel by ") +
            shortDate(shift(query.start, -s.cancellationDays), lang)
          : t(
              "انتهى أجل الإلغاء الذاتي بعد التأكيد.",
              "Après confirmation, contactez l’hôte pour annuler.",
              "After confirmation, contact the host to cancel.",
            )}
      </small>
    </div>
  ) : null;
  return (
    <main className="mtst">
      <div className="st-in st-pad">
        <div className="st-row st-between">
          <Link className="st-link" href={"/stays?" + queryString(initial, lang)}>
            {c.title}
          </Link>
          <div className="st-row">
            <Save on={saved.includes(s._id)} toggle={() => toggle(s._id)} lang={lang} />
            <Share lang={lang} />
          </div>
        </div>
        <h1>{s.name}</h1>
        <div className="st-row">
          <span className="st-muted">{c.kinds[s.kind]}</span>
          <a className="st-row" href="#location">
            <MapPin size={16} />
            {s.town}
          </a>
          {s.count ? (
            <a className="st-score" href="#reviews">
              <Star size={16} fill="currentColor" />
              {s.rating} ({s.count})
            </a>
          ) : null}
        </div>
        <div className={"st-mosaic photos-" + shown.length}>
          {shown.map((src, i) => (
            <button type="button" key={src} onClick={() => view(i)}>
              <Image
                priority={!i}
                src={src}
                alt={s.name + " · " + (i + 1)}
                fill
                sizes={i ? "30vw" : "(max-width:720px) 100vw, 65vw"}
              />
              {!i ? (
                <span>
                  <Images size={16} />
                  {shots.length}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        {pic >= 0 ? (
          <Dialog title={s.name} close={() => view(-1)} lang={lang}>
            <Image className="st-photo" width={980} height={740} src={shots[pic]} alt={s.name} />
            <div className="st-row st-between" dir="ltr">
              <button
                className="st-icon"
                onClick={() => view((pic + shots.length - 1) % shots.length)}
                aria-label={c.back}
              >
                <ChevronLeft />
              </button>
              {pic + 1} / {shots.length}
              <button className="st-icon" onClick={() => view((pic + 1) % shots.length)} aria-label={c.next}>
                <ChevronRight />
              </button>
            </div>
          </Dialog>
        ) : null}
        <div className="st-detail">
          <div>
            <p className="st-description" dir="auto">
              {s.description}
            </p>
            <div className="st-chips">
              {s.amenities.map((x) => (
                <span key={x}>
                  <Check size={16} />
                  {c.amenities[x]}
                </span>
              ))}
            </div>
            <div className="st-row">
              <Clock size={16} />
              {c.arrival} {s.arrival} · {c.departure} {s.departure}
            </div>
            <section id="rooms">
              <h2>{c.rooms}</h2>
              {s.rooms.map((r) => {
                const price = quote(r, s, query, s.busy),
                  selected = roomId === r.id;
                return (
                  <article key={r.id} className={"st-room" + (selected ? " chosen" : "")}>
                    <button
                      type="button"
                      aria-label={r.name}
                      onClick={() => view(shots.indexOf(r.photos[0]))}
                    >
                      <Image src={r.photos[0]} alt={r.name} width={240} height={180} />
                    </button>
                    <div>
                      <h3>{r.name}</h3>
                      <p className="st-row">
                        <Users size={15} />
                        {r.capacity} <BedDouble size={16} />
                        {r.beds}
                      </p>
                      <strong>
                        {price
                          ? mad(price.total, lang) + " · " + c.total
                          : dates
                            ? unavailable(r.capacity)
                            : t("ابتداءً من ", "Dès ", "From ") +
                              mad(nightlyFrom(r), lang) +
                              " / " +
                              c.perNight}
                      </strong>
                    </div>
                    <button
                      type="button"
                      className="st-line"
                      aria-pressed={selected}
                      disabled={dates && !price}
                      onClick={() => {
                        select(r.id);
                        key.current = "";
                        document.getElementById("reserve")?.scrollIntoView({ block: "nearest" });
                      }}
                    >
                      {selected ? (
                        <>
                          <Check size={16} />
                          {t("اختيارك", "Choisie", "Selected")}
                        </>
                      ) : (
                        t("اختيار", "Choisir", "Choose")
                      )}
                    </button>
                  </article>
                );
              })}
            </section>
            <section id="location">
              <h2>{t("الموقع", "Emplacement", "Location")}</h2>
              <p>
                {s.address} · {s.town}
              </p>
              <a className="st-link" href={directions} target="_blank" rel="noopener noreferrer">
                {t("فتح الخريطة", "Itinéraire", "Get directions")}
              </a>
              <StayMap pins={marker} lang={lang} />
            </section>
            <section id="reviews">
              <h2>
                {c.review} ({s.count})
              </h2>
              {s.reviews.length ? (
                s.reviews.map((r, i) => (
                  <div key={i} className="st-box">
                    <span className="st-score">
                      <Star size={16} /> {r.rating} · {shortDate(r.date, lang)}
                    </span>
                    <p dir="auto">{r.comment}</p>
                    {r.reply ? (
                      <blockquote>
                        <strong>{c.reply}</strong>
                        <p dir="auto">{r.reply}</p>
                      </blockquote>
                    ) : null}
                  </div>
                ))
              ) : (
                <p>{t("ما كاين حتى تقييم حالياً.", "Pas encore d’avis.", "No reviews yet.")}</p>
              )}
            </section>
          </div>
          <aside ref={aside} id="reserve" className="st-box st-book">
            <h2>{request}</h2>
            <div className="st-fields">
              <Dates
                query={query}
                onChange={(q) => {
                  set(q);
                  key.current = "";
                  if (!quote(room, s, q, s.busy)) {
                    const r = s.rooms.find((x) => quote(x, s, q, s.busy));
                    if (r) select(r.id);
                  }
                }}
                lang={lang}
                required
              />
            </div>
            <label>
              {c.rooms}
              <select
                value={roomId}
                onChange={(e) => {
                  select(e.target.value);
                  key.current = "";
                }}
              >
                {s.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {r.capacity}
                  </option>
                ))}
              </select>
            </label>
            {summary ?? (
              <p>
                {dates
                  ? unavailable(room.capacity)
                  : t(
                      "حدّد التواريخ لمعرفة المجموع.",
                      "Choisissez vos dates pour obtenir le total.",
                      "Choose dates to see the total.",
                    )}
              </p>
            )}
            {!plan || user ? (
              <button
                className="st-btn"
                disabled={!plan}
                onClick={() => {
                  setError("");
                  go(1);
                }}
              >
                {request}
              </button>
            ) : (
              <Link
                className="st-btn"
                href={buildLoginPath(path, queryString(query, lang) + "&room=" + roomId, lang)}
              >
                {t("تسجيل الدخول للحجز", "Se connecter pour réserver", "Sign in to book")}
              </Link>
            )}
            <small>
              {t(
                "الحجز كيتأكد من بعد موافقة المضيف.",
                "Réservation sous réserve d’acceptation par l’hôte.",
                "Your stay is confirmed once the host accepts.",
              )}
            </small>
          </aside>
        </div>
        {floating ? (
          <a className="st-float" href="#reserve">
            {plan ? mad(plan.total, lang) + " · " : ""}
            {request}
          </a>
        ) : null}
        {step > 0 ? (
          <Dialog
            lang={lang}
            title={step === 1 ? request : step === 2 ? review : c.status.pending}
            close={() => {
              if (busy) return;
              if (step === 3) window.location.assign(withLocale("/dashboard/stays", lang));
              else go(0);
            }}
          >
            {step === 1 ? (
              <form
                className="st-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  setError("");
                  go(2);
                }}
              >
                <strong>
                  {s.name} · {room.name}
                </strong>
                <label>
                  {t("الاسم الكامل", "Nom complet", "Full name")}
                  <input
                    autoComplete="name"
                    value={guest}
                    minLength={2}
                    maxLength={90}
                    required
                    onChange={(e) => setGuest(e.target.value)}
                  />
                </label>
                <label>
                  {c.contact}
                  <input
                    dir="ltr"
                    type="tel"
                    required
                    value={phone}
                    minLength={8}
                    maxLength={22}
                    autoComplete="tel"
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>
                <label>
                  {t("ملاحظة للمضيف (اختياري)", "Message à l’hôte (facultatif)", "Note to host (optional)")}
                  <textarea maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
                </label>
                <p>{user?.email}</p>
                <button className="st-btn">{review}</button>
              </form>
            ) : step === 2 ? (
              <div className="st-stack">
                <h3>
                  {s.name} · {s.town}
                </h3>
                <p>
                  {shortDate(query.start, lang)} – {shortDate(query.end, lang)} · {query.guests} {c.guests}
                </p>
                <p>
                  {guest} · <bdi>{phone}</bdi> · {user?.email}
                </p>
                {note ? <p>{note}</p> : null}
                {summary}
                <p>
                  {t(
                    "غادي نشاركو معلومات التواصل مع المضيف للرد على طلبك.",
                    "Vos coordonnées seront partagées avec l’hôte pour traiter la demande.",
                    "We’ll share your contact details with the host for this request.",
                  )}
                </p>
                {error ? (
                  <p role="alert" className="st-alert">
                    {error}
                  </p>
                ) : null}
                <div className="st-row st-between">
                  <button disabled={busy} className="st-link" onClick={() => go(1)}>
                    {c.edit}
                  </button>
                  <button disabled={busy} className="st-btn" onClick={submit}>
                    {busy ? "…" : t("إرسال الطلب", "Envoyer la demande", "Send request")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="st-stack">
                <strong dir="ltr">{ref}</strong>
                <p>
                  {t(
                    "توصلنا بطلبك. تسنّى تأكيد المضيف قبل ما تسافر.",
                    "Demande reçue. Attendez la confirmation de l’hôte avant votre départ.",
                    "Request received. Wait for host confirmation before travelling.",
                  )}
                </p>
                <Link className="st-btn" href={withLocale("/dashboard/stays", lang)}>
                  {c.bookings}
                </Link>
              </div>
            )}
          </Dialog>
        ) : null}
        {alternatives.length ? (
          <section className="st-near">
            <h2>{t("إقامات أخرى", "D’autres adresses", "More stays")}</h2>
            <div className="st-cards">
              {alternatives.map(({ v, price }) => (
                <Card
                  key={v._id}
                  s={v}
                  price={price}
                  query={query}
                  lang={lang}
                  toggle={() => toggle(v._id)}
                  saved={saved.includes(v._id)}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
