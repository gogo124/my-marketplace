import { randomUUID } from "node:crypto";
import { connectToDatabase } from "@/lib/db";
import { isBrevoConfigured } from "@/lib/brevo";
import User from "@/models/User";
import {
  check,
  shift,
  today,
  type Allocation,
  type Audit,
  type Booking,
  type Message,
  type PublicStay,
  type Stay,
  type StayNotice,
  type Workspace,
} from "./domain";

export type Actor = {
  id: string;
  admin: boolean;
  partner: boolean;
  campOnly?: boolean;
  email: string;
  name: string;
};
export async function activeUser(userId: string): Promise<Actor> {
  check(/^[a-f\d]{24}$/i.test(userId), "login", 401);
  await connectToDatabase();
  const user = await User.findById(userId).select("role accountStatus email name stayPartnerStatus").lean();
  check(user && user.accountStatus !== "disabled", "login", 401);
  // Existing hosts must retain access to reservations created before the approval workflow.
  const partner =
    user.role === "admin" ||
    user.stayPartnerStatus === "approved" ||
    (user.stayPartnerStatus !== "rejected" && !!(await mongooseStayOwner(userId)));
  const camp =
    !partner &&
    !!(await (
      await connectToDatabase()
    ).connection
      .db!.collection("camping_requests")
      .findOne({ account: userId, status: "approved", kind: { $ne: "report" } }, { projection: { _id: 1 } }));
  return {
    id: userId,
    admin: user.role === "admin",
    partner: partner || camp,
    campOnly: camp,
    email: user.email,
    name: user.name,
  };
}
async function mongooseStayOwner(userId: string) {
  const mongoose = await connectToDatabase();
  return mongoose.connection
    .db!.collection("mt_stays")
    .findOne({ owner: userId, campSlug: { $exists: false } }, { projection: { _id: 1 } });
}
export async function db() {
  const mongoose = await connectToDatabase();
  const db = mongoose.connection.db!;
  return {
    client: mongoose.connection.getClient(),
    stays: db.collection<Stay>("mt_stays"),
    bookings: db.collection<Booking>("mt_stay_bookings"),
    events: db.collection<Audit>("mt_stay_events"),
    mail: db.collection<Message>("mt_stay_mail"),
  };
}
export type Database = Awaited<ReturnType<typeof db>>;
let ready: Promise<unknown> | undefined;
export async function ensureIndexes(d: Database) {
  ready ??= Promise.all([
    d.stays.createIndex({ publication: 1, modified: -1 }),
    d.stays.createIndex({ owner: 1 }),
    d.bookings.createIndex({ user: 1, key: 1 }, { unique: true }),
    d.bookings.createIndex({ owner: 1, created: -1 }),
    d.bookings.createIndex({ stayId: 1, status: 1, end: 1, start: 1 }),
    d.bookings.createIndex({ created: -1 }),
    d.events.createIndex({ at: -1 }),
    d.mail.createIndex({ state: 1, at: 1 }),
    d.mail.createIndex({ recipient: 1, seen: 1, created: -1 }),
  ]).catch((err) => {
    ready = undefined;
    throw err;
  });
  await ready;
}
export function isMailReady() {
  return isBrevoConfigured() && (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production");
}

export async function searchStays(
  propertyId?: string,
  related?: { town: string; exclude: string },
): Promise<PublicStay[]> {
  const { stays, bookings } = await db();
  const now = today();
  const rows = await stays
    .find(
      {
        publication: "published",
        ...(propertyId
          ? { _id: propertyId }
          : related
            ? { town: related.town, _id: { $ne: related.exclude } }
            : {}),
      },
      { projection: { owner: 0, feedback: 0, contact: 0, seq: 0, commission: 0 } },
    )
    .sort({ modified: -1 })
    .limit(related ? 12 : 0)
    .toArray();
  if (!rows.length) return [];
  const ids = rows.map((r) => r._id);
  const [reserved, ratings] = await Promise.all([
    bookings
      .aggregate<{ _id: { stayId: string; roomId: string; day: string }; units: number }>([
        { $match: { stayId: { $in: ids }, status: "confirmed", end: { $gt: now } } },
        {
          $project: {
            stayId: 1,
            roomId: 1,
            units: 1,
            start: { $toDate: "$start" },
            days: { $range: [0, { $size: "$prices" }] },
          },
        },
        { $unwind: "$days" },
        {
          $group: {
            _id: {
              stayId: "$stayId",
              roomId: "$roomId",
              day: {
                $dateToString: {
                  format: "%Y-%m-%d",
                  date: { $add: ["$start", { $multiply: ["$days", 86400000] }] },
                },
              },
            },
            units: { $sum: "$units" },
          },
        },
      ])
      .toArray(),
    bookings
      .aggregate<{ _id: string; count: number; rating: number }>([
        { $match: { stayId: { $in: ids }, status: "completed", "review.hidden": false } },
        { $group: { _id: "$stayId", count: { $sum: 1 }, rating: { $avg: "$review.rating" } } },
      ])
      .toArray(),
  ]);
  const reviews = propertyId
    ? await bookings
        .find(
          { stayId: propertyId, status: "completed", "review.hidden": false },
          { projection: { _id: 0, review: 1 } },
        )
        .sort({ "review.date": -1 })
        .limit(50)
        .toArray()
    : [];
  const byStay = new Map<string, Allocation[]>();
  for (const {
    _id: { stayId, roomId, day },
    units,
  } of reserved) {
    const busy = byStay.get(stayId) ?? [];
    if (day >= now) busy.push({ stayId, roomId, units, start: day, end: shift(day, 1), status: "confirmed" });
    byStay.set(stayId, busy);
  }
  const scores = new Map(ratings.map((r) => [r._id, r]));
  return rows.map((s) => {
    const score = scores.get(s._id);
    return {
      _id: s._id,
      revision: s.revision,
      kind: s.kind,
      name: s.name,
      town: s.town,
      lat: s.lat,
      lng: s.lng,
      fee: s.fee,
      amenities: s.amenities,
      arrival: s.arrival,
      departure: s.departure,
      cancellationDays: s.cancellationDays,
      description: propertyId ? s.description : "",
      address: propertyId ? s.address : "",
      photos: propertyId ? s.photos : s.photos.slice(0, 1),
      rooms: propertyId ? s.rooms : s.rooms.map((r) => ({ ...r, photos: [] })),
      rating: score ? Math.round(score.rating * 10) / 10 : 0,
      count: score?.count ?? 0,
      busy: byStay.get(s._id) ?? [],
      reviews: reviews.flatMap((r) => (r.review ? [r.review] : [])),
    };
  });
}
export async function inbox(actor: Actor) {
  const { mail } = await db();
  const [items, unread] = await Promise.all([
    mail
      .find<StayNotice>(
        { recipient: actor.id },
        { projection: { _id: 1, booking: 1, property: 1, created: 1, seen: 1, status: 1, audience: 1 } },
      )
      .sort({ seen: 1, created: -1 })
      .limit(20)
      .toArray(),
    mail.countDocuments({ recipient: actor.id, seen: false }),
  ]);
  return { items, unread };
}
export async function workspace(
  actor: Actor,
  scope: "guest" | "host" | "admin",
  page = 1,
  filter = "",
  stayId = "",
  reference = "",
): Promise<Workspace> {
  const admin = scope === "admin",
    host = scope === "host";
  check(admin ? actor.admin : scope !== "host" || actor.partner, "denied", 403);
  const d = await db();
  const states = ["pending", "confirmed", "declined", "cancelled", "completed", "noShow"] as const;
  const status = states.find((x) => x === filter);
  const where = {
    ...(admin ? {} : host ? { owner: actor.id } : { user: actor.id }),
    ...(status ? { status } : {}),
    ...(admin && filter === "issues" ? { "complaint.resolved": false } : {}),
    ...(stayId ? { stayId } : {}),
    ...(reference ? { _id: reference } : {}),
  };
  const [stays, bookings, events, mail, total] = await Promise.all([
    admin || host
      ? d.stays
          .find(admin ? {} : { owner: actor.id })
          .sort({ modified: -1 })
          .toArray()
      : [],
    d.bookings
      .find(where, {
        projection: {
          key: 0,
          ...(admin ? {} : { owner: 0, user: 0 }),
          ...(host ? { complaint: 0 } : {}),
          ...(!admin && !host ? { paid: 0, commission: 0 } : {}),
        },
      })
      .sort({ created: -1 })
      .skip((page - 1) * 30)
      .limit(30)
      .toArray(),
    admin ? d.events.find().sort({ at: -1 }).limit(80).toArray() : [],
    admin
      ? d.mail
          .find({ state: { $ne: "sent" } })
          .sort({ at: -1 })
          .limit(60)
          .toArray()
      : [],
    d.bookings.countDocuments(where),
  ]);
  if (scope === "guest") for (const b of bookings) if (b.status !== "confirmed") delete b.arrivalInfo;
  return { stays, bookings, events, mail, total, page, emailReady: isMailReady() };
}
export async function totals(actor: Actor, admin: boolean) {
  check(admin ? actor.admin : actor.partner, "denied", 403);
  const d = await db();
  return d.bookings
    .aggregate<{ _id: string; count: number; gross: number; balance: number }>([
      { $match: admin ? {} : { owner: actor.id } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          gross: { $sum: "$total" },
          balance: { $sum: { $cond: ["$paid", 0, "$commission"] } },
        },
      },
    ])
    .toArray();
}
export const event = (actor: Actor, action: string, subject: string): Audit => ({
  _id: randomUUID(),
  actor: actor.id,
  subject,
  action,
  at: new Date().toISOString(),
});
