import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import HeroSlide from "@/models/HeroSlide";
import Destination from "@/models/Destination";
import Activity from "@/models/Activity";
import Place from "@/models/Place";
import AffiliateProduct from "@/models/AffiliateProduct";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export async function GET() {
  try {
    await connectToDatabase();
    const [heroSlides, destinations, activities, camping, products] = await Promise.all([
      HeroSlide.find({ published: true }).select("image mobileImage eyebrow title description ctaLabel ctaUrl displayOrder").sort({ displayOrder: 1, createdAt: -1 }).limit(4).lean(),
      Destination.find({ published: true, featured: true }).select("name slug location category shortDescription coverImage featured displayOrder").sort({ displayOrder: 1, createdAt: -1 }).limit(6).lean(),
      Activity.find({ status: "published", featured: true }).select("slug image title shortDescription category location price currency discountedPrice types featured").sort({ createdAt: -1 }).limit(6).lean(),
      Place.find({ status: "published", featured: true }).select("slug name image shortDescription location category price currency discountedPrice types features featured recommended").sort({ createdAt: -1 }).limit(6).lean(),
      AffiliateProduct.find({ status: "published", featured: true }).select("slug title image shortDescription price currency discountedPrice category brand badges features affiliateUrl featured recommended").sort({ createdAt: -1 }).limit(6).lean()
    ]);
    return NextResponse.json({ data: { heroSlides, destinations, activities, camping, products }, localeSupport: ["ar", "fr", "en"] }, { headers });
  } catch {
    return NextResponse.json({ error: "MoroccanTrip home content is temporarily unavailable." }, { status: 503 });
  }
}
