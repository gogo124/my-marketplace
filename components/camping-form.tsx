"use client";
import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, LocateFixed, X } from "lucide-react";
import { translate, options, type RequestItem } from "@/lib/camping-options";
import type { SiteLocale } from "@/lib/i18n";
import { compressImagesIfPossible } from "@/lib/client-image";
import { uploadImage } from "@/lib/image-upload";

export async function processImages(files: File[]) {
  if (
    files.length > 8 ||
    files.some(
      (f) =>
        !/^image\/(jpeg|png|webp|avif)$/i.test(f.type) || f.size > 12000000,
    )
  )
    throw new Error("Image");
  return Promise.all((await compressImagesIfPossible(files)).map(uploadImage));
}
export function CampingForm({
  kind,
  lang,
  slug,
  business,
}: {
  kind: RequestItem["kind"];
  lang: SiteLocale;
  slug?: string;
  business?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    location = useRef<HTMLInputElement>(null);
  const t = translate(lang),
    report = kind === "report",
    partner = kind === "partner",
    title = report
      ? t("Report an error", "Signaler une erreur", "أبلغ عن خطأ")
      : partner
        ? t("Become a partner", "Devenir partenaire", "انضم كشريك")
        : t("Claim this campsite", "Revendiquer ce camping", "أدير هذا المخيم");
  const [busy, set] = useState(false),
    [done, success] = useState(false),
    [msg, notice] = useState("");
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    set(true);
    notice("");
    try {
      const photos = await processImages(
        (f.getAll("photos") as File[]).filter((x) => x.size),
      );
      const r = await fetch("/api/camping/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(f),
          kind,
          slug,
          photos,
          features: f.getAll("features"),
          consent: f.has("consent"),
        }),
      });
      if (!r.ok) throw Error();
      success(true);
    } catch {
      notice(
        t(
          "Could not submit. Check the contact details and photos, then retry.",
          "Envoi impossible. Vérifiez les coordonnées et les photos, puis réessayez.",
          "تعذر الإرسال، تحقق من معلومات التواصل والصور وحاول مجددًا.",
        ),
      );
    } finally {
      set(false);
    }
  }
  function locate() {
    const error = () =>
      notice(
        t(
          "Enter a location instead.",
          "Saisissez le lieu.",
          "أدخل الموقع يدويا.",
        ),
      );
    if (!navigator.geolocation) return error();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (location.current)
          location.current.value =
            coords.latitude.toFixed(6) + ", " + coords.longitude.toFixed(6);
        notice("");
      },
      error,
      { timeout: 10000 },
    );
  }
  return (
    <>
      <button
        className={"cp-btn " + (partner ? "orange" : "light")}
        onClick={() => dialog.current?.showModal()}
      >
        {title}
        {partner && <ArrowRight size={17} />}
      </button>
      <dialog className="cp-dialog" ref={dialog} aria-label={title}>
        <div className="cp-between">
          <h2>{title}</h2>
          <button
            aria-label={t("Close", "Fermer", "إغلاق")}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {done ? (
          <p role="status">
            {t(
              "Thank you. Your submission is awaiting review.",
              "Merci. Votre demande attend une vérification.",
              "شكرا، طلبك في انتظار المراجعة.",
            )}
          </p>
        ) : (
          <form onSubmit={send}>
            {!report && (
              <>
                <div className="cp-fields">
                  <label>
                    {t("Full name", "Nom complet", "الاسم الكامل")}
                    <input
                      name="name"
                      required
                      autoComplete="name"
                      maxLength={120}
                    />
                  </label>
                  <label>
                    {t("Business name", "Établissement", "اسم المخيم")}
                    <input
                      required
                      name="business"
                      defaultValue={business}
                      maxLength={150}
                    />
                  </label>
                  <label>
                    {t("Business phone", "Tél. professionnel", "الهاتف المهني")}
                    <input
                      type="tel"
                      name="phone"
                      placeholder="+212"
                      required
                      maxLength={24}
                    />
                  </label>
                  <label>
                    WhatsApp
                    <input
                      type="tel"
                      name="whatsapp"
                      placeholder="+212"
                      maxLength={24}
                    />
                  </label>
                </div>
                <label>
                  {t("Email", "E-mail", "البريد الإلكتروني")}
                  <input type="email" name="email" required maxLength={160} />
                </label>
                <label>
                  {t(
                    "Campsite address or location",
                    "Adresse ou position du camping",
                    "عنوان المخيم أو موقعه",
                  )}
                  <input
                    name="location"
                    ref={location}
                    required
                    maxLength={260}
                  />
                </label>
                <button className="cp-btn light" type="button" onClick={locate}>
                  <LocateFixed size={16} />
                  {t("Use my position", "Ma position", "استعمل موقعي")}
                </button>
                <div className="cp-fields">
                  <label>
                    {t(
                      "Prices and units",
                      "Tarifs et unités",
                      "الأثمنة والوحدات",
                    )}{" "}
                    · MAD
                    <input name="prices" maxLength={280} />
                  </label>
                  <label>
                    {t("Capacity", "Capacité", "الطاقة الاستيعابية")}
                    <input name="capacity" maxLength={60} />
                  </label>
                </div>
                <div className="cp-row">
                  {Object.entries(options(lang)).map(([k, v]) => (
                    <label key={k} className="cp-check">
                      <input name="features" type="checkbox" value={k} />
                      {v}
                    </label>
                  ))}
                </div>
              </>
            )}
            <label>
              {report
                ? t(
                    "What should we correct? Include a public source.",
                    "Correction et source publique",
                    "ما المعلومة الخاطئة؟ أرفق مصدرًا علنيًا.",
                  )
                : t(
                    "Description and proof of management (public business link)",
                    "Description et preuve de gestion (lien public)",
                    "الوصف وإثبات الإدارة برابط مهني علني",
                  )}
              <textarea name="description" required maxLength={3000} />
            </label>
            <label>
              {t("Photos", "Photos", "الصور")} · 8 max · 12 MB
              <input
                name="photos"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif"
              />
            </label>
            <label className="cp-check">
              <input type="checkbox" required name="consent" />
              {t(
                "I authorize review of this information and publication of my authorized photos.",
                "J’autorise la vérification de ces données et la diffusion des photos dont je détiens les droits.",
                "أوافق على مراجعة المعلومات ونشر الصور التي أملك حقوقها.",
              )}
            </label>
            {msg && <p role="alert">{msg}</p>}
            <button disabled={busy} className="cp-btn">
              {busy
                ? "…"
                : t(
                    "Submit for review",
                    "Soumettre pour examen",
                    "إرسال للمراجعة",
                  )}
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
