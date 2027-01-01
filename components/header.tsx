import { getAuthSession } from "@/lib/auth";
import { SiteHeader } from "@/components/site-header";
import { activeUser } from "@/lib/stays/store";

export async function Header() {
  const session = await getAuthSession();

  if (session?.user?.id) {
    const actor = await activeUser(session.user.id).catch(() => null);
    return <SiteHeader session={{ ...session, user: { ...session.user, stayPartnerStatus: actor?.partner ? "approved" : "none" } }} />;
  }
  return <SiteHeader session={session} />;
}
