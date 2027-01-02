"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BadgeCheck,
  Heart,
  Share2,
  Phone,
  Navigation,
  MessageCircle,
  MapPin,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { type SiteLocale, withLocale } from "@/lib/i18n";
import {
  type Camp,
  translate,
  cityName,
  regionName,
  directions,
  units,
  options,
} from "@/lib/camping-options";
type Props = { c: Camp; lang: SiteLocale };
const storage = "moroccantrip.camping.saved";
export function useSaved() {
  const [saved, set] = useState<string[]>([]);
  useEffect(() => {
    function read() {
      try {
        const s = JSON.parse(localStorage.getItem(storage) || "[]");
        if (Array.isArray(s)) set(s);
      } catch {}
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);
  function toggle(slug: string) {
    const next = saved.includes(slug)
      ? saved.filter((x) => x !== slug)
      : [...saved, slug];
    set(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {}
  }
  return { saved, toggle };
}
export function Actions({
  c,
  lang,
  saved,
  toggle,
}: Props & ReturnType<typeof useSaved>) {
  const t = translate(lang),
    [msg, set] = useState(""),
    active = saved.includes(c.slug);
  async function share() {
    const url = location.origin + withLocale("/camping/" + c.slug, lang);
    try {
      if (navigator.share) await navigator.share({ title: c.name, url });
      else {
        await navigator.clipboard.writeText(url);
        set(t("Copied", "Copié", "تم النسخ"));
        setTimeout(() => set(""), 1600);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        window.prompt(t("Copy link", "Copier le lien", "انسخ الرابط"), url);
    }
  }
  return (
    <div className="cp-actions">
      <button
        aria-label={t("Save", "Enregistrer", "حفظ")}
        aria-pressed={active}
        onClick={() => toggle(c.slug)}
      >
        <Heart size={18} fill={active ? "currentColor" : "none"} />
      </button>
      <button aria-label={t("Share", "Partager", "مشاركة")} onClick={share}>
        <Share2 size={17} />
      </button>
      {msg && <small role="status">{msg}</small>}
    </div>
  );
}
export function Contact({ c, lang }: Props) {
  const t = translate(lang);
  return (
    <div className="cp-row cp-contact">
      {c.phoneVerified && c.phone && (
        <a className="cp-btn" href={"tel:" + c.phone}>
          <Phone size={15} />
          {t("Call now", "Appeler", "اتصل الآن")}
        </a>
      )}
      {c.whatsapp && (
        <a
          className="cp-btn light"
          href={"https://wa.me/" + c.whatsapp.slice(1)}
          rel="noopener noreferrer"
          target="_blank"
        >
          <MessageCircle size={16} />
          WhatsApp
        </a>
      )}
      <a
        className="cp-btn light"
        href={directions(c)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Navigation size={15} />
        {t("Directions", "Itinéraire", "الاتجاهات")}
      </a>
    </div>
  );
}
export function Media({ c, lang, large = false }: Props & { large?: boolean }) {
  const [i, idx] = useState(0),
    [failed, fail] = useState<string[]>([]),
    p = c.photos[i],
    src = p?.optimized && !failed.includes(p.optimized) ? p.optimized : p?.url,
    t = translate(lang);
  const color = ["#184937", "#365865", "#965331", "#716843", "#304943"][
    c.slug.length % 5
  ];
  const step = (d: number) => idx((i + d + c.photos.length) % c.photos.length);
  return (
    <figure
      className={"cp-media" + (large ? " cp-large" : "")}
      style={{ backgroundColor: color }}
    >
      {p && !failed.includes(p.url) ? (
        <>
          <Image
            unoptimized={src.startsWith("/")}
            src={src}
            alt={p.title || c.name}
            fill
            priority={large}
            sizes={
              large
                ? "(min-width:980px) 72vw, 100vw"
                : "(min-width:980px) 30vw, 95vw"
            }
            onError={() => fail((f) => [...f, src])}
          />
          <figcaption>
            <a href={p.source} target="_blank" rel="noreferrer" title={p.title}>
              © {p.author}
            </a>{" "}
            ·{" "}
            {p.licenseURL ? (
              <a href={p.licenseURL} target="_blank" rel="noreferrer">
                {p.license} · WebP
              </a>
            ) : (
              p.license
            )}
          </figcaption>
        </>
      ) : (
        <div
          className="cp-land"
          aria-label={t("No photo yet", "Photo à venir", "لا توجد صورة بعد")}
        >
          <svg
            viewBox="0 0 400 210"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
            aria-hidden
          >
            <circle cx="260" cy="74" r="33" fill="#ffbb72" />
            <path
              fill="#ffffff17"
              d="M0 95 84 34 188 113 228 87 303 113 375 30 400 58V210H0Z"
            />
            <path
              fill="#041e2266"
              d="m0 145 56-39 89 32 39-27 95 25 61-41 60 18v105H0Z"
            />
            <path fill="#05232080" d="M0 132Q75 185 220 152T400 129V220H0Z" />
            <g
              stroke="#fff6df"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m112 162 42-70m-9 0 41 70m-37-61 62 6 32 51-55 4h-76m37-34-17 34m17-34 17 34m-83-15v-39m-11 16 11-23 11 23h-7l10 14H69l10-14Z" />
            </g>
          </svg>
          <small dir="ltr">
            {Math.abs(c.lat).toFixed(3)}° N &nbsp; {Math.abs(c.lng).toFixed(3)}°
            W
          </small>
        </div>
      )}
      {large && c.photos.length > 1 && (
        <div className="cp-switch" dir="ltr">
          <button
            aria-label={t("Previous", "Précédente", "السابقة")}
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
          <span>
            {i + 1} / {c.photos.length}
          </span>
          <button
            aria-label={t("Next", "Suivante", "التالية")}
            onClick={() => step(1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </figure>
  );
}
export function Gallery({ c, lang }: Props) {
  const save = useSaved();
  return (
    <div className="cp-frame">
      <Media c={c} lang={lang} large />
      <Actions {...{ c, lang, ...save }} />
    </div>
  );
}
export function Card({
  c,
  lang,
  km,
  active,
  onChoose,
  onHover,
  ...save
}: Props &
  ReturnType<typeof useSaved> & {
    km?: number;
    active?: boolean;
    onChoose?: () => void;
    onHover?: (slug: string) => void;
  }) {
  const t = translate(lang),
    labels = options(lang),
    rate = c.rates[0],
    href = withLocale("/camping/" + c.slug, lang);
  return (
    <article
      id={"cp-" + c.slug}
      className={"cp-card" + (active ? " cp-active" : "")}
      onMouseEnter={() => onHover?.(c.slug)}
      onMouseLeave={() => onHover?.("")}
      onFocus={() => onHover?.(c.slug)}
      onBlur={() => onHover?.("")}
    >
      <div className="cp-frame">
        <Media c={c} lang={lang} />
        <Link
          href={href}
          prefetch={false}
          className="cp-cover"
          aria-label={c.name}
        />
        <Actions {...{ c, lang, ...save }} />
        {c.verified && (
          <span className="cp-badge">
            <BadgeCheck size={14} />
            {t("Cross-checked", "Recoupé", "تمت المطابقة")}
          </span>
        )}
      </div>
      <div className="cp-body">
        <div className="cp-meta">
          <button
            onClick={onChoose}
            title={t("Show on map", "Voir la carte", "على الخريطة")}
          >
            <MapPin size={14} />
            {cityName(c, lang)}
          </button>
          {km !== undefined ? (
            <span>{km.toFixed(1)} km</span>
          ) : (
            regionName(c.region, lang)
          )}
        </div>
        <Link href={href} prefetch={false}>
          <h3 dir="auto">
            {c.name} <ArrowUpRight size={18} />
          </h3>
        </Link>
        {c.features.length > 0 && (
          <p>
            {c.features
              .slice(0, 3)
              .map((f) => labels[f])
              .join(" · ")}
          </p>
        )}
        {rate && (
          <strong>
            {rate.amount} MAD / {units(lang)[rate.unit]}
          </strong>
        )}
        <Contact {...{ c, lang }} />
      </div>
    </article>
  );
}
