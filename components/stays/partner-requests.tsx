"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SiteLocale } from "@/lib/i18n";
import { translate, message } from "@/lib/stays/copy";
export type PartnerRequest = { id: string; name: string; email: string; property: string; town: string; phone: string; note: string; submitted: string };
export function PartnerRequests({ requests, lang }: { requests: PartnerRequest[]; lang: SiteLocale }) {
  const t = translate(lang), router = useRouter();
  const [busy, setBusy] = useState(""), [error, setError] = useState("");
  async function decide(id: string, status: "approved" | "rejected") {
    setBusy(id); setError("");
    try {
      const r = await fetch("/api/admin/stay-partners", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
      if (!r.ok) { const body = await r.json(); throw Error(message(lang, body.error)); }
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : message(lang, "server")); }
    finally { setBusy(""); }
  }
  return <section className="st-box st-stack">
    <h2>{t("طلبات الشراكة", "Demandes de partenariat", "Partner applications")} ({requests.length})</h2>
    {error && <p role="alert" className="st-alert">{error}</p>}
    {!requests.length && <p>{t("لا توجد طلبات جديدة.", "Aucune demande en attente.", "No pending applications.")}</p>}
    {requests.map(r => <article className="st-box" key={r.id}>
      <h3>{r.property} · {r.town}</h3><p>{r.name} · {r.email} · <bdi>{r.phone}</bdi></p>
      {r.note && <p>{r.note}</p>}<small>{r.submitted}</small>
      <div className="st-row"><button className="st-btn" disabled={!!busy} onClick={() => decide(r.id, "approved")}>{t("موافقة", "Approuver", "Approve")}</button>
      <button className="st-line" disabled={!!busy} onClick={() => decide(r.id, "rejected")}>{t("رفض", "Refuser", "Reject")}</button></div>
    </article>)}
  </section>;
}
