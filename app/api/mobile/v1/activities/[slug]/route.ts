import { NextResponse } from "next/server";
import { getPublishedActivityBySlug } from "@/lib/activity";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    if (!slug || slug.length > 120) return NextResponse.json({ error: "Invalid activity." }, { status: 400 });
    const activity = await getPublishedActivityBySlug(slug);
    if (!activity) return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    return NextResponse.json({ data: activity }, { headers });
  } catch {
    return NextResponse.json({ error: "Activity details are temporarily unavailable." }, { status: 503 });
  }
}
