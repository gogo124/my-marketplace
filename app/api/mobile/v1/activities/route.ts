import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import Activity from "@/models/Activity";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };
const escapeRegex = (value: string) => value.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const category = (url.searchParams.get("category") || "").trim().slice(0, 100);
    const location = (url.searchParams.get("location") || "").trim().slice(0, 100);
    const type = (url.searchParams.get("type") || "").trim().slice(0, 80);
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 12));
    const query: Record<string, unknown> = { status: "published" };
    if (q) query.title = { $regex: escapeRegex(q), $options: "i" };
    if (category) query.category = category;
    if (location) query.location = location;
    if (type) query.types = type;
    await connectToDatabase();
    const [data, total] = await Promise.all([
      Activity.find(query).select("slug image title shortDescription category location price currency discountedPrice types featured").sort({ featured: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Activity.countDocuments(query)
    ]);
    return NextResponse.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }, { headers });
  } catch {
    return NextResponse.json({ error: "Activities are temporarily unavailable." }, { status: 503 });
  }
}
