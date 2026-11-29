"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle, MapPin, Search, Star } from "lucide-react";
import type { SiteLocale } from "@/lib/i18n";

type Product = {
  productCode: string;
  title: string;
  description: string;
  productUrl: string;
  images: Array<{ url: string; caption?: string }>;
  price: number | null;
  currency: string;
  rating: number | null;
  reviewCount: number;
  duration: string;
};

type SearchResult = { products: Product[]; totalCount: number; nextStart: number | null };

export function ViatorActivitySearch({ locale }: { locale: SiteLocale }) {
  const isArabic = locale === "ar";
  const isFrench = locale === "fr";
  const copy = {
    eyebrow: isArabic ? "تجارب من Viator" : isFrench ? "EXPÉRIENCES VIATOR" : "VIATOR EXPERIENCES",
    title: isArabic ? "اكتشف الأنشطة في أي منطقة بالمغرب" : isFrench ? "Trouvez des activités dans votre destination" : "Find activities wherever you’re going",
    intro: isArabic ? "قلب على مدينة، قرية، منطقة جبلية أو تجربة. الأنشطة المتوفرة غادي تظهر من كتالوج Viator." : isFrench ? "Recherchez une ville, un village, une région ou une expérience. Les résultats proviennent du catalogue Viator." : "Search a city, village, region, or experience. Available listings are returned live from Viator.",
    placeholder: isArabic ? "مثلاً: Imlil, Chefchaouen, surfing..." : isFrench ? "Ex. : Imlil, Chefchaouen, surf..." : "Try Imlil, Chefchaouen, surfing...",
    search: isArabic ? "بحث" : isFrench ? "Rechercher" : "Search",
    loading: isArabic ? "كنقلبو على الأنشطة..." : isFrench ? "Recherche des activités..." : "Finding activities...",
    book: isArabic ? "شوف النشاط" : isFrench ? "Voir l’activité" : "View activity",
    from: isArabic ? "ابتداءً من" : isFrench ? "À partir de" : "From",
    reviews: isArabic ? "تقييم" : isFrench ? "avis" : "reviews",
    empty: isArabic ? "ما لقيناش أنشطة لهاد البحث. جرّب اسم منطقة أخرى." : isFrench ? "Aucune activité trouvée. Essayez une autre destination." : "No activities found. Try another destination or search term.",
    error: isArabic ? "تعذر تحميل أنشطة Viator حالياً." : isFrench ? "Impossible de charger les activités Viator pour le moment." : "Viator activities could not be loaded right now.",
    attribution: isArabic ? "الأنشطة والأسعار والتقييمات مقدمة من Viator. الحجز يتم على موقع Viator." : isFrench ? "Activités, prix et avis fournis par Viator. La réservation s’effectue sur Viator." : "Activities, prices and ratings provided by Viator. Booking is completed on Viator.",
  };
  const [query, setQuery] = useState("Morocco");
  const [result, setResult] = useState<SearchResult>({ products: [], totalCount: 0, nextStart: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const runSearch = useCallback(async (term: string, start = 1, append = false) => {
    if (term.trim().length < 2) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/viator/search?q=${encodeURIComponent(term.trim())}&lang=${locale}&start=${start}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || copy.error);
      setResult((previous) => ({
        products: append ? [...previous.products, ...(data.products || [])] : (data.products || []),
        totalCount: Number(data.totalCount || 0),
        nextStart: data.nextStart ?? null,
      }));
      setSearched(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : copy.error);
      if (!append) setResult({ products: [], totalCount: 0, nextStart: null });
    } finally {
      setLoading(false);
    }
  }, [locale, copy.error]);

  useEffect(() => { void runSearch("Morocco"); }, [runSearch]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runSearch(query);
  };

  return <section aria-labelledby="viator-api-title" className="overflow-hidden rounded-[2.5rem] border border-emerald-900/10 bg-white p-5 shadow-[0_24px_70px_rgba(15,61,46,.09)] sm:p-8 lg:p-10">
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-xs font-black uppercase tracking-[.25em] text-clay">{copy.eyebrow}</p>
      <h2 id="viator-api-title" className="mt-3 text-3xl font-black tracking-[-.03em] text-ink sm:text-4xl">{copy.title}</h2>
      <p className="mt-3 text-sm leading-7 text-ink/60 sm:text-base">{copy.intro}</p>
      <form onSubmit={submit} className="mt-7 flex flex-col gap-3 sm:flex-row">
        <label className="relative min-w-0 flex-1">
          <MapPin className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.placeholder} aria-label={copy.placeholder} className="w-full rounded-2xl border border-ink/10 bg-sand/40 py-4 pl-11 pr-4 text-sm outline-none transition focus:border-clay focus:bg-white" />
        </label>
        <button type="submit" disabled={loading || query.trim().length < 2} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-forest px-7 py-4 text-sm font-black text-white transition hover:bg-clay disabled:cursor-not-allowed disabled:opacity-60">
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}{copy.search}
        </button>
      </form>
    </div>

    {loading && !result.products.length ? <div className="flex items-center justify-center gap-3 py-16 text-sm font-semibold text-ink/55"><LoaderCircle className="h-5 w-5 animate-spin" />{copy.loading}</div> : null}
    {error ? <p role="status" className="mt-7 rounded-2xl bg-amber-50 px-5 py-4 text-center text-sm text-amber-900">{error}</p> : null}

    {result.products.length > 0 ? <>
      <div className="mt-9 flex flex-wrap items-center justify-between gap-2 border-b border-ink/5 pb-4">
        <p className="text-sm font-bold text-ink">{result.totalCount.toLocaleString()} {isArabic ? "نشاط متوفر" : isFrench ? "activités trouvées" : "activities found"}</p>
        <span className="text-xs font-semibold text-ink/45">Powered by Viator</span>
      </div>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {result.products.map((product) => <article key={product.productCode} className="group flex h-full flex-col overflow-hidden rounded-[1.8rem] border border-ink/8 bg-white shadow-[0_12px_35px_rgba(15,61,46,.07)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_55px_rgba(15,61,46,.13)]">
          <div className="relative h-56 overflow-hidden bg-emerald-950">
            {product.images[0]?.url ? <img src={product.images[0].url} alt={product.images[0].caption || product.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-sm font-bold text-white/70">Viator experience</div>}
            <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-black text-forest">Viator</span>
          </div>
          <div className="flex flex-1 flex-col p-5">
            <h3 className="line-clamp-2 min-h-14 text-lg font-black leading-7 text-ink">{product.title}</h3>
            {product.rating ? <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-ink/65"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{product.rating.toFixed(1)} <span className="font-medium text-ink/40">({product.reviewCount.toLocaleString()} {copy.reviews})</span></p> : null}
            <p className="mt-3 line-clamp-3 flex-1 text-sm leading-6 text-ink/55">{product.description}</p>
            <div className="mt-5 flex items-end justify-between gap-3 border-t border-ink/5 pt-4">
              <div>{product.price !== null ? <><p className="text-[11px] font-semibold text-ink/45">{copy.from}</p><p className="text-xl font-black text-forest">{product.currency} {product.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p></> : <p className="text-xs font-semibold text-ink/50">{isArabic ? "شوف الثمن عند الشريك" : isFrench ? "Voir le prix partenaire" : "See partner price"}</p>}</div>
              <a href={product.productUrl} target="_blank" rel="sponsored nofollow noopener noreferrer" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-forest px-4 py-3 text-xs font-black text-white transition hover:bg-clay">{copy.book}<ArrowRight className="h-3.5 w-3.5" /></a>
            </div>
          </div>
        </article>)}
      </div>
      {result.nextStart ? <div className="mt-8 text-center"><button onClick={() => void runSearch(query, result.nextStart!, true)} disabled={loading} className="rounded-full border border-forest px-7 py-3.5 text-sm font-black text-forest transition hover:bg-emerald-50 disabled:opacity-50">{loading ? copy.loading : isArabic ? "عرض المزيد" : isFrench ? "Voir plus" : "Load more"}</button></div> : null}
    </> : searched && !loading && !error ? <div className="py-14 text-center text-sm font-semibold text-ink/50">{copy.empty}</div> : null}
    <p className="mt-8 border-t border-ink/5 pt-5 text-center text-[11px] leading-5 text-ink/40">{copy.attribution} <span className="font-semibold"> · Affiliate link</span></p>
  </section>;
}
