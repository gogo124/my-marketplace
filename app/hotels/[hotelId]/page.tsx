import HotelDetailClient from "@/components/hotel-detail-client";
export default async function HotelDetailPage({params,searchParams}:{params:Promise<{hotelId:string}>;searchParams:Promise<{checkin?:string;checkout?:string;adults?:string;rooms?:string}>}) {
 const {hotelId}=await params;const q=await searchParams;
 return <HotelDetailClient hotelId={hotelId} checkin={q.checkin||""} checkout={q.checkout||""} adults={Math.max(1,Math.min(8,Number(q.adults)||2))} rooms={Math.max(1,Math.min(6,Number(q.rooms)||1))}/>;
}
