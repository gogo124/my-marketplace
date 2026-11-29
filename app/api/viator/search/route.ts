import { NextResponse } from "next/server";
import { searchViatorProducts } from "@/lib/viator";

export const runtime = "nodejs";

const ALLOWED_LANGUAGES = new Set(["en", "fr", "ar"]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") || "").trim();
  const language = url.searchParams.get("lang") || "en";
  const start = Number(url.searchParams.get("start") || 1);

  if (query.length < 2) return NextResponse.json({ products: [], totalCount: 0, nextStart: null });
  if (query.length > 100) return NextResponse.json({ error: "Search query is too long." }, { status: 400 });
  if (!Number.isInteger(start) || start < 1 || start > 10000) return NextResponse.json({ error: "Invalid pagination value." }, { status: 400 });

  try {
    const result = await searchViatorProducts({
      query,
      language: ALLOWED_LANGUAGES.has(language) ? language : "en",
      start,
    });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load Viator activities.";
    const status = message.includes("not configured") ? 503 : message.includes("access is not active") ? 502 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
