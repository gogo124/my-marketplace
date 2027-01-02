"use client";
import Image from "next/image";
import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  type FormEvent,
} from "react";
import {
  options,
  translate,
  regions,
  regionName,
  units,
  norm,
  lookup,
  duplicate,
  type Camp,
  type RequestItem,
  type AdminState,
  type Rate,
  type Photo,
} from "@/lib/camping-options";
import { getDirection, withLocale, type SiteLocale } from "@/lib/i18n";
import { processImages } from "./camping-form";
import Papa from "papaparse";
const api = "/api/admin/places";
type Action = Record<string, unknown>;
type Props = { lang: SiteLocale };

function download(places: Camp[], csv: boolean) {
  const fields = [...new Set(places.flatMap((p) => Object.keys(p)))];
  const content = csv
    ? Papa.unparse(
        places.map((c) =>
          Object.fromEntries(
            fields.map((k) => {
              const v = c[k as keyof Camp];
              return [k, typeof v === "object" ? JSON.stringify(v) : (v ?? "")];
            }),
          ),
        ),
        { escapeFormulae: true },
      )
    : JSON.stringify(places, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: csv ? "text/csv;charset=utf-8" : "application/json",
    }),
  );
  a.download = "camping." + (csv ? "csv" : "json");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function read(file: File) {
  const raw = await file.text();
  if (file.name.endsWith(".json")) return JSON.parse(raw);
  const parsed = Papa.parse<Record<string, string>>(raw, {
    header: true,
    skipEmptyLines: "greedy",
  });
  if (parsed.errors.length) throw Error(parsed.errors[0].message);
  return parsed.data.map((row) => {
    for (const k in row) row[k] = row[k].replace(/^'(?=[+\-=@\t\r])/, "");
    return {
      ...row,
      ...Object.fromEntries(
        ["features", "photos", "rates", "aliases"].map((k) => [
          k,
          JSON.parse(row[k] || "[]"),
        ]),
      ),
    };
  });
}

function Editor({
  lang,
  c,
  close,
  post,
}: {
  c: Partial<Camp>;
  close: () => void;
  post: (v: Action) => Promise<boolean>;
} & Props) {
  const t = translate(lang),
    [photos, setPhotos] = useState<Photo[]>(c.photos || []),
    [prices, setRates] = useState<Rate[]>(c.rates || []),
    [busy, set] = useState(false),
    [error, err] = useState("");
  const [verified, verify] = useState(!!c.phoneVerified),
    [cross, check] = useState(!!c.verified),
    [wa, confirm] = useState(!!c.whatsapp);
  const fields = {
    name: t("Site name", "Nom", "اسم المخيم"),
    city: t("Locality", "Localité", "المدينة"),
    cityAr: "المدينة بالعربية",
    nearby: t("Destinations", "Destinations", "وجهات قريبة"),
    address: t("Address", "Adresse", "العنوان"),
    source: t("Public source URL", "Source publique", "رابط المصدر"),
    phone: t("Business phone", "Téléphone professionnel", "الهاتف المهني"),
    whatsapp: "WhatsApp",
    phoneSource: t(
      "Contact evidence URL",
      "Justificatif du contact",
      "رابط إثبات الرقم",
    ),
    email: "Email",
    website: "Site web",
    instagram: "Instagram",
    facebook: "Facebook",
    hours: t("Hours", "Horaires", "ساعات العمل"),
    accessibility: t("Accessibility", "Accessibilité", "الولوج"),
    petPolicy: t("Pet policy", "Animaux", "الحيوانات"),
  };
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    set(true);
    err("");
    try {
      const form = new FormData(e.currentTarget),
        files = (form.getAll("files") as File[]).filter((f) => f.size);
      const data = Object.fromEntries(form);
      if ((data.whatsapp && !wa) || (data.phone && !verified && data.whatsapp))
        throw Error("WhatsApp");
      if (
        files.length &&
        (!(data.credit && data.rights && data.photoSource) ||
          files.length + photos.length > 14)
      )
        throw Error("©");
      const urls = files.length ? await processImages(files) : [];
      const gallery = [
        ...photos,
        ...urls.map((url) => ({
          url,
          author: data.credit,
          license: data.rights,
          source: data.photoSource,
        })),
      ];
      if (
        await post({
          ...c,
          ...data,
          action: "save",
          slug: c.slug,
          features: form.getAll("features"),
          phoneVerified: verified,
          verified: cross,
          photos: gallery,
          rates: prices,
        })
      )
        close();
    } catch (e) {
      err((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <form className="cp-panel cp-editor" onSubmit={save}>
      <div className="cp-between">
        <h2>{c.name || t("New campsite", "Nouveau camping", "مخيم جديد")}</h2>
        <button type="button" onClick={close}>
          ✕
        </button>
      </div>
      <div className="cp-fields">
        <label>
          {t("Status", "Statut", "الحالة")}
          <select name="status" defaultValue={c.status || "draft"}>
            <option value="draft">
              {t("Unpublished", "Brouillon", "مسودة")}
            </option>
            <option value="published">
              {t("Published", "Publié", "منشور")}
            </option>
            <option value="archived">
              {t("Archived", "Archivé", "مؤرشف")}
            </option>
          </select>
        </label>
        <label>
          {t("Region", "Région", "الجهة")}
          <select name="region" defaultValue={c.region || ""} required>
            <option value="">—</option>
            {regions.map((x, i) => (
              <option value={i + 1} key={x[0]}>
                {regionName(i + 1, lang)}
              </option>
            ))}
          </select>
        </label>
        {(["lat", "lng"] as const).map((k) => (
          <label key={k}>
            {k === "lat" ? "Latitude" : "Longitude"}
            <input
              type="number"
              step="any"
              name={k}
              required
              defaultValue={c[k]}
              onChange={() => check(false)}
            />
          </label>
        ))}
        {Object.entries(fields).map(([k, title]) => (
          <label key={k}>
            {title}
            <input
              name={k}
              defaultValue={String(c[k as keyof Camp] || "")}
              type={
                [
                  "source",
                  "phoneSource",
                  "facebook",
                  "website",
                  "instagram",
                ].includes(k)
                  ? "url"
                  : k === "email"
                    ? "email"
                    : "text"
              }
              required={
                ["name", "city", "source"].includes(k) ||
                (k === "phoneSource" && verified)
              }
              onChange={() => {
                if (k === "phone" || k === "phoneSource") {
                  verify(false);
                  confirm(false);
                }
                if (k === "whatsapp") confirm(false);
                if (["city", "name", "source"].includes(k)) check(false);
              }}
            />
          </label>
        ))}
      </div>
      <div className="cp-row">
        {(
          [
            [
              cross,
              check,
              t(
                "Identity and location checked",
                "Identité et lieu vérifiés",
                "تم التحقق من الهوية والموقع",
              ),
            ],
            [
              verified,
              verify,
              t(
                "Public business number confirmed",
                "Numéro professionnel confirmé",
                "رقم مهني مؤكد",
              ),
            ],
            [
              wa,
              confirm,
              t("WhatsApp confirmed", "WhatsApp confirmé", "واتساب مؤكد"),
            ],
          ] as const
        ).map(([v, fn, title]) => (
          <label className="cp-check" key={title}>
            <input
              type="checkbox"
              checked={v}
              onChange={(e) => fn(e.target.checked)}
            />
            {title}
          </label>
        ))}
      </div>
      {(["description", "descriptionFr", "descriptionAr"] as const).map(
        (k, i) => (
          <label key={k}>
            {["Description · EN", "Description · FR", "الوصف بالعربية"][i]}
            <textarea name={k} defaultValue={c[k]} />
          </label>
        ),
      )}
      <div className="cp-row">
        {Object.entries(options(lang)).map(([k, title]) => (
          <label className="cp-check" key={k}>
            <input
              type="checkbox"
              name="features"
              value={k}
              defaultChecked={c.features?.some((x) => x === k)}
            />
            {title}
          </label>
        ))}
      </div>
      <h3>
        {t("Confirmed prices", "Tarifs confirmés", "الأثمنة المؤكدة")} · MAD
      </h3>
      {prices.map((r, i) => {
        function update(obj: Partial<Rate>) {
          setRates(prices.map((p, j) => (i === j ? { ...p, ...obj } : p)));
        }
        return (
          <div className="cp-fields" key={i}>
            <input
              required
              aria-label="MAD"
              min="0"
              step=".01"
              type="number"
              value={r.amount}
              onChange={(e) => update({ amount: +e.target.value })}
            />
            <select
              aria-label="Unit"
              value={r.unit}
              onChange={(e) => update({ unit: e.target.value as Rate["unit"] })}
            >
              {Object.entries(units(lang)).map(([k, title]) => (
                <option value={k} key={k}>
                  {title}
                </option>
              ))}
            </select>
            <input
              type="url"
              required
              placeholder="Source URL"
              value={r.source}
              onChange={(e) => update({ source: e.target.value })}
            />
            <input
              placeholder={t("Note", "Note", "ملاحظة")}
              value={r.note || ""}
              onChange={(e) => update({ note: e.target.value })}
            />
            <button
              type="button"
              onClick={() => setRates(prices.filter((_, j) => j !== i))}
            >
              − MAD
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="cp-chip"
        onClick={() =>
          setRates([...prices, { amount: 0, unit: "night", source: "" }])
        }
      >
        + MAD
      </button>
      <h3>{t("Licensed photos", "Photos autorisées", "صور مرخّصة")}</h3>
      <div className="cp-row">
        {photos.map((p) => (
          <div key={p.url}>
            <Image
              width={110}
              height={82}
              unoptimized={p.url.startsWith("/")}
              alt={p.author}
              src={p.url}
            />
            <button
              type="button"
              onClick={() => setPhotos(photos.filter((x) => x !== p))}
            >
              {t("Remove", "Retirer", "إزالة")}
            </button>
          </div>
        ))}
      </div>
      <div className="cp-fields">
        <label>
          {t("Add photos", "Ajouter des photos", "إضافة صور")}
          <input
            name="files"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
          />
        </label>
        <label>
          ©<input name="credit" />
        </label>
        <label>
          {t("License", "Licence", "الترخيص")}
          <input name="rights" />
        </label>
        <label>
          {t("Source URL", "URL de la source", "رابط المصدر")}
          <input type="url" name="photoSource" />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="cp-row">
        <button className="cp-btn" disabled={busy}>
          {busy ? "…" : t("Save changes", "Enregistrer", "حفظ")}
        </button>
        <button type="button" className="cp-chip" onClick={close}>
          {t("Cancel", "Annuler", "إلغاء")}
        </button>
      </div>
    </form>
  );
}

export function CampingManager({ lang }: Props) {
  const t = translate(lang),
    [data, set] = useState<AdminState>(),
    [q, search] = useState(""),
    [mode, filter] = useState(""),
    [region, area] = useState(""),
    [edit, open] = useState<Partial<Camp>>(),
    [msg, notice] = useState(""),
    [busy, wait] = useState(false),
    [tab, view] = useState(0),
    [limit, more] = useState(24);
  const places = useMemo(() => data?.places || [], [data]),
    requests = data?.requests || [];
  const dupes = useMemo(
    () =>
      new Set(
        places
          .filter((c) => places.some((o) => o !== c && duplicate(c, o)))
          .map((p) => p.slug),
      ),
    [places],
  );
  const stats: [string, string, (c: Camp) => boolean][] = [
    ["", t("Total", "Total", "المجموع"), () => true],
    ["photos", t("With photos", "Illustrés", "بصور"), (c) => !!c.photos.length],
    [
      "noPhotos",
      t("Missing photos", "Sans photos", "دون صور"),
      (c) => !c.photos.length,
    ],
    ["phones", t("With number", "Avec numéro", "برقم"), (c) => !!c.phone],
    ["noPhone", t("Missing number", "Sans numéro", "دون رقم"), (c) => !c.phone],
    ["verified", t("Verified", "Vérifiés", "موثّق"), (c) => c.verified],
    [
      "unchecked",
      t("Unverified", "À vérifier", "غير موثّق"),
      (c) => !c.verified,
    ],
    [
      "rates",
      t("Missing prices", "Sans tarif", "دون ثمن"),
      (c) => !c.rates.length,
    ],
    [
      "duplicate",
      t("Duplicates", "Doublons", "مكرر"),
      (c) => dupes.has(c.slug),
    ],
    [
      "archived",
      t("Archived", "Archivés", "مؤرشف"),
      (c) => c.status === "archived",
    ],
    [
      "draft",
      t("Unpublished", "Brouillons", "مسودة"),
      (c) => c.status === "draft",
    ],
    [
      "published",
      t("Published", "Publiés", "منشور"),
      (c) => c.status === "published",
    ],
  ];
  const pending = requests.filter(
    (r) => r.kind !== "report" && r.status === "pending",
  ).length;
  const visible = places.filter(
    (c) =>
      (!region || +region === c.region) &&
      stats.find((a) => a[0] === mode)?.[2](c) &&
      norm(lookup(c) + " " + (c.phone || "")).includes(norm(q)),
  );
  const load = useCallback(
    async (payload?: Action) => {
      const t = translate(lang);
      notice("");
      wait(true);
      try {
        const r = await fetch(
          api,
          payload
            ? {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              }
            : { cache: "no-store" },
        );
        if (!r.ok)
          throw Error(
            (await r.json().catch(() => ({}))).error || String(r.status),
          );
        set(await r.json());
        if (payload) notice(t("Saved", "Enregistré", "تم الحفظ"));
        return true;
      } catch (e) {
        notice(
          t(
            "Check entry or connection",
            "Vérifiez la saisie ou la connexion",
            "تحقق من البيانات أو الاتصال",
          ) +
            " · " +
            (e as Error).message,
        );
        return false;
      } finally {
        wait(false);
      }
    },
    [lang],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const tabs = [
    t("Campsites", "Campings", "المخيمات"),
    t(
      "Applications & reports",
      "Demandes et signalements",
      "الطلبات والبلاغات",
    ) +
      " (" +
      pending +
      ")",
    t("Import & sync", "Import et synchro", "الاستيراد والمزامنة"),
  ];
  function editSite(c: Partial<Camp>) {
    open(c);
    window.scrollTo(0, 0);
  }
  return (
    <section className="cp cp-admin" dir={getDirection(lang)}>
      <h1>{t("Camping places", "Campings", "أماكن التخييم")}</h1>
      {msg && (
        <div className="cp-notice" role="status">
          {msg}
        </div>
      )}
      {busy && <progress />}
      {edit ? (
        <Editor
          {...{ lang, c: edit, close: () => open(undefined), post: load }}
        />
      ) : (
        <>
          <div className="cp-row">
            {tabs.map((v, i) => (
              <button
                className="cp-chip"
                aria-pressed={i === tab}
                key={v}
                onClick={() => view(i)}
              >
                {v}
              </button>
            ))}
          </div>
          {data && tab === 0 && (
            <>
              <div className="cp-stats">
                {stats.map(([key, title, test]) => (
                  <button
                    key={key}
                    aria-pressed={key === mode}
                    onClick={() => {
                      filter(key);
                      more(24);
                    }}
                  >
                    <strong>{places.filter(test).length}</strong>
                    {title}
                  </button>
                ))}
                <button onClick={() => view(1)}>
                  <strong>{pending}</strong>
                  {t(
                    "Pending partners",
                    "Partenaires en attente",
                    "طلبات شراكة معلقة",
                  )}
                </button>
              </div>
              <div className="cp-fields">
                <input
                  type="search"
                  placeholder={t("Search campsites", "Rechercher", "بحث")}
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="Region"
                  value={region}
                  onChange={(e) => area(e.target.value)}
                >
                  <option value="">
                    {t("All regions", "Toutes les régions", "كل الجهات")}
                  </option>
                  {regions.map((r, i) => (
                    <option value={i + 1} key={i}>
                      {regionName(i + 1, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="cp-row">
                <button className="cp-btn" onClick={() => editSite({})}>
                  + {t("Add campsite", "Ajouter", "إضافة مخيم")}
                </button>
                {visible.length} ·{" "}
                {["CSV", "JSON"].map((format) => (
                  <button
                    className="cp-chip"
                    key={format}
                    onClick={() => download(visible, format === "CSV")}
                  >
                    ↓ {format}
                  </button>
                ))}
              </div>
              {visible.slice(0, limit).map((c) => (
                <div className="cp-panel" key={c.slug}>
                  <div>
                    <h3 dir="auto">{c.name}</h3>
                    <p>
                      {c.city} · {c.status} {c.verified ? "✓" : ""} ·{" "}
                      {c.updatedAt.slice(0, 10)} ·{" "}
                      {c.phoneVerified ? c.phone : "—"} · {c.photos.length} 📷
                    </p>
                  </div>
                  <div className="cp-row">
                    <button className="cp-btn" onClick={() => editSite(c)}>
                      {t("Edit", "Modifier", "تعديل")}
                    </button>
                    {c.status === "published" && (
                      <a
                        className="cp-chip"
                        href={withLocale("/camping/" + c.slug, lang)}
                      >
                        {t("View", "Voir", "عرض")} ↗
                      </a>
                    )}
                    <button
                      disabled={busy}
                      className="cp-chip"
                      onClick={() =>
                        load({
                          action:
                            c.status === "archived" ? "restore" : "archive",
                          slug: c.slug,
                        })
                      }
                    >
                      {c.status === "archived"
                        ? t("Restore draft", "Restaurer", "استعادة")
                        : t("Archive", "Archiver", "أرشفة")}
                    </button>
                  </div>
                </div>
              ))}
              {visible.length > limit && (
                <button className="cp-btn" onClick={() => more(limit + 24)}>
                  {t("More", "Suite", "المزيد")}
                </button>
              )}
            </>
          )}
          {data && tab === 1 && (
            <>
              <p>
                {t(
                  "Approval records a review only. No account, booking or billing is activated.",
                  "L’approbation enregistre la décision sans activer de compte, réservation ou paiement.",
                  "تسجل الموافقة قرار المراجعة فقط دون تفعيل حساب أو حجز أو أداء.",
                )}
              </p>
              {!requests.length && (
                <p>{t("No requests", "Aucune demande", "لا توجد طلبات")}</p>
              )}
              {requests.map((r) => (
                <RequestReview
                  key={r.id}
                  {...{ r, lang, places, busy, load }}
                />
              ))}
            </>
          )}
          {data && tab === 2 && (
            <>
              <div className="cp-panel">
                <h2>
                  {t(
                    "Import drafts",
                    "Importer des brouillons",
                    "استيراد مسودات",
                  )}
                </h2>
                <p>
                  {t(
                    "Use the exported format. Existing records are preserved. Required fields",
                    "Utilisez le format exporté. Les fiches existantes sont conservées. Champs requis",
                    "استعمل صيغة التصدير. تبقى السجلات الحالية محفوظة. الحقول المطلوبة",
                  )}{" "}
                  · name, city, region (1–12), lat, lng, source
                </p>
                <form
                  className="cp-row"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      const file = new FormData(e.currentTarget).get(
                        "file",
                      ) as File;
                      if (file.size > 3500000) throw Error("3.5 MB");
                      const rows = await read(file);
                      if (!Array.isArray(rows)) throw Error("JSON");
                      await load({ action: "import", rows });
                    } catch (e) {
                      notice("CSV / JSON · " + (e as Error).message);
                    }
                  }}
                >
                  <input required type="file" name="file" accept=".json,.csv" />
                  <button disabled={busy} className="cp-btn">
                    ↑ CSV / JSON
                  </button>
                </form>
              </div>
              <button
                className="cp-btn"
                disabled={busy}
                onClick={() => load({ action: "sync" })}
              >
                {t(
                  "Sync reviewed OSM snapshot",
                  "Synchroniser l’extrait OSM révisé",
                  "مزامنة نسخة OSM المراجعة",
                )}
              </button>
              {data.logs.map((log) => (
                <div key={log.time} className="cp-panel">
                  <strong>
                    {log.action} · {log.time.slice(0, 16)}
                  </strong>
                  <span>
                    {t(
                      "New / updated / skipped / errors",
                      "Ajouts / mises à jour / ignorés / erreurs",
                      "جديد / محدث / متجاوز / أخطاء",
                    )}{" "}
                    ·{" "}
                    {[
                      log.added,
                      log.updated,
                      log.skipped,
                      log.errors.length,
                    ].join(" / ")}
                  </span>
                  {log.errors.map((e, i) => (
                    <p key={i}>{e}</p>
                  ))}
                </div>
              ))}
            </>
          )}
        </>
      )}
    </section>
  );
}
function RequestReview({
  r,
  lang,
  places,
  busy,
  load,
}: {
  r: RequestItem;
  places: Camp[];
  busy: boolean;
  load: (v: Action) => Promise<boolean>;
} & Props) {
  const t = translate(lang),
    [slug, pick] = useState(r.slug || "");
  return (
    <div className="cp-panel">
      <strong>
        {r.kind} · {r.status} · {r.createdAt.slice(0, 10)}
      </strong>
      <h3>{r.business || r.slug}</h3>
      <div>
        {[
          r.slug,
          r.name,
          r.location,
          r.phone,
          r.whatsapp,
          r.email,
          r.prices,
          r.capacity,
          ...r.features.map((f) => options(lang)[f]),
        ]
          .filter(Boolean)
          .join(" · ")}
      </div>
      <p dir="auto">{r.description}</p>
      <div className="cp-row">
        {r.photos.map((url, i) => (
          <a key={url} target="_blank" rel="noreferrer" href={url}>
            <Image
              width={130}
              height={97}
              src={url}
              alt={r.business + " " + (i + 1)}
            />
          </a>
        ))}
      </div>
      {r.status === "pending" && (
        <>
          {r.kind === "partner" && (
            <select
              value={slug}
              onChange={(e) => pick(e.target.value)}
              aria-label="Campsite"
            >
              <option value="">
                {t("No linked campsite", "Aucun camping lié", "دون مخيم مرتبط")}
              </option>
              {places.map((p) => (
                <option value={p.slug} key={p.slug}>
                  {p.name} · {p.city}
                </option>
              ))}
            </select>
          )}
          <div className="cp-row">
            {["approved", "rejected"].map((status) => (
              <button
                key={status}
                className="cp-btn"
                disabled={busy}
                onClick={() =>
                  load({ action: "review", id: r.id, status, slug })
                }
              >
                {status === "approved"
                  ? t("Approve", "Approuver", "قبول")
                  : t("Reject", "Refuser", "رفض")}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
