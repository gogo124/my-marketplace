import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { activeUser } from "@/lib/stays/store";
import { isTrustedOrigin } from "@/lib/request-guard";
import { checkRateLimit } from "@/lib/rate-limit";
import { phone, str } from "@/lib/stays/validation";
import { check, StayError } from "@/lib/stays/domain";
import User from "@/models/User";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    check(isTrustedOrigin(request) && request.headers.get("content-type")?.startsWith("application/json"), "denied", 403);
    const id = (await getAuthSession())?.user?.id;
    check(id, "login", 401);
    const actor = await activeUser(id);
    check(!actor.partner||actor.campOnly, "denied", 403);
    check(checkRateLimit({ key: "stay-partner:" + id, limit: 5, windowMs: 3600000 }).allowed, "rateLimit", 429);
    const raw = await request.text();
    check(raw.length < 5000);
    const input = JSON.parse(raw);
    const application = {
      name: str(input.name, 3, 100), town: str(input.town, 2, 90),
      phone: phone(input.phone), note: str(input.note ?? "", 0, 600), submittedAt: new Date(),
    };
    const updated = await User.updateOne({ _id: id, accountStatus: { $ne: "disabled" }, stayPartnerStatus: { $nin: ["pending", "approved"] } },
      { $set: { stayPartnerStatus: "pending", stayPartnerApplication: application } });
    check(updated.modifiedCount === 1, "duplicate", 409);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof StayError) return NextResponse.json({ error: error.code }, { status: error.status });
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
}
