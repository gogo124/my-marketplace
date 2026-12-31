import {
  amenities,
  check,
  kinds,
  shift,
  today,
  validDate,
  type Room,
  type Rule,
  type Listing,
} from "./domain";
export function object(v: unknown): Record<string, unknown> {
  check(v && typeof v === "object" && !Array.isArray(v));
  return v as Record<string, unknown>;
}
export function str(v: unknown, min = 1, max = 80) {
  check(
    typeof v === "string" &&
      v.trim().length >= min &&
      v.trim().length <= max &&
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v),
  );
  return v.trim();
}
export function id(v: unknown) {
  const s = str(v, 6, 64);
  check(/^[a-zA-Z0-9_-]+$/.test(s));
  return s;
}
export function integer(v: unknown, min = 0, max = 100000) {
  check(typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max);
  return v;
}
export function phone(v: unknown) {
  const s = str(v, 8, 22);
  check(/^\+?[\d\s().-]+$/.test(s) && /^\d{8,15}$/.test(s.replace(/\D/g, "")), "phone");
  return s;
}
function coordinate(v: unknown, min: number, max: number) {
  check(typeof v === "number" && Number.isFinite(v) && v >= min && v <= max, "coordinates");
  return v;
}
function list(v: unknown, limit: number, min = 0): unknown[] {
  check(Array.isArray(v) && v.length >= min && v.length <= limit);
  return v;
}
function pictures(v: unknown, min: number) {
  const urls = list(v, 12, min).map((x) => str(x, 1, 700));
  for (const s of urls) {
    check(
      /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/image\/upload\/[A-Za-z0-9/._,-]+$/i.test(s) &&
        !s.includes("..") &&
        !s.endsWith(".svg"),
      "photo",
    );
    const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    if (cloud) check(s.startsWith("https://res.cloudinary.com/" + cloud + "/image/upload/"), "photo");
  }
  return [...new Set(urls)];
}
function clock(v: unknown) {
  const s = str(v, 5, 5);
  check(/^([01]\d|2[0-3]):[0-5]\d$/.test(s));
  return s;
}
export function rules(input: unknown, stock: number): Rule[] {
  const rules = list(input, 365)
    .map((x) => {
      const r = object(x);
      check(
        validDate(r.start) && validDate(r.end) && r.start < r.end && r.end <= shift(today(), 790),
        "period",
      );
      const rate = integer(r.rate, 1),
        discount = integer(r.discount, 0, 90);
      check(Math.round((rate * (100 - discount)) / 100) >= 1, "period");
      return { start: r.start, end: r.end, stock: integer(r.stock, 0, stock), rate, discount };
    })
    .filter((r) => r.end > today())
    .sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 1; i < rules.length; i++) check(rules[i - 1].end <= rules[i].start, "overlap");
  return rules;
}
export function listing(input: unknown): Listing & { contact: string } {
  const s = object(input);
  const rooms: Room[] = list(s.rooms, 24, 1).map((v) => {
    const r = object(v),
      stock = integer(r.stock, 1, 300);
    return {
      name: str(r.name, 2, 90),
      beds: str(r.beds, 2, 90),
      id: id(r.id),
      capacity: integer(r.capacity, 1, 12),
      rate: integer(r.rate, 1),
      stock,
      photos: pictures(r.photos, 1),
      rules: rules(r.rules, stock),
    };
  });
  check(new Set(rooms.map((r) => r.id)).size === rooms.length);
  check(kinds.some((k) => k === s.kind));
  const features = list(s.amenities, amenities.length);
  return {
    name: str(s.name, 2, 100),
    town: str(s.town, 2, 90),
    address: str(s.address, 3, 210),
    lat: coordinate(s.lat, 20, 36.3),
    lng: coordinate(s.lng, -17.5, -0.8),
    kind: s.kind as Listing["kind"],
    contact: phone(s.contact),
    description: str(s.description, 25, 3500),
    rooms,
    photos: pictures(s.photos, 1),
    amenities: amenities.filter((a) => features.includes(a)),
    arrival: clock(s.arrival),
    departure: clock(s.departure),
    cancellationDays: integer(s.cancellationDays, 0, 30),
    fee: integer(s.fee, 0, 10000),
  };
}
