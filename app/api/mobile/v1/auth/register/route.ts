import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { checkRateLimit, getRequestIdentity } from "@/lib/rate-limit";
import { mobileAuth } from "@/lib/mobile-auth";
import User from "@/models/User";

export const runtime = "nodejs";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DISPOSABLE_EMAIL_DOMAINS = new Set(["mailinator.com", "tempmail.com", "10minutemail.com", "guerrillamail.com", "yopmail.com"]);

export async function POST(request: Request) {
  const rateLimit = checkRateLimit({ key: `mobile-register:${getRequestIdentity(request)}`, limit: 5, windowMs: 15 * 60 * 1000 });
  if (!rateLimit.allowed) return NextResponse.json({ error: "Too many registration attempts. Try again later." }, { status: 429 });
  if (!mobileAuth.isConfigured()) return NextResponse.json({ error: "Mobile authentication is not configured on the website yet." }, { status: 503 });
  try {
    const body = await request.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const emailDomain = email.split("@")[1] || "";
    const formStartedAt = Number(body?.formStartedAt || 0);
    if (body?.website) return NextResponse.json({ error: "Registration blocked." }, { status: 400 });
    if (formStartedAt && Date.now() - formStartedAt < 1500) return NextResponse.json({ error: "Please wait a moment and try again." }, { status: 400 });
    if (name.length < 2 || name.length > 60) return NextResponse.json({ error: "Enter a valid full name." }, { status: 400 });
    if (!EMAIL_PATTERN.test(email) || email.length > 254) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    if (DISPOSABLE_EMAIL_DOMAINS.has(emailDomain)) return NextResponse.json({ error: "Disposable email addresses are not allowed." }, { status: 400 });
    if (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return NextResponse.json({ error: "Password must be at least 8 characters and contain letters and numbers." }, { status: 400 });
    }
    await connectToDatabase();
    if (await User.exists({ email })) return NextResponse.json({ error: "Email is already registered." }, { status: 409 });
    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashedPassword, role: "user", canCreateAgency: false, canCreateRenter: false });
    const refreshToken = await mobileAuth.createRefreshSession(user._id, request, body?.deviceName);
    const accessToken = mobileAuth.createAccessToken(user);
    return NextResponse.json({
      accessToken, refreshToken, tokenType: "Bearer", expiresIn: mobileAuth.accessTtlSeconds,
      refreshExpiresIn: mobileAuth.refreshTtlMs / 1000,
      user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role, avatar: user.avatar || "", canCreateAgency: false, canCreateRenter: false }
    }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Registration service is temporarily unavailable." }, { status: 503 });
  }
}
