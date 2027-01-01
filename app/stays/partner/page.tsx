import Link from "next/link";
import { getAuthSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { resolveLocale, withLocale } from "@/lib/i18n";
import { translate } from "@/lib/stays/copy";
import { PartnerForm } from "@/components/stays/partner-form";
import User from "@/models/User";
export const dynamic = "force-dynamic";
export const metadata = { title: "Moroccan Trip · Partnership", robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const lang = resolveLocale((await searchParams).lang), t = translate(lang), session = await getAuthSession();
  let status = "none";
  if (session?.user?.id) {
    await connectToDatabase();
    status = (await User.findById(session.user.id).select("stayPartnerStatus").lean())?.stayPartnerStatus ?? "none";
  }
  return <main className="mtst"><div className="st-in st-pad st-stack">
    <h1>{t("انضم كشريك إقامة", "Devenir partenaire hébergeur", "Become a stay partner")}</h1>
    <p>{t("قدّم طلبك بمعلومات المؤسسة، والإدارة غتراجعه قبل ما تفتح ليك فضاء الشركاء.", "Présentez votre hébergement. Notre équipe examinera votre demande avant d'activer votre espace.", "Tell us about your property. Our team reviews your application before opening the host dashboard.")}</p>
    {!session?.user?.id ? <Link className="st-btn" href={withLocale("/login?callbackUrl=" + encodeURIComponent(withLocale("/stays/partner", lang)), lang)}>{t("سجّل الدخول لتقديم الطلب", "Connectez-vous pour postuler", "Sign in to apply")}</Link>
      : status === "approved" || session.user.role === "admin" ? <Link className="st-btn" href={withLocale("/host/stays", lang)}>{t("فتح فضاء الشركاء", "Ouvrir l'espace hébergeur", "Open host dashboard")}</Link>
      : status === "pending" ? <p className="st-box">{t("طلبك قيد المراجعة.", "Votre demande est en cours d'examen.", "Your application is under review.")}</p>
      : <PartnerForm lang={lang} />}
  </div></main>;
}
