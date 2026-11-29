import "server-only";

const API_VERSION = "application/json;version=2.0";
const PRODUCTION_URL = "https://api.viator.com/partner";
const SANDBOX_URL = "https://api.sandbox.viator.com/partner";

export type ViatorProduct = {
  productCode: string;
  title: string;
  description: string;
  productUrl: string;
  images: Array<{ url: string; caption?: string }>;
  price: number | null;
  currency: string;
  rating: number | null;
  reviewCount: number;
  duration: string;
  flags: string[];
};

function getApiConfig() {
  const isProduction = process.env.VIATOR_ENVIRONMENT !== "sandbox";
  const key = isProduction
    ? process.env.VIATOR_PRODUCTION_API_KEY
    : process.env.VIATOR_SANDBOX_API_KEY;
  if (!key?.trim()) {
    throw new Error(isProduction
      ? "Viator production API key is not configured."
      : "Viator sandbox API key is not configured.");
  }
  return { key: key.trim(), baseUrl: isProduction ? PRODUCTION_URL : SANDBOX_URL };
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function productImage(product: any) {
  const images = Array.isArray(product?.images) ? product.images : [];
  for (const image of images) {
    const variants = Array.isArray(image?.variants) ? image.variants : [];
    const selected = variants.find((item: any) => item?.width >= 640 && text(item?.url))
      || variants.find((item: any) => text(item?.url));
    if (selected?.url) return { url: text(selected.url), caption: text(image?.caption) };
    if (text(image?.url)) return { url: text(image.url), caption: text(image?.caption) };
  }
  return null;
}

function normalizeProduct(raw: any): ViatorProduct | null {
  const productCode = text(raw?.productCode);
  const title = text(raw?.title);
  const productUrl = text(raw?.productUrl);
  if (!productCode || !title || !/^https:\/\/(www\.)?viator\.com\//i.test(productUrl)) return null;

  const image = productImage(raw);
  const priceValue = Number(raw?.pricing?.summary?.fromPrice);
  const ratingValue = Number(raw?.reviews?.combinedAverageRating ?? raw?.reviews?.averageRating);
  const reviewCount = Number(raw?.reviews?.totalReviews ?? raw?.reviews?.totalCount ?? 0);

  return {
    productCode,
    title,
    description: text(raw?.description) || text(raw?.shortDescription),
    productUrl,
    images: image ? [image] : [],
    price: Number.isFinite(priceValue) ? priceValue : null,
    currency: text(raw?.pricing?.currency) || "USD",
    rating: Number.isFinite(ratingValue) && ratingValue > 0 ? ratingValue : null,
    reviewCount: Number.isFinite(reviewCount) ? reviewCount : 0,
    duration: text(raw?.duration),
    flags: Array.isArray(raw?.flags) ? raw.flags.filter((item: unknown) => typeof item === "string") : [],
  };
}

export async function searchViatorProducts({
  query,
  language = "en",
  start = 1,
}: {
  query: string;
  language?: string;
  start?: number;
}) {
  const safeQuery = query.trim().slice(0, 100);
  if (safeQuery.length < 2) return { products: [], totalCount: 0, nextStart: null as number | null };
  const { key, baseUrl } = getApiConfig();
  const endpoint = new URL(`${baseUrl}/search/freetext`);
  endpoint.searchParams.set("campaign-value", "moroccantrip-activities");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "exp-api-key": key,
      "Accept": API_VERSION,
      "Accept-Language": language === "fr" ? "fr-FR" : language === "ar" ? "ar" : "en-US",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      searchTerm: safeQuery,
      searchTypes: [{ searchType: "PRODUCTS", pagination: { start: Math.max(1, start), count: 12 } }],
      currency: "USD",
    }),
    next: { revalidate: 1800, tags: [`viator-search-${safeQuery.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`] },
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error("Viator API request failed", { status: response.status, body: body.slice(0, 500) });
    if (response.status === 429) throw new Error("Viator search is temporarily busy. Please try again shortly.");
    if (response.status === 401 || response.status === 403) throw new Error("Viator API access is not active for this key or endpoint.");
    throw new Error("Viator could not return activities right now.");
  }

  const data = await response.json();
  const productBlock = data?.products;
  const rawProducts = Array.isArray(productBlock) ? productBlock : Array.isArray(productBlock?.results) ? productBlock.results : [];
  const products = rawProducts.map(normalizeProduct).filter(Boolean) as ViatorProduct[];
  const totalCount = Number(productBlock?.totalCount ?? data?.totalCount ?? products.length);
  const nextStart = start + 12 <= totalCount ? start + 12 : null;
  return { products, totalCount, nextStart };
}
