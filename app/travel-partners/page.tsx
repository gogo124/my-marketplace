import "./buddy.css";
import type { Metadata } from "next";
import dynamicImport from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { TravelPostCard } from "@/components/travel-post-card";
import { getAuthSession } from "@/lib/auth";
import { buildLoginPath } from "@/lib/auth-flow";
import { resolveLocale, siteCopy, withLocale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { getTravelPostsPage } from "@/lib/travel-posts";

const TravelPostForm = dynamicImport(
  () => import("@/components/travel-post-form").then((module) => module.TravelPostForm),
  {
    loading: () => <div className="h-[520px] animate-pulse rounded-[2.75rem] bg-white/70 shadow-card" />,
  },
);

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; destination?: string; city?: string; gender?: string }>;
}): Promise<Metadata> {
  const { lang, destination = "", city = "", gender = "" } = await searchParams;
  const locale = resolveLocale(lang);
  const suffix = [destination, city, gender].filter(Boolean).join(" - ");

  return buildPageMetadata({
    title:
      locale === "ar"
        ? `رفيق سفر${suffix ? ` - ${suffix}` : ""}`
        : locale === "fr"
          ? `Partenaire de voyage${suffix ? ` - ${suffix}` : ""}`
          : `Travel partners in Morocco${suffix ? ` - ${suffix}` : ""}`,
    description:
      locale === "ar"
        ? "اعثر على رفقاء سفر في المغرب، شارك وجهتك وتواصل مع أشخاص يخططون لرحلات مشابهة."
        : locale === "fr"
          ? "Trouvez des compagnons de voyage au Maroc, partagez votre destination et échangez avec d'autres voyageurs."
          : "Find travel companions in Morocco, share your destination and connect with people planning similar trips.",
    path: "/travel-partners",
    image: "/images/travel-partner.jpg",
    locale,
  });
}

export default async function TravelPartnersPage({
  searchParams,
}: {
  searchParams: Promise<{
    lang?: string;
    destination?: string;
    city?: string;
    date?: string;
    gender?: string;
    view?: string;
    page?: string;
  }>;
}) {
  const {
    lang,
    destination = "",
    city = "",
    date = "",
    gender = "",
    view = "",
    page = "1",
  } = await searchParams;
  const locale = resolveLocale(lang);
  const copy = siteCopy[locale];
  const session = await getAuthSession().catch(() => null);
  const currentPage = Math.max(1, Number(page) || 1);
  const loginHref = buildLoginPath(
    "/travel-partners",
    `lang=${locale}${destination ? `&destination=${encodeURIComponent(destination)}` : ""}${city ? `&city=${encodeURIComponent(city)}` : ""}${date ? `&date=${encodeURIComponent(date)}` : ""}${gender ? `&gender=${encodeURIComponent(gender)}` : ""}${currentPage ? `&view=${encodeURIComponent(view)}&page=${currentPage}` : ""}`,
    locale,
  );
  const result = await getTravelPostsPage({
    destination,
    city,
    date,
    gender,
    view,
    userId: session?.user?.id,
    page: currentPage,
    pageSize: 12,
  }).catch(() => ({
    posts: [],
    pagination: {
      page: 1,
      pageSize: 12,
      total: 0,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  }));
  const posts = result.posts;

  const t = (en: string, fr: string, ar: string) => (locale === "ar" ? ar : locale === "fr" ? fr : en);
  return (
    <main dir={locale === "ar" ? "rtl" : "ltr"} className="trip-shell">
      <section className="trip-top">
        <Image src="/images/travel-partner.jpg" fill priority sizes="100vw" alt="" />
        <div className="trip-intro">
          <span>MOROCCAN TRIP</span>
          <h1>{t("Find a travel buddy", "Trouvez un compagnon de route", "لقا رفيق السفر")}</h1>
          <p>
            {t(
              "Choose a route and request a seat. The organizer confirms your place.",
              "Choisissez un trajet et demandez une place à l’organisateur.",
              "اختار الرحلة وطلب الانضمام. المنظّم كيأكد ليك المقعد.",
            )}
          </p>
          <a href="#publish-form">{t("Post a trip", "Publier un trajet", "انشر رحلتك")} ＋</a>
        </div>
        <form
          action="/travel-partners"
          className="relative border-t border-white/10 bg-white/10 p-4 backdrop-blur sm:p-5"
        >
          <input type="hidden" name="lang" value={locale} />
          <input type="hidden" name="view" value={view} />
          <div className="grid gap-3 lg:grid-cols-[1.1fr_0.8fr_0.7fr_0.7fr_auto_auto]">
            <input
              type="text"
              name="destination"
              defaultValue={destination}
              placeholder={copy.searchPlaceholder}
              className="rounded-2xl border border-white/10 bg-white px-4 py-3 text-ink outline-none shadow-card"
            />
            <input
              type="text"
              name="city"
              defaultValue={city}
              placeholder={t("Departure", "Départ", "الانطلاق")}
              className="rounded-2xl border border-white/10 bg-white px-4 py-3 text-ink outline-none shadow-card"
            />
            <input
              type="date"
              name="date"
              defaultValue={date}
              className="rounded-2xl border border-white/10 bg-white px-4 py-3 text-ink outline-none shadow-card"
            />
            <select
              name="gender"
              defaultValue={gender}
              className="rounded-2xl border border-white/10 bg-white px-4 py-3 text-ink outline-none shadow-card"
            >
              <option value="">{t("Any gender", "Genre optionnel", "الجنس اختياري")}</option>
              <option value="male">{t("Male", "Homme", "ذكر")}</option>
              <option value="female">{t("Female", "Femme", "أنثى")}</option>
            </select>
            <button className="rounded-2xl bg-[#f97316] px-5 py-3 font-semibold text-white shadow-card">
              {t("Search", "Chercher", "بحث")}
            </button>
            <Link
              href={withLocale("/travel-partners", locale)}
              className="rounded-2xl border border-white/20 px-5 py-3 text-center font-semibold text-white"
            >
              {copy.clear}
            </Link>
          </div>
        </form>
      </section>

      <div className="trip-board">
        <section id="travel-posts">
          {session?.user && (
            <nav className="trip-tabs">
              {[
                ["", t("Explore", "Explorer", "استكشف")],
                ["mine", t("My trips", "Mes trajets", "رحلاتي")],
                ["requests", t("My requests", "Mes demandes", "طلباتي")],
              ].map(([key, label]) => (
                <Link
                  key={key}
                  href={"/travel-partners?lang=" + locale + "&view=" + key + "#travel-posts"}
                  aria-current={view === key ? "page" : undefined}
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}
          <h2 className="mb-5 text-2xl font-bold">
            {t("Trips", "Trajets", "الرحلات")} · {result.pagination.total}
          </h2>
          {posts.length > 0 ? (
            <div className="space-y-5">
              <div className="grid gap-5">
                {posts.map((post: any) => (
                  <TravelPostCard
                    key={post._id}
                    locale={locale}
                    post={post}
                    canReport={Boolean(session?.user)}
                    isSignedIn={Boolean(session?.user)}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between text-sm text-ink/60">
                <span>
                  {result.pagination.page} / {result.pagination.totalPages}
                </span>
                <div className="flex gap-3">
                  {result.pagination.hasPreviousPage ? (
                    <Link
                      href={withLocale(
                        `/travel-partners?destination=${encodeURIComponent(destination)}&city=${encodeURIComponent(city)}&date=${encodeURIComponent(date)}&gender=${encodeURIComponent(gender)}&view=${encodeURIComponent(view)}&page=${currentPage - 1}`,
                        locale,
                      )}
                      className="rounded-full border border-ink/10 px-4 py-2"
                    >
                      {locale === "ar" ? "السابق" : "Previous"}
                    </Link>
                  ) : null}
                  {result.pagination.hasNextPage ? (
                    <Link
                      href={withLocale(
                        `/travel-partners?destination=${encodeURIComponent(destination)}&city=${encodeURIComponent(city)}&date=${encodeURIComponent(date)}&gender=${encodeURIComponent(gender)}&view=${encodeURIComponent(view)}&page=${currentPage + 1}`,
                        locale,
                      )}
                      className="rounded-full border border-ink/10 px-4 py-2"
                    >
                      {locale === "ar" ? "التالي" : "Next"}
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-panel rounded-[2rem] border border-dashed border-ink/20 p-12 text-center">
              <h3 className="text-2xl font-bold text-ink">{copy.noPostsTitle}</h3>
              <p className="mt-3 text-sm leading-7 text-ink/60">{copy.noPostsBody}</p>
            </div>
          )}
        </section>
        <aside id="publish-form">
          {session?.user ? (
            <TravelPostForm />
          ) : (
            <div className="trip-sign">
              <h2>{t("Post a trip", "Publier un trajet", "انشر رحلتك")}</h2>
              <p>
                {t(
                  "Sign in to post a trip or request a seat.",
                  "Connectez-vous pour publier ou demander une place.",
                  "سجل الدخول لتنشر رحلة أو تطلب مقعداً.",
                )}
              </p>
              <Link href={loginHref}>{copy.login}</Link>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
