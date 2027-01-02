import { CampingManager } from "@/components/camping-manager";
import { resolveLocale } from "@/lib/i18n";
import { getAdminPageSession } from "@/lib/admin";
import "@/app/camping/camping.css";
export const dynamic = "force-dynamic";
export default async function Places({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const auth = await getAdminPageSession();
  if (auth?.user?.role !== "admin") return null;
  return <CampingManager lang={resolveLocale((await searchParams).lang)} />;
}
