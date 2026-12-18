import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import AgencyTrip from "@/models/AgencyTrip";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const destination = (url.searchParams.get("destination") || "").trim().slice(0, 100);
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 12));
    const query: Record<string, unknown> = { status: "active", startDate: { $gte: new Date() } };
    if (destination) query.destination = destination;
    if (q) query.$or = [
      { title: { $regex: q.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { destination: { $regex: q.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { city: { $regex: q.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&"), $options: "i" } }
    ];
    await connectToDatabase();
    const [data, total] = await Promise.all([
      AgencyTrip.find(query).select("-owner -tripCode").populate("agency", "name city logo coverImage verificationStatus phone whatsapp").sort({ startDate: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AgencyTrip.countDocuments(query)
    ]);
    return NextResponse.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }, { headers });
  } catch {
    return NextResponse.json({ error: "Organized trips are temporarily unavailable." }, { status: 503 });
  }
}
