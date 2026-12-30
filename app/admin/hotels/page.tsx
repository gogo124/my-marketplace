import AdminHotelRequests from "@/components/admin-hotel-requests";
import {getAdminPageSession} from "@/lib/admin";
import {connectToDatabase} from "@/lib/db";
import HotelBooking from "@/models/HotelBooking";
export const dynamic="force-dynamic";
export default async function AdminHotelsPage(){
 await getAdminPageSession();await connectToDatabase();
 const rows=await HotelBooking.find({}).sort({createdAt:-1}).limit(200).select("-paymentSecretKey -transactionId").lean();
 const bookings=rows as any[];
 const total=bookings.filter(x=>x.status==="CONFIRMED").reduce((s,x)=>s+Number(x.totalAmount||0),0);
 return <main className="space-y-6"><AdminHotelRequests/><section className="rounded-3xl bg-[#0b2b22] p-8 text-white"><p className="text-xs uppercase tracking-widest text-white/60">MoroccanTrip Admin</p><h1 className="mt-2 text-3xl font-black">Hotel reservations</h1><div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4"><div><p className="text-sm text-white/60">All bookings</p><b className="text-3xl">{bookings.length}</b></div><div><p className="text-sm text-white/60">Confirmed</p><b className="text-3xl">{bookings.filter(x=>x.status==="CONFIRMED").length}</b></div><div><p className="text-sm text-white/60">Pending</p><b className="text-3xl">{bookings.filter(x=>x.status==="PAYMENT_PENDING").length}</b></div><div><p className="text-sm text-white/60">Gross booking value</p><b className="text-3xl">{total.toFixed(0)} MAD</b></div></div></section><section className="overflow-x-auto rounded-2xl bg-white shadow-card"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Hotel","Guest email","Dates","Amount","Status","Reference"].map(x=><th key={x} className="p-4">{x}</th>)}</tr></thead><tbody>{bookings.map(x=><tr key={String(x._id)} className="border-t"><td className="p-4 font-semibold">{x.hotelName||x.hotelId}</td><td className="p-4">{x.holderEmail}</td><td className="p-4">{x.checkin} → {x.checkout}</td><td className="p-4">{x.totalAmount||"—"} {x.currency}</td><td className="p-4">{x.status}</td><td className="p-4">{x.bookingId||x.clientReference}</td></tr>)}</tbody></table>{!bookings.length&&<p className="p-8 text-center text-slate-500">No hotel bookings yet.</p>}</section></main>
}
