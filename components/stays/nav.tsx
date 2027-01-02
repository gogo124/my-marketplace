"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { Menu, X, UserRound, Globe, CalendarDays } from "lucide-react";
import { resolveLocale, withLocale } from "@/lib/i18n";
import { terms, translate } from "@/lib/stays/copy";
import { buildLoginPath } from "@/lib/auth-flow";
import { Notifications } from "./notifications";
import { signOut } from "next-auth/react";
export function StayNav({
  signed,
  admin,
  partner,
  links,
}: {
  signed: boolean;
  admin: boolean;
  partner: boolean;
  links: { href: string; label: string }[];
}) {
  const path = usePathname(),
    params = useSearchParams(),
    lang = resolveLocale(params.get("lang") || undefined);
  const c = terms(lang),
    t = translate(lang),
    [open, set] = useState(false);
  useEffect(() => {
    set(false);
  }, [params, path]);
  return (
    <header className="st-nav">
      <div className="st-in">
        <Link href={withLocale("/", lang)}>
          <Image
            width={88}
            height={55}
            className="st-logo"
            priority
            unoptimized
            src="/logo.jpeg"
            alt="Moroccan Trip"
          />
        </Link>
        <nav>
          {links
            .filter((l) => /^\/(camping|travel-partners|activities)(\?|$)/.test(l.href))
            .map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={l.href.split("?")[0] === path ? "page" : undefined}
              >
                {l.label}
              </Link>
            ))}
          <Link
            aria-current={path.startsWith("/stays") ? "page" : undefined}
            href={withLocale("/stays", lang)}
          >
            {c.title}
          </Link>
          <Link
            href={withLocale("/dashboard/stays", lang)}
            aria-current={path === "/dashboard/stays" ? "page" : undefined}
          >
            <CalendarDays size={16} />
            {c.bookings}
          </Link>
          {partner ? (
            <Link
              href={withLocale("/host/stays", lang)}
              aria-current={path === "/host/stays" ? "page" : undefined}
            >
              {t("فضاء الشركاء", "Espace partenaire", "Partner dashboard")}
            </Link>
          ) : null}
        </nav>
        <div className="st-nav-actions">
          <label>
            <Globe size={17} />
            <select
              aria-label={t("اللغة", "Langue", "Language")}
              value={lang}
              onChange={(e) => {
                const p = new URLSearchParams(params.toString());
                p.set("lang", e.target.value);
                window.location.assign(path + "?" + p.toString());
              }}
            >
              <option value="ar">العربية</option>
              <option value="fr">FR</option>
              <option value="en">EN</option>
            </select>
          </label>
          {signed ? <Notifications lang={lang} onOpen={() => set(false)} /> : null}
          <Link
            className="st-user"
            href={signed ? withLocale("/dashboard", lang) : buildLoginPath(path, params.toString(), lang)}
          >
            <UserRound size={17} />
            {signed ? t("حسابي", "Mon compte", "Account") : t("دخول", "Connexion", "Sign in")}
          </Link>
          <button
            type="button"
            aria-expanded={open}
            aria-label={t("القائمة", "Menu", "Menu")}
            onClick={() => set(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open ? (
          <div
            className="st-nav-drop"
            onKeyDown={(e) => {
              if (e.key === "Escape") set(false);
            }}
          >
            <Link href={withLocale("/dashboard/stays", lang)}>{c.bookings}</Link>
            {partner ? (
              <Link href={withLocale("/host/stays", lang)}>
                {t("فضاء الشركاء", "Espace partenaire", "Partner dashboard")}
              </Link>
            ) : null}
            {admin ? (
              <Link href={withLocale("/admin/stays", lang)}>
                {t("إدارة الإقامات", "Gestion des séjours", "Stay management")}
              </Link>
            ) : null}
            {admin && (
              <Link href={withLocale("/admin/places", lang)}>
                {t("إدارة المخيمات", "Gestion des campings", "Camping management")}
              </Link>
            )}
            {links.map((l) => (
              <Link prefetch={false} href={l.href} key={l.href}>
                {l.label}
              </Link>
            ))}
            {signed ? (
              <button onClick={() => signOut({ callbackUrl: withLocale("/stays", lang) })}>
                {t("تسجيل الخروج", "Déconnexion", "Sign out")}
              </button>
            ) : (
              <Link href={buildLoginPath(path, params.toString(), lang)}>
                {t("تسجيل الدخول", "Connexion", "Sign in")}
              </Link>
            )}
          </div>
        ) : null}
      </div>
    </header>
  );
}
