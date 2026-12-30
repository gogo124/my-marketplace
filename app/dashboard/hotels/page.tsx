import Link from "next/link";
import {getAuthSession} from "@/lib/auth";
import {connectToDatabase} from "@/lib/db";
import HotelBooking from "@/models/HotelBooking";
export const dynamic="force-dynamic";
export default async function MyHotelBookings(){
 const session=await getAuthSession();const userId=(session?.user as any)?.id;
 if(!userId)return <main className="mx-auto max-w-4xl p-10"><h1 className="text-3xl font-black">My hotel bookings</h1><p className="mt-4">Please sign in to view your bookings.</p><Link href="/login" className="mt-4 inline-block rounded-full bg-emerald-900 px-5 py-3 text-white">Sign in</Link></main>;
 await connectToDatabase();const rows=await HotelBooking.find({userId}).sort({createdAt:-1}).limit(100).select("-paymentSecretKey -transactionId").lean();
 return <main className="mx-auto max-w-5xl px-4 py-12"><h1 className="text-3xl font-black">My hotel bookings</h1><p className="mt-2 text-slate-500">Your MoroccanTrip hotel reservation history.</p><div className="mt-8 space-y-4">{(rows as any[]).map(x=><article key={String(x._id)} className="rounded-2xl bg-white p-6 shadow-card"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-xl font-bold">{x.hotelName||"Hotel reservation"}</h2><p className="mt-1 text-sm text-slate-500">{x.checkin} → {x.checkout}</p><p className="mt-2 text-sm">Reference: {x.bookingId||x.clientReference}</p></div><div className="text-right"><b>{x.totalAmount||"—"} {x.currency}</b><p className="mt-1 text-sm">{x.status}</p></div></div>{x.status==="CONFIRMED"&&<form action={`/api/hotels/bookings/${x.bookingId}`} method="post" className="mt-4"><input type="hidden" name="_method" value="PUT"/><p className="text-xs text-slate-500">To request cancellation, use the cancellation action in your booking support flow. Cancellation charges depend on the provider policy.</p></form>}</article>)}{!rows.length&&<div className="rounded-2xl bg-white p-10 text-center"><p>You have no hotel bookings yet.</p><Link href="/hotels" className="mt-4 inline-block rounded-full bg-emerald-900 px-5 py-3 text-white">Explore hotels</Link></div>}</div></main>
}
