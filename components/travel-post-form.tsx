"use client";

import Image from "next/image";
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getApiError, parseApiResponse } from "@/lib/api";
import { uploadImage } from "@/lib/image-upload";
import { ACCEPTED_IMAGE_INPUT, validateImageFiles } from "@/lib/image-upload-shared";
import { resolveLocale, siteCopy, translateApiError, withLocale } from "@/lib/i18n";

export function TravelPostForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = resolveLocale(searchParams.get("lang") || undefined);
  const copy = siteCopy[locale];
  const formRef = useRef<HTMLFormElement | null>(null);
  const profileInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [step, go] = useState(0);
  const [summary, preview] = useState<string[]>([]);
  const t = (en: string, fr: string, ar: string) => (locale === "ar" ? ar : locale === "fr" ? fr : en);
  const steps = [
    t("Route", "Trajet", "المسار"),
    t("Dates", "Dates", "التواريخ"),
    t("Seats", "Places", "المقاعد"),
    t("Budget & transport", "Budget et transport", "الميزانية والتنقل"),
    t("Your details", "Vos coordonnées", "معلوماتك"),
    t("Review", "Vérifier", "المراجعة"),
  ];
  function next() {
    const form = formRef.current!;
    for (const el of form.querySelectorAll<HTMLInputElement>(
      "fieldset:not([hidden]) input,fieldset:not([hidden]) select,fieldset:not([hidden]) textarea",
    ))
      if (!el.reportValidity()) return;
    const f = new FormData(form);
    if (step === 4)
      preview(
        [
          "city",
          "destination",
          "date",
          "duration",
          "seats",
          "budget",
          "transport",
          "tripType",
          "description",
          "phoneNumber",
        ].map((k) => String(f.get(k) || "")),
      );
    go(step + 1);
  }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedCoverFile, setSelectedCoverFile] = useState<File | null>(null);
  const previews = useMemo(
    () => [
      ...(selectedFile ? [{ url: URL.createObjectURL(selectedFile), kind: "profile" as const }] : []),
      ...(selectedCoverFile ? [{ url: URL.createObjectURL(selectedCoverFile), kind: "cover" as const }] : []),
    ],
    [selectedCoverFile, selectedFile],
  );

  useEffect(() => {
    return () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [previews]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] || null;

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validationError = validateImageFiles({
      files: [file],
      maxFiles: 1,
      label: "profile image",
    });

    if (validationError) {
      setError(validationError);
      event.target.value = "";
      return;
    }

    setError("");
    setSelectedFile(file);
  }

  function handleCoverFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] || null;

    if (!file) {
      setSelectedCoverFile(null);
      return;
    }

    const validationError = validateImageFiles({
      files: [file],
      maxFiles: 1,
      label: "trip image",
    });

    if (validationError) {
      setError(validationError);
      event.target.value = "";
      return;
    }

    setError("");
    setSelectedCoverFile(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 5) {
      next();
      return;
    }
    setLoading(true);
    setError("");

    try {
      const formData = new FormData(formRef.current || event.currentTarget);
      if (selectedFile) {
        formData.set("profileImage", await uploadImage(selectedFile));
      }
      if (selectedCoverFile) {
        formData.set("coverImage", await uploadImage(selectedCoverFile));
      }

      const response = await fetch("/api/travel-posts", {
        method: "POST",
        body: formData,
      });

      const data = await parseApiResponse(response);

      if (!response.ok) {
        throw new Error(translateApiError(getApiError(data, "Could not publish travel post."), locale));
      }

      go(0);
      formRef.current?.reset();
      if (profileInputRef.current) {
        profileInputRef.current.value = "";
      }
      if (coverInputRef.current) {
        coverInputRef.current.value = "";
      }
      setSelectedFile(null);
      setSelectedCoverFile(null);
      router.push(withLocale("/travel-partners", locale));
      router.refresh();
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? translateApiError(submissionError.message, locale)
          : translateApiError("Unexpected error.", locale),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="relative space-y-5 overflow-hidden rounded-[2.25rem] border border-white/80 bg-white/90 p-6 shadow-card backdrop-blur"
    >
      <div className="absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_top,rgba(40,75,63,0.12),transparent_72%)]" />
      <div className="relative">
        <span className="inline-flex rounded-full bg-forest px-3 py-1 text-xs font-bold uppercase tracking-[0.25em] text-white">
          Moroccan Trip
        </span>
        <h2 className="mt-4 text-2xl font-black leading-tight text-ink">
          {t("Post a trip", "Publier un trajet", "انشر رحلتك")}
        </h2>
        <p className="mt-2 text-sm leading-7 text-ink/60">{copy.publishBody}</p>
      </div>
      <progress value={step + 1} max={6} className="w-full accent-emerald-900" />
      <h3 className="font-bold">
        {step + 1} / 6 · {steps[step]}
      </h3>
      <fieldset hidden={step !== 0}>
        <label className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-ink/45">
            {copy.destination}
          </span>
          <input
            name="destination"
            minLength={2}
            maxLength={100}
            required
            placeholder={locale === "ar" ? "مثال: مرزوكة، تغازوت، إفران" : "Ex: Merzouga, Taghazout, Ifrane"}
            className="w-full rounded-[1.4rem] border border-ink/10 bg-sand/70 px-4 py-3 outline-none ring-clay/30 focus:ring"
          />
        </label>
        <label className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-ink/45">
            {t("Departure city", "Ville de départ", "مدينة الانطلاق")}
          </span>
          <input
            name="city"
            minLength={2}
            maxLength={100}
            required
            placeholder={
              locale === "ar" ? "مثال: الدار البيضاء، مراكش، أكادير" : "Ex: Casablanca, Marrakech, Agadir"
            }
            className="w-full rounded-[1.4rem] border border-ink/10 bg-sand/70 px-4 py-3 outline-none ring-clay/30 focus:ring"
          />
        </label>
      </fieldset>
      <fieldset hidden={step !== 1}>
        <label className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-ink/45">{copy.travelDate}</span>
          <input
            name="date"
            min={new Date().toISOString().slice(0, 10)}
            type="date"
            required
            className="w-full rounded-[1.4rem] border border-ink/10 bg-sand/70 px-4 py-3 outline-none ring-clay/30 focus:ring"
          />
        </label>
        <label>
          {t("Days", "Jours", "عدد الأيام")}
          <input name="duration" type="number" min="1" max="365" defaultValue="1" required />
        </label>
      </fieldset>
      <fieldset hidden={step !== 2}>
        <label>
          {t("Open seats, excluding you", "Places libres, hors organisateur", "المقاعد المتاحة دون المنظم")}
          <input type="number" name="seats" min="1" max="100" defaultValue="1" required />
        </label>
      </fieldset>
      <fieldset hidden={step !== 3}>
        <label>
          {t("Budget per person", "Budget par personne", "ميزانية الفرد")} · MAD
          <input type="number" name="budget" min="0" max="1000000" />
        </label>
        <label>
          {t("Transport", "Transport", "وسيلة التنقل")}
          <input name="transport" maxLength={60} />
        </label>
        <label>
          {t("Trip type", "Type de séjour", "نوع الرحلة")}
          <input name="tripType" maxLength={60} />
        </label>
      </fieldset>
      <fieldset hidden={step !== 4}>
        <label className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-ink/45">
            {t("Gender", "Genre", "الجنس")}
          </span>
          <select
            name="gender"
            required
            className="w-full rounded-[1.4rem] border border-ink/10 bg-sand/70 px-4 py-3 outline-none ring-clay/30 focus:ring"
          >
            <option value="">{t("Select gender", "Choisir le genre", "اختر الجنس")}</option>
            <option value="male">{t("Male", "Homme", "ذكر")}</option>
            <option value="female">{t("Female", "Femme", "أنثى")}</option>
          </select>
        </label>
        <label className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-ink/45">
            {t("Destination photo", "Photo de la destination", "صورة الوجهة")}
          </span>
          <input
            ref={coverInputRef}
            name="coverImage"
            type="file"
            accept={ACCEPTED_IMAGE_INPUT}
            onChange={handleCoverFileChange}
            className="w-full rounded-[1.4rem] border border-ink/10 bg-sand/70 px-4 py-3 text-sm outline-none ring-clay/30 focus:ring"
          />
        </label>
        <label className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-ink/45">
            {locale === "ar" ? "الصورة الشخصية" : "Profile photo"}
          </span>
          <input
            ref={profileInputRef}
            name="profileImage"
            type="file"
            accept={ACCEPTED_IMAGE_INPUT}
            onChange={handleFileChange}
            className="w-full rounded-[1.4rem] border border-ink/10 bg-sand/70 px-4 py-3 text-sm outline-none ring-clay/30 focus:ring"
          />
          {previews.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {previews.map((preview) => (
                <div
                  key={preview.url}
                  className={`relative overflow-hidden border border-ink/10 bg-sand ${preview.kind === "profile" ? "h-20 w-20 rounded-full" : "h-20 w-28 rounded-[1rem]"}`}
                >
                  <Image src={preview.url} alt="Preview" fill sizes="112px" className="object-cover" />
                </div>
              ))}
            </div>
          ) : null}
        </label>
        <label className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-ink/45">
            {copy.phoneNumber}
          </span>
          <input
            name="phoneNumber"
            type="tel"
            required
            placeholder={copy.phonePlaceholder}
            className="w-full rounded-[1.4rem] border border-ink/10 bg-sand/70 px-4 py-3 outline-none ring-clay/30 focus:ring"
          />
        </label>
        <label className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-ink/45">
            {copy.description}
          </span>
          <textarea
            name="description"
            minLength={20}
            maxLength={800}
            required
            rows={6}
            placeholder={
              locale === "ar"
                ? "منين غادي تطلق، شنو الخطة، وشنو النوع ديال الرفيق اللي كتبحث عليه."
                : t(
                    "Route, pace and plans (20 characters minimum)",
                    "Précisez le trajet et le programme (20 caractères minimum)",
                    "",
                  )
            }
            className="w-full rounded-[1.6rem] border border-ink/10 bg-sand/70 px-4 py-3 outline-none ring-clay/30 focus:ring"
          />
        </label>
        <small>
          {t(
            "Your number is shown to accepted members.",
            "Numéro visible par les membres acceptés.",
            "يظهر رقمك للمقبولين فقط.",
          )}
        </small>
      </fieldset>
      {step === 5 && (
        <div className="space-y-2">
          <strong>
            {summary[0]} → {summary[1]}
          </strong>
          <p>
            {summary[2]} · {summary[3]} {t("days", "jours", "أيام")}
          </p>
          <p>
            {steps[2]} · {summary[4]}
          </p>
          <p>
            {summary[5] && summary[5] + " MAD"} · {summary[6]} · {summary[7]}
          </p>
          <p className="break-words">{summary[8]}</p>
          <p dir="ltr">{summary[9]}</p>
        </div>
      )}
      {step > 0 && (
        <button type="button" disabled={loading} onClick={() => go(step - 1)}>
          {t("Back", "Retour", "رجوع")}
        </button>
      )}
      {error ? <p className="text-sm font-medium text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-full bg-clay px-5 py-3 font-semibold text-white shadow-card disabled:opacity-60"
      >
        {step < 5 ? t("Continue", "Continuer", "متابعة") : loading ? copy.publishing : copy.publish}
      </button>
    </form>
  );
}
