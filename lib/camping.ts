import { cache } from "react";
import { connectToDatabase } from "./db";
import {
  type Camp,
  type RequestItem,
  type Log,
  type AdminState,
  duplicate,
  options,
  units,
  moroccanNumber,
  norm,
} from "./camping-options";
import seed from "@/data/camping.json";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { uploadImage } from "./image-upload";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const revision = "osm-ma-20270101-v2";
const now = () => new Date().toISOString();
export class Invalid extends Error {}
const ensure = (valid: unknown, field: string) => {
  if (!valid) throw new Invalid(field);
};
const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const yes = (v: unknown) => v === true || v === "true";
function url(value: unknown, req = false) {
  const s = str(value, 1500);
  if (!req && !s) return "";
  let u;
  try {
    u = new URL(s);
  } catch {
    throw new Invalid("URL");
  }
  ensure(
    ["http:", "https:"].includes(u.protocol) && !u.username && !u.password && u.hostname.includes("."),
    "URL",
  );
  return s;
}
const list = (v: unknown) => (Array.isArray(v) ? v : []);
function features(v: unknown) {
  return [
    ...new Set(list(v).filter((x) => typeof x === "string" && Object.hasOwn(options("en"), x))),
  ] as Camp["features"];
}
function email(v: unknown) {
  const s = str(v);
  ensure(!s || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s), "Email");
  return s;
}
function phone(v: unknown) {
  const s = str(v),
    n = moroccanNumber(s);
  ensure(!s || n, "+212");
  return n;
}
function cloud(v: unknown) {
  const src = str(v, 1200);
  const name = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  ensure(
    name &&
      src.startsWith("https://res.cloudinary.com/" + name + "/image/upload/") &&
      /^[\w./:%-]+\.(jpg|png|jpeg|avif|webp)$/i.test(src) &&
      !src.includes(".."),
    "Cloudinary",
  );
  return src;
}
const originals = new Map(seed.flatMap((c) => c.photos).map((p) => [p.url, p]));
function photos(v: unknown, previous?: Camp) {
  const seen = new Set<string>();
  return list(v)
    .slice(0, 14)
    .map((p) => {
      ensure(p && typeof p.url === "string" && !seen.has(p.url), "Photo");
      seen.add(p.url);
      const original = originals.get(p.url);
      if (original) {
        const existing = previous?.photos.find((item) => item.url === p.url);
        return existing || original;
      }
      ensure(str(p.author) && str(p.license), "©");
      return {
        url: cloud(p.url),
        source: url(p.source, true),
        author: str(p.author),
        license: str(p.license),
        licenseURL: url(p.licenseURL),
        title: str(p.title),
      };
    });
}
function rates(v: unknown) {
  return list(v)
    .slice(0, 16)
    .map((r) => {
      ensure(
        r &&
          typeof r.amount !== "boolean" &&
          r.amount !== null &&
          String(r.amount).trim() &&
          Number.isFinite(Number(r.amount)) &&
          Number(r.amount) >= 0 &&
          Number(r.amount) <= 1000000 &&
          Object.hasOwn(units("en"), r.unit),
        "MAD",
      );
      return {
        amount: Number(r.amount),
        unit: r.unit,
        source: url(r.source, true),
        note: str(r.note, 140),
      };
    });
}
export function validateSite(v: Record<string, unknown>, before?: Camp): Camp {
  const name = str(v.name, 150),
    city = str(v.city, 100),
    region = Number(v.region),
    lat = Number(v.lat),
    lng = Number(v.lng);
  ensure(name && city && Number.isInteger(region) && region >= 1 && region <= 12, "Name / city / region");
  ensure(
    v.lng != null && String(v.lng).trim() && lat >= 20.74 && lat <= 36.01 && lng >= -17.25 && lng <= -0.92,
    "GPS",
  );
  const slug =
    before?.slug ||
    str(v.slug) ||
    norm(name + " " + city)
      .replace(/ /g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .replace(/^-+|-+$/g, "") ||
    "camp-" + randomUUID();
  ensure(/^[a-z0-9][a-z0-9-]{1,180}$/.test(slug), "Slug");
  const number = phone(v.phone),
    wa = phone(v.whatsapp),
    phoneVerified = !!number && yes(v.phoneVerified),
    verified = yes(v.verified);
  ensure(!wa || phoneVerified, "WhatsApp");
  const status = v.status === "published" ? "published" : v.status === "archived" ? "archived" : "draft";
  const checked = now().slice(0, 10);
  return {
    name,
    city,
    region,
    lat,
    lng,
    slug,
    status,
    verified,
    updatedAt: now(),
    checked,
    verifiedAt: verified ? checked : "",
    ...(before?.osm
      ? { osm: before.osm }
      : /^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/\d+$/.test(str(v.source))
        ? { osm: str(v.source).split("/").slice(-2).join("/") }
        : {}),
    ...(before?.partnerId ? { partnerId: before.partnerId } : {}),
    aliases: list(v.aliases)
      .map((a) => str(a, 100))
      .filter(Boolean)
      .slice(0, 20),
    cityAr: str(v.cityAr),
    nearby: str(v.nearby),
    address: str(v.address),
    description: str(v.description, 4000),
    descriptionAr: str(v.descriptionAr, 4000),
    descriptionFr: str(v.descriptionFr, 4000),
    features: features(v.features),
    photos: photos(v.photos, before),
    rates: rates(v.rates),
    source: url(v.source, true),
    phone: number,
    phoneVerified,
    phoneSource: url(v.phoneSource, phoneVerified),
    whatsapp: wa,
    website: url(v.website),
    email: email(v.email),
    facebook: url(v.facebook),
    instagram: url(v.instagram),
    hours: str(v.hours),
    accessibility: str(v.accessibility),
    petPolicy: str(v.petPolicy),
    locked: true,
  };
}
async function collections() {
  const m = await connectToDatabase(),
    db = m.connection.db!;
  return {
    places: db.collection<Camp>("camping_sites"),
    requests: db.collection<RequestItem>("camping_requests"),
    logs: db.collection<Log>("camping_imports"),
    meta: db.collection<{ _id: string; at: Date }>("camping_versions"),
  };
}
type Store = Awaited<ReturnType<typeof collections>>;
const projection = { _id: 0 } as const;
// Upload only the nine attributed local originals. Record the Cloudinary copy
// separately so a disabled preset or unavailable CDN never breaks a listing.
async function deliverPhotos(db: Store, manual = false) {
  if (
    process.env.VERCEL_ENV !== "production" ||
    !process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ||
    !process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
  )
    return;
  if (!manual) {
    const lease = await db.meta.updateOne(
      { _id: revision + "-photos" },
      { $setOnInsert: { at: new Date() } },
      { upsert: true },
    );
    if (!lease.upsertedCount) return;
  }
  const log: Log = {
    time: now(),
    action: "Cloudinary",
    added: 0,
    updated: 0,
    skipped: 0,
    errors: [],
  };
  for (const item of originals.values()) {
    try {
      const filename = item.url.split("/").pop()!;
      if (!/^[a-z0-9-]+\.webp$/.test(filename)) continue;
      const filter = {
        photos: {
          $elemMatch: { url: item.url, optimized: { $exists: false } },
        },
      };
      if (!(await db.places.findOne(filter, { projection: { _id: 1 } }))) {
        log.skipped++;
        continue;
      }
      const bytes = await readFile(join(process.cwd(), "public/camping/photos", filename));
      const optimized = cloud(
        await uploadImage(new File([new Uint8Array(bytes)], filename, { type: "image/webp" })),
      );
      const res = await db.places.updateOne(filter, {
        $set: { "photos.$.optimized": optimized },
      });
      log.updated += res.modifiedCount;
    } catch {
      log.errors.push(item.url);
    }
  }
  await db.logs.insertOne(log);
}
let ready: Promise<Store> | undefined;
async function init() {
  const db = await collections();
  if (process.env.VERCEL_ENV === "production") after(() => deliverPhotos(db));
  if (await db.meta.findOne({ _id: revision })) return db;
  await Promise.all([
    db.places.createIndex({ slug: 1 }, { unique: true }),
    db.places.createIndex({ osm: 1 }, { unique: true, sparse: true }),
    db.places.createIndex({ status: 1, region: 1, city: 1 }),
    db.places.createIndex({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $gt: "" } } }),
    db.requests.createIndex({ id: 1 }, { unique: true }),
    db.requests.createIndex({ status: 1, createdAt: -1 }),
    db.logs.createIndex({ time: -1 }),
  ]);
  const time = now();
  const result = await db.places.bulkWrite(
    (seed as unknown as Camp[]).map((c) => ({
      updateOne: {
        filter: { slug: c.slug },
        update: { $setOnInsert: { ...c, updatedAt: time } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  if (result.upsertedCount)
    await db.logs.insertOne({
      time,
      action: revision,
      added: result.upsertedCount,
      updated: 0,
      skipped: seed.length - result.upsertedCount,
      errors: [],
    });
  await db.meta.updateOne({ _id: revision }, { $setOnInsert: { at: new Date() } }, { upsert: true });
  return db;
}
async function store() {
  if (!ready)
    ready = init().catch((e) => {
      ready = undefined;
      throw e;
    });
  await ready;
  return collections();
}
function visible(site: Camp): Camp {
  const { locked, partnerId, ...publicData } = site;
  if (!site.phoneVerified) {
    delete publicData.phone;
    delete publicData.phoneSource;
    delete publicData.whatsapp;
  }
  return publicData;
}
const partnerLinks = cache(async () => {
  const d = (await connectToDatabase()).connection.db!;
  const [requests, stays] = await Promise.all([
    d
      .collection("camping_requests")
      .find(
        { status: "approved", kind: { $ne: "report" }, slug: { $ne: "" }, account: { $type: "string" } },
        { projection: { id: 1, account: 1, slug: 1 } },
      )
      .toArray(),
    d
      .collection("mt_stays")
      .find(
        { kind: "camp", publication: "published", campSlug: { $type: "string" } },
        { projection: { owner: 1, campSlug: 1 } },
      )
      .toArray(),
  ]);
  return (c: Camp) => {
    const r = c.partnerId && requests.find((x) => x.id === c.partnerId && x.slug === c.slug);
    const booking = r && stays.find((x) => x.campSlug === c.slug && x.owner === r.account);
    return { ...visible(c), official: !!r, ...(booking ? { bookingId: String(booking._id) } : {}) };
  };
});
export const getPlaces = cache(async () => {
  const db = await store();
  return (await db.places.find({ status: "published" }, { projection }).toArray())
    .map(await partnerLinks())
    .sort(
      (a, b) =>
        Number(!!b.photos.length) - Number(!!a.photos.length) ||
        Number(!!b.phoneVerified) - Number(!!a.phoneVerified) ||
        Number(b.verified) - Number(a.verified) ||
        a.name.localeCompare(b.name),
    );
});
export const getCamp = cache(async (slug: string) => {
  const db = await store(),
    row = await db.places.findOne({ slug, status: "published" }, { projection });
  return row ? (await partnerLinks())(row) : null;
});
export async function campingCount() {
  return (await store()).places.countDocuments({ status: "published" });
}
export async function adminState(): Promise<AdminState> {
  const db = await store();
  const [places, requests, logs] = await Promise.all([
    db.places.find({}, { projection }).sort({ updatedAt: -1 }).toArray(),
    db.requests.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
    db.logs.find({}, { projection }).sort({ time: -1 }).limit(40).toArray(),
  ]);
  return { places, requests, logs };
}
export async function apply(v: Record<string, unknown>, account?: string, accountEmail?: string) {
  const kind = v.kind === "report" ? "report" : v.kind === "claim" ? "claim" : "partner";
  const slug = str(v.slug),
    name = str(v.name),
    business = str(v.business),
    location = str(v.location),
    description = str(v.description, 3000);
  if (kind !== "partner") ensure(slug && (await getCamp(slug)), "Site");
  const contact = email(v.email),
    number = phone(v.phone);
  if (kind !== "report")
    ensure(contact && number && name && business && location && yes(v.consent), "Contact");
  ensure(description && (!list(v.photos).length || yes(v.consent)), "Description");
  const entry: RequestItem = {
    id: randomUUID(),
    ...(kind !== "report" && account ? { account, accountEmail } : {}),
    kind,
    name,
    business,
    phone: number,
    location,
    email: contact,
    whatsapp: phone(v.whatsapp),
    prices: str(v.prices),
    capacity: str(v.capacity, 60),
    description,
    features: features(v.features),
    slug,
    photos: [...new Set(list(v.photos).slice(0, 8).map(cloud))],
    status: "pending",
    createdAt: now(),
  };
  const db = await store();
  if (
    kind !== "report" &&
    (await db.requests.findOne({
      kind,
      slug,
      email: contact,
      account,
      business,
      status: "pending",
    }))
  )
    return;
  await db.requests.insertOne(entry);
}
export async function manage(v: Record<string, unknown>) {
  const db = await store(),
    slug = str(v.slug);
  if (v.action === "assign") {
    const r = await db.requests.findOne({
      id: str(v.id),
      status: "approved",
      kind: { $ne: "report" },
      account: { $exists: false },
    });
    if (!r) throw new Invalid("Request");
    const user = await (
      await connectToDatabase()
    ).connection
      .db!.collection("users")
      .findOne({ email: r.email.toLowerCase(), accountStatus: { $ne: "disabled" } });
    if (!user) throw new Invalid("Account");
    const target = r.slug || slug;
    ensure(target, "Site");
    const link = await db.places.updateOne(
      { slug: target, $or: [{ partnerId: r.id }, { partnerId: { $exists: false } }] },
      { $set: { partnerId: r.id, locked: true, updatedAt: now() } },
    );
    ensure(link.matchedCount, "Site");
    await db.requests.updateOne(
      { id: r.id, account: { $exists: false } },
      { $set: { account: String(user._id), slug: target } },
    );
    return;
  }
  if (v.action === "review") {
    const id = str(v.id),
      status = v.status === "approved" ? "approved" : "rejected";
    const entry = await db.requests.findOne({ id, status: "pending" });
    if (!entry) throw new Invalid("Request");
    const target = entry.slug || slug;
    if (status === "approved" && entry.kind !== "report") ensure(target, "Site");
    if (status === "approved" && entry.kind !== "report" && target) {
      const linked = await db.places.updateOne(
        { slug: target, partnerId: { $exists: false } },
        { $set: { partnerId: id, updatedAt: now(), locked: true } },
      );
      ensure(linked.matchedCount, "Site");
    }
    await db.requests.updateOne(
      { id, status: "pending" },
      { $set: { status, ...(target ? { slug: target } : {}) } },
    );
    return;
  }
  const data: Camp[] = await db.places.find({}, { projection }).toArray();
  if (v.action === "save") {
    const old = slug ? data.find((p) => p.slug === slug) : undefined;
    ensure(old ? old.updatedAt === v.updatedAt : !v.updatedAt, "Conflict");
    const site = validateSite(v, old);
    ensure(!data.some((p) => p.slug !== old?.slug && duplicate(site, p)), "Duplicate");
    if (old)
      ensure((await db.places.replaceOne({ slug, updatedAt: old.updatedAt }, site)).matchedCount, "Conflict");
    else await db.places.insertOne(site);
    return;
  }
  if (v.action === "archive" || v.action === "restore") {
    ensure(
      (
        await db.places.updateOne(
          { slug },
          {
            $set: {
              status: v.action === "archive" ? "archived" : "draft",
              updatedAt: now(),
              locked: true,
            },
          },
        )
      ).matchedCount,
      "Site",
    );
    return;
  }
  const sync = v.action === "sync";
  if (sync && process.env.VERCEL_ENV === "production") after(() => deliverPhotos(db, true));
  ensure(sync || v.action === "import", "Action");
  const rows = sync ? seed : list(v.rows);
  ensure(rows.length > 0 && rows.length <= 2000, "1–2000");
  const log: Log = {
    action: sync ? "sync" : "import",
    time: now(),
    added: 0,
    updated: 0,
    skipped: 0,
    errors: [],
  };
  const writes = [];
  for (const [i, row] of rows.entries()) {
    try {
      const old = data.find((p) => p.slug === row.slug || (p.osm && p.osm === row.osm));
      if (
        old &&
        (!sync || old.locked || old.verified || old.status !== "published" || old.osm !== row.osm || !old.osm)
      ) {
        log.skipped++;
        continue;
      }
      const site: Camp = sync
        ? { ...row, photos: photos(row.photos, old), updatedAt: log.time }
        : validateSite({
            ...row,
            status: "draft",
            verified: false,
            phoneVerified: false,
            whatsapp: "",
          });
      const match = data.find((p) => p.slug !== old?.slug && duplicate(site, p));
      if (match) throw new Invalid("Duplicate · " + match.slug);
      if (old) {
        writes.push({
          replaceOne: {
            filter: {
              slug: old.slug,
              updatedAt: old.updatedAt,
              locked: { $ne: true },
            },
            replacement: site,
          },
        });
        Object.assign(old, site);
      } else {
        writes.push({ insertOne: { document: site } });
        data.push(site);
      }
    } catch (e) {
      log.errors.push("#" + (i + 1) + " · " + (e instanceof Invalid ? e.message : "Invalid"));
    }
  }
  if (writes.length) {
    try {
      const r = await db.places.bulkWrite(writes, { ordered: false });
      log.added = r.insertedCount;
      log.updated = r.modifiedCount;
      log.skipped += writes.length - log.added - log.updated;
    } catch (e) {
      log.errors.push("Database conflict");
      await db.logs.insertOne(log);
      throw e;
    }
  }
  await db.logs.insertOne(log);
}
