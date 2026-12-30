import { NextResponse } from "next/server";
import { enforceHotelRateLimit, nuiteeRequest } from "@/lib/nuitee";

export const runtime = "nodejs";
export async function GET(request: Request) {
  if (!enforceHotelRateLimit(request, 40)) return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  const query = new URL(request.url).searchParams.get("q")?.trim() || "";
  if (query.length < 2 || query.length > 100) return NextResponse.json({ places: [] });
  try {
    const result = await nuiteeRequest<{ data?: unknown[] }>(`/data/places?textQuery=${encodeURIComponent(query)}`, { timeoutMs: 10000 });
    return NextResponse.json({ places: result.data ?? [] }, { headers: { "Cache-Control": "private, max-age=30" } });
  } catch (error) {
    const status = typeof (error as any)?.status === "number" ? (error as any).status : 502;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Destination search failed." }, { status: Math.min(status, 503) });
  }
}
