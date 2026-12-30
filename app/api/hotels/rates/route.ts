import { NextResponse } from "next/server";
import { enforceHotelRateLimit, nuiteeRequest, validStay } from "@/lib/nuitee";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!enforceHotelRateLimit(request, 20)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  try {
    const body = await request.json();
    const { placeId, hotelIds, countryCode, cityName, checkin, checkout, occupancies, currency = "MAD", guestNationality = "MA" } = body || {};
    if (!validStay(checkin, checkout) || !Array.isArray(occupancies) || occupancies.length < 1 || occupancies.length > 8 ||
      occupancies.some((x: any) => !Number.isInteger(x.adults) || x.adults < 1 || x.adults > 8 || (x.children && (!Array.isArray(x.children) || x.children.length > 6)))) {
      return NextResponse.json({ error: "Invalid dates or room occupancy." }, { status: 400 });
    }
    if (!(typeof placeId === "string" && placeId.length <= 200) && !(typeof countryCode === "string" && /^[A-Z]{2}$/.test(countryCode)) && !(Array.isArray(hotelIds) && hotelIds.length > 0 && hotelIds.length <= 100 && hotelIds.every((x: unknown) => typeof x === "string"))) {
      return NextResponse.json({ error: "Choose a destination or hotel." }, { status: 400 });
    }
    const payload = await nuiteeRequest("/hotels/rates", { method: "POST", body: {
      ...(placeId ? { placeId } : countryCode ? { countryCode, ...(typeof cityName === "string" ? { cityName } : {}) } : { hotelIds }), checkin, checkout, occupancies, currency, guestNationality,
      roomMapping: true, maxRatesPerHotel: 1, includeHotelData: true
    }, timeoutMs: 25000 });
    return NextResponse.json(payload);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Hotel search failed.", code: error.code }, { status: error.status || 502 });
  }
}
