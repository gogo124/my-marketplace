import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { connectToDatabase } from "@/lib/db";
import MobileSession from "@/models/MobileSession";
import User from "@/models/User";

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ISSUER = "moroccantrip";
const AUDIENCE = "moroccantrip-mobile";

function getSecret() {
  const secret = process.env.MOBILE_JWT_SECRET?.trim();
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("MOBILE_JWT_SECRET must contain at least 32 characters.");
  }
  return secret;
}

function encodeJson(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function hashToken(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function createAccessToken(user: { _id: unknown; role?: string }) {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeJson({ alg: "HS256", typ: "JWT" });
  const payload = encodeJson({
    iss: ISSUER,
    aud: AUDIENCE,
    sub: String(user._id),
    role: user.role || "user",
    iat: now,
    exp: now + ACCESS_TTL_SECONDS,
    jti: randomBytes(16).toString("hex")
  });
  const signingInput = header + "." + payload;
  const signature = createHmac("sha256", getSecret()).update(signingInput).digest("base64url");
  return signingInput + "." + signature;
}

function verifyAccessToken(token: string) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || parts.some((part) => !part)) return null;
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (header?.alg !== "HS256" || header?.typ !== "JWT") return null;
    const expected = createHmac("sha256", getSecret()).update(parts[0] + "." + parts[1]).digest();
    const received = Buffer.from(parts[2], "base64url");
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const now = Math.floor(Date.now() / 1000);
    if (payload?.iss !== ISSUER || payload?.aud !== AUDIENCE || typeof payload?.sub !== "string" || !payload.sub) return null;
    if (!Number.isFinite(payload.exp) || payload.exp <= now || !Number.isFinite(payload.iat) || payload.iat > now + 60) return null;
    return payload as { sub: string; role?: string; exp: number; iat: number };
  } catch {
    return null;
  }
}

async function createRefreshSession(userId: unknown, request: Request, deviceName: unknown) {
  const refreshToken = randomBytes(48).toString("base64url");
  await MobileSession.create({
    user: userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    deviceName: typeof deviceName === "string" ? deviceName.trim().slice(0, 100) : "",
    userAgent: (request.headers.get("user-agent") || "").slice(0, 240)
  });
  return refreshToken;
}

async function getUserFromRequest(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) return null;
  const payload = verifyAccessToken(authorization.slice(7).trim());
  if (!payload) return null;
  await connectToDatabase();
  const user = await User.findById(payload.sub).select("_id name email role avatar accountStatus canCreateAgency canCreateRenter sellerStatus sellerPlan sellerExpiresAt sellerRequestedAt sellerApprovedAt").lean();
  if (!user || user.accountStatus === "disabled") return null;
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar || "",
    canCreateAgency: Boolean(user.canCreateAgency),
    canCreateRenter: Boolean(user.canCreateRenter),
    sellerStatus: user.sellerStatus,
    sellerPlan: user.sellerPlan ?? null,
    sellerExpiresAt: user.sellerExpiresAt ? new Date(user.sellerExpiresAt).toISOString() : null,
    sellerRequestedAt: user.sellerRequestedAt ? new Date(user.sellerRequestedAt).toISOString() : null,
    sellerApprovedAt: user.sellerApprovedAt ? new Date(user.sellerApprovedAt).toISOString() : null
  };
}

export const mobileAuth = {
  accessTtlSeconds: ACCESS_TTL_SECONDS,
  refreshTtlMs: REFRESH_TTL_MS,
  isConfigured() {
    try { getSecret(); return true; } catch { return false; }
  },
  createAccessToken,
  verifyAccessToken,
  hashRefreshToken: hashToken,
  createRefreshSession,
  getUserFromRequest
};
