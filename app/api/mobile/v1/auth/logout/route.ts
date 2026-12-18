import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { mobileAuth } from "@/lib/mobile-auth";
import MobileSession from "@/models/MobileSession";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const refreshToken = String(body?.refreshToken || "");
    if (refreshToken.length >= 40 && refreshToken.length <= 200) {
      await connectToDatabase();
      await MobileSession.updateMany(
        { tokenHash: mobileAuth.hashRefreshToken(refreshToken), revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Could not sign out." }, { status: 503 });
  }
}
