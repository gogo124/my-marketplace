"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { SiteLocale } from "@/lib/i18n";
import { translate, message } from "@/lib/stays/copy";
export function PartnerForm({ lang }: { lang: SiteLocale }) {
  const t = translate(lang);
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const response = await fetch("/api/stays/partner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      if (!response.ok) { const body = await response.json(); throw Error(message(lang, body.error)); }
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : message(lang, "server")); }
    finally { setBusy(false); }
  }
  return <form className="st-box st-stack" onSubmit={submit}>
    <label>{t("اسم المؤسسة", "Nom de l'hébergement", "Property name")}<input required name="name" minLength={3} maxLength={100} /></label>
    <label>{t("المدينة أو القرية", "Ville ou village", "Town or village")}<input required name="town" minLength={2} maxLength={90} /></label>
    <label>{t("رقم التواصل", "Téléphone", "Phone")}<input required name="phone" type="tel" minLength={8} maxLength={22} /></label>
    <label>{t("معلومات إضافية", "Informations complémentaires", "Additional details")}<textarea name="note" maxLength={600} /></label>
    {error && <p role="alert" className="st-alert">{error}</p>}
    <button disabled={busy} className="st-btn">{t("إرسال طلب الشراكة", "Envoyer la demande", "Send application")}</button>
  </form>;
}
