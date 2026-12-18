import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { checkRateLimit, getRequestIdentity } from "@/lib/rate-limit";
import { mobileAuth } from "@/lib/mobile-auth";
import MobileSession from "@/models/MobileSession";
import User from "@/models/User";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rateLimit = checkRateLimit({ key: `mobile-refresh:${getRequestIdentity(request)}`, limit: 20, windowMs: 15 * 60 * 1000 });
  if (!rateLimit.allowed) return NextResponse.json({ error: "Too many refresh attempts. Try again later." }, { status: 429 });
  if (!mobileAuth.isConfigured()) return NextResponse.json({ error: "Mobile authentication is not configured on the website yet." }, { status: 503 });
  try {
    const body = await request.json();
    const refreshToken = String(body?.refreshToken || "");
    if (refreshToken.length < 40 || refreshToken.length > 200) return NextResponse.json({ error: "Invalid refresh token." }, { status: 401 });
    await connectToDatabase();
    const now = new Date();
    const session = await MobileSession.findOneAndUpdate(
      { tokenHash: mobileAuth.hashRefreshToken(refreshToken), revokedAt: null, expiresAt: { $gt: now } },
      { $set: { revokedAt: now } },
      { new: false }
    ).lean();
    if (!session) return NextResponse.json({ error: "Session expired. Please sign in again." }, { status: 401 });
    const user = await User.findById(session.user).select("_id name email role avatar accountStatus canCreateAgency canCreateRenter sellerStatus sellerPlan");
    if (!user || user.accountStatus === "disabled") return NextResponse.json({ error: "Account unavailable. Please sign in again." }, { status: 401 });
    const nextRefreshToken = await mobileAuth.createRefreshSession(user._id, request, body?.deviceName);
    const accessToken = mobileAuth.createAccessToken(user);
    return NextResponse.json({
      accessToken, refreshToken: nextRefreshToken, tokenType: "Bearer", expiresIn: mobileAuth.accessTtlSeconds,
      refreshExpiresIn: mobileAuth.refreshTtlMs / 1000,
      user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role, avatar: user.avatar || "", canCreateAgency: Boolean(user.canCreateAgency), canCreateRenter: Boolean(user.canCreateRenter), sellerStatus: user.sellerStatus, sellerPlan: user.sellerPlan ?? null }
    });
  } catch {
    return NextResponse.json({ error: "Could not refresh the session." }, { status: 503 });
  }
}
