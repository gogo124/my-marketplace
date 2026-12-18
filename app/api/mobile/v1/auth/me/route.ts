import { NextResponse } from "next/server";
import { mobileAuth } from "@/lib/mobile-auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await mobileAuth.getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load your profile." }, { status: 503 });
  }
}
