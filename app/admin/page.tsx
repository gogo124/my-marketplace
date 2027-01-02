import { connectToDatabase } from "@/lib/db";
import Link from "next/link";
import { getActivitiesForAdmin } from "@/lib/activity";
import { campingCount } from "@/lib/camping";
import { getAdminPageSession, getAdminUsers } from "@/lib/admin";
import { getResellingDashboardStats } from "@/lib/reselling-marketplace";
import { getDirection, resolveLocale, withLocale } from "@/lib/i18n";
export default async function AdminPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  const locale = resolveLocale(lang);
  await getAdminPageSession();
  const t = (ar: string, fr: string, en: string) => (locale === "ar" ? ar : locale === "fr" ? fr : en);
  const db = (await connectToDatabase()).connection.db!;
  const [applications, bookings, reviews] = await Promise.all([
    db.collection("camping_requests").countDocuments({ status: "pending", kind: { $ne: "report" } }),
    db.collection("mt_stay_bookings").countDocuments({ status: "pending" }),
    db.collection("mt_stays").countDocuments({ publication: "review" }),
  ]);
  const [users, activities, places, market] = await Promise.all([
    getAdminUsers(),
    getActivitiesForAdmin(),
    campingCount(),
    getResellingDashboardStats(),
  ]);
  const activityViews = activities.reduce((s: number, p: any) => s + Number(p.viewCount || 0), 0);
  return (
    <div dir={getDirection(locale)} className="space-y-8">
      <section className="mtst">
        <h1 className="text-3xl font-bold">{t("لوحة الإدارة", "Tableau de bord", "Operations dashboard")}</h1>
        <div className="grid sm:grid-cols-3 gap-4 mt-5">
          {[
            [
              t("طلبات شراكة المخيمات", "Candidatures camping", "Camping applications"),
              applications,
              "/admin/places",
            ],
            [
              t("حجوزات معلقة", "Réservations en attente", "Pending bookings"),
              bookings,
              "/admin/stays?tab=reservations",
            ],
            [t("إعلانات للمراجعة", "Hébergements à vérifier", "Listings in review"), reviews, "/admin/stays"],
          ].map(([label, num, path]) => (
            <Link
              key={String(label)}
              className="p-6 rounded-2xl bg-forest text-white"
              href={withLocale(String(path), locale)}
            >
              {label}
              <b className="block text-4xl mt-3">{num} ↗</b>
            </Link>
          ))}
        </div>
      </section>
      <section className="image-surface rounded-[2.75rem] px-8 py-10 text-white shadow-card">
        <p className="text-xs font-bold uppercase tracking-[.25em] text-white/60">MoroccanTrip Marketplace</p>
        <h1 className="mt-3 text-4xl font-black">
          {locale === "ar" ? "إدارة المتجر والطلبات" : "Marketplace operations"}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75">
          {locale === "ar"
            ? "استورد المنتجات، حدد هامشك، وانظم طلبات الدفع عند الاستلام."
            : "Import products, set your margin, and manage COD orders."}
        </p>
        <Link
          href={withLocale("/admin/marketplace", locale)}
          className="mt-6 inline-flex rounded-full bg-white px-5 py-3 font-bold text-forest"
        >
          {locale === "ar" ? "فتح المتجر" : "Open Marketplace"}
        </Link>
      </section>
      <section className="rounded-2xl bg-white p-5 shadow-card">
        <Link href={withLocale("/admin/stays", locale)} className="font-bold text-forest">
          {locale === "ar"
            ? "الإقامات والحجوزات"
            : locale === "fr"
              ? "Séjours et réservations"
              : "Manage stays"}{" "}
          →
        </Link>
        <Link href={withLocale("/admin/places", locale)} className="ms-6 font-bold text-forest">
          {locale === "ar"
            ? "المخيمات والشركاء"
            : locale === "fr"
              ? "Campings et partenaires"
              : "Campsites & partners"}{" "}
          →
        </Link>
        <Link href={withLocale("/admin/travel-posts", locale)} className="ms-6 font-bold text-forest">
          {locale === "ar" ? "رفيق السفر" : locale === "fr" ? "Compagnons" : "Travel Buddy"} →
        </Link>
      </section>
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Published products", market.products, "/admin/marketplace"],
          ["Pending orders", market.pending, "/admin/marketplace/orders"],
          ["Sales", `${market.sales} DH`, "/admin/marketplace/orders"],
          ["Users", users.length, "/admin/users"],
          ["Camping places", places, "/admin/places"],
          ["Activity views", activityViews, "/admin/activities"],
        ].map(([label, value, href]) => (
          <Link
            key={String(label)}
            href={withLocale(String(href), locale)}
            className="rounded-[2rem] bg-white p-6 shadow-card transition hover:-translate-y-1"
          >
            <p className="text-sm text-ink/60">{label}</p>
            <p className="mt-3 text-4xl font-black text-forest">{value}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
