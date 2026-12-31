"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Users, BedDouble, ChevronDown } from "lucide-react";
import { withLocale, type SiteLocale } from "@/lib/i18n";
import { type Booking, type Status, canChange, shortDate, mad } from "@/lib/stays/domain";
import { terms, translate } from "@/lib/stays/copy";
import { Dialog, useMutation } from "./shared";

export function Reservation({
  b,
  lang,
  role,
}: {
  b: Booking;
  lang: SiteLocale;
  role: "guest" | "host" | "admin";
}) {
  const guest = role === "guest",
    admin = role === "admin",
    router = useRouter();
  const c = terms(lang),
    t = translate(lang),
    { busy, post, error, setError } = useMutation(lang);
  const [change, choose] = useState<Status | null>(null),
    [ok, set] = useState("");
  const actions = {
    confirmed: t("قبول الحجز", "Accepter", "Accept booking"),
    declined: t("رفض الطلب", "Refuser", "Decline"),
    cancelled: c.cancel,
    completed: t("اكتملت الإقامة", "Séjour terminé", "Mark completed"),
    noShow: t("عدم الحضور", "Signaler une absence", "Mark no-show"),
  };
  async function run(payload: object) {
    set("");
    if (await post({ id: b._id, ...payload })) {
      choose(null);
      set(t("تم الحفظ", "Enregistré", "Saved"));
      router.refresh();
    }
  }
  const controls = (Object.keys(actions) as (keyof typeof actions)[]).filter((x) => canChange(b, x, role));
  return (
    <article className="st-box st-stack">
      <div className="st-row st-between">
        <span className={"st-badge " + b.status}>{c.status[b.status]}</span>
        <bdi className="st-muted">{b._id}</bdi>
      </div>
      <div className="st-row st-between">
        <div>
          <h3>
            {b.name} · {b.town}
          </h3>
          <p>{b.roomName}</p>
        </div>
        <div>
          <strong>{mad(b.total, lang)}</strong>
          <p>{c.pay}</p>
        </div>
      </div>
      <div className="st-row">
        <CalendarDays size={17} />
        <span>
          {shortDate(b.start, lang)} – {shortDate(b.end, lang)}
        </span>
        <Users size={17} />
        {b.guests}
        <BedDouble size={17} />
        {b.units}
      </div>
      {guest && b.status === "confirmed" && b.arrivalInfo ? (
        <div className="st-period st-stack">
          <strong>{b.arrivalInfo.address}</strong>
          <p>
            {c.arrival} {b.arrivalInfo.arrival} · {c.departure} {b.arrivalInfo.departure}
          </p>
          <div className="st-row">
            <a className="st-line" href={"tel:" + b.arrivalInfo.contact.replace(/[^+0-9]/g, "")}>
              <bdi>{b.arrivalInfo.contact}</bdi>
            </a>
            <a
              className="st-line"
              href={
                "https://www.google.com/maps/search/?api=1&query=" +
                b.arrivalInfo.lat +
                "," +
                b.arrivalInfo.lng
              }
              target="_blank"
              rel="noreferrer"
            >
              {t("الاتجاهات", "Itinéraire", "Directions")}
            </a>
          </div>
        </div>
      ) : null}
      <details>
        <summary>
          {t("تفاصيل الحجز", "Détails du séjour", "Reservation details")}{" "}
          <ChevronDown className="inline" size={16} />
        </summary>
        <div className="st-stack st-period">
          <p>
            {b.guest} · <bdi>{b.email}</bdi> · <bdi>{b.phone}</bdi>
          </p>
          {b.note ? <p dir="auto">{b.note}</p> : null}
          <span>
            {c.nightCount} · {b.prices.length} · {c.fee} · {mad(b.fee, lang)}
          </span>
          <p>
            {t(
              "آخر أجل للإلغاء الذاتي بعد التأكيد",
              "Annulation en ligne après confirmation jusqu’au",
              "Self-service cancellation after confirmation until",
            )}{" "}
            {shortDate(b.cancelBy, lang)}
          </p>
          {guest ? (
            <Link href={withLocale("/contact", lang)} className="st-link">
              {t("تواصل مع الإدارة", "Contacter l’équipe", "Contact support")}
            </Link>
          ) : null}
          {!guest ? (
            <p>
              {t("العمولة عند إتمام الإقامة", "Commission après le séjour", "Commission on completion")} ·{" "}
              {mad(b.commission, lang)} {b.paid ? "✓" : ""}
            </p>
          ) : null}
          {admin && b.status === "completed" && b.commission > 0 ? (
            <button
              type="button"
              className="st-line"
              disabled={busy}
              onClick={() => run({ action: "paid", paid: !b.paid })}
            >
              {b.paid
                ? t("إلغاء تسجيل التحصيل", "Annuler l’encaissement", "Undo settlement")
                : t("تسجيل تحصيل العمولة", "Marquer la commission réglée", "Mark commission settled")}
            </button>
          ) : null}
        </div>
      </details>
      {controls.length ? (
        <div className="st-row">
          {controls.map((x) => (
            <button
              key={x}
              className={x === "confirmed" ? "st-btn" : "st-line"}
              onClick={() => {
                setError("");
                choose(x);
              }}
              disabled={busy}
            >
              {actions[x]}
            </button>
          ))}
        </div>
      ) : null}
      {change && change !== "pending" ? (
        <Dialog
          lang={lang}
          title={actions[change]}
          close={() => {
            if (!busy) choose(null);
          }}
        >
          <div className="st-stack">
            <h3>
              {b.name} · {b.roomName}
            </h3>
            <bdi>{b._id}</bdi>
            <p>
              {shortDate(b.start, lang)} – {shortDate(b.end, lang)} · {mad(b.total, lang)}
            </p>
            {error ? (
              <p className="st-alert" role="alert">
                {error}
              </p>
            ) : null}
            <div className="st-row st-between">
              <button className="st-link" disabled={busy} onClick={() => choose(null)}>
                {c.back}
              </button>
              <button
                className="st-btn"
                disabled={busy}
                onClick={() => run({ action: "status", status: change })}
              >
                {busy ? "…" : t("تأكيد", "Confirmer", "Confirm")}
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}
      {b.review ? (
        <div>
          <strong>★ {b.review.rating}/5</strong>
          <p dir="auto">{b.review.comment}</p>
          {b.review.reply ? (
            <p>
              {c.reply} · {b.review.reply}
            </p>
          ) : null}
          {admin ? (
            <button
              disabled={busy}
              className="st-link"
              onClick={() => run({ action: "hide", hidden: !b.review?.hidden })}
            >
              {b.review.hidden
                ? t("إعادة نشر التقييم", "Rétablir l’avis", "Restore review")
                : t("إخفاء التقييم", "Masquer l’avis", "Hide review")}
            </button>
          ) : null}
          {role === "host" && !b.review.hidden ? (
            <form
              className="st-stack"
              onSubmit={(e) => {
                e.preventDefault();
                run({ action: "reply", reply: new FormData(e.currentTarget).get("reply") });
              }}
            >
              <label>
                {c.reply}
                <input name="reply" maxLength={1000} required defaultValue={b.review.reply} />
              </label>
              <button className="st-line" disabled={busy}>
                {c.save}
              </button>
            </form>
          ) : null}
        </div>
      ) : guest && b.status === "completed" ? (
        <form
          className="st-stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run({ action: "review", rating: Number(f.get("rating")), comment: f.get("comment") });
          }}
        >
          <label>
            {t("قيّم إقامتك", "Évaluer le séjour", "Rate your stay")}
            <select name="rating" required defaultValue="">
              <option value="" disabled>
                —
              </option>
              {[5, 4, 3, 2, 1].map((x) => (
                <option value={x} key={x}>
                  {x} / 5
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("تعليق علني", "Commentaire public", "Public review")}
            <textarea name="comment" minLength={3} maxLength={1200} required />
          </label>
          <button className="st-line" disabled={busy}>
            {c.send}
          </button>
        </form>
      ) : null}
      {b.complaint ? (
        <div className="st-period">
          <strong>
            {b.complaint.resolved
              ? t("تمت المعالجة", "Traité", "Resolved")
              : t("شكاية مفتوحة", "Réclamation ouverte", "Open issue")}
          </strong>
          <p dir="auto">{b.complaint.text}</p>
          {admin && !b.complaint.resolved ? (
            <button className="st-link" disabled={busy} onClick={() => run({ action: "resolve" })}>
              {t("تسجيل الحل", "Clôturer", "Mark resolved")}
            </button>
          ) : null}
        </div>
      ) : guest ? (
        <details>
          <summary>{t("إبلاغ الإدارة عن مشكل", "Signaler un problème", "Report a problem")}</summary>
          <form
            className="st-stack"
            onSubmit={(e) => {
              e.preventDefault();
              run({ action: "complaint", text: new FormData(e.currentTarget).get("text") });
            }}
          >
            <label>
              {t("رسالة للإدارة", "Message à l’équipe", "Message to support")}
              <textarea name="text" minLength={5} maxLength={1500} required />
            </label>
            <button disabled={busy} className="st-line">
              {c.send}
            </button>
          </form>
        </details>
      ) : null}
      {!change && error ? (
        <p className="st-alert" role="alert">
          {error}
        </p>
      ) : null}
      {ok ? <p role="status">{ok}</p> : null}
    </article>
  );
}
