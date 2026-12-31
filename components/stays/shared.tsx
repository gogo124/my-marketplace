"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { X, Heart, Share2, Check } from "lucide-react";
import { terms, message, translate } from "@/lib/stays/copy";
import type { SiteLocale } from "@/lib/i18n";

export function useMutation(lang: SiteLocale) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  async function post(data: object) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/stays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, lang }),
      });
      const output = await res.json();
      if (!res.ok) {
        setError(message(lang, output.error));
        return;
      }
      if ("action" in data && (data.action === "book" || data.action === "status"))
        window.dispatchEvent(new Event("stays:updated"));
      return output as { ok: true; id: string };
    } catch {
      setError(message(lang, "server"));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, post, setError };
}
export function Dialog({
  title,
  close,
  children,
  lang,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  lang: SiteLocale;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    const y = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = y;
    };
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className="st-dialog"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="st-row st-between">
        <h2>{title}</h2>
        <button type="button" className="st-icon" aria-label={terms(lang).close} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function useSaved() {
  const [saved, set] = useState<string[]>([]);
  useEffect(() => {
    try {
      const value = JSON.parse(localStorage.getItem("mt.stays.v1") || "[]");
      if (Array.isArray(value)) set(value.filter((x) => typeof x === "string"));
    } catch {}
  }, []);
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter((v) => v !== id) : [...saved, id];
    set(next);
    try {
      localStorage.setItem("mt.stays.v1", JSON.stringify(next));
    } catch {}
  }
  return { saved, toggle };
}
export function Save({ on, toggle, lang }: { on: boolean; toggle: () => void; lang: SiteLocale }) {
  return (
    <button
      type="button"
      className="st-icon"
      aria-label={translate(lang)("المفضلة", "Favoris", "Saved")}
      aria-pressed={on}
      onClick={toggle}
    >
      <Heart size={19} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function Share({ lang }: { lang: SiteLocale }) {
  const t = translate(lang),
    [copied, set] = useState(false),
    [fallback, url] = useState("");
  const label = t("مشاركة", "Partager", "Share");
  async function share() {
    const link = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ url: link, title: document.title });
        return;
      }
      await navigator.clipboard.writeText(link);
      set(true);
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) url(link);
    }
  }
  return (
    <>
      {fallback ? (
        <input aria-label={label} readOnly value={fallback} onFocus={(e) => e.currentTarget.select()} />
      ) : null}
      <button className="st-icon" aria-label={label} type="button" onClick={share}>
        {copied ? <Check size={19} /> : <Share2 size={19} />}
      </button>
    </>
  );
}
