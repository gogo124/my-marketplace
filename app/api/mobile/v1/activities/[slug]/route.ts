import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import Activity from "@/models/Activity";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    if (!slug || slug.length > 120) return NextResponse.json({ error: "Invalid activity." }, { status: 400 });
    await connectToDatabase();
    const query = /^[a-f\\d]{24}$/i.test(slug)
      ? { $or: [{ slug }, { _id: slug }], status: "published" }
      : { slug, status: "published" };
    const activity = await Activity.findOne(query).lean();
    if (!activity) return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    return NextResponse.json({ data: activity }, { headers });
  } catch {
    return NextResponse.json({ error: "Activity details are temporarily unavailable." }, { status: 503 });
  }
}
