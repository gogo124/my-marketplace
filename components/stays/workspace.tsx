"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Plus,
  CalendarRange,
  Building2,
  ReceiptText,
  Mail,
  History,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { type SiteLocale, withLocale } from "@/lib/i18n";
import {
  type Workspace,
  type Stay,
  type Allocation,
  inventory,
  mad,
  today,
  shift,
  shortDate,
} from "@/lib/stays/domain";
import { translate, terms } from "@/lib/stays/copy";
import { Editor } from "./editor";
import { Reservation } from "./reservations";
import { useMutation } from "./shared";

function Calendar({
  stays,
  allocations,
  lang,
}: {
  stays: Stay[];
  allocations: Allocation[];
  lang: SiteLocale;
}) {
  const t = translate(lang);
  const [index, pick] = useState(0),
    [roomIndex, select] = useState(0),
    [month, show] = useState(today().slice(0, 7));
  const s = stays[index],
    r = s.rooms[roomIndex],
    start = month + "-01";
  const next = shift(start, 32).slice(0, 7);
  const cells = Array.from({ length: 31 }, (_, i) => shift(start, i)).filter((day) => day.startsWith(month));
  const nights = allocations.filter((b) => b.stayId === s._id);
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  return (
    <div className="st-box st-stack">
      <div className="st-fields">
        <label>
          {t("المؤسسة", "Hébergement", "Property")}
          <select
            value={index}
            onChange={(e) => {
              pick(+e.target.value);
              select(0);
            }}
          >
            {stays.map((v, i) => (
              <option value={i} key={v._id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("نوع الغرفة", "Chambre", "Room type")}
          <select value={roomIndex} onChange={(e) => select(+e.target.value)}>
            {s.rooms.map((v, i) => (
              <option value={i} key={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div dir="ltr" className="st-row st-between">
        <button
          aria-label={terms(lang).back}
          className="st-icon"
          onClick={() => show(shift(start, -1).slice(0, 7))}
        >
          <ChevronLeft />
        </button>
        <strong>
          {new Date(start).toLocaleDateString(lang, { month: "long", year: "numeric", timeZone: "UTC" })}
        </strong>
        <button aria-label={terms(lang).next} className="st-icon" onClick={() => show(next)}>
          <ChevronRight />
        </button>
      </div>
      <small>
        {t(
          "المتبقي من إجمالي الغرف · ثمن الليلة بالدرهم",
          "Disponibles / total · prix en DH",
          "Available / total · nightly price in MAD",
        )}
      </small>
      <div className="st-month">
        {Array.from({ length: 7 }, (_, i) => (
          <strong key={i}>
            {new Date(shift("2024-01-01", i)).toLocaleDateString(lang, { weekday: "short", timeZone: "UTC" })}
          </strong>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <div key={i} />
        ))}
        {cells.map((day) => {
          const a = inventory(r, day, nights);
          return (
            <div key={day} className={day < today() ? "past" : a.left > 0 ? "free" : "full"}>
              <b>{Number(day.slice(-2))}</b>
              {day >= today() ? (
                <>
                  <span dir="ltr">
                    {a.left}/{a.stock}
                  </span>
                  <small>{a.price}</small>
                </>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Property({
  s,
  admin,
  edit,
  lang,
  bookings,
}: {
  s: Stay;
  admin: boolean;
  edit: () => void;
  lang: SiteLocale;
  bookings: string;
}) {
  const c = terms(lang),
    t = translate(lang),
    router = useRouter(),
    { busy, error, post } = useMutation(lang);
  const [status, set] = useState(s.publication),
    [rate, price] = useState(s.commission),
    [note, update] = useState(s.feedback);
  return (
    <article className="st-box st-stack">
      <div className="st-row st-between">
        <span className={"st-badge " + s.publication}>{c.states[s.publication]}</span>
        <small>{shortDate(s.modified, lang)}</small>
      </div>
      <div className="st-row">
        <Image width={116} height={85} src={s.photos[0]} alt="" className="st-property-img" />
        <div>
          <h3>{s.name}</h3>
          <p>
            {s.town} · {c.kinds[s.kind]} · <bdi>{s.contact}</bdi>
          </p>
          <p>
            {t("العمولة", "Commission", "Commission")} {s.commission}%
          </p>
        </div>
      </div>
      {s.feedback ? <p className="st-period">{s.feedback}</p> : null}
      <div className="st-row">
        {!admin && s.publication !== "suspended" ? (
          <button onClick={edit} className="st-line">
            {c.edit}
          </button>
        ) : null}
        <Link href={bookings} className="st-line">
          {t("الحجوزات", "Réservations", "Bookings")}
        </Link>
        {s.publication === "published" ? (
          <Link href={withLocale("/stays/" + s._id, lang)} className="st-link">
            {c.more}
          </Link>
        ) : null}
      </div>
      {admin ? (
        <details>
          <summary>
            {t(
              "مراجعة المؤسسة والصور والعمولة",
              "Vérifier les informations, photos et commission",
              "Review property, photos and commission",
            )}
          </summary>
          <div className="st-stack">
            <p dir="auto">{s.description}</p>
            <a
              className="st-link"
              target="_blank"
              rel="noreferrer"
              href={"https://www.google.com/maps/search/?api=1&query=" + s.lat + "," + s.lng}
            >
              {s.address}
            </a>
            <p>{s.amenities.map((k) => c.amenities[k]).join(" · ")}</p>
            <p>
              {c.arrival} {s.arrival} · {c.departure} {s.departure} · {c.fee} {mad(s.fee, lang)} ·{" "}
              {t("أيام الإلغاء", "Délai d’annulation en jours", "Cancellation days")} {s.cancellationDays}
            </p>
            <div className="st-row">
              {s.photos.map((x) => (
                <a key={x} href={x} target="_blank" rel="noreferrer">
                  <Image width={120} height={100} src={x} alt={s.name} />
                </a>
              ))}
            </div>
            {s.rooms.map((r) => (
              <div key={r.id}>
                <strong>
                  {r.name} · {r.beds} · {c.guests} {r.capacity} · {c.rooms} {r.stock} · {mad(r.rate, lang)}
                </strong>
                <div className="st-row">
                  {r.photos.map((x) => (
                    <a key={x} href={x} target="_blank" rel="noreferrer">
                      <Image width={96} height={72} src={x} alt={r.name} />
                    </a>
                  ))}
                </div>
                {r.rules.map((rule) => (
                  <p key={rule.start}>
                    {rule.start} – {rule.end} · {rule.stock} × {mad(rule.rate, lang)} · −{rule.discount}%
                  </p>
                ))}
              </div>
            ))}
            <form
              className="st-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await post({
                    action: "moderate",
                    id: s._id,
                    revision: s.revision,
                    publication: status,
                    commission: rate,
                    feedback: note,
                  })
                )
                  router.refresh();
              }}
            >
              <div className="st-fields">
                <label>
                  {t("حالة النشر", "Publication", "Visibility")}
                  <select value={status} onChange={(e) => set(e.target.value as Stay["publication"])}>
                    {Object.entries(c.states).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("العمولة", "Commission", "Commission")} %
                  <input
                    required
                    type="number"
                    min={0}
                    max={100}
                    value={rate}
                    onChange={(e) => price(+e.target.value)}
                  />
                </label>
              </div>
              <label>
                {t("ملاحظة للمضيف", "Note à l’hôte", "Note for host")}
                <textarea maxLength={500} value={note} onChange={(e) => update(e.target.value)} />
              </label>
              {error ? (
                <p className="st-alert" role="alert">
                  {error}
                </p>
              ) : null}
              <button disabled={busy} className="st-btn">
                {c.save}
              </button>
            </form>
          </div>
        </details>
      ) : null}
    </article>
  );
}

type Props = {
  scope: "guest" | "admin" | "host";
  lang: SiteLocale;
  path: string;
  reservationTab: boolean;
  reference: string;
  data: Workspace;
  stats: { _id: string; count: number; gross: number; balance: number }[];
  allocations: Allocation[];
  filter: string;
  stayId: string;
};
export function WorkspaceView({
  scope,
  lang,
  path,
  reservationTab,
  reference,
  data,
  stats,
  allocations,
  filter,
  stayId,
}: Props) {
  const router = useRouter(),
    guest = scope === "guest",
    admin = scope === "admin",
    host = scope === "host";
  const t = translate(lang),
    c = terms(lang),
    { post, busy, error } = useMutation(lang);
  const [editing, edit] = useState<Stay | null | undefined>(undefined);
  const [panel, show] = useState(
    guest || reference || filter || stayId || data.page > 1 || reservationTab ? "reservations" : "listings",
  );
  const statusLink = (page = 1, f = filter, id = stayId) =>
    path +
    "?" +
    new URLSearchParams({ lang, tab: "reservations", filter: f, stay: id, page: String(page) }).toString();
  const tabs = [
    { id: "listings", icon: Building2, label: t("المؤسسات", "Hébergements", "Properties") },
    { id: "reservations", icon: ReceiptText, label: t("الحجوزات", "Réservations", "Reservations") },
    ...(host && data.stays.length
      ? [{ id: "calendar", icon: CalendarRange, label: t("التقويم", "Calendrier", "Calendar") }]
      : []),
    ...(admin
      ? [
          { id: "mail", icon: Mail, label: t("الإشعارات", "E-mails", "Email queue") },
          { id: "log", icon: History, label: t("سجل العمليات", "Historique", "Activity log") },
        ]
      : []),
  ];
  const completed = stats.find((x) => x._id === "completed");
  return (
    <div className={"mtst st-work " + (!admin ? "st-in st-pad" : "")}>
      {admin && (
        <div className="st-row">
          <Link className="st-line" href={withLocale("/admin", lang)}>
            {t("لوحة الإدارة", "Administration", "Admin")}
          </Link>
          <Link className="st-line" href={withLocale("/admin/places", lang)}>
            {t("المخيمات والشركاء", "Campings et partenaires", "Campsites & partners")}
          </Link>
        </div>
      )}
      {host && editing === undefined && (
        <div className="st-row">
          <h2>{t("فضاء الشركاء", "Espace partenaire", "Partner dashboard")}</h2>
          <span>
            {data.stays.filter((s) => s.kind === "camp").length} {t("مخيمات", "campings", "campsites")}
          </span>
        </div>
      )}
      {editing !== undefined ? (
        <Editor
          current={editing}
          lang={lang}
          finish={(saved) => {
            if (saved) {
              // Return to the canonical list with a fresh server read, even from a filtered tab.
              window.location.replace(withLocale(path, lang));
              return;
            }
            edit(undefined);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <>
          <div className="st-row st-between">
            <h1>
              {admin
                ? t("إدارة الإقامات", "Gestion des séjours", "Stay management")
                : host
                  ? c.host
                  : c.bookings}
            </h1>
            {host ? (
              <button
                className="st-btn"
                onClick={() => {
                  edit(null);
                  window.scrollTo(0, 0);
                }}
              >
                <Plus size={17} />
                {c.list}
              </button>
            ) : (
              <Link href={withLocale("/stays", lang)} className="st-link">
                {c.title}
              </Link>
            )}
          </div>
          {!guest ? (
            <>
              <div className="st-stats">
                {[
                  [c.status.pending, stats.find((x) => x._id === "pending")?.count ?? 0],
                  [c.status.confirmed, stats.find((x) => x._id === "confirmed")?.count ?? 0],
                  [
                    t("قيمة الإقامات المكتملة", "Séjours terminés", "Completed stays"),
                    mad(completed?.gross ?? 0, lang),
                  ],
                  [
                    t("العمولات المستحقة", "Commissions dues", "Commission due"),
                    mad(completed?.balance ?? 0, lang),
                  ],
                ].map(([label, n]) => (
                  <div key={label}>
                    <small>{label}</small>
                    <strong>{n}</strong>
                  </div>
                ))}
              </div>
              <div className="st-row st-tabs">
                {tabs.map((tab) => (
                  <button
                    type="button"
                    key={tab.id}
                    className="st-line"
                    aria-pressed={panel === tab.id}
                    onClick={() => show(tab.id)}
                  >
                    <tab.icon size={16} />
                    {tab.label}
                  </button>
                ))}
              </div>
            </>
          ) : null}
          {panel === "listings" ? (
            data.stays.length ? (
              <div className="st-list">
                {data.stays.map((s) => (
                  <Property
                    s={s}
                    key={s._id + s.revision}
                    lang={lang}
                    admin={admin}
                    edit={() => {
                      edit(s);
                      window.scrollTo(0, 0);
                    }}
                    bookings={statusLink(1, "", s._id)}
                  />
                ))}
              </div>
            ) : host ? (
              <div className="st-partner">
                <Image src="/images/stays-terrace.webp" alt="" width={770} height={450} unoptimized />
                <div>
                  <h2>{t("أول إقامة ديالك", "Votre premier hébergement", "Your first property")}</h2>
                  <p>
                    {t(
                      "وجد صور المؤسسة والغرف ومعلومات التوفر. من بعد المراجعة، غادي يبداو يوصلك طلبات الحجز هنا.",
                      "Préparez des photos de chaque chambre et vos tarifs. Dès la validation, vous pourrez gérer vos demandes ici.",
                      "Gather your room photos and prices. Once approved, you can manage reservation requests here.",
                    )}
                  </p>
                  <button onClick={() => edit(null)} className="st-btn">
                    {c.list}
                  </button>
                </div>
              </div>
            ) : (
              <p>{t("لا توجد مؤسسات بعد.", "Aucun hébergement.", "No properties yet.")}</p>
            )
          ) : null}
          {panel === "calendar" && data.stays.length ? (
            <Calendar stays={data.stays} allocations={allocations} lang={lang} />
          ) : null}
          {panel === "reservations" ? (
            <div className="st-stack">
              {reference ? (
                <div className="st-row st-between">
                  <bdi>{reference}</bdi>
                  <Link className="st-link" href={statusLink(1, "", "")}>
                    {t("كل الحجوزات", "Toutes les réservations", "All reservations")}
                  </Link>
                </div>
              ) : null}
              <div className="st-fields">
                <label>
                  {t("الحالة", "Statut", "Status")}
                  <select value={filter} onChange={(e) => router.push(statusLink(1, e.target.value))}>
                    <option value="">{t("الكل", "Toutes", "All")} </option>
                    {Object.entries(c.status).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                    {admin ? (
                      <option value="issues">
                        {t("شكايات مفتوحة", "Réclamations ouvertes", "Open issues")}
                      </option>
                    ) : null}
                  </select>
                </label>
                {!guest ? (
                  <label>
                    {t("المؤسسة", "Hébergement", "Property")}
                    <select
                      value={stayId}
                      onChange={(e) => router.push(statusLink(1, filter, e.target.value))}
                    >
                      <option value="">{t("الكل", "Tous", "All")}</option>
                      {data.stays.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
              {data.bookings.length ? (
                <div className="st-list">
                  {data.bookings.map((b) => (
                    <Reservation b={b} lang={lang} key={b._id + b.updated} role={scope} />
                  ))}
                </div>
              ) : (
                <div className="st-empty">
                  <h3>{t("لا توجد حجوزات هنا", "Aucune réservation ici", "No bookings here")}</h3>
                  {guest ? (
                    <Link className="st-link" href={withLocale("/stays", lang)}>
                      {c.title}
                    </Link>
                  ) : null}
                </div>
              )}
              <div className="st-row">
                {data.page > 1 ? (
                  <Link className="st-line" href={statusLink(data.page - 1)}>
                    {c.back}
                  </Link>
                ) : null}
                {data.page * 30 < data.total ? (
                  <Link className="st-line" href={statusLink(data.page + 1)}>
                    {c.next}
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
          {panel === "log" ? (
            <section className="st-box st-stack">
              {data.events.map((v) => (
                <div className="st-row st-between" key={v._id}>
                  <strong>{v.action}</strong>
                  <small dir="ltr">
                    {v.subject} · {v.actor} · {v.at.slice(0, 16)} UTC
                  </small>
                </div>
              ))}
              {!data.events.length ? (
                <p>{t("لا توجد عمليات بعد.", "Aucune opération.", "No events yet.")}</p>
              ) : null}
            </section>
          ) : null}
          {panel === "mail" ? (
            <section className="st-box st-stack">
              <p>
                {data.emailReady
                  ? t("الإشعارات غير المرسلة", "Notifications en attente", "Outstanding notifications")
                  : t(
                      "الإرسال متوقف في المعاينة أو إعدادات البريد ناقصة.",
                      "Envoi désactivé en prévisualisation ou configuration manquante.",
                      "Email is disabled in preview or settings are missing.",
                    )}
              </p>
              {error ? <p className="st-alert">{error}</p> : null}
              {data.mail.map((v) => (
                <div className="st-row st-between" key={v._id}>
                  <bdi>
                    {v.booking} · {v.audience} · {c.status[v.status]} · {v.state}
                  </bdi>
                  {data.emailReady ? (
                    <button
                      className="st-line"
                      disabled={busy}
                      onClick={async () => {
                        if (await post({ action: "retry", id: v._id })) router.refresh();
                      }}
                    >
                      {c.send}
                    </button>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}
          {!host ? (
            <Link className="st-link" href={withLocale(admin ? "/admin/hotels" : "/dashboard/hotels", lang)}>
              {t("أرشيف الحجوزات السابقة", "Anciennes réservations", "Previous reservations")}
            </Link>
          ) : null}
        </>
      )}
    </div>
  );
}
