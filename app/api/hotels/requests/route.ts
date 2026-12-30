import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { connectToDatabase } from "@/lib/db";
import { getAuthSession } from "@/lib/auth";
import HotelBookingRequest from "@/models/HotelBookingRequest";
import { enforceHotelRateLimit } from "@/lib/nuitee";
import { isTrustedOrigin } from "@/lib/request-guard";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!enforceHotelRateLimit(request, 5)) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  try {
    const body = await request.json();
    const { hotelId, hotelName, checkin, checkout, adults = 2, rooms = 1, firstName, lastName, email, phone, customerNote = "", quotedPrice, currency = "MAD" } = body || {};
    const validDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
    if (typeof hotelId !== "string" || !hotelId.trim() || typeof hotelName !== "string" || !hotelName.trim() ||
      !validDate(checkin) || !validDate(checkout) || Date.parse(checkout) <= Date.parse(checkin) ||
      !Number.isInteger(adults) || adults < 1 || adults > 8 || !Number.isInteger(rooms) || rooms < 1 || rooms > 8 ||
      typeof firstName !== "string" || firstName.trim().length < 2 || firstName.length > 80 ||
      typeof lastName !== "string" || lastName.trim().length < 2 || lastName.length > 80 ||
      typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email) ||
      typeof phone !== "string" || phone.trim().length < 6 || phone.length > 30 ||
      typeof customerNote !== "string" || customerNote.length > 1000) {
      return NextResponse.json({ error: "Please complete all required fields with valid details." }, { status: 400 });
    }
    const session = await getAuthSession();
    await connectToDatabase();
    const reference = "MTH-" + randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    const requestRecord = await HotelBookingRequest.create({
      reference, userId: (session?.user as any)?.id || null, hotelId: hotelId.trim(), hotelName: hotelName.trim().slice(0,180),
      checkin, checkout, adults, rooms, firstName: firstName.trim(), lastName: lastName.trim(),
      email: email.trim().toLowerCase(), phone: phone.trim(), customerNote: customerNote.trim(),
      quotedPrice: typeof quotedPrice === "number" && Number.isFinite(quotedPrice) ? quotedPrice : null,
      currency: typeof currency === "string" ? currency.slice(0,5) : "MAD", status: "NEW"
    });
    return NextResponse.json({ success: true, reference: requestRecord.reference, status: requestRecord.status }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "We could not submit your booking request. Please try again." }, { status: 500 });
  }
}
