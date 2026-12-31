import { getBrevoConfig } from "@/lib/brevo";
import User from "@/models/User";
import { db, isMailReady } from "./store";
import { mad, type Status } from "./domain";

const labels: Record<Status, string[]> = {
  pending: ["طلب في انتظار الموافقة", "Demande en attente", "Request pending"],
  confirmed: ["حجز مؤكد", "Séjour confirmé", "Stay confirmed"],
  cancelled: ["تم إلغاء الحجز", "Séjour annulé", "Stay cancelled"],
  declined: ["تعذر قبول الطلب", "Demande refusée", "Request declined"],
  completed: ["اكتملت الإقامة", "Séjour terminé", "Stay completed"],
  noShow: ["عدم الحضور", "Non-présentation", "No-show"],
};
export async function deliver(id: string) {
  if (!isMailReady()) return false;
  const d = await db();
  const item = await d.mail.findOneAndUpdate(
    {
      _id: id,
      $or: [
        { state: { $in: ["queued", "failed"] } },
        { state: "sending", at: { $lt: new Date(Date.now() - 600000).toISOString() } },
      ],
    },
    { $set: { state: "sending", at: new Date().toISOString() } },
    { returnDocument: "after" },
  );
  if (!item) return false;
  let ok = false;
  try {
    const booking = await d.bookings.findOne({ _id: item.booking });
    if (!booking) throw Error();
    const guest = item.audience === "guest";
    const to = guest ? booking.email : (await User.findById(booking.owner).select("email").lean())?.email;
    if (!to) throw Error();
    const { apiKey, appUrl, senderEmail, senderName } = getBrevoConfig();
    const l = booking.lang === "ar" ? 0 : booking.lang === "fr" ? 1 : 2;
    const status = labels[booking.status][l];
    const url =
      appUrl + (guest ? "/dashboard/stays" : "/host/stays") + "?lang=" + booking.lang + "&ref=" + booking._id;
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(7000),
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email: to }],
        subject: "Moroccan Trip · " + status + " · " + booking._id,
        textContent: [
          booking.name,
          status,
          booking._id,
          booking.start + " → " + booking.end,
          mad(booking.total, booking.lang),
          ["الدفع عند الوصول", "Paiement sur place", "Pay at the property"][l],
          url,
        ].join("\n"),
      }),
    });
    ok = res.ok;
  } catch {
    ok = false;
  }
  await d.mail.updateOne(
    { _id: id },
    { $set: { state: ok ? "sent" : "failed", at: new Date().toISOString() } },
  );
  return ok;
}
