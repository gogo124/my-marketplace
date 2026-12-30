import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import HotelBooking from "@/models/HotelBooking";
import { enforceHotelRateLimit, nuiteeRequest } from "@/lib/nuitee";
import { isTrustedOrigin } from "@/lib/request-guard";
import { randomUUID } from "crypto";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!enforceHotelRateLimit(request, 8)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const session = await getAuthSession();
  const userId = (session?.user as any)?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to continue booking." }, { status: 401 });
  try {
    const body = await request.json();
    const { offerId, hotelId, hotelName, checkin, checkout, email } = body || {};
    if (typeof offerId !== "string" || offerId.length < 4 || offerId.length > 300 || typeof hotelId !== "string" ||
      typeof checkin !== "string" || typeof checkout !== "string" || typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ error: "Invalid booking details." }, { status: 400 });
    }
    const prebook: any = await nuiteeRequest("/rates/prebook", { method: "POST", booking: true, timeoutMs: 120000, body: { usePaymentSdk: true, offerId } });
    const data = prebook?.data;
    if (!data?.prebookId || !data?.transactionId || !data?.secretKey) return NextResponse.json({ error: "Provider did not return a complete payment session." }, { status: 502 });
    await connectToDatabase();
    const clientReference = randomUUID();
    await HotelBooking.create({
      userId, clientReference, prebookId: data.prebookId, transactionId: data.transactionId, paymentSecretKey: data.secretKey,
      offerId, hotelId, hotelName: typeof hotelName === "string" ? hotelName.slice(0,180) : "",
      checkin, checkout, currency: data.currency || "MAD", totalAmount: Number(data.price) || null,
      status: "PAYMENT_PENDING", holderEmail: email.trim().toLowerCase(),
      cancellationPolicy: data.roomTypes?.[0]?.rates?.[0]?.cancellationPolicies || null
    });
    return NextResponse.json({
      clientReference, prebookId: data.prebookId, transactionId: data.transactionId, secretKey: data.secretKey,
      price: data.price, currency: data.currency, paymentTypes: data.paymentTypes,
      cancellationPolicy: data.roomTypes?.[0]?.rates?.[0]?.cancellationPolicies || null,
      paymentPublicKey: process.env.NUITEE_PAYMENT_PUBLIC_KEY || "sandbox"
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Could not prebook this rate.", code: error.code }, { status: error.status || 502 });
  }
}
