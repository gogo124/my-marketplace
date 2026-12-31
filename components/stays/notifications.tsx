"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import type { SiteLocale } from "@/lib/i18n";
import type { StayNotice } from "@/lib/stays/domain";
import { terms, translate, message } from "@/lib/stays/copy";
import { Dialog, useMutation } from "./shared";

type Feed = { items: StayNotice[]; unread: number };

export function Notifications({ lang, onOpen }: { lang: SiteLocale; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [failed, setFailed] = useState(false);
  const current = useRef<AbortController | null>(null);
  const { busy, post, error, setError } = useMutation(lang);
  const c = terms(lang),
    t = translate(lang);
  const title = t("تنبيهات الحجوزات", "Notifications des séjours", "Booking notifications");
  const refresh = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    try {
      const r = await fetch("/api/stays/notices", { cache: "no-store", signal: controller.signal });
      if (!r.ok) throw Error();
      const next: Feed = await r.json();
      if (!controller.signal.aborted) {
        setFeed(next);
        setFailed(false);
      }
    } catch {
      if (!controller.signal.aborted) {
        setFailed(true);
        setFeed(null);
      }
    }
  }, []);
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("stays:updated", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("stays:updated", refresh);
      current.current?.abort();
    };
  }, [refresh]);
  async function read(items: StayNotice[]) {
    const ids = items.filter((n) => !n.seen).map((n) => n._id);
    if (ids.length && (await post({ action: "seen", ids }))) await refresh();
  }
  return (
    <div className="mtst st-notices">
      <button
        className="st-bell"
        type="button"
        aria-label={title}
        aria-expanded={open}
        onClick={() => {
          setError("");
          onOpen();
          setOpen(true);
          refresh();
        }}
      >
        <Bell size={20} />
        {feed?.unread ? <span aria-live="polite">{feed.unread > 99 ? "99+" : feed.unread}</span> : null}
      </button>
      {open ? (
        <Dialog lang={lang} title={title} close={() => setOpen(false)}>
          {failed ? (
            <div role="alert">
              {message(lang, "server")}{" "}
              <button type="button" className="st-link" onClick={refresh}>
                {t("إعادة المحاولة", "Réessayer", "Retry")}
              </button>
            </div>
          ) : !feed ? (
            <p>…</p>
          ) : (
            <div className="st-stack">
              {feed.unread ? (
                <div className="st-row st-between">
                  <strong>
                    {t("غير مقروءة", "Non lues", "Unread")} · {feed.unread}
                  </strong>
                  <button type="button" className="st-link" disabled={busy} onClick={() => read(feed.items)}>
                    <CheckCheck size={17} />
                    {t("تحديد المعروضة كمقروءة", "Marquer la liste comme lue", "Mark list as read")}
                  </button>
                </div>
              ) : null}
              {error ? <p className="st-alert">{error}</p> : null}
              {feed.items.length ? (
                feed.items.map((n) => {
                  const host = n.audience === "owner";
                  const href =
                    (host ? "/host/stays" : "/dashboard/stays") +
                    "?lang=" +
                    lang +
                    "&ref=" +
                    encodeURIComponent(n.booking);
                  return (
                    <a
                      key={n._id}
                      href={href}
                      className={"st-notice" + (n.seen ? "" : " unread")}
                      onClick={async (e) => {
                        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        if (busy) return;
                        await read([n]);
                        window.location.assign(href);
                      }}
                    >
                      <div className="st-row st-between">
                        <strong>{n.property}</strong>
                        <span>{c.status[n.status]}</span>
                      </div>
                      <small>
                        {host ? c.host : c.bookings} · <bdi>{n.booking}</bdi>
                      </small>
                      <small>
                        {new Date(n.created).toLocaleString(lang, {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "Africa/Casablanca",
                        })}
                      </small>
                    </a>
                  );
                })
              ) : (
                <p>
                  {t(
                    "ما عندك حتى تنبيه دابا.",
                    "Aucune notification pour le moment.",
                    "No booking updates yet.",
                  )}
                </p>
              )}
            </div>
          )}
        </Dialog>
      ) : null}
    </div>
  );
}
