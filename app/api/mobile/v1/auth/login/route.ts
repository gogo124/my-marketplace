import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { checkRateLimit, getRequestIdentity } from "@/lib/rate-limit";
import { mobileAuth } from "@/lib/mobile-auth";
import User from "@/models/User";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rateLimit = checkRateLimit({ key: `mobile-login:${getRequestIdentity(request)}`, limit: 8, windowMs: 15 * 60 * 1000 });
  if (!rateLimit.allowed) return NextResponse.json({ error: "Too many sign-in attempts. Try again later." }, { status: 429 });
  if (!mobileAuth.isConfigured()) return NextResponse.json({ error: "Mobile authentication is not configured on the website yet." }, { status: 503 });
  try {
    const body = await request.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    if (!email || !password || email.length > 254 || password.length > 128) {
      return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
    }
    await connectToDatabase();
    const user = await User.findOne({ email }).select("+password");
    if (!user || !user.password || user.accountStatus === "disabled" || !(await bcrypt.compare(password, user.password))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    const refreshToken = await mobileAuth.createRefreshSession(user._id, request, body?.deviceName);
    const accessToken = mobileAuth.createAccessToken(user);
    const safeUser = {
      id: user._id.toString(), name: user.name, email: user.email, role: user.role, avatar: user.avatar || "",
      canCreateAgency: Boolean(user.canCreateAgency), canCreateRenter: Boolean(user.canCreateRenter),
      sellerStatus: user.sellerStatus, sellerPlan: user.sellerPlan ?? null
    };
    return NextResponse.json({ accessToken, refreshToken, tokenType: "Bearer", expiresIn: mobileAuth.accessTtlSeconds, refreshExpiresIn: mobileAuth.refreshTtlMs / 1000, user: safeUser });
  } catch {
    return NextResponse.json({ error: "Sign-in service is temporarily unavailable." }, { status: 503 });
  }
}
