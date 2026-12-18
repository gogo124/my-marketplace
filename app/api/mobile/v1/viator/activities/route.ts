import { NextResponse } from "next/server";
import { checkRateLimit, getRequestIdentity } from "@/lib/rate-limit";

export const runtime = "nodejs";
const cacheHeaders = { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" };
let moroccoDestinationCache: { id: number; expiresAt: number } | null = null;

function getViatorApiBase() { return process.env.VERCEL_ENV === "production" ? "https://api.viator.com" : "https://api.sandbox.viator.com"; }

function getViatorApiKey() {
  const production = process.env.VERCEL_ENV === "production";
  return production ? process.env.VIATOR_PRODUCTION_API_KEY : process.env.VIATOR_SANDBOX_API_KEY;
}

async function getMoroccoDestinationId(apiKey: string) {
  const apiBase = getViatorApiBase();
  if (moroccoDestinationCache && moroccoDestinationCache.expiresAt > Date.now()) return moroccoDestinationCache.id;
  const response = await fetch(`${apiBase}/partner/v1/taxonomy/destinations`, {
    headers: { "exp-api-key": apiKey, "Accept-Language": "en-US", Accept: "application/json;version=2.0" },
    signal: AbortSignal.timeout(12000),
    cache: "no-store"
  });
  if (!response.ok) { const details = await response.text().catch(() => ""); console.error("Viator taxonomy failed", response.status, details.slice(0, 500)); throw new Error("Viator destination taxonomy is unavailable."); }
  const payload = await response.json();
  const destinations = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload?.destinations) ? payload.destinations : Array.isArray(payload) ? payload : [];
  const morocco = destinations.find((item: { destinationName?: string; destinationType?: string; name?: string; type?: string; destinationId?: number | string; id?: number | string }) => {
    const name = String(item.destinationName || item.name || "").trim().toLowerCase();
    const type = String(item.destinationType || item.type || "").trim().toUpperCase();
    return ["morocco", "maroc"].includes(name) && (!type || type.includes("COUNTRY"));
  });
  const destinationId = Number(morocco?.destinationId ?? morocco?.id);
  if (!Number.isInteger(destinationId) || destinationId <= 0) throw new Error(`Morocco destination ID not found in Viator taxonomy (received ${destinations.length} records).`);
  moroccoDestinationCache = { id: destinationId, expiresAt: Date.now() + 24 * 60 * 60 * 1000 };
  return moroccoDestinationCache.id;
}

export async function GET(request: Request) {
  const rateLimit = checkRateLimit({ key: `mobile-viator-search:${getRequestIdentity(request)}`, limit: 20, windowMs: 60 * 1000 });
  if (!rateLimit.allowed) return NextResponse.json({ error: "Too many activity searches. Try again shortly." }, { status: 429 });
  const apiKey = getViatorApiKey();
  if (!apiKey) return NextResponse.json({ error: "Viator API key is not configured for this environment." }, { status: 503 });
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const page = Math.max(1, Math.min(1000, Number(url.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 12));
    const currencyParam = (url.searchParams.get("currency") || "EUR").toUpperCase();
    const allowedCurrencies = new Set(["EUR", "USD", "GBP", "AUD", "CAD", "CHF"]);
    const currency = allowedCurrencies.has(currencyParam) ? currencyParam : "EUR";
    const languageParam = (url.searchParams.get("language") || "en").toLowerCase();
    const language = languageParam === "fr" ? "fr-FR" : languageParam === "ar" ? "ar-SA" : "en-US";
    const destinationId = await getMoroccoDestinationId(apiKey);
    const apiBase = getViatorApiBase();
    const count = q ? 50 : limit;
    const start = q ? 1 : (page - 1) * limit + 1;
    const response = await fetch(`${apiBase}/partner/products/search`, {
      method: "POST",
      headers: {
        "exp-api-key": apiKey,
        Accept: "application/json;version=2.0",
        "Content-Type": "application/json;version=2.0",
        "Accept-Language": language
      },
      body: JSON.stringify({
        filtering: { destination: String(destinationId) },
        sorting: { sort: "DEFAULT" },
        pagination: { start, count },
        currency
      }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store"
    });
    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error("Viator search failed", response.status, errorText.slice(0, 500));
      return NextResponse.json({ error: "Viator activities are temporarily unavailable." }, { status: response.status === 429 ? 429 : 502 });
    }
    const payload = await response.json();
    let products = Array.isArray(payload?.products) ? payload.products : [];
    if (q) {
      const needle = q.toLocaleLowerCase();
      products = products.filter((product: { title?: string; description?: string; destinations?: Array<{ ref?: string }> }) =>
        `${product.title || ""} ${product.description || ""}`.toLocaleLowerCase().includes(needle)
      );
    }
    const total = q ? products.length : Number(payload?.totalCount) || products.length;
    return NextResponse.json({
      data: products,
      pagination: { page: q ? 1 : page, limit: q ? products.length : limit, total, pages: q ? 1 : Math.ceil(total / limit) },
      source: "viator",
      currency,
      locale: language
    }, { headers: cacheHeaders });
  } catch (error) {
    console.error("Mobile Viator search error", error);
    const diagnostic = error instanceof Error ? error.message : "Unknown Viator error";
    return NextResponse.json({ error: process.env.VERCEL_ENV === "production" ? "Could not load Viator activities right now." : `Viator preview error: ${diagnostic}` }, { status: 502 });
  }
}
