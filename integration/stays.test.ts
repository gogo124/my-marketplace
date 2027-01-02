import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import {
  canChange,
  datesOk,
  minQuote,
  nightlyFrom,
  parseSearch,
  queryString,
  quote,
  shift,
  today,
  type PublicStay,
  type Room,
} from "../lib/stays/domain";
import { execute } from "../lib/stays/actions";
import { db, searchStays, workspace, totals, activeUser, inbox } from "../lib/stays/store";
import { rules } from "../lib/stays/validation";
import User from "../models/User";

const day = today(),
  start = shift(day, 10),
  end = shift(start, 2);
const photos = ["https://res.cloudinary.com/testing/image/upload/v1/local.webp"];
const room: Room = {
  id: "test-room",
  name: "Twin",
  capacity: 2,
  rate: 400,
  stock: 2,
  photos,
  beds: "2 beds",
  rules: [{ start, end: shift(start, 1), rate: 500, stock: 2, discount: 10 }],
};
const sample = {
  rooms: [room],
  name: "Local test",
  kind: "auberge",
  town: "Imlil",
  address: "Test address",
  lat: 31.14,
  lng: -7.91,
  contact: "+212600000000",
  description: "A local fixture in an isolated test database.",
  photos,
  amenities: ["wifi"],
  arrival: "15:00",
  departure: "11:00",
  fee: 25,
  cancellationDays: 1,
};
test("Single rooms can be browsed and booked with the same party size and price", () => {
  const single = {
    ...room,
    capacity: 1,
    stock: 1,
    rate: 1000,
    rules: [{ start, end, stock: 1, rate: 1000, discount: 10 }],
  };
  const stay: PublicStay = {
    ...sample,
    _id: "test-stay",
    kind: "guesthouse",
    amenities: ["wifi"],
    rooms: [single],
    fee: 15,
    revision: 1,
    rating: 0,
    count: 0,
    busy: [],
    reviews: [],
  };
  const browse = parseSearch({});
  assert.equal(browse.guests, 1);
  assert.equal(minQuote(stay, browse), 900);
  assert.equal(nightlyFrom(single), 900);
  const params = Object.fromEntries(new URLSearchParams(queryString(browse, "ar")));
  const trip = parseSearch({ ...params, start, end: shift(start, 1) });
  assert.equal(minQuote(stay, trip), 915);
  assert.equal(quote(single, stay, trip, [])?.total, 915);
  assert.equal(minQuote(stay, parseSearch({ guests: "2" })), null);
  assert.equal(minQuote(stay, { ...trip, guests: 2 }), null);
  assert.equal(quote(single, stay, { ...trip, guests: 2 }, []), null);
  assert.equal(parseSearch({ units: "3" }).guests, 3);
});
test("Calendar and pricing including checkout boundaries", () => {
  assert.equal(datesOk("2027-02-30", "2027-03-02"), false);
  assert.equal(datesOk(start, start), false);
  assert.equal(datesOk(start, shift(start, 61)), false);
  assert.throws(() => rules([...room.rules, ...room.rules], 2), /overlap/);
  const query = { start, end, units: 2, guests: 4 };
  assert.deepEqual(quote(room, sample, query, []), { prices: [450, 400], fee: 25, total: 1725 });
  assert.equal(quote(room, sample, { ...query, guests: 5 }, []), null);
  assert.equal(quote({ ...room, rules: [{ ...room.rules[0], stock: 0 }] }, sample, query, []), null);
  assert.equal(
    canChange({ status: "confirmed", start, end, cancelBy: shift(day, -1) }, "cancelled", "guest"),
    false,
  );
});
test("Transactional booking lifecycle, isolation, host moderation and reviews", async (t) => {
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "testing";
  const mongo = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    replSet: {
      count: 1,
      args: ["--nounixsocket", "--setParameter", "diagnosticDataCollectionEnabled=false"],
    },
  });
  t.after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });
  process.env.MONGODB_URI = mongo.getUri();
  const d = await db();
  const people = await Promise.all(
    ["Host", "Alice", "Bob", "Admin", "Disabled"].map((name) =>
      User.create({
        name,
        email: name.toLowerCase() + "@example.invalid",
        role: name === "Admin" ? "admin" : "user",
        accountStatus: name === "Disabled" ? "disabled" : "active",
      }),
    ),
  );
  const [host, a, b, admin] = await Promise.all(people.slice(0, 4).map((x) => activeUser(String(x._id))));
  await assert.rejects(activeUser(String(people[4]._id)), /login/);
  // Only the account on the approved request can attach inventory to this campsite.
  const campOwner=await User.create({name:"Camping",email:"camp@example.invalid",role:"user",accountStatus:"active"});
  const ownerId=String(campOwner._id);
  const database=mongoose.connection.db!;
  await database.collection("camping_requests").insertOne({id:"approved-camp",kind:"claim",account:ownerId,slug:"fixture",status:"approved"});
  await database.collection("camping_sites").insertOne({slug:"fixture",partnerId:"approved-camp",status:"published"});
  const camper=await activeUser(ownerId);
  assert.equal(camper.campOnly,true);
  const inventory={action:"save",campSlug:"fixture",stay:{...sample,kind:"camp"}};
  await assert.rejects(execute(a,inventory),/denied/);
  await assert.rejects(execute(camper,{...inventory,campSlug:"another"}),/denied/);
  await assert.rejects(execute(camper,{...inventory,stay:sample}),/denied/);
  await execute(camper,inventory);
  await assert.rejects(execute(camper,inventory),/stale/);
  assert.equal((await activeUser(ownerId)).campOnly,true);
  await assert.rejects(execute(host, { action: "save", stay: sample }), /denied/);
  await User.updateOne({ _id: host.id }, { $set: { stayPartnerStatus: "approved" } });
  host.partner = true;
  const { id } = await execute(host, { action: "save", stay: sample });
  assert.equal((await searchStays()).length, 0);
  const publish = { action: "moderate", id, publication: "published", revision: 1, commission: 10 };
  await assert.rejects(execute(a, publish), /denied/);
  await assert.rejects(execute(a, { action: "save", id, stay: sample, revision: 1 }), /denied/);
  await assert.rejects(workspace(a, "admin"), /denied/);
  await execute(admin, publish);
  const [listing] = await searchStays(id);
  assert.equal("contact" in listing, false);
  assert.equal("owner" in listing, false);
  const order = {
    action: "book",
    id,
    roomId: room.id,
    units: 2,
    guests: 3,
    total: 1725,
    key: "test-key",
    revision: 2,
    guest: "Guest",
    phone: sample.contact,
    start,
    end,
  };
  await assert.rejects(execute(host, order), /self/);
  await assert.rejects(execute(a, { ...order, total: 1 }), /stale/);
  await assert.rejects(execute(a, { ...order, revision: 1 }), /stale/);
  const [first, second] = await Promise.all([execute(a, order), execute(b, order)]);
  assert.equal((await execute(a, order)).id, first.id);
  await assert.rejects(execute(a, { ...order, key: "another-key" }), /duplicate/);
  assert.equal((await workspace(a, "guest")).bookings[0].arrivalInfo, undefined);
  const hostNotices = await inbox(host);
  assert.equal(hostNotices.unread, 2);
  assert.equal((await inbox(a)).unread, 0);
  assert.equal((await inbox(a)).items.length, 1);
  assert.equal((await inbox(admin)).items.length, 0);
  assert.ok(!("recipient" in hostNotices.items[0]));
  assert.ok(!("phone" in hostNotices.items[0]));
  assert.equal((await workspace(a, "guest", 1, "", "", second.id)).total, 0);
  assert.equal((await workspace(host, "host", 1, "", "", second.id)).total, 1);
  const seen = { action: "seen", ids: hostNotices.items.map((n) => n._id) };
  await execute(a, seen);
  assert.equal((await inbox(host)).unread, 2);
  await execute(host, seen);
  assert.equal((await inbox(host)).unread, 0);
  const confirm = (id: string) => ({ action: "status", id, status: "confirmed" });
  await assert.rejects(execute(b, confirm(first.id)), /denied/);
  const outcomes = await Promise.allSettled([
    execute(host, confirm(first.id)),
    execute(host, confirm(second.id)),
  ]);
  assert.equal(outcomes.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(outcomes.filter((x) => x.status === "rejected" && x.reason.message === "sold").length, 1);
  const winner = outcomes[0].status === "fulfilled" ? first : second,
    other = winner === first ? second : first,
    guest = winner === first ? a : b;
  assert.equal((await inbox(guest)).unread, 1);
  assert.equal((await inbox(guest)).items[0].status, "confirmed");
  assert.equal((await inbox(guest)).items[0].booking, winner.id);
  const busy = (await searchStays(id))[0].busy;
  assert.equal(busy.length, 2);
  assert.equal(quote(room, sample, order, busy), null);
  assert.ok(quote(room, sample, { ...order, start: end, end: shift(end, 2) }, busy));
  assert.equal((await workspace(guest, "guest")).total, 1);
  assert.equal((await workspace(guest, "guest")).bookings[0].arrivalInfo?.contact, sample.contact);
  await assert.rejects(workspace(guest, "host"), /denied/);
  await assert.rejects(
    execute(host, {
      action: "save",
      id,
      revision: 2,
      stay: { ...sample, rooms: [{ ...room, rules: [{ ...room.rules[0], stock: 0 }] }] },
    }),
    /inUse/,
  );
  await execute(guest, { action: "status", id: winner.id, status: "cancelled" });
  assert.equal((await searchStays(id))[0].busy.length, 0);
  assert.equal((await workspace(guest, "guest")).bookings[0].arrivalInfo, undefined);
  await execute(host, confirm(other.id));
  const ref = other.id,
    reviewer = guest === a ? b : a;
  await assert.rejects(
    execute(reviewer, { action: "review", id: ref, rating: 5, comment: "Great" }),
    /denied/,
  );
  await assert.rejects(execute(host, { action: "status", id: ref, status: "completed" }), /transition/);
  await d.bookings.updateOne({ _id: ref }, { $set: { start: shift(day, -2), end: day } });
  await execute(host, { action: "status", id: ref, status: "completed" });
  await execute(reviewer, { action: "review", id: ref, rating: 5, comment: "Great" });
  await execute(host, { action: "reply", id: ref, reply: "Thanks" });
  assert.equal((await searchStays(id))[0].rating, 5);
  await execute(admin, { action: "hide", id: ref, hidden: true });
  assert.equal((await searchStays(id))[0].count, 0);
  await execute(reviewer, { action: "complaint", id: ref, text: "Test complaint" });
  await execute(admin, { action: "resolve", id: ref });
  assert.equal((await totals(host, false)).find((r) => r._id === "completed")?.balance, 172.5);
  await execute(admin, { action: "paid", id: ref, paid: true });
  assert.equal((await totals(host, false)).find((r) => r._id === "completed")?.balance, 0);
  assert.equal(await d.mail.countDocuments({ state: "queued" }), 12);
  await execute(admin, { ...publish, revision: 2, publication: "suspended" });
  assert.equal((await searchStays()).length, 0);
  await assert.rejects(execute(host, { action: "save", id, stay: sample, revision: 3 }), /denied/);
  assert.ok((await d.events.countDocuments()) >= 10);
});
