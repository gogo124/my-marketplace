import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { activeUser, inbox } from "@/lib/stays/store";
import { check, StayError } from "@/lib/stays/domain";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
export async function GET() {
  try {
    const user = (await getAuthSession())?.user;
    check(user?.id, "login", 401);
    const actor = await activeUser(user.id);
    return NextResponse.json(await inbox(actor), { headers });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof StayError ? error.code : "server" },
      { headers, status: error instanceof StayError ? error.status : 503 },
    );
  }
}
