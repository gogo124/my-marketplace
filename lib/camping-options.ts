import type { SiteLocale } from "./i18n";

export const translate =
  (lang: SiteLocale) => (en: string, fr: string, ar: string) =>
    ({ en, fr, ar })[lang];
export function options(lang: SiteLocale) {
  const t = translate(lang);
  return {
    tent: t("Tent", "Tente", "خيمة"),
    caravan: t("Caravan", "Caravane", "كرفان"),
    motorhome: t("Motorhome", "Camping-car", "منزل متنقل"),
    glamping: t("Glamping", "Glamping", "تخييم فاخر"),
    beach: t("Beach", "Plage", "الشاطئ"),
    mountain: t("Mountains", "Montagne", "الجبال"),
    forest: t("Forest", "Forêt", "الغابة"),
    desert: t("Desert", "Désert", "الصحراء"),
    farm: t("Farm", "Ferme", "مزرعة"),
    eco: t("Eco camp", "Écocamping", "تخييم بيئي"),
    pool: t("Pool", "Piscine", "مسبح"),
    wifi: "Wi-Fi",
    electricity: t("Electricity", "Électricité", "كهرباء"),
    water: t("Drinking water", "Eau potable", "ماء صالح للشرب"),
    showers: t("Hot showers", "Douches chaudes", "دش ساخن"),
    toilets: t("Toilets", "Toilettes", "مراحيض"),
    parking: t("Parking", "Stationnement", "موقف سيارات"),
    restaurant: t("Restaurant", "Restaurant", "مطعم"),
    security: t("Security", "Gardiennage", "حراسة"),
    pets: t("Pets welcome", "Animaux acceptés", "تقبل الحيوانات"),
    family: t("Family-friendly", "Familles", "للعائلات"),
    access: t("Wheelchair access", "Accès fauteuil", "ولوج الكراسي المتحركة"),
    waste: t("Waste disposal", "Vidange", "تفريغ المياه المستعملة"),
  };
}
export const regions = [
  ["Tanger-Tétouan-Al Hoceïma", "طنجة تطوان الحسيمة"],
  ["L’Oriental", "الشرق"],
  ["Fès-Meknès", "فاس مكناس"],
  ["Rabat-Salé-Kénitra", "الرباط سلا القنيطرة"],
  ["Béni Mellal-Khénifra", "بني ملال خنيفرة"],
  ["Casablanca-Settat", "الدار البيضاء سطات"],
  ["Marrakech-Safi", "مراكش آسفي"],
  ["Drâa-Tafilalet", "درعة تافيلالت"],
  ["Souss-Massa", "سوس ماسة"],
  ["Guelmim-Oued Noun", "كلميم واد نون"],
  ["Laâyoune-Sakia El Hamra", "العيون الساقية الحمراء"],
  ["Dakhla-Oued Ed-Dahab", "الداخلة وادي الذهب"],
];
export function regionName(region: number, lang: SiteLocale) {
  return regions[region - 1]?.[lang === "ar" ? 1 : 0] || "";
}
export function units(lang: SiteLocale) {
  const t = translate(lang);
  return {
    tentNight: t("tent/night", "tente/nuit", "للخيمة في الليلة"),
    person: t("person/day", "personne/jour", "للشخص في اليوم"),
    tent: t("tent/day", "tente/jour", "للخيمة في اليوم"),
    caravan: t("caravan/night", "caravane/nuit", "للكرفان في الليلة"),
    motorhome: t(
      "motorhome/day",
      "camping-car/jour",
      "للمنزل المتنقل في اليوم",
    ),
    night: t("night", "nuit", "لليلة"),
    pitch: t("pitch/night", "emplacement/nuit", "للموقع في الليلة"),
  };
}
export type Point = { lat: number; lng: number };
export type Photo = {
  url: string;
  optimized?: string;
  author: string;
  source: string;
  license: string;
  licenseURL?: string;
  title?: string;
};
export type Rate = {
  amount: number;
  unit: keyof ReturnType<typeof units>;
  source: string;
  note?: string;
};
export type Facility = keyof ReturnType<typeof options>;
export type Camp = Point & {
  slug: string;
  name: string;
  region: number;
  city: string;
  cityAr?: string;
  nearby?: string;
  address?: string;
  description?: string;
  descriptionAr?: string;
  descriptionFr?: string;
  features: Facility[];
  rates: Rate[];
  photos: Photo[];
  phone?: string;
  phoneVerified?: boolean;
  phoneSource?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  instagram?: string;
  facebook?: string;
  hours?: string;
  petPolicy?: string;
  accessibility?: string;
  source: string;
  checked?: string;
  verified: boolean;
  status: "published" | "draft" | "archived";
  updatedAt: string;
  verifiedAt?: string;
  osm?: string;
  aliases?: string[];
  locked?: boolean;
  partnerId?: string;
};
export type RequestItem = {
  id: string;
  kind: "partner" | "claim" | "report";
  slug?: string;
  name: string;
  business: string;
  phone: string;
  whatsapp: string;
  email: string;
  location: string;
  photos: string[];
  features: Facility[];
  prices: string;
  capacity: string;
  description: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
};
export type Log = {
  time: string;
  added: number;
  skipped: number;
  updated: number;
  errors: string[];
  action: string;
};
export type AdminState = {
  places: Camp[];
  requests: RequestItem[];
  logs: Log[];
};
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180,
    h =
      Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
      Math.cos(a.lat * rad) *
        Math.cos(b.lat * rad) *
        Math.sin(((a.lng - b.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function norm(s: string) {
  return s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
export function directions(c: Point) {
  return `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;
}
export function cityName(c: Camp, lang: SiteLocale) {
  return lang === "ar" && c.cityAr ? c.cityAr : c.city;
}
export function lookup(c: Camp) {
  return norm(
    [
      c.name,
      c.city,
      c.cityAr,
      c.nearby,
      c.address,
      ...(regions[c.region - 1] || []),
      ...(c.aliases || []),
    ].join(" "),
  );
}
export function moroccanNumber(raw: string) {
  const value = raw
    .replace(/[\s.()-]/g, "")
    .replace(/^00212|^\+212|^212|^0/, "");
  return /^[567]\d{8}$/.test(value) ? "+212" + value : "";
}
export function duplicate(a: Camp, b: Camp) {
  return Boolean(
    a.slug === b.slug ||
    (a.osm && a.osm === b.osm) ||
    (a.phone && a.phone === b.phone) ||
    distance(a, b) < 0.035 ||
    (norm(a.name) === norm(b.name) && distance(a, b) < 4),
  );
}
export function rateNote(c: Camp, rate: Rate, lang: SiteLocale) {
  const t = translate(lang);
  if (!rate.note) return "";
  if (c.osm && c.name.toLowerCase().includes("cala iris"))
    return rate.amount === 85
      ? t("2 guests · Oct–May", "2 pers. · oct.–mai", "شخصان · أكتوبر إلى ماي")
      : t(
          "2 guests · Jun–Sep",
          "2 pers. · juin–sept.",
          "شخصان · يونيو إلى شتنبر",
        );
  if (c.name === "Camping Aourir")
    return rate.note + " " + t("nights", "nuits", "ليال");
  if (c.name === "Camp Amazigh")
    return rate.note + " " + t("guest(s)", "pers.", "أشخاص");
  return rate.note;
}
export function missing(c: Camp) {
  return !c.photos.length || !c.phoneVerified || !c.rates.length;
}
