import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import Destination from "@/models/Destination";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };
const escapeRegex = (value: string) => value.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 12));
    const query: Record<string, unknown> = { published: true };
    if (q) query.$or = [
      { "name.ar": { $regex: escapeRegex(q), $options: "i" } },
      { "name.fr": { $regex: escapeRegex(q), $options: "i" } },
      { "name.en": { $regex: escapeRegex(q), $options: "i" } },
      { "location.ar": { $regex: escapeRegex(q), $options: "i" } },
      { "location.fr": { $regex: escapeRegex(q), $options: "i" } },
      { "location.en": { $regex: escapeRegex(q), $options: "i" } }
    ];
    await connectToDatabase();
    const [data, total] = await Promise.all([
      Destination.find(query).select("name slug location category shortDescription coverImage featured displayOrder").sort({ displayOrder: 1, featured: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Destination.countDocuments(query)
    ]);
    return NextResponse.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }, { headers });
  } catch {
    return NextResponse.json({ error: "Destinations are temporarily unavailable." }, { status: 503 });
  }
}
