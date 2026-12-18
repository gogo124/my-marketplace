import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import TravelPost from "@/models/TravelPost";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" };

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 12));
    const query: Record<string, unknown> = { date: { $gte: new Date() } };
    if (q) query.$or = [
      { destination: { $regex: q.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { city: { $regex: q.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), $options: "i" } }
    ];
    await connectToDatabase();
    const [data, total] = await Promise.all([
      TravelPost.find(query).select("-userId -phoneNumber -gender -interestedUserIds").sort({ date: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      TravelPost.countDocuments(query)
    ]);
    return NextResponse.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }, { headers });
  } catch (error) {
    console.error("Mobile travel-partner list failed", error);
    return NextResponse.json({ error: "Travel partner posts are temporarily unavailable." }, { status: 503 });
  }
}
