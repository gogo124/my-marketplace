import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { activeUser } from "@/lib/stays/store";
import { isTrustedOrigin } from "@/lib/request-guard";
import { check, StayError } from "@/lib/stays/domain";
import User from "@/models/User";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    check(isTrustedOrigin(request) && request.headers.get("content-type")?.startsWith("application/json"), "denied", 403);
    const id = (await getAuthSession())?.user?.id;
    check(id, "login", 401);
    check((await activeUser(id)).admin, "denied", 403);
    const raw = await request.text();
    check(raw.length < 500);
    const input = JSON.parse(raw);
    check(typeof input.id === "string" && /^[a-f\d]{24}$/i.test(input.id));
    check(input.status === "approved" || input.status === "rejected");
    const result = await User.updateOne({ _id: input.id, stayPartnerStatus: "pending", accountStatus: { $ne: "disabled" } },
      { $set: { stayPartnerStatus: input.status } });
    check(result.modifiedCount === 1, "stale", 409);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof StayError) return NextResponse.json({ error: error.code }, { status: error.status });
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
}
