import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import HotelBooking from "@/models/HotelBooking";
import { nuiteeRequest } from "@/lib/nuitee";
import { isTrustedOrigin } from "@/lib/request-guard";
export const dynamic = "force-dynamic";
export async function PUT(request:Request,{params}:{params:Promise<{bookingId:string}>}) {
 if(!isTrustedOrigin(request))return NextResponse.json({error:"Invalid request origin."},{status:403});
 const session=await getAuthSession();const userId=(session?.user as any)?.id;
 if(!userId)return NextResponse.json({error:"Unauthorized."},{status:401});
 const {bookingId}=await params;if(!bookingId||bookingId.length>100)return NextResponse.json({error:"Invalid booking reference."},{status:400});
 await connectToDatabase();
 const booking=await HotelBooking.findOne({bookingId,userId});
 if(!booking)return NextResponse.json({error:"Booking not found."},{status:404});
 if(booking.status!=="CONFIRMED")return NextResponse.json({error:"Only confirmed bookings can be cancelled."},{status:409});
 try{
  const result:any=await nuiteeRequest(`/bookings/${encodeURIComponent(bookingId)}?timeout=12`,{method:"PUT",booking:true,timeoutMs:20000});
  const data=result?.data||result||{};
  const status=data.status||data.bookingStatus||"CANCELLED";
  booking.status=status==="CANCELLED_WITH_CHARGES"?"CANCELLED_WITH_CHARGES":"CANCELLED";
  booking.providerResponse={...(booking.providerResponse as any||{}),cancellation:data};
  await booking.save();
  return NextResponse.json({status:booking.status,cancellation:data});
 }catch(error:any){return NextResponse.json({error:error.message||"Cancellation failed.",code:error.code},{status:error.status||502});}
}
