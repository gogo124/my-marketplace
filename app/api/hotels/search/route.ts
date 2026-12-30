import { NextResponse } from "next/server";
import { enforceHotelRateLimit, nuiteeRequest, validStay } from "@/lib/nuitee";

export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!enforceHotelRateLimit(request, 20)) return NextResponse.json({ error: "Too many searches. Please try again shortly." }, { status: 429 });
  try {
    const body = await request.json();
    const placeId = typeof body.placeId === "string" ? body.placeId.trim() : "";
    const checkin = body.checkin;
    const checkout = body.checkout;
    const rooms = Number(body.rooms || 1);
    const adults = Number(body.adults || 2);
    const children = Array.isArray(body.children) ? body.children.map(Number) : [];
    if (!placeId || placeId.length > 250 || !validStay(checkin, checkout) || !Number.isInteger(rooms) || rooms < 1 || rooms > 8 || !Number.isInteger(adults) || adults < 1 || adults > 16 || children.length > 8 || children.some((age: number) => !Number.isInteger(age) || age < 0 || age > 17)) {
      return NextResponse.json({ error: "Please check the destination, dates and guest details." }, { status: 400 });
    }
    const occupancies = Array.from({ length: rooms }, (_, index) => ({
      adults: Math.max(1, Math.floor(adults / rooms) + (index < adults % rooms ? 1 : 0)),
      ...(children.length ? { children: children.map((age: number) => ({ age })) } : {})
    }));
    const result = await nuiteeRequest<{ data?: unknown[] }>("/hotels/rates", {
      method: "POST",
      timeoutMs: 12000,
      body: { placeId, checkin, checkout, occupancies, currency: "MAD", guestNationality: "MA", maxRatesPerHotel: 1, includeHotelData: true }
    });
    return NextResponse.json({ hotels: result.data ?? [], checkin, checkout, currency: "MAD" });
  } catch (error) {
    const status = typeof (error as any)?.status === "number" ? (error as any).status : 502;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Hotel search failed." }, { status: Math.min(status, 503) });
  }
}
