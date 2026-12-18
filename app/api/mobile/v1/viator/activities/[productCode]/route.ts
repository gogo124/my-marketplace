import { NextResponse } from "next/server";
import { checkRateLimit, getRequestIdentity } from "@/lib/rate-limit";

export const runtime = "nodejs";
const cacheHeaders = { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" };

function getViatorApiBase() { return process.env.VERCEL_ENV === "production" ? "https://api.viator.com" : "https://api.sandbox.viator.com"; }

function getViatorApiKey() {
  return process.env.VERCEL_ENV === "production" ? process.env.VIATOR_PRODUCTION_API_KEY : process.env.VIATOR_SANDBOX_API_KEY;
}

export async function GET(request: Request, context: { params: Promise<{ productCode: string }> }) {
  const rateLimit = checkRateLimit({ key: `mobile-viator-detail:${getRequestIdentity(request)}`, limit: 60, windowMs: 60 * 1000 });
  if (!rateLimit.allowed) return NextResponse.json({ error: "Too many activity detail requests." }, { status: 429 });
  const apiKey = getViatorApiKey();
  if (!apiKey) return NextResponse.json({ error: "Viator API key is not configured for this environment." }, { status: 503 });
  try {
    const { productCode } = await context.params;
    if (!/^[A-Za-z0-9_-]{2,80}$/.test(productCode)) return NextResponse.json({ error: "Invalid Viator product code." }, { status: 400 });
    const url = new URL(request.url);
    const lang = (url.searchParams.get("language") || "en").toLowerCase();
    const language = lang === "fr" ? "fr-FR" : lang === "ar" ? "ar-SA" : "en-US";
    const response = await fetch(`${getViatorApiBase()}/partner/products/${encodeURIComponent(productCode)}`, {
      headers: { "exp-api-key": apiKey, Accept: "application/json;version=2.0", "Accept-Language": language },
      signal: AbortSignal.timeout(12000),
      cache: "no-store"
    });
    if (response.status === 404) return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    if (!response.ok) return NextResponse.json({ error: "Viator activity details are temporarily unavailable." }, { status: 502 });
    const data = await response.json();
    return NextResponse.json({ data, source: "viator", locale: language }, { headers: cacheHeaders });
  } catch {
    return NextResponse.json({ error: "Could not load Viator activity details." }, { status: 502 });
  }
}
