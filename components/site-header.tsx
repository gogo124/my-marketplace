"use client";

import { StayNav } from "@/components/stays/nav";

import { usePathname, useSearchParams } from "next/navigation";

import { marketingCopy, resolveLocale, SiteLocale, withLocale } from "@/lib/i18n";
import { getNavigationForUser } from "@/lib/navigation";

type SiteHeaderProps = {
  session: {
    user?: {
      name?: string | null;
      role?: "user" | "agency" | "renter" | "admin";
      stayPartnerStatus?: "none" | "pending" | "approved" | "rejected";
      canCreateAgency?: boolean;
      canCreateRenter?: boolean;
      sellerStatus?: "none" | "pending" | "active" | "expired" | "suspended" | "rejected";
      sellerExpiresAt?: string | null;
    } | null;
  } | null;
};

function getNavigationLabel(labels: { ar: string; fr: string; en?: string }, locale: SiteLocale) {
  if (locale === "ar") return labels.ar;
  if (locale === "en") return labels.en || labels.fr;
  return labels.fr;
}

function resolveNavItemLabel(item: { href: string; label?: string; fallback?: string }, locale: SiteLocale) {
  const currentLang = locale;
  const baseHref = item.href.split("?")[0];
  return (
    item.label ||
    item.fallback ||
    (baseHref === "/travel-partners"
      ? currentLang === "ar"
        ? "رفيق سفر"
        : currentLang === "fr"
          ? "Partenaire de voyage"
          : "Travel Partner"
      : "")
  );
}

export function SiteHeader({ session }: SiteHeaderProps) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const locale = resolveLocale(searchParams.get("lang") || undefined);

  const marketing = marketingCopy[locale];

  const canCreateAgency = Boolean(session?.user?.canCreateAgency);
  const canCreateRenter = Boolean(session?.user?.canCreateRenter);
  const isAdmin = session?.user?.role === "admin";
  const navigation = getNavigationForUser(session);
  const publicNavigation = [
    {
      href: withLocale("/travel-partners", locale),
      label: marketing.publicNav.travelPartners,
      fallback: marketing.publicNav.travelPartners,
      emphasize: true,
    },
    {
      href: withLocale("/camping", locale),
      label: marketing.publicNav.camping,
      fallback: marketing.publicNav.camping,
    },
    {
      href: withLocale("/marketplace", locale),
      label: marketing.publicNav.marketplace,
      fallback: marketing.publicNav.marketplace,
    },
    {
      href: withLocale("/activities", locale),
      label: marketing.publicNav.activities,
      fallback: marketing.publicNav.activities,
    },
    {
      href: withLocale("/stays", locale),
      label: locale === "ar" ? "الإقامات" : locale === "fr" ? "Hébergements" : "Stays",
      fallback: locale === "ar" ? "الإقامات" : locale === "fr" ? "Hébergements" : "Stays",
    },
    {
      href: withLocale("/destinations", locale),
      label: locale === "ar" ? "الوجهات" : "Destinations",
      fallback: locale === "ar" ? "الوجهات" : "Destinations",
    },
    {
      href: withLocale("/about", locale),
      label: marketing.publicNav.about,
      fallback: marketing.publicNav.about,
    },
    {
      href: withLocale("/contact", locale),
      label: marketing.publicNav.contact,
      fallback: marketing.publicNav.contact,
    },
  ];
  const primaryNavigation = publicNavigation.map((item) => ({
    ...item,
    label: resolveNavItemLabel(item, locale),
  }));
  const secondaryNavigation = navigation.secondary.map((item) => ({
    href: withLocale(item.href, locale),
    label: getNavigationLabel(item.label, locale),
  }));
  const utilityNavigation = navigation.utilities.map((item) => ({
    href: withLocale(item.href, locale),
    label: getNavigationLabel(item.label, locale),
  }));

  const more = [
    ...navigation.primary.map((item) => ({
      href: withLocale(item.href, locale),
      label: getNavigationLabel(item.label, locale),
    })),
    ...secondaryNavigation,
    ...utilityNavigation,
    ...(canCreateAgency ? [{ href: withLocale("/agency/profile", locale), label: "Agency" }] : []),
    ...(canCreateRenter ? [{ href: withLocale("/renter/profile", locale), label: "Rental" }] : []),
    ...(!session?.user
      ? [
          {
            href: withLocale("/register", locale),
            label: locale === "ar" ? "حساب جديد" : locale === "fr" ? "Inscription" : "Register",
          },
        ]
      : []),
  ];
  const links = Array.from(new Map([...more, ...primaryNavigation].map((x) => [x.href, x])).values());
  return (
    <StayNav
      signed={Boolean(session?.user)}
      admin={isAdmin}
      partner={isAdmin || session?.user?.stayPartnerStatus === "approved"}
      links={links}
    />
  );
}
