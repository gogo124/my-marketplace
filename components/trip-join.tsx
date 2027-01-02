"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { translate } from "@/lib/camping-options";
export type TripInfo = {
  owner: boolean;
  seats?: number;
  left: number;
  state: string;
  requests: { id: string; name: string }[];
  budget?: number;
  duration?: number;
  kind?: string;
  transport?: string;
};
export function Join({
  trip: a,
  id,
  lang,
  date,
  signed,
}: {
  trip: TripInfo;
  id: string;
  lang: "en" | "ar" | "fr";
  date: string;
  signed: boolean;
}) {
  const t = translate(lang),
    router = useRouter();
  const [busy, set] = useState(false),
    [error, msg] = useState("");
  async function act(action: string, person?: string, seats?: number) {
    if (!signed) {
      router.push(
        "/login?lang=" + lang + "&callbackUrl=" + encodeURIComponent(location.pathname + location.search),
      );
      return;
    }
    set(true);
    msg("");
    try {
      const r = await fetch("/api/travel-posts/" + id + "/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, person, seats }),
      });
      if (!r.ok) throw Error();
    } catch {
      msg(
        t(
          "Could not update. Check remaining seats.",
          "Vérifiez les places disponibles.",
          "تعذر التحديث، تحقق من المقاعد.",
        ),
      );
    } finally {
      router.refresh();
      set(false);
    }
  }
  const closed = new Date(date).getTime() < Date.parse(new Date().toISOString().slice(0, 10));
  return (
    <div className="joinbox">
      <div className="trip-meta">
        {[
          a.kind,
          a.transport,
          a.duration && a.duration + " " + t("days", "jours", "أيام"),
          a.budget ? a.budget + " MAD" : null,
        ]
          .filter(Boolean)
          .map((v, i) => (
            <span key={i}>{v}</span>
          ))}
      </div>
      {a.seats && (
        <p>
          {t("Seats left", "Places restantes", "المقاعد المتبقية")}{" "}
          <b>
            {a.left} / {a.seats}
          </b>
        </p>
      )}
      {closed ? (
        <span>{t("Trip ended", "Trajet passé", "تاريخ الانطلاق فات")}</span>
      ) : a.owner ? (
        <div>
          <details>
            <summary>{t("Manage seats", "Gérer les places", "تدبير المقاعد")}</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act("capacity", undefined, Number(new FormData(e.currentTarget).get("seats")));
              }}
            >
              <input
                aria-label={t("Places", "Places", "المقاعد")}
                type="number"
                min={1}
                max={100}
                name="seats"
                defaultValue={a.seats || 1}
                required
              />
              <button disabled={busy}>{t("Save", "Enregistrer", "حفظ")}</button>
            </form>
          </details>
          {a.requests.map((r) => (
            <div className="trip-row" key={r.id}>
              <strong>{r.name}</strong>
              <button disabled={busy || !a.left} onClick={() => act("accept", r.id)}>
                {t("Accept", "Accepter", "قبول")}
              </button>
              <button disabled={busy} onClick={() => act("reject", r.id)}>
                {t("Decline", "Refuser", "رفض")}
              </button>
            </div>
          ))}
        </div>
      ) : a.state === "declined" ? (
        t("Declined", "Refusé", "مرفوض")
      ) : a.state ? (
        <div className="trip-row">
          {a.state === "accepted"
            ? t("Accepted", "Accepté", "مقبول")
            : t("Awaiting approval", "En attente", "في انتظار القبول")}
          <button disabled={busy} onClick={() => act("leave")}>
            {t("Withdraw", "Se retirer", "انسحاب")}
          </button>
        </div>
      ) : a.seats ? (
        <button disabled={!a.left || busy} onClick={() => act("join")}>
          {a.left ? t("Join trip", "Rejoindre le voyage", "طلب الانضمام") : t("Full", "Complet", "مكتملة")}
        </button>
      ) : (
        <small>{t("Seats not set", "Places non indiquées", "لم يحدد المنظم المقاعد")}</small>
      )}
      <span role="status">{error}</span>
    </div>
  );
}
