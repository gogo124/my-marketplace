import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { getFeaturedDestinations } from "@/lib/destinations";
import { getPlaces } from "@/lib/camping";
import HeroSlide from "@/models/HeroSlide";
import Activity from "@/models/Activity";
import AffiliateProduct from "@/models/AffiliateProduct";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export async function GET() {
  try {
    await connectToDatabase();
    const [heroSlides, destinations, activities, camping, products] = await Promise.all([
      HeroSlide.find({ published: true }).sort({ displayOrder: 1, createdAt: -1 }).limit(4).lean(),
      getFeaturedDestinations(6),
      Activity.find({ status: "published", featured: true }).sort({ createdAt: -1 }).limit(6).lean(),
      getPlaces({ featured: true, limit: 6 }),
      AffiliateProduct.find({ status: "published", featured: true }).sort({ createdAt: -1 }).limit(6).lean()
    ]);
    return NextResponse.json({ data: { heroSlides, destinations, activities, camping, products }, localeSupport: ["ar", "fr", "en"] }, { headers });
  } catch {
    return NextResponse.json({ error: "MoroccanTrip home content is temporarily unavailable." }, { status: 503 });
  }
}
