"use client";
import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  CalendarDays,
  BedDouble,
  Users,
  Search as SearchIcon,
  Star,
  SlidersHorizontal,
  Heart,
  Map as MapIcon,
  LayoutGrid,
  ArrowUpRight,
  CalendarCheck,
  HandCoins,
  HousePlus,
} from "lucide-react";
import { withLocale, type SiteLocale } from "@/lib/i18n";
import { terms, translate, message } from "@/lib/stays/copy";
import {
  amenities,
  defaultGuests,
  kinds,
  mad,
  minQuote,
  queryString,
  shift,
  today,
  datesOk,
  type Amenity,
  type Search,
  type PublicStay,
} from "@/lib/stays/domain";
import { StayMap } from "./map";
import { Dialog, Save, useSaved } from "./shared";

export function Dates({
  query: q,
  onChange: set,
  lang,
  required = false,
}: {
  query: Search;
  onChange: (s: Search) => void;
  lang: SiteLocale;
  required?: boolean;
}) {
  const c = terms(lang),
    now = today();
  return (
    <>
      <label>
        <span>
          <CalendarDays />
          {c.arrival}
        </span>
        <input
          type="date"
          min={now}
          max={shift(now, 730)}
          value={q.start}
          required={required || !!q.end}
          onChange={(e) => {
            const start = e.target.value;
            set({ ...q, start, end: start && q.end <= start ? shift(start, 1) : q.end });
          }}
        />
      </label>
      <label>
        <span>
          <CalendarDays />
          {c.departure}
        </span>
        <input
          type="date"
          min={shift(q.start || now, 1)}
          max={shift(q.start || now, q.start ? 60 : 790)}
          value={q.end}
          required={required || !!q.start}
          onChange={(e) => set({ ...q, end: e.target.value })}
        />
      </label>
      <label>
        <span>
          <Users />
          {c.guests}
        </span>
        <select
          value={q.guests}
          onChange={(e) => set({ ...q, guests: +e.target.value, units: Math.min(q.units, +e.target.value) })}
        >
          {Array.from({ length: 100 }, (_, i) => (
            <option key={i}>{i + 1}</option>
          ))}
        </select>
      </label>
      <label>
        <span>
          <BedDouble />
          {c.rooms}
        </span>
        <select
          value={q.units}
          onChange={(e) => set({ ...q, units: +e.target.value, guests: Math.max(q.guests, +e.target.value) })}
        >
          {Array.from({ length: 10 }, (_, i) => (
            <option key={i}>{i + 1}</option>
          ))}
        </select>
      </label>
    </>
  );
}
export function Card({
  s,
  lang,
  query,
  price,
  saved,
  toggle,
}: {
  s: PublicStay;
  lang: SiteLocale;
  query: Search;
  price: number | null;
  saved: boolean;
  toggle: () => void;
}) {
  const c = terms(lang),
    t = translate(lang);
  const href = "/stays/" + s._id + "?" + queryString(query, lang);
  return (
    <article className="st-card">
      <div className="st-card-media">
        <Link href={href}>
          <Image src={s.photos[0]} alt={s.name} fill sizes="(max-width:640px) 100vw, 440px" />
        </Link>
        <Save lang={lang} on={saved} toggle={toggle} />
      </div>
      <div className="st-row st-between">
        <span className="st-muted">
          {c.kinds[s.kind]} · {s.town}
        </span>
        {s.count > 0 ? (
          <span className="st-score">
            <Star size={15} fill="currentColor" /> {s.rating} ({s.count})
          </span>
        ) : null}
      </div>
      <h3>
        <Link href={href}>{s.name}</Link>
      </h3>
      <p>
        {s.amenities
          .slice(0, 3)
          .map((x) => c.amenities[x])
          .join(" · ")}
      </p>
      <div className="st-row st-between">
        <div>
          {price === null ? (
            <strong>{t("تحقق من التوفر", "Voir les disponibilités", "Check availability")}</strong>
          ) : (
            <>
              {!query.start ? t("ابتداءً من ", "Dès ", "From ") : null}
              <strong>{mad(price, lang)}</strong> <small>{query.start ? c.total : c.perNight}</small>
            </>
          )}
        </div>
        <Link href={href} aria-label={c.more + " · " + s.name} className="st-icon">
          <ArrowUpRight size={20} />
        </Link>
      </div>
    </article>
  );
}
const normalize = (v: string) =>
  v
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064B-\u065F]/g, "")
    .trim();
export function Explore({
  stays,
  lang,
  query,
  failed,
}: {
  stays: PublicStay[];
  lang: SiteLocale;
  query: Search;
  failed: boolean;
}) {
  const t = translate(lang),
    c = terms(lang),
    router = useRouter();
  const [draft, setDraft] = useState(query),
    [showMap, map] = useState(false),
    [sort, order] = useState("default"),
    [filtering, filters] = useState(false);
  const [favorite, only] = useState(false),
    { saved, toggle } = useSaved();
  const [kind, setKind] = useState(""),
    [needed, need] = useState<Amenity[]>([]),
    [limit, setLimit] = useState(""),
    [score, setScore] = useState(0);
  const count = [kind, limit, score, ...needed].filter(Boolean).length;
  const error = !!(query.start || query.end) && !datesOk(query.start, query.end);
  const results = useMemo(() => {
    const browsing = !query.start && !query.end && query.guests === defaultGuests && query.units === 1;
    const matches = stays.flatMap((s) => {
      if (
        !normalize(s.name + " " + s.town + " " + s.address).includes(normalize(query.q)) ||
        (favorite && !saved.includes(s._id)) ||
        (kind && s.kind !== kind) ||
        score > s.rating ||
        !needed.every((a) => s.amenities.includes(a))
      )
        return [];
      const price = minQuote(s, query);
      if ((!browsing && price === null) || (limit && (price === null || price > Number(limit)))) return [];
      return [{ s, price }];
    });
    if (sort === "price") matches.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (sort === "rating") matches.sort((a, b) => b.s.rating - a.s.rating || b.s.count - a.s.count);
    return matches;
  }, [stays, favorite, saved, kind, score, needed, query, limit, sort]);
  const pins = useMemo(
    () =>
      results.map(({ s, price }) => ({
        id: s._id,
        lat: s.lat,
        lng: s.lng,
        name: s.name,
        price:
          price === null
            ? translate(lang)("تحقق من التوفر", "Disponibilité", "Availability")
            : mad(price, lang),
        url: "/stays/" + s._id + "?" + queryString(query, lang),
      })),
    [results, lang, query],
  );
  function reset() {
    only(false);
    setKind("");
    need([]);
    setScore(0);
    setLimit("");
    order("default");
  }
  const options = [...new Set(stays.map((s) => s.town))];
  const isSearch = Boolean(
    query.q || query.start || query.end || query.units > 1 || query.guests !== defaultGuests,
  );
  return (
    <main className="mtst st-explore">
      <section className="st-hero">
        <Image fill priority unoptimized sizes="100vw" src="/images/stays-atlas.webp" alt="" />
        <div className="st-in">
          <div>
            <h1>{t("فين غادي تبات؟", "Où poser vos valises ?", "Where will you stay?")}</h1>
            <p>
              {t(
                "نُزُل ودور ضيافة بين جبال المغرب وواحاته.",
                "Auberges et maisons d’hôtes, des sommets de l’Atlas aux oasis.",
                "Local inns and guesthouses, from the Atlas peaks to the oases.",
              )}
            </p>
          </div>
        </div>
      </section>
      <div className="st-in st-body">
        <form
          className="st-search"
          onSubmit={(e) => {
            e.preventDefault();
            reset();
            router.push("/stays?" + queryString(draft, lang) + "#results");
          }}
        >
          <label>
            <span>
              <MapPin />
              {t("الوجهة", "Destination", "Destination")}
            </span>
            <input
              list="stay-towns"
              maxLength={80}
              value={draft.q}
              placeholder={t("مدينة أو اسم النزل", "Ville ou hébergement", "Town or property")}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
            />
            <datalist id="stay-towns">
              {options.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </label>
          <Dates query={draft} onChange={setDraft} lang={lang} />
          <button className="st-btn st-accent" type="submit">
            <SearchIcon size={19} />
            {c.search}
          </button>
        </form>
        <div id="results" className="st-results">
          {failed ? (
            <div role="alert" className="st-box">
              {message(lang, "server")}{" "}
              <button className="st-link" onClick={() => router.refresh()}>
                {t("إعادة المحاولة", "Réessayer", "Retry")}
              </button>
            </div>
          ) : stays.length || isSearch ? (
            <>
              <div className="st-row st-between">
                <h2>
                  {query.q || c.title} <small>({results.length})</small>
                </h2>
                <div className="st-row st-tools">
                  <select
                    aria-label={t("ترتيب", "Trier", "Sort")}
                    value={sort}
                    onChange={(e) => order(e.target.value)}
                  >
                    <option value="default">{t("الأحدث", "Nouveautés", "Newest first")}</option>
                    <option value="price">{t("الأقل ثمناً", "Prix croissant", "Lowest total")}</option>
                    <option value="rating">{t("الأعلى تقييماً", "Mieux notés", "Highest rated")}</option>
                  </select>
                  <button className="st-line" onClick={() => filters(true)}>
                    <SlidersHorizontal size={16} />
                    {c.filter}
                    {count ? " (" + count + ")" : ""}
                  </button>
                  <button
                    className="st-line"
                    onClick={() => only(!favorite)}
                    aria-pressed={favorite}
                    aria-label={t("المفضلة", "Favoris", "Saved")}
                  >
                    <Heart size={16} fill={favorite ? "currentColor" : "none"} />
                    {saved.length}
                  </button>
                  <button className="st-line" onClick={() => map(!showMap)}>
                    {showMap ? (
                      <>
                        <LayoutGrid size={16} />
                        {t("اللائحة", "Liste", "List")}
                      </>
                    ) : (
                      <>
                        <MapIcon size={16} />
                        {t("الخريطة", "Carte", "Map")}
                      </>
                    )}
                  </button>
                </div>
              </div>
              {isSearch ? (
                <Link className="st-link" href={withLocale("/stays", lang)}>
                  {t("كل الإقامات", "Tous les hébergements", "All stays")}
                </Link>
              ) : null}
              {filtering ? (
                <Dialog lang={lang} title={c.filter} close={() => filters(false)}>
                  <div className="st-fields">
                    <label>
                      {t("نوع الإقامة", "Catégorie", "Property type")}
                      <select value={kind} onChange={(e) => setKind(e.target.value)}>
                        <option value="">{t("الكل", "Toutes", "All")}</option>
                        {kinds.map((k) => (
                          <option key={k} value={k}>
                            {c.kinds[k]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t("أقصى ثمن", "Budget maximum", "Max price")} · {query.start ? c.total : c.perNight}{" "}
                      (MAD)
                      <input type="number" min="1" value={limit} onChange={(e) => setLimit(e.target.value)} />
                    </label>
                    <label>
                      {c.review}
                      <select value={score} onChange={(e) => setScore(+e.target.value)}>
                        {[0, 3, 4, 4.5].map((v) => (
                          <option key={v} value={v}>
                            {v ? v + " +" : t("الكل", "Tous", "All")}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="st-chips">
                    {amenities.map((a) => (
                      <button
                        className="st-line"
                        key={a}
                        aria-pressed={needed.includes(a)}
                        onClick={() =>
                          need(needed.includes(a) ? needed.filter((x) => x !== a) : [...needed, a])
                        }
                      >
                        {c.amenities[a]}
                      </button>
                    ))}
                  </div>
                  <div className="st-row st-between">
                    <button className="st-link" onClick={reset}>
                      {c.reset}
                    </button>
                    <button className="st-btn" onClick={() => filters(false)}>
                      {t("عرض النتائج", "Voir les résultats", "Show results")} ({results.length})
                    </button>
                  </div>
                </Dialog>
              ) : null}
              {error ? (
                <p className="st-alert">{message(lang, "period")}</p>
              ) : results.length ? (
                <div className={showMap ? "st-split" : ""}>
                  {showMap ? <StayMap lang={lang} pins={pins} /> : null}
                  <div className="st-cards">
                    {results.map(({ s, price }) => (
                      <Card
                        key={s._id}
                        s={s}
                        query={query}
                        price={price}
                        lang={lang}
                        saved={saved.includes(s._id)}
                        toggle={() => toggle(s._id)}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="st-empty">
                  <h3>{c.noResults}</h3>
                  <p>
                    {t(
                      "راجع عدد المسافرين والغرف، أو جرّب تواريخ أو وجهة أخرى.",
                      "Vérifiez le nombre de voyageurs et de chambres ou essayez d’autres dates ou une autre destination.",
                      "Check the number of guests and rooms, or try different dates or a different destination.",
                    )}
                  </p>
                  <button
                    className="st-link"
                    onClick={() => {
                      reset();
                      router.push(withLocale("/stays", lang));
                    }}
                  >
                    {c.reset}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="st-launch">
              <div>
                <CalendarCheck />
                <div>
                  <h3>
                    {t(
                      "الإقامات الأولى قيد التحضير",
                      "Les premiers séjours arrivent",
                      "Our first stays are coming soon",
                    )}
                  </h3>
                  <p>
                    {t(
                      "كنراجعو معلومات كل نزل قبل ما يبان فالبحث.",
                      "Chaque adresse est vérifiée avant sa publication.",
                      "We check each property before it appears in search.",
                    )}
                  </p>
                </div>
              </div>
              <div>
                <HandCoins />
                <div>
                  <h3>{c.pay}</h3>
                  <p>
                    {t(
                      "المضيف كيأكد طلبك، وكتخلص فالمكان.",
                      "L’hôte confirme la demande. Vous réglez à l’arrivée.",
                      "Your host confirms the request. Pay when you arrive.",
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
        <section className="st-partner">
          <Image
            unoptimized
            src="/images/stays-terrace.webp"
            alt=""
            width={800}
            height={450}
            sizes="(max-width:680px) 100vw, 580px"
          />
          <div>
            <h2>
              {t("عندك نزل أو دار ضيافة؟", "Vous accueillez des voyageurs ?", "Do you host travellers?")}
            </h2>
            <p>
              {t(
                "قدّم المكان ديالك بالصور وحدّد الأثمنة والليالي المتاحة. أنت اللي كتوافق على كل طلب.",
                "Ajoutez vos photos, fixez vos tarifs et ouvrez votre calendrier. Chaque demande reste soumise à votre accord.",
                "Add photos, set your rates and manage availability. You decide which requests to accept.",
              )}
            </p>
            <Link className="st-btn" href={withLocale("/stays/partner", lang)}>
              <HousePlus size={19} />
              {t("قدّم طلب شراكة", "Devenir partenaire", "Apply to partner")}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
