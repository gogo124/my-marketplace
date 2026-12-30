import { NextResponse } from "next/server";
import { enforceHotelRateLimit, nuiteeRequest } from "@/lib/nuitee";
export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ hotelId: string }> }) {
  if (!enforceHotelRateLimit(request, 30)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const { hotelId } = await params;
  if (!/^[a-zA-Z0-9_-]{2,100}$/.test(hotelId)) return NextResponse.json({ error: "Invalid hotel." }, { status: 400 });
  try {
    return NextResponse.json(await nuiteeRequest(`/data/hotel?hotelId=${encodeURIComponent(hotelId)}&timeout=8`));
  } catch (error: any) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status || 502 });
  }
}
