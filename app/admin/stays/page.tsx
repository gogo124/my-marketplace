import { getAuthSession } from "@/lib/auth";
import { activeUser } from "@/lib/stays/store";
import { resolveLocale } from "@/lib/i18n";
import { PartnerRequests, type PartnerRequest } from "@/components/stays/partner-requests";
import User from "@/models/User";
import { WorkspacePage, type WorkspaceProps } from "@/components/stays/workspace-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Moroccan Trip · Stay management", robots: { index: false, follow: false } };
export default async function Page(props: WorkspaceProps) {
  const session = await getAuthSession();
  const admin = session?.user?.id && (await activeUser(session.user.id)).admin;
  let requests: PartnerRequest[] = [];
  if (admin) {
    const rows = await User.find({ stayPartnerStatus: "pending", accountStatus: { $ne: "disabled" } })
      .select("name email stayPartnerApplication").sort({ "stayPartnerApplication.submittedAt": 1 }).limit(100).lean();
    requests = rows.map(r => ({ id: String(r._id), name: r.name, email: r.email,
      property: r.stayPartnerApplication?.name ?? "", town: r.stayPartnerApplication?.town ?? "",
      phone: r.stayPartnerApplication?.phone ?? "", note: r.stayPartnerApplication?.note ?? "",
      submitted: r.stayPartnerApplication?.submittedAt?.toISOString() ?? "" }));
  }
  const lang = resolveLocale((await props.searchParams).lang);
  return <><WorkspacePage scope="admin" {...props} />{admin && <div className="mtst st-in st-pad"><PartnerRequests requests={requests} lang={lang} /></div>}</>;
}
