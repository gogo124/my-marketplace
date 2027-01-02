import Link from "next/link";
import { notFound } from "next/navigation";
import { getCamp, getPlaces } from "@/lib/camping";
import {
  regionName,
  cityName,
  distance,
  rateNote,
  options,
  units,
  translate,
  type Camp,
} from "@/lib/camping-options";
import {
  getDirection,
  resolveLocale,
  withLocale,
  type SiteLocale,
} from "@/lib/i18n";
import { buildPageMetadata, absoluteUrl } from "@/lib/seo";
import { Contact, Gallery } from "@/components/camping-card";
import { CampingMap } from "@/components/camping-map";
import { CampingForm } from "@/components/camping-form";
import Activity from "@/models/Activity";
import ResellingProduct from "@/models/ResellingProduct";
import "../camping.css";
export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string }>;
};
function description(c: Camp, lang: SiteLocale) {
  const t = translate(lang),
    city = cityName(c, lang),
    r = regionName(c.region, lang);
  return (
    (lang === "ar"
      ? c.descriptionAr
      : lang === "fr"
        ? c.descriptionFr
        : c.description) ||
    t(
      `Explore ${c.name} in the ${city} area, ${r}. Check the map and confirm access with the operator before you travel.`,
      `Découvrez ${c.name} dans les environs de ${city}, région ${r}. Consultez la carte et confirmez l’accès avant de partir.`,
      `اكتشف ${c.name} في محيط ${city} بجهة ${r}. راجع الخريطة وتأكد من إمكانية الدخول قبل السفر.`,
    )
  );
}
export async function generateMetadata({ params, searchParams }: Props) {
  const c = await getCamp((await params).slug),
    locale = resolveLocale((await searchParams).lang);
  if (!c) return { robots: { index: false, follow: false } };
  return buildPageMetadata({
    title: c.name + " · " + cityName(c, locale),
    description: description(c, locale),
    locale,
    path: "/camping/" + c.slug,
    image: c.photos[0]?.url || "/images/featured-campsite.jpg",
    indexable: true,
  });
}
export default async function Detail({ params, searchParams }: Props) {
  const c = await getCamp((await params).slug);
  if (!c) notFound();
  const lang = resolveLocale((await searchParams).lang),
    t = translate(lang),
    labels = options(lang),
    city = cityName(c, lang),
    region = regionName(c.region, lang);
  // Read only the public titles and URLs. Never invoke legacy slug migrations on a camping view.
  const [places, activities, gear] = await Promise.all([
    getPlaces(),
    Activity.find({
      status: "published",
      slug: { $ne: "" },
      location: {
        $in: [c.city, c.cityAr]
          .filter(Boolean)
          .map(
            (v) => new RegExp(v!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
          ),
      },
    })
      .select("slug title")
      .limit(4)
      .lean(),
    ResellingProduct.find({
      status: "published",
      slug: { $ne: "" },
      $or: ["title.en", "title.fr", "title.ar", "category", "subcategory"].map(
        (k) => ({
          [k]: /camping|tente|tent\b|sleeping bag|bivouac|تخييم|خيمة|sac de couchage/i,
        }),
      ),
    })
      .select("title slug")
      .limit(4)
      .lean(),
  ]);
  const nearby = places
    .filter((a) => a.slug !== c.slug && distance(a, c) <= 100)
    .sort((a, b) => distance(c, a) - distance(c, b))
    .slice(0, 4);
  const schema = {
    "@context": "https://schema.org",
    "@type": "Campground",
    name: c.name,
    url: absoluteUrl("/camping/" + c.slug),
    description: description(c, lang),
    telephone: c.phone,
    image: c.photos.map((p) => absoluteUrl(p.url)),
    address: {
      "@type": "PostalAddress",
      addressCountry: "MA",
      addressLocality: city,
      addressRegion: region,
      streetAddress: c.address,
    },
    geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lng },
    amenityFeature: c.features.map((f) => ({
      "@type": "LocationFeatureSpecification",
      name: labels[f],
      value: true,
    })),
  };
  const partner = { lang, business: c.name, slug: c.slug };
  return (
    <main className="cp cp-detail" lang={lang} dir={getDirection(lang)}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
      <Link className="cp-reset" href={withLocale("/camping", lang)}>
        {t("All campsites", "Tous les campings", "كل المخيمات")} / {region}
      </Link>
      <h1 dir="auto">{c.name}</h1>
      <p>
        {city} · {region}{" "}
        {c.verified && " · ✓ " + t("Cross-checked", "Recoupé", "تمت المطابقة")}
      </p>
      <Gallery c={c} lang={lang} />
      <div className="cp-details">
        <div>
          <h2>{t("About this campsite", "À propos", "عن المخيم")}</h2>
          <p>{description(c, lang)}</p>
          <div className="cp-row">
            {c.features.map((f) => (
              <span className="cp-chip" key={f}>
                {labels[f]}
              </span>
            ))}
          </div>
          {[c.address, c.hours, c.accessibility, c.petPolicy]
            .filter(Boolean)
            .map((x, i) => (
              <p key={i} dir="auto">
                {x}
              </p>
            ))}
          <h2>{t("Getting there", "Localisation", "الموقع")}</h2>
          <p dir="ltr">
            {c.lat}, {c.lng}
          </p>
          <CampingMap places={[c]} lang={lang} />
        </div>
        <aside className="cp-panel">
          <h2>
            {t("Plan your visit", "Préparer votre visite", "خطط لزيارتك")}
          </h2>
          {c.rates.map((r, i) => (
            <a
              className="cp-line"
              href={r.source}
              target="_blank"
              rel="noreferrer"
              key={i}
            >
              {r.amount} MAD / {units(lang)[r.unit]} {rateNote(c, r, lang)} ↗
            </a>
          ))}
          <p>
            {c.rates.length
              ? t(
                  "Charges can be cumulative. Confirm the total directly.",
                  "Les frais peuvent s’additionner. Confirmez le total.",
                  "قد تُجمع الرسوم. تأكد من الثمن الإجمالي مع المخيم.",
                )
              : t(
                  "No confirmed rates yet.",
                  "Tarifs non confirmés.",
                  "الأثمنة غير مؤكدة بعد.",
                )}
          </p>
          {c.phone && (
            <p dir="ltr">
              <strong>{c.phone}</strong>
            </p>
          )}
          <Contact c={c} lang={lang} />
          {c.email && (
            <a href={"mailto:" + c.email} className="cp-line">
              {c.email}
            </a>
          )}
          {[
            [
              c.website,
              t("Official website", "Site officiel", "الموقع الرسمي"),
            ],
            [c.instagram, "Instagram"],
            [c.facebook, "Facebook"],
            [
              c.phoneSource,
              t("Contact source", "Source du contact", "مصدر الرقم"),
            ],
            [
              c.source,
              t("Listing source", "Source de la fiche", "مصدر المعلومات"),
            ],
          ].map(([url, title]) =>
            url ? (
              <a
                className="cp-line"
                key={title}
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                {title} ↗
              </a>
            ) : null,
          )}
          <p>
            {t("Source checked", "Source consultée", "مراجعة المصدر")} ·{" "}
            {c.checked}
          </p>
          <div className="cp-row">
            <CampingForm kind="report" {...partner} />
            <CampingForm kind="claim" {...partner} />
          </div>
        </aside>
      </div>
      <div className="cp-related">
        {!!nearby.length && (
          <section>
            <h3>{t("Nearby campsites", "Campings proches", "مخيمات قريبة")}</h3>
            {nearby.map((a) => (
              <Link
                className="cp-line"
                key={a.slug}
                prefetch={false}
                href={withLocale("/camping/" + a.slug, lang)}
              >
                {a.name} · {distance(c, a).toFixed(1)} km
              </Link>
            ))}
          </section>
        )}
        {!!activities.length && (
          <section>
            <h3>
              {t("Nearby activities", "Activités proches", "أنشطة قريبة")}
            </h3>
            {activities.map((a) => (
              <Link
                key={a.slug}
                className="cp-line"
                href={withLocale("/activities/" + a.slug, lang)}
              >
                {a.title} ↗
              </Link>
            ))}
          </section>
        )}
        {!!gear.length && (
          <section>
            <h3>{t("Camping gear", "Matériel de camping", "معدات التخييم")}</h3>
            {gear.map((p) => (
              <Link
                key={p.slug}
                className="cp-line"
                href={withLocale("/marketplace/" + p.slug, lang)}
              >
                {p.title?.[lang] || p.title?.en} ↗
              </Link>
            ))}
          </section>
        )}
      </div>
      <p className="cp-credit">
        © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> ·{" "}
        <a href="/api/camping/data">ODbL ↧</a>
      </p>
    </main>
  );
}
