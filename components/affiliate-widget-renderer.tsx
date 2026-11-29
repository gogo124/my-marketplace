"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { getSafeAffiliateEmbed, APPROVED_WIDGET_SCRIPTS } from "@/lib/affiliate-widget-embed";
import DestinationAgencies from "@/components/destination-agencies";

type Locale = "ar" | "fr" | "en";
type Widget = { _id?: string; name?: string; provider?: "Viator" | "GetYourGuide" | "Tripadvisor" | "Booking" | "Other"; type?: string; embedCode?: string; affiliateUrl?: string; active?: boolean };
type Agency = { name?: string; logo?: string; instagram?: string; whatsapp?: string; bookNowUrl?: string; bookingUrl?: string; _id?: string };
type ProviderEmbed = Exclude<ReturnType<typeof getSafeAffiliateEmbed>, { kind: "iframe" } | null>;

const loadedScripts = new Set<string>();
const loadingScripts = new Map<string, Promise<void>>();

const widgetCopy = {
  ar: { partner: "شريك", offer: "عرض الشريك", view: "استكشف العروض", eyebrow: "شركاء الحجز", description: "قارن بين التجارب وخيارات الحجز التي يقدمها شركاؤنا دون مغادرة صفحة الوجهة." },
  fr: { partner: "Partenaire", offer: "Offre partenaire", view: "Voir les offres", eyebrow: "Partenaires affiliés", description: "Comparez les expériences et les options de réservation de nos partenaires sans quitter cette page." },
  en: { partner: "Partner", offer: "Partner offer", view: "View offers", eyebrow: "Affiliate partners", description: "Compare partner experiences and booking options without leaving the discovery flow." },
} as const;

function loadProviderScript(src: string) {
  if (loadedScripts.has(src)) return Promise.resolve();
  const existing = loadingScripts.get(src);
  if (existing) return existing;

  const promise = new Promise<void>((resolve, reject) => {
    const existingElement = document.querySelector<HTMLScriptElement>(`script[data-moroccan-trip-affiliate="true"][src="${src}"]`);
    if (existingElement) {
      loadedScripts.add(src);
      resolve();
      return;
    }
    const element = document.createElement("script");
    element.src = src;
    element.async = true;
    element.dataset.moroccanTripAffiliate = "true";
    element.onload = () => {
      loadedScripts.add(src);
      loadingScripts.delete(src);
      resolve();
    };
    element.onerror = () => {
      loadingScripts.delete(src);
      reject(new Error(`Failed to load affiliate widget script: ${src}`));
    };
    document.head.appendChild(element);
  });

  loadingScripts.set(src, promise);
  return promise;
}

function ProviderWidget({ widget, parsed }: { widget: Widget; parsed: ProviderEmbed }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const script = parsed.kind === "viator" ? APPROVED_WIDGET_SCRIPTS.Viator : parsed.kind === "getyourguide" ? APPROVED_WIDGET_SCRIPTS.GetYourGuide : parsed.kind === "booking" ? APPROVED_WIDGET_SCRIPTS.Booking : null;

  useEffect(() => {
    const container = containerRef.current;
    if (!script || !container) return;

    let observer: IntersectionObserver | undefined;
    const startLoading = () => {
      observer?.disconnect();
      void loadProviderScript(script).catch(() => undefined);
    };

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) startLoading();
      }, { rootMargin: "600px 0px" });
      observer.observe(container);
    } else {
      startLoading();
    }

    return () => observer?.disconnect();
  }, [script]);

  return <div ref={containerRef} className="flex h-[250px] min-h-[250px] w-full max-w-[250px] min-w-0 flex-col overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-card sm:rounded-[1.5rem]">
    <div className="border-b border-ink/5 px-4 py-3 sm:px-5 sm:py-4">
      <p className="text-[10px] font-black uppercase tracking-[.22em] text-clay">{widget.provider || "Partner"}</p>
      <h3 className="mt-1 line-clamp-2 text-lg font-black text-ink">{widget.name || "Partner offer"}</h3>
    </div>
    <div className="min-h-0 min-w-0 flex-1 overflow-auto p-2 sm:p-3">
      {parsed.kind === "viator" ? <div {...parsed.attrs} /> : null}
      {parsed.kind === "getyourguide" ? <div {...parsed.attrs} /> : null}
      {parsed.kind === "booking" ? <ins className="bookingaff" {...parsed.attrs} /> : null}
    </div>
  </div>;
}

export function AffiliateWidgetRenderer({ widget, locale = "en" }: { widget: Widget; locale?: Locale }) {
  const active = widget.active !== false;
  const provider = widget.provider || "Other";
  const labels = widgetCopy[locale];
  const providerLabel = provider === "Other" ? labels.partner : provider;
  const embed = useMemo(() => widget.type === "affiliate_link" ? null : getSafeAffiliateEmbed(provider, widget.embedCode || ""), [provider, widget.embedCode, widget.type]);
  if (!active) return null;

  if (widget.type === "affiliate_link") {
    try {
      const url = new URL(widget.affiliateUrl || "");
      if (url.protocol !== "https:" && url.protocol !== "http:") return null;
      return <div className="flex h-[250px] min-h-[250px] w-full max-w-[250px] min-w-0 flex-col overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white p-4 shadow-card"><p className="text-[10px] font-black uppercase tracking-[.22em] text-clay">{providerLabel === labels.partner ? providerLabel : `${providerLabel} ${labels.partner.toLowerCase()}`}</p><h3 className="mt-1 line-clamp-2 text-lg font-black text-ink">{widget.name || labels.offer}</h3><Link href={url.toString()} target="_blank" rel="nofollow sponsored noopener" className="mt-auto inline-flex min-h-11 w-fit items-center rounded-full bg-forest px-5 py-3 text-sm font-black text-white transition hover:bg-clay">{labels.view}</Link></div>;
    } catch { return null; }
  }

  if (!embed) return null;
  if (embed.kind === "iframe") return <div className="flex h-[250px] min-h-[250px] w-full max-w-[250px] min-w-0 flex-col overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white shadow-card"><div className="shrink-0 border-b border-ink/5 px-4 py-3"><p className="text-[10px] font-black uppercase tracking-[.22em] text-clay">{providerLabel}</p><h3 className="mt-1 line-clamp-2 text-lg font-black text-ink">{widget.name || labels.offer}</h3></div><div className="min-h-0 flex-1 overflow-auto"><iframe src={embed.src} title={widget.name || labels.offer} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" className="block h-full min-h-[185px] w-full max-w-full border-0" /></div></div>;

  return <ProviderWidget widget={widget} parsed={embed} />;
}

export function AffiliateWidgetSection({ widgets, agencies = [], title = "Partner offers", locale = "en" }: { widgets: Widget[]; agencies?: Agency[]; title?: string; locale?: Locale }) {
  const unique = widgets.filter((widget, index, list) => list.findIndex((item) => String(item._id || item.name) === String(widget._id || widget.name)) === index);
  if (!unique.length && !agencies.length) return null;
  const labels = widgetCopy[locale];
  return <section className="min-w-0 space-y-4 sm:space-y-5"><div><p className="text-[11px] font-black uppercase tracking-[.2em] text-clay">{labels.eyebrow}</p><h2 className="mt-2 text-2xl font-black leading-tight tracking-[-.03em] text-ink sm:text-3xl lg:text-4xl">{title}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65 sm:leading-7">{labels.description}</p></div><div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,250px),250px))] justify-center gap-4 sm:gap-5">{unique.map((widget) => <AffiliateWidgetRenderer key={String(widget._id || widget.name)} widget={widget} locale={locale} />)}{agencies.length ? <DestinationAgencies agencies={agencies} locale={locale} /> : null}</div></section>;
}
