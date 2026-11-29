import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import DestinationGallery from "@/components/destination-gallery";
import DestinationAgencies from "@/components/destination-agencies";
import { AffiliateWidgetSection } from "@/components/affiliate-widget-renderer";
import { getDestinationBySlug } from "@/lib/destinations";
import { getPublishedAffiliateWidgets } from "@/lib/affiliate-widgets";
import { getDirection, localizeField, resolveLocale, withLocale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";

export const revalidate = 60;

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string }>;
};

const copy = {
  ar: {
    all: "كل الوجهات",
    guide: "دليل الوجهة",
    gallery: "معرض الصور",
    agencies: "وكالات محلية مقترحة",
    tip: "نصيحة سفر",
    partners: "عروض وتجارب مرتبطة بالوجهة",
    intro: "اكتشف هذه الوجهة",
  },
  fr: {
    all: "Toutes les destinations",
    guide: "Guide de destination",
    gallery: "Galerie photos",
    agencies: "Agences locales recommandées",
    tip: "Conseil voyage",
    partners: "Offres et expériences liées à cette destination",
    intro: "À propos de cette destination",
  },
  en: {
    all: "All destinations",
    guide: "Destination guide",
    gallery: "Photo gallery",
    agencies: "Recommended local agencies",
    tip: "Travel tip",
    partners: "Experiences and offers for this destination",
    intro: "About this destination",
  },
} as const;

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { lang } = await searchParams;
  const locale = resolveLocale(lang);
  const item: any = await getDestinationBySlug(slug);

  if (!item) {
    return {
      title: "Destination not found | Moroccan Trip",
      robots: { index: false, follow: true },
    };
  }

  const articleText = Array.isArray(item.article)
    ? item.article
        .map((section: any) =>
          localizeField(section?.body, locale) || localizeField(section?.title, locale),
        )
        .filter(Boolean)
        .join(" ")
    : "";

  const description =
    localizeField(item.seoDescription, locale) ||
    localizeField(item.shortDescription, locale) ||
    localizeField(item.intro, locale) ||
    articleText;

  return buildPageMetadata({
    title: localizeField(item.seoTitle, locale) || localizeField(item.name, locale),
    description,
    path: `/destinations/${item.slug}`,
    image: item.coverImage,
    locale,
  });
}

export default async function DestinationPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { lang } = await searchParams;
  const locale = resolveLocale(lang);
  const t = copy[locale];

  const item: any = await getDestinationBySlug(slug);
  if (!item) notFound();

  // Global destination widgets and widgets assigned specifically to this destination.
  // If the widget database lookup fails, the editorial destination page still renders.
  let affiliateWidgets: any[] = [];
  try {
    affiliateWidgets = await getPublishedAffiliateWidgets("destinations", slug, true);
  } catch (error) {
    console.error("[destination] Failed to load affiliate widgets.", error);
  }

  const name = localizeField(item.name, locale, "Morocco destination");
  const location = localizeField(item.location, locale);
  const intro = localizeField(item.intro, locale) || localizeField(item.shortDescription, locale);
  const article = Array.isArray(item.article) ? item.article : [];
  const gallery = Array.isArray(item.gallery)
    ? item.gallery.filter((image: any) => hasText(image?.url))
    : [];
  const agencies = Array.isArray(item.destinationAgencies)
    ? item.destinationAgencies.filter((agency: any) => hasText(agency?.name))
    : [];

  return (
    <main
      dir={getDirection(locale)}
      className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 lg:px-10"
    >
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-500"
      >
        <Link
          href={withLocale("/destinations", locale)}
          className="rounded-full px-3 py-2 transition hover:bg-white hover:text-orange-600"
        >
          ← {t.all}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-slate-800">{name}</span>
      </nav>

      <article>
        <header className="group relative isolate min-h-[350px] overflow-hidden rounded-[1.5rem] sm:min-h-[470px] sm:rounded-[2rem] bg-[#123d32] shadow-[0_24px_70px_rgba(15,61,46,.18)] sm:min-h-[470px] lg:min-h-[540px]">
          {hasText(item.coverImage) ? (
            <Image
              src={item.coverImage}
              alt={name}
              fill
              priority
              sizes="100vw"
              className="object-cover transition duration-700 group-hover:scale-[1.025]"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-black/5" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
          <div className="relative flex min-h-[350px] items-end p-5 sm:min-h-[470px] sm:p-10 lg:min-h-[540px] lg:p-16">
            <div className="max-w-4xl text-white">
              <span className="inline-flex items-center rounded-full border border-white/30 bg-white/15 px-4 py-2 text-xs font-extrabold uppercase tracking-[.18em] text-white backdrop-blur-md">
                {t.guide}
              </span>
              {hasText(location) ? (
                <p className="mt-5 text-sm font-bold text-white/80 sm:text-base">{location}</p>
              ) : null}
              <h1 className="mt-3 break-words text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl lg:text-8xl">
                {name}
              </h1>
              {hasText(intro) ? (
                <p className="mt-5 max-w-2xl text-base font-medium leading-7 text-white/90 sm:text-lg sm:leading-8">
                  {intro}
                </p>
              ) : null}
              <a
                href="#destination-content"
                className="mt-7 inline-flex items-center rounded-full bg-orange-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-orange-950/20 transition hover:-translate-y-0.5 hover:bg-orange-600"
              >
                {t.intro} <span className="ms-2" aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
        </header>

        <div className="mx-auto mt-6 max-w-[1280px] scroll-mt-6 rounded-[1.75rem] border border-orange-100 bg-gradient-to-br from-orange-50/80 via-white to-emerald-50/60 p-4 shadow-[0_14px_42px_rgba(15,23,42,.06)] sm:mt-8 sm:p-6 lg:p-8">
          <AffiliateWidgetSection
            widgets={affiliateWidgets}
            title={t.partners}
            locale={locale}
          />
        </div>

        <div
          id="destination-content"
          className="mx-auto mt-8 grid max-w-[1280px] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_350px] lg:gap-10"
        >
          <div className="min-w-0 space-y-8">
            {article.length ? (
              <section className="rounded-[1.75rem] border border-slate-200/70 bg-white p-5 shadow-[0_12px_38px_rgba(15,23,42,.045)] sm:p-8 lg:p-10">
                <div className="mb-7 flex items-center gap-3">
                  <span className="h-8 w-1.5 rounded-full bg-orange-500" />
                  <span className="text-xs font-black uppercase tracking-[.2em] text-orange-600">
                    {t.guide}
                  </span>
                </div>
                <div className="destination-article space-y-9">
                  {article.map((section: any, index: number) => {
                    const title = localizeField(section?.title, locale);
                    const body = localizeField(section?.body, locale);

                    if (section?.type === "image" && hasText(section.imageUrl)) {
                      return (
                        <section key={section._id || index}>
                          <figure>
                            <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-slate-100">
                              <Image
                                src={section.imageUrl}
                                alt={localizeField(section.caption, locale) || name}
                                fill
                                sizes="(max-width: 1024px) 100vw, 850px"
                                className="object-cover"
                              />
                            </div>
                            {hasText(localizeField(section.caption, locale)) ? (
                              <figcaption className="mt-3 text-center text-sm text-slate-500">
                                {localizeField(section.caption, locale)}
                              </figcaption>
                            ) : null}
                          </figure>
                        </section>
                      );
                    }

                    if (section?.type === "quote" && hasText(body)) {
                      return (
                        <blockquote
                          key={section._id || index}
                          className="rounded-r-2xl border-s-4 border-orange-500 bg-orange-50/80 px-6 py-6 text-lg font-bold leading-8 text-slate-800 sm:text-xl"
                        >
                          {body}
                        </blockquote>
                      );
                    }

                    if (section?.type === "list") {
                      const items = Array.isArray(section.items)
                        ? section.items.map((value: any) => localizeField(value, locale)).filter(hasText)
                        : [];
                      if (!items.length && !hasText(title)) return null;
                      return (
                        <section key={section._id || index}>
                          {hasText(title) ? (
                            <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                              {title}
                            </h2>
                          ) : null}
                          {items.length ? (
                            <ul className="mt-4 space-y-3 ps-6 leading-8 text-slate-600 marker:text-orange-500">
                              {items.map((value: string, itemIndex: number) => (
                                <li key={itemIndex} className="ps-1">{value}</li>
                              ))}
                            </ul>
                          ) : null}
                        </section>
                      );
                    }

                    if (section?.type === "tip") {
                      if (!hasText(title) && !hasText(body)) return null;
                      return (
                        <section
                          key={section._id || index}
                          className="rounded-2xl border border-amber-200 bg-amber-50/80 p-6 sm:p-7"
                        >
                          <p className="text-xs font-black uppercase tracking-[.18em] text-orange-700">
                            ✦ {t.tip}
                          </p>
                          {hasText(title) ? (
                            <h2 className="mt-3 text-2xl font-black text-slate-900">{title}</h2>
                          ) : null}
                          {hasText(body) ? (
                            <p className="mt-3 whitespace-pre-line leading-8 text-slate-700">{body}</p>
                          ) : null}
                        </section>
                      );
                    }

                    if (!hasText(title) && !hasText(body)) return null;
                    return (
                      <section key={section._id || index}>
                        {hasText(title) ? (
                          <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                            {title}
                          </h2>
                        ) : null}
                        {hasText(body) ? (
                          <p className="mt-4 whitespace-pre-line text-base leading-8 text-slate-600 sm:text-[17px] sm:leading-9">
                            {body}
                          </p>
                        ) : null}
                      </section>
                    );
                  })}
                </div>
              </section>
            ) : hasText(intro) ? (
              <section className="rounded-[1.75rem] border border-slate-200/70 bg-white p-6 shadow-[0_12px_38px_rgba(15,23,42,.045)] sm:p-9">
                <p className="text-xs font-black uppercase tracking-[.2em] text-orange-600">{t.intro}</p>
                <p className="mt-4 whitespace-pre-line text-base leading-8 text-slate-600 sm:text-lg sm:leading-9">
                  {intro}
                </p>
              </section>
            ) : null}
          </div>

          <aside className="min-w-0 space-y-6 lg:sticky lg:top-6">
            {gallery.length ? (
              <section className="overflow-hidden rounded-[1.5rem] border border-slate-200/80 bg-white p-4 shadow-[0_12px_38px_rgba(15,23,42,.05)] sm:p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="text-lg font-black text-slate-900">{t.gallery}</h2>
                  <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                    {gallery.length}
                  </span>
                </div>
                <DestinationGallery images={gallery} alt={name} />
              </section>
            ) : null}

            {agencies.length ? (
              <section className="scroll-mt-6 overflow-hidden rounded-[1.5rem] border border-slate-200/80 bg-white shadow-[0_12px_38px_rgba(15,23,42,.05)]">
                <div className="border-b border-slate-100 bg-gradient-to-r from-[#f0f7f3] to-white px-5 py-5">
                  <p className="text-[11px] font-black uppercase tracking-[.18em] text-orange-600">
                    Moroccan Trip
                  </p>
                  <h2 className="mt-1 text-xl font-black text-slate-900">{t.agencies}</h2>
                </div>
                <div className="p-4">
                  <DestinationAgencies agencies={agencies} locale={locale} />
                </div>
              </section>
            ) : null}
          </aside>
        </div>

      </article>
    </main>
  );
}
