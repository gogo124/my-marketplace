import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import Listing from "@/models/Listing";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" };

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const category = (url.searchParams.get("category") || "").trim().slice(0, 100);
    const location = (url.searchParams.get("location") || "").trim().slice(0, 100);
    const type = url.searchParams.get("type") === "rental" ? "rental" : url.searchParams.get("type") === "sale" ? "sale" : "";
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 12));
    const query: Record<string, unknown> = { status: "active" };
    if (q) query.title = { $regex: q.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), $options: "i" };
    if (category) query.category = category;
    if (location) query.location = location;
    if (type) query.type = type;
    await connectToDatabase();
    const [data, total] = await Promise.all([
      Listing.find(query).select("-seller").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Listing.countDocuments(query)
    ]);
    return NextResponse.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }, { headers });
  } catch {
    return NextResponse.json({ error: "Marketplace listings are temporarily unavailable." }, { status: 503 });
  }
}
