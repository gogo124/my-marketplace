import { getAuthSession } from "@/lib/auth";
import { activeUser } from "@/lib/stays/store";
import { connectToDatabase } from "@/lib/db";
export async function GET() {
  const id = (await getAuthSession())?.user.id;
  if (!id) return new Response(null, { status: 401 });
  const actor = await activeUser(id).catch(() => null);
  if (!actor?.partner) return new Response(null, { status: 403 });
  const db = (await connectToDatabase()).connection.db!;
  const ids = await db
    .collection("camping_requests")
    .distinct("id", { status: "approved", account: id, kind: { $ne: "report" } });
  const sites = await db
    .collection("camping_sites")
    .find(
      { partnerId: { $in: ids }, status: "published" },
      { projection: { _id: 0, name: 1, slug: 1, city: 1, lat: 1, lng: 1 } },
    )
    .toArray();
  const linked = await db.collection("mt_stays").distinct("campSlug", { owner: id });
  return Response.json(
    { only: !!actor.campOnly, sites: sites.filter((x) => !linked.includes(x.slug)) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
