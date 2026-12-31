import { after, NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { isTrustedOrigin } from "@/lib/request-guard";
import { checkRateLimit } from "@/lib/rate-limit";
import { execute } from "@/lib/stays/actions";
import { activeUser, isMailReady } from "@/lib/stays/store";
import { deliver } from "@/lib/stays/mail";
import { check, StayError } from "@/lib/stays/domain";
import { id, object } from "@/lib/stays/validation";

export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    check(
      isTrustedOrigin(request) && request.headers.get("content-type")?.split(";")[0] === "application/json",
      "denied",
      403,
    );
    const session = await getAuthSession();
    check(session?.user.id, "login", 401);
    const actor = await activeUser(session.user.id);
    check(
      checkRateLimit({ key: "stays:" + actor.id, limit: actor.admin ? 90 : 35, windowMs: 60000 }).allowed,
      "rateLimit",
      429,
    );
    check(Number(request.headers.get("content-length") || 0) < 250000);
    const data = await request.text();
    check(data.length < 250000);
    const payload = object(JSON.parse(data));
    if (payload.action === "retry") {
      check(actor.admin, "denied", 403);
      check(isMailReady() && (await deliver(id(payload.id))), "email", 503);
      return NextResponse.json({ ok: true });
    }
    const result = await execute(actor, payload);
    if (result.mail.length && isMailReady())
      after(async () => {
        await Promise.allSettled(result.mail.map(deliver));
      });
    return NextResponse.json({ id: result.id, ok: true });
  } catch (error) {
    if (error instanceof StayError) return NextResponse.json({ error: error.code }, { status: error.status });
    if (error instanceof SyntaxError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    if (error && typeof error === "object" && "code" in error && error.code === 11000)
      return NextResponse.json({ error: "duplicate" }, { status: 409 });
    console.error("[stays] Request failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "server" }, { status: 503 });
  }
}
