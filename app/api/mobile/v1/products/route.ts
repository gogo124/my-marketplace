import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import AffiliateProduct from "@/models/AffiliateProduct";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };
const escapeRegex = (value: string) => value.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const category = (url.searchParams.get("category") || "").trim().slice(0, 100);
    const brand = (url.searchParams.get("brand") || "").trim().slice(0, 100);
    const location = (url.searchParams.get("location") || "").trim().slice(0, 100);
    const tag = (url.searchParams.get("tag") || "").trim().slice(0, 80);
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 12));
    const query: Record<string, unknown> = { status: "published" };
    if (q) query.title = { $regex: escapeRegex(q), $options: "i" };
    if (category) query.category = category;
    if (brand) query.brand = brand;
    if (location) query.location = location;
    if (tag) query.tags = tag;
    await connectToDatabase();
    const [data, total] = await Promise.all([
      AffiliateProduct.find(query).select("slug title image shortDescription price currency discountedPrice category brand badges features affiliateUrl featured recommended").sort({ featured: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AffiliateProduct.countDocuments(query)
    ]);
    return NextResponse.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }, { headers });
  } catch {
    return NextResponse.json({ error: "Outdoor products are temporarily unavailable." }, { status: 503 });
  }
}
