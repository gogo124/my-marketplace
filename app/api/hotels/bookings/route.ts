import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import HotelBooking from "@/models/HotelBooking";
export const dynamic = "force-dynamic";
export async function GET() {
  const session = await getAuthSession();
  const userId = (session?.user as any)?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  await connectToDatabase();
  const data = await HotelBooking.find({ userId }).select("-paymentSecretKey -transactionId -providerResponse").sort({ createdAt: -1 }).limit(100).lean();
  return NextResponse.json({ data });
}
