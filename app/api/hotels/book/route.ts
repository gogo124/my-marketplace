import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import HotelBooking from "@/models/HotelBooking";
import { enforceHotelRateLimit, nuiteeRequest } from "@/lib/nuitee";
import { isTrustedOrigin } from "@/lib/request-guard";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!enforceHotelRateLimit(request, 5)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const session = await getAuthSession();
  const userId = (session?.user as any)?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  try {
    const body = await request.json();
    const { clientReference, firstName, lastName, email } = body || {};
    if (typeof clientReference !== "string" || !/^[0-9a-f-]{36}$/i.test(clientReference) ||
      typeof firstName !== "string" || firstName.trim().length < 1 || firstName.length > 80 ||
      typeof lastName !== "string" || lastName.trim().length < 1 || lastName.length > 80 ||
      typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ error: "Please provide valid guest details." }, { status: 400 });
    }
    await connectToDatabase();
    const booking = await HotelBooking.findOne({ clientReference, userId });
    if (!booking) return NextResponse.json({ error: "Booking session not found." }, { status: 404 });
    if (booking.status === "CONFIRMED" && booking.bookingId) return NextResponse.json({ bookingId: booking.bookingId, status: booking.status, duplicate: true });
    if (booking.status !== "PAYMENT_PENDING") return NextResponse.json({ error: "This booking cannot be confirmed." }, { status: 409 });
    const payload: any = await nuiteeRequest("/rates/book", { method: "POST", booking: true, timeoutMs: 120000, body: {
      prebookId: booking.prebookId,
      holder: { firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim().toLowerCase() },
      payment: { method: "TRANSACTION_ID", transactionId: booking.transactionId },
      guests: [{ occupancyNumber: 1, firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim().toLowerCase() }]
    } });
    const data = payload?.data || payload;
    booking.bookingId = data.bookingId;
    booking.status = data.status === "CONFIRMED" ? "CONFIRMED" : "UNKNOWN";
    booking.providerResponse = { hotelConfirmationCode: data.hotelConfirmationCode, status: data.status };
    booking.guestSummary = { firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim().toLowerCase() };
    booking.paymentSecretKey = "consumed";
    await booking.save();
    return NextResponse.json({ bookingId: data.bookingId, hotelConfirmationCode: data.hotelConfirmationCode, status: booking.status, hotel: data.hotel, price: data.price, currency: data.currency });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Booking confirmation failed.", code: error.code }, { status: error.status || 502 });
  }
}
