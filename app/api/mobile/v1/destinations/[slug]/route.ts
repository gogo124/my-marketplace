import { NextResponse } from "next/server";
import { getDestinationBySlug } from "@/lib/destinations";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    if (!slug || slug.length > 120) return NextResponse.json({ error: "Invalid destination." }, { status: 400 });
    const destination = await getDestinationBySlug(slug);
    if (!destination) return NextResponse.json({ error: "Destination not found." }, { status: 404 });
    return NextResponse.json({ data: destination }, { headers });
  } catch {
    return NextResponse.json({ error: "Destination details are temporarily unavailable." }, { status: 503 });
  }
}
