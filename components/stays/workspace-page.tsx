import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth";
import { buildLoginPath } from "@/lib/auth-flow";
import { resolveLocale } from "@/lib/i18n";
import { activeUser, db, workspace, totals } from "@/lib/stays/store";
import { today } from "@/lib/stays/domain";
import { WorkspaceView } from "./workspace";

export type WorkspaceProps = {
  searchParams: Promise<{
    lang?: string;
    page?: string;
    tab?: string;
    filter?: string;
    stay?: string;
    ref?: string;
  }>;
};
export async function WorkspacePage({
  scope,
  searchParams,
}: WorkspaceProps & { scope: "guest" | "host" | "admin" }) {
  const [params, user] = await Promise.all([searchParams, getAuthSession()]);
  const lang = resolveLocale(params.lang);
  const path = scope === "guest" ? "/dashboard/stays" : "/" + scope + "/stays";
  if (!user?.user.id) redirect(buildLoginPath(path, "lang=" + lang, lang));
  const actor = await activeUser(user.user.id);
  if (scope === "admin" && !actor.admin) redirect("/");
  if (scope === "host" && !actor.partner) redirect("/stays/partner?lang=" + lang);
  const page = Math.max(1, Math.min(10000, Math.floor(Number(params.page) || 1)));
  const filter = String(params.filter ?? "").slice(0, 20),
    stay = String(params.stay ?? "").slice(0, 64);
  const reference = typeof params.ref === "string" && /^MT-[A-F0-9]{16}$/.test(params.ref) ? params.ref : "";
  const [data, stats, allocations] = await Promise.all([
    workspace(actor, scope, page, filter, stay, reference),
    scope !== "guest" ? totals(actor, scope === "admin") : [],
    scope === "host"
      ? db().then((d) =>
          d.bookings
            .find(
              { owner: actor.id, status: "confirmed", end: { $gt: today() } },
              { projection: { _id: 0, roomId: 1, stayId: 1, start: 1, end: 1, status: 1, units: 1 } },
            )
            .toArray(),
        )
      : [],
  ]);
  const tab = params.tab === "reservations";
  return (
    <WorkspaceView
      key={lang + page + filter + stay + tab + reference}
      reference={reference}
      lang={lang}
      scope={scope}
      path={path}
      reservationTab={tab}
      data={data}
      stats={stats}
      allocations={allocations}
      filter={filter}
      stayId={stay}
    />
  );
}
