import {NextResponse} from "next/server";
import {randomUUID} from "crypto";
import {connectToDatabase} from "@/lib/db";
import {getAuthSession} from "@/lib/auth";
import HotelBookingRequest from "@/models/HotelBookingRequest";
import {enforceHotelRateLimit,validStay} from "@/lib/nuitee";
import {isTrustedOrigin} from "@/lib/request-guard";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 if(!isTrustedOrigin(request))return NextResponse.json({error:"Invalid request origin."},{status:403});
 if(!enforceHotelRateLimit(request,5))return NextResponse.json({error:"Too many requests. Try again later."},{status:429});
 try{
  const b=await request.json();const {hotelId,hotelName,checkin,checkout,adults=2,rooms=1,firstName,lastName,email,phone,customerNote="",offerId,roomName="",boardName="",quotedPrice,currency="MAD",cancellationPolicy=null}=b||{};
  if(typeof hotelId!=="string"||!hotelId.trim()||typeof hotelName!=="string"||!hotelName.trim()||!validStay(checkin,checkout)||!Number.isInteger(adults)||adults<1||adults>8||!Number.isInteger(rooms)||rooms<1||rooms>6||typeof firstName!=="string"||firstName.trim().length<2||firstName.length>80||typeof lastName!=="string"||lastName.trim().length<2||lastName.length>80||typeof email!=="string"||!/^\\S+@\\S+\\.\\S+$/.test(email)||typeof phone!=="string"||phone.trim().length<6||phone.length>30||typeof offerId!=="string"||!offerId.trim()||offerId.length>500||typeof customerNote!=="string"||customerNote.length>1000){
   return NextResponse.json({error:"Please choose a room and complete all required guest details."},{status:400});
  }
  const session=await getAuthSession();await connectToDatabase();const reference="MTH-"+randomUUID().replace(/-/g,"").slice(0,10).toUpperCase();
  const saved=await HotelBookingRequest.create({reference,userId:(session?.user as any)?.id||null,hotelId:hotelId.trim(),hotelName:hotelName.trim().slice(0,180),checkin,checkout,adults,rooms,firstName:firstName.trim(),lastName:lastName.trim(),email:email.trim().toLowerCase(),phone:phone.trim(),customerNote:customerNote.trim(),offerId,roomName:String(roomName).slice(0,200),boardName:String(boardName).slice(0,120),cancellationPolicy,quotedPrice:typeof quotedPrice==="number"&&Number.isFinite(quotedPrice)?quotedPrice:null,currency:String(currency).slice(0,5),status:"NEW"});
  return NextResponse.json({success:true,reference:saved.reference,status:saved.status},{status:201});
 }catch{return NextResponse.json({error:"We could not submit your booking request. Please try again."},{status:500});}
}
