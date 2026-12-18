import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import AgencyProfile from "@/models/AgencyProfile";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const city = (url.searchParams.get("city") || "").trim().slice(0, 100);
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 12));
    const query: Record<string, unknown> = {};
    if (city) query.city = city;
    if (q) query.$or = [
      { name: { $regex: q.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { city: { $regex: q.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { description: { $regex: q.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), $options: "i" } }
    ];
    await connectToDatabase();
    const [data, total] = await Promise.all([
      AgencyProfile.find(query).select("name logo coverImage city description phone whatsapp rating verificationStatus createdAt").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AgencyProfile.countDocuments(query)
    ]);
    return NextResponse.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }, { headers });
  } catch {
    return NextResponse.json({ error: "Travel agencies are temporarily unavailable." }, { status: 503 });
  }
}
