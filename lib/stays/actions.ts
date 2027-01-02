import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongodb";
import {
  canChange,
  check,
  inventory,
  quote,
  shift,
  today,
  validDate,
  type Booking,
  type Stay,
  type Message,
} from "./domain";
import { db, ensureIndexes, event, type Actor, type Database } from "./store";
import { id, integer, listing, object, phone, str } from "./validation";

export type Result = { id: string; mail: string[] };
const result = (id: string, mail: string[] = []): Result => ({ id, mail });
const now = () => new Date().toISOString();

// All inventory-changing transactions write the same property before reading availability.
// A competing writer retries with a new snapshot, including newly confirmed nights.
async function lock(d: Database, session: ClientSession, stayId: string) {
  const stay = await d.stays.findOneAndUpdate(
    { _id: stayId },
    { $inc: { seq: 1 } },
    { session, returnDocument: "after" },
  );
  check(stay, "missing", 404);
  return stay;
}
async function queue(d: Database, session: ClientSession, actor: Actor, booking: Booking) {
  const recipients = { guest: booking.user, owner: booking.owner };
  const entries: Message[] = (["guest", "owner"] as const).map((audience) => ({
    _id: randomUUID(),
    booking: booking._id,
    property: booking.name,
    recipient: recipients[audience],
    created: booking.updated,
    seen: recipients[audience] === actor.id,
    status: booking.status,
    audience,
    state: "queued",
    at: now(),
  }));
  await d.mail.insertMany(entries, { session });
  return result(
    booking._id,
    entries.map((x) => x._id),
  );
}
async function reserved(
  d: Database,
  session: ClientSession,
  stayId: string,
  start: string,
  end: string,
  roomId: string,
) {
  return d.bookings
    .find(
      { stayId, roomId, status: "confirmed", end: { $gt: start }, start: { $lt: end } },
      { session, projection: { roomId: 1, units: 1, status: 1, start: 1, end: 1 } },
    )
    .toArray();
}

export async function execute(actor: Actor, input: unknown): Promise<Result> {
  const p = object(input),
    action = str(p.action);
  const d = await db();
  await ensureIndexes(d);
  if (action === "seen") {
    check(Array.isArray(p.ids) && p.ids.length > 0 && p.ids.length <= 20);
    const ids = p.ids.map(id);
    await d.mail.updateMany(
      { recipient: actor.id, _id: { $in: ids }, seen: false },
      { $set: { seen: true } },
    );
    return result(ids[0]);
  }
  return d.client.withSession((session) =>
    session.withTransaction(
      async () => {
        const audit = async (subject: string, what = action) => {
          await d.events.insertOne(event(actor, what, subject), { session });
        };
        if (action === "save") {
          check(actor.partner, "denied", 403);
          const data = listing(p.stay),
            stamp = now();
          if (actor.campOnly) check(data.kind === "camp", "denied", 403);
          if (!p.id) {
            const campSlug = typeof p.campSlug === "string" ? p.campSlug : "";
            if (actor.campOnly || campSlug) {
              check(data.kind === "camp" && campSlug, "denied", 403);
              const database = d.client.db("my-marketplace");
              const grant = await database
                .collection("camping_requests")
                .findOne(
                  { account: actor.id, status: "approved", kind: { $ne: "report" }, slug: campSlug },
                  { session },
                );
              check(grant, "denied", 403);
              const link = await database
                .collection("camping_sites")
                .updateOne(
                  {
                    slug: campSlug,
                    partnerId: grant.id,
                    status: "published",
                    inventoryLinked: { $ne: true },
                  },
                  { $set: { inventoryLinked: true } },
                  { session },
                );
              check(link.matchedCount && !(await d.stays.findOne({ campSlug }, { session })), "stale", 409);
            }
            const stay: Stay = {
              ...data,
              ...(campSlug ? { campSlug } : {}),
              _id: randomUUID(),
              owner: actor.id,
              publication: "review",
              revision: 1,
              seq: 0,
              commission: 0,
              modified: stamp,
              feedback: "",
            };
            await d.stays.insertOne(stay, { session });
            await audit(stay._id, "submit");
            return result(stay._id);
          }
          const old = await lock(d, session, id(p.id));
          if (old.campSlug) check(data.kind === "camp", "denied", 403);
          check(old.owner === actor.id || actor.admin, "denied", 403);
          check(old.revision === p.revision, "stale", 409);
          check(old.publication !== "suspended" || actor.admin, "denied", 403);
          const active = await d.bookings
            .find(
              { stayId: old._id, status: { $in: ["pending", "confirmed"] }, end: { $gt: today() } },
              { session },
            )
            .toArray();
          for (const b of active) {
            const room = data.rooms.find((r) => r.id === b.roomId);
            check(room && room.capacity * b.units >= b.guests, "inUse", 409);
            if (b.status === "confirmed") {
              for (let day = b.start; day < b.end; day = shift(day, 1)) {
                if (day >= today()) check(inventory(room, day, active).left >= 0, "inUse", 409);
              }
            }
          }
          // Stock and rate updates can go live immediately. Content edits require renewed approval.
          const content = (s: typeof data) =>
            JSON.stringify([
              s.name,
              s.kind,
              s.address,
              s.town,
              s.description,
              s.lat,
              s.lng,
              s.photos,
              s.amenities,
              s.contact,
              s.arrival,
              s.departure,
              s.cancellationDays,
              s.rooms.map((r) => [r.id, r.name, r.beds, r.photos, r.capacity]),
            ]);
          const publication =
            old.publication === "suspended"
              ? "suspended"
              : old.publication === "published" && content(old) === content(data)
                ? "published"
                : "review";
          await d.stays.updateOne(
            { _id: old._id },
            { $set: { ...data, publication, modified: stamp }, $inc: { revision: 1 } },
            { session },
          );
          await audit(old._id);
          return result(old._id);
        }
        if (action === "moderate") {
          check(actor.admin, "denied", 403);
          const stay = await lock(d, session, id(p.id));
          check(p.revision === stay.revision, "stale", 409);
          const publication = p.publication;
          check(
            publication === "published" ||
              publication === "suspended" ||
              publication === "changes" ||
              publication === "review",
          );
          const commission = integer(p.commission, 0, 100);
          await d.stays.updateOne(
            { _id: stay._id },
            {
              $set: { publication, commission, modified: now(), feedback: str(p.feedback ?? "", 0, 500) },
              $inc: { revision: 1 },
            },
            { session },
          );
          await audit(stay._id, publication + " · " + commission + "%");
          return result(stay._id);
        }
        if (action === "book") {
          const stayId = id(p.id),
            key = id(p.key);
          const stay = await lock(d, session, stayId);
          const duplicate = await d.bookings.findOne({ key, user: actor.id }, { session });
          if (duplicate) {
            check(
              duplicate.stayId === stayId &&
                duplicate.start === p.start &&
                duplicate.end === p.end &&
                duplicate.roomId === p.roomId &&
                duplicate.units === p.units &&
                duplicate.guests === p.guests,
              "duplicate",
              409,
            );
            return result(duplicate._id);
          }
          check(stay.owner !== actor.id && !actor.admin, "self", 403);
          check(stay.publication === "published" && stay.revision === p.revision, "stale", 409);
          const start = p.start,
            end = p.end;
          check(validDate(start) && validDate(end), "period");
          const room = stay.rooms.find((r) => r.id === p.roomId);
          check(room, "missing", 404);
          const units = integer(p.units, 1, 10),
            guests = integer(p.guests, units, 100);
          const busy = await reserved(d, session, stayId, start, end, room.id);
          const price = quote(room, stay, { start, end, guests, units }, busy);
          check(price, "sold", 409);
          check(price.total === p.total, "stale", 409);
          check(
            !(await d.bookings.findOne(
              {
                user: actor.id,
                stayId,
                roomId: room.id,
                status: { $in: ["pending", "confirmed"] },
                start: { $lt: end },
                end: { $gt: start },
              },
              { session },
            )),
            "duplicate",
            409,
          );
          const booking: Booking = {
            _id: "MT-" + randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase(),
            key,
            name: stay.name,
            town: stay.town,
            stayId,
            owner: stay.owner,
            user: actor.id,
            roomId: room.id,
            roomName: room.name,
            start,
            end,
            guests,
            units,
            ...price,
            commission: Math.round(price.total * stay.commission) / 100,
            paid: false,
            cancelBy: shift(start, -stay.cancellationDays),
            status: "pending",
            created: now(),
            updated: now(),
            guest: str(p.guest, 2, 90),
            phone: phone(p.phone),
            email: actor.email,
            note: str(p.note ?? "", 0, 500),
            lang: p.lang === "en" || p.lang === "fr" ? p.lang : "ar",
          };
          await d.bookings.insertOne(booking, { session });
          await audit(booking._id);
          return queue(d, session, actor, booking);
        }
        const ref = id(p.id);
        const b = await d.bookings.findOne({ _id: ref }, { session });
        check(b, "missing", 404);
        const guest = b.user === actor.id,
          host = b.owner === actor.id;
        check(guest || (host && actor.partner) || actor.admin, "denied", 403);
        const patch = async (fields: Partial<Booking>, what = action) => {
          const changed = await d.bookings.updateOne(
            { _id: ref, status: b.status },
            { $set: { ...fields, updated: now() } },
            { session },
          );
          check(changed.matchedCount, "stale", 409);
          await audit(ref, what);
        };
        if (action === "status") {
          const next = p.status;
          check(
            next === "confirmed" ||
              next === "declined" ||
              next === "cancelled" ||
              next === "completed" ||
              next === "noShow",
          );
          check(canChange(b, next, actor.admin ? "admin" : host ? "host" : "guest"), "transition", 409);
          const stay = await lock(d, session, b.stayId);
          if (next === "confirmed") {
            check(stay.publication === "published", "stale", 409);
            const room = stay.rooms.find((r) => r.id === b.roomId);
            const busy = await reserved(d, session, b.stayId, b.start, b.end, b.roomId);
            check(room && quote(room, stay, b, busy), "sold", 409);
          }
          const { contact, address, lat, lng, arrival, departure } = stay;
          await patch(
            next === "confirmed"
              ? { status: next, arrivalInfo: { contact, address, lat, lng, arrival, departure } }
              : { status: next },
            next,
          );
          return queue(d, session, actor, { ...b, status: next });
        }
        if (action === "review") {
          check(guest && b.status === "completed" && b.end <= today() && !b.review, "denied", 403);
          await patch({
            review: {
              rating: integer(p.rating, 1, 5),
              comment: str(p.comment, 3, 1200),
              hidden: false,
              reply: "",
              date: now(),
            },
          });
        } else if (action === "reply") {
          check(host && b.review && !b.review.hidden, "denied", 403);
          await patch({ review: { ...b.review, reply: str(p.reply, 1, 1000) } });
        } else if (action === "hide") {
          check(actor.admin && b.review && typeof p.hidden === "boolean", "denied", 403);
          await patch({ review: { ...b.review, hidden: p.hidden } }, p.hidden ? "hide" : "restore");
        } else if (action === "paid") {
          check(actor.admin && b.status === "completed" && typeof p.paid === "boolean", "denied", 403);
          await patch({ paid: p.paid }, p.paid ? "settled" : "unsettled");
        } else if (action === "complaint") {
          check(guest && !b.complaint, "denied", 403);
          await patch({ complaint: { text: str(p.text, 5, 1500), resolved: false } });
        } else if (action === "resolve") {
          check(actor.admin && b.complaint, "denied", 403);
          await patch({ complaint: { ...b.complaint, resolved: true } });
        } else check(false);
        return result(ref);
      },
      { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } },
    ),
  );
}
