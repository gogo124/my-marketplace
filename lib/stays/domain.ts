import type { SiteLocale } from "@/lib/i18n";

export const amenities = [
  "wifi",
  "parking",
  "breakfast",
  "pool",
  "accessible",
  "pets",
  "heating",
  "restaurant",
  "terrace",
] as const;
export const kinds = ["auberge", "guesthouse", "riad", "lodge", "camp"] as const;
export type Kind = (typeof kinds)[number];
export type Amenity = (typeof amenities)[number];
export type Status = "pending" | "confirmed" | "declined" | "cancelled" | "completed" | "noShow";
export type Publication = "review" | "published" | "suspended" | "changes";
export type Rule = { start: string; end: string; rate: number; stock: number; discount: number };
export type Room = {
  id: string;
  name: string;
  beds: string;
  capacity: number;
  stock: number;
  rate: number;
  photos: string[];
  rules: Rule[];
};
export type Listing = {
  name: string;
  kind: Kind;
  town: string;
  address: string;
  lat: number;
  lng: number;
  description: string;
  photos: string[];
  amenities: Amenity[];
  rooms: Room[];
  arrival: string;
  departure: string;
  cancellationDays: number;
  fee: number;
};
export type Stay = Listing & {
  campSlug?:string;
  _id: string;
  owner: string;
  publication: Publication;
  revision: number;
  seq: number;
  commission: number;
  modified: string;
  feedback: string;
  contact: string;
};
export type GuestReview = { rating: number; comment: string; reply: string; hidden: boolean; date: string };
export type Booking = {
  _id: string;
  key: string;
  stayId: string;
  name: string;
  town: string;
  owner: string;
  user: string;
  roomId: string;
  roomName: string;
  start: string;
  end: string;
  guests: number;
  units: number;
  prices: number[];
  fee: number;
  total: number;
  commission: number;
  paid: boolean;
  cancelBy: string;
  status: Status;
  created: string;
  updated: string;
  guest: string;
  phone: string;
  email: string;
  note: string;
  arrivalInfo?: Pick<Stay, "address" | "lat" | "lng" | "arrival" | "departure" | "contact">;
  review?: GuestReview;
  complaint?: { text: string; resolved: boolean };
  lang: SiteLocale;
};
export type Allocation = Pick<Booking, "stayId" | "roomId" | "start" | "end" | "units" | "status">;
export type PublicStay = Listing & {
  _id: string;
  rating: number;
  count: number;
  reviews: GuestReview[];
  busy: Allocation[];
  revision: number;
};
export type Search = { q: string; start: string; end: string; guests: number; units: number };
export type Message = {
  _id: string;
  booking: string;
  property: string;
  recipient: string;
  created: string;
  seen: boolean;
  status: Status;
  audience: "owner" | "guest";
  state: "queued" | "sending" | "sent" | "failed";
  at: string;
};
export type StayNotice = Pick<
  Message,
  "_id" | "booking" | "property" | "created" | "status" | "audience" | "seen"
>;
export type Audit = { _id: string; action: string; actor: string; subject: string; at: string };
export type Workspace = {
  stays: Stay[];
  bookings: Booking[];
  events: Audit[];
  mail: Message[];
  total: number;
  page: number;
  emailReady: boolean;
};
export class StayError extends Error {
  constructor(
    public code: string,
    public status = 400,
  ) {
    super(code);
  }
}
export function check(value: unknown, code = "invalid", status = 400): asserts value {
  if (!value) throw new StayError(code, status);
}
export function today() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}
export function shift(day: string, n: number) {
  return new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
}
export function nights(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / 86400000;
}
export function datesOk(start: string, end: string, now = today()) {
  return (
    validDate(start) &&
    validDate(end) &&
    start >= now &&
    start <= shift(now, 730) &&
    nights(start, end) > 0 &&
    nights(start, end) <= 60
  );
}
export function inventory(room: Room, day: string, busy: Allocation[]) {
  const rule = room.rules.find((r) => r.start <= day && day < r.end);
  const price = Math.round(((rule?.rate ?? room.rate) * (100 - (rule?.discount ?? 0))) / 100);
  const taken = busy.reduce(
    (n, b) =>
      n + (b.roomId === room.id && b.status === "confirmed" && b.start <= day && day < b.end ? b.units : 0),
    0,
  );
  const stock = rule?.stock ?? room.stock;
  return { price, stock, taken, left: stock - taken };
}
export function quote(
  room: Room,
  stay: Pick<Listing, "fee">,
  query: Omit<Search, "q">,
  busy: Allocation[],
  now = today(),
) {
  const { start, end, guests, units } = query;
  if (
    !datesOk(start, end, now) ||
    !Number.isInteger(guests) ||
    !Number.isInteger(units) ||
    units < 1 ||
    units > 10 ||
    guests < units ||
    guests > units * room.capacity
  )
    return null;
  const prices: number[] = [];
  for (let day = start; day < end; day = shift(day, 1)) {
    const { price, left } = inventory(room, day, busy);
    if (left < units) return null;
    prices.push(price);
  }
  const total = prices.reduce((sum, x) => sum + x * units, 0) + stay.fee;
  return { prices, fee: stay.fee, total };
}
export function canChange(
  b: Pick<Booking, "status" | "cancelBy" | "start" | "end">,
  next: Status,
  role: "guest" | "host" | "admin",
  now = today(),
) {
  if (role === "guest")
    return (
      next === "cancelled" &&
      (b.status === "pending" || (b.status === "confirmed" && now <= b.cancelBy && now <= b.start))
    );
  if (b.status === "pending")
    return (
      next === "declined" ||
      (next === "confirmed" && b.start >= now) ||
      (role === "admin" && next === "cancelled")
    );
  return (
    b.status === "confirmed" &&
    ((next === "cancelled" && now < b.end) ||
      (next === "completed" && b.end <= now) ||
      (next === "noShow" && b.start < now))
  );
}
export function nightlyFrom(room: Room, units = 1) {
  const now = today();
  const plan = room.rules
    .filter((r) => r.end > now && r.stock >= units)
    .map((r) => Math.round((r.rate * (100 - r.discount)) / 100));
  return Math.min(room.rate, ...plan);
}
export function minQuote(stay: PublicStay, query: Search) {
  const prices = stay.rooms.flatMap((room) => {
    if (query.start || query.end) {
      const result = quote(room, stay, query, stay.busy);
      return result ? [result.total] : [];
    }
    if (room.capacity * query.units < query.guests || query.units > room.stock) return [];
    return [nightlyFrom(room, query.units) * query.units];
  });
  return prices.length ? Math.min(...prices) : null;
}
// The initial party must fit every valid room, including single rooms.
export const defaultGuests = 1;
export function parseSearch(params: Record<string, string | undefined>): Search {
  const count = (v: string | undefined, fallback: number, max: number) =>
    Math.min(max, Math.max(1, Math.floor(Number(v) || fallback)));
  const units = count(params.units, 1, 10);
  const day = (s: string | undefined) => (validDate(s) ? s : "");
  return {
    q: String(params.q || "").slice(0, 80),
    start: day(params.start),
    end: day(params.end),
    guests: Math.max(units, count(params.guests, defaultGuests, 100)),
    units,
  };
}
export function queryString(s: Search, lang: SiteLocale) {
  const p = new URLSearchParams({ lang });
  for (const [key, value] of Object.entries(s)) if (value) p.set(key, String(value));
  return p.toString();
}
export function mad(value: number, lang: SiteLocale) {
  return (
    new Intl.NumberFormat(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-MA" : "en-GB", {
      maximumFractionDigits: 2,
    }).format(value) + (lang === "ar" ? " د.م." : " MAD")
  );
}
export function shortDate(s: string, lang: SiteLocale) {
  return new Date(s).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
}
