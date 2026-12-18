import { NextResponse } from "next/server";
import { getPublishedAffiliateProductBySlug } from "@/lib/affiliate-products";

export const runtime = "nodejs";
const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    if (!slug || slug.length > 120) return NextResponse.json({ error: "Invalid product." }, { status: 400 });
    const product = await getPublishedAffiliateProductBySlug(slug);
    if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });
    return NextResponse.json({ data: product }, { headers });
  } catch {
    return NextResponse.json({ error: "Product details are temporarily unavailable." }, { status: 503 });
  }
}
