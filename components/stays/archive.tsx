import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth";
import { activeUser } from "@/lib/stays/store";
import { resolveLocale, withLocale } from "@/lib/i18n";
import { translate } from "@/lib/stays/copy";
import HotelBooking from "@/models/HotelBooking";
import HotelBookingRequest from "@/models/HotelBookingRequest";

export async function Archive({ admin, locale }: { admin: boolean; locale?: string }) {
  const lang = resolveLocale(locale),
    t = translate(lang),
    session = await getAuthSession();
  if (!session?.user.id) redirect(withLocale("/login", lang));
  const actor = await activeUser(session.user.id);
  if (admin && !actor.admin) redirect("/");
  const rows = await HotelBooking.find(admin ? {} : { userId: actor.id })
    .select("hotelName checkin checkout bookingId clientReference status")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  const requests = admin
    ? await HotelBookingRequest.find()
        .select("hotelName reference checkin checkout status")
        .sort({ createdAt: -1 })
        .limit(200)
        .lean()
    : [];
  return (
    <section className="mtst st-in st-pad">
      <Link className="st-link" href={withLocale(admin ? "/admin/stays" : "/dashboard/stays", lang)}>
        {t("رجوع", "Retour", "Back")}
      </Link>
      <h1>{t("أرشيف الحجوزات السابقة", "Anciennes réservations", "Previous reservations")}</h1>
      <p>
        {t(
          "للمساعدة بشأن حجز سابق يرجى التواصل مع الإدارة.",
          "Pour modifier une ancienne réservation, contactez le support.",
          "Contact support about changes to older reservations.",
        )}{" "}
        <Link className="st-link" href={withLocale("/contact", lang)}>
          {t("تواصل معنا", "Contact", "Contact")}
        </Link>
      </p>
      {[...rows.map((b) => ({ ...b, reference: b.bookingId || b.clientReference })), ...requests].map((b) => (
        <div className="st-box" key={String(b._id)}>
          {b.hotelName} · {b.checkin} – {b.checkout} · {b.reference} · {b.status}
        </div>
      ))}
    </section>
  );
}
