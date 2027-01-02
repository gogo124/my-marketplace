import { getAuthSession } from "@/lib/auth";
import { activeUser } from "@/lib/stays/store";
import { isTrustedOrigin } from "@/lib/request-guard";
import { checkRateLimit } from "@/lib/rate-limit";
import TravelPost from "@/models/TravelPost";
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const fail = (status: number) => Response.json({ ok: false }, { status });
  if (!isTrustedOrigin(req) || !req.headers.get("content-type")?.startsWith("application/json"))
    return fail(403);
  const session = await getAuthSession();
  if (!session?.user.id) return fail(401);
  const actor = await activeUser(session.user.id).catch(() => null);
  if (!actor) return fail(403);
  if (!checkRateLimit({ key: "trip-join:" + actor.id, limit: 60, windowMs: 60000 }).allowed) return fail(429);
  const { id } = await params;
  const { action, person, seats } = (await req.json().catch(() => null)) ?? {};
  if (!/^[a-f0-9]{24}$/i.test(id)) return fail(400);
  const q = { _id: id, date: { $gte: new Date(new Date().toISOString().slice(0, 10)) } };
  const count = { $size: { $ifNull: ["$accepted", []] } };
  const space = { $lt: [count, "$seats"] };
  let result;
  if (action === "capacity" && Number.isInteger(seats) && seats >= 1 && seats <= 100) {
    result = await TravelPost.updateOne(
      { ...q, userId: actor.id, $expr: { $lte: [count, seats] } },
      { $set: { seats } },
    );
  } else if (action === "join") {
    result = await TravelPost.updateOne(
      {
        ...q,
        userId: { $ne: actor.id },
        seats: { $gt: 0 },
        $expr: space,
        "pending.id": { $ne: actor.id },
        accepted: { $ne: actor.id },
        declined: { $ne: actor.id },
      },
      { $push: { pending: { id: actor.id, name: actor.name } } },
    );
  } else if (action === "leave") {
    result = await TravelPost.updateOne(
      { ...q, userId: { $ne: actor.id } },
      { $pull: { pending: { id: actor.id }, accepted: actor.id } },
    );
  } else if (
    ["accept", "reject"].includes(action) &&
    typeof person === "string" &&
    /^[a-f0-9]{24}$/i.test(person)
  ) {
    result = await TravelPost.updateOne(
      { ...q, userId: actor.id, "pending.id": person, ...(action === "accept" ? { $expr: space } : {}) },
      {
        $pull: { pending: { id: person } },
        $addToSet: action === "accept" ? { accepted: person } : { declined: person },
      },
    );
  } else return fail(400);
  return result.matchedCount ? Response.json({ ok: true }) : fail(409);
}
