import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import HotelBookingRequest from "@/models/HotelBookingRequest";
export const dynamic = "force-dynamic";
export async function GET() {
  const session = await getAuthSession();
  if ((session?.user as any)?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectToDatabase();
  const data = await HotelBookingRequest.find({}).sort({ createdAt: -1 }).limit(200).lean();
  return NextResponse.json({ data });
}
export async function PATCH(request: Request) {
  const session = await getAuthSession();
  if ((session?.user as any)?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json();
  if (typeof body?.reference !== "string" || !["NEW","CONTACTED","CONFIRMED","UNAVAILABLE","CANCELLED"].includes(body.status)) {
    return NextResponse.json({ error: "Invalid update." }, { status: 400 });
  }
  await connectToDatabase();
  const updated = await HotelBookingRequest.findOneAndUpdate({ reference: body.reference }, { status: body.status, adminNote: typeof body.adminNote === "string" ? body.adminNote.slice(0,2000) : "" }, { new: true });
  if (!updated) return NextResponse.json({ error: "Request not found." }, { status: 404 });
  return NextResponse.json({ success: true, data: updated });
}
