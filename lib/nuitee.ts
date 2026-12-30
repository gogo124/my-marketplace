import "server-only";

const SEARCH_BASE = "https://api.liteapi.travel/v3.0";
const BOOKING_BASE = "https://book.liteapi.travel/v3.0";

export class NuiteeError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 502, code?: string) {
    super(message);
    this.name = "NuiteeError";
    this.status = status;
    this.code = code;
  }
}

function getApiKey() {
  const key = process.env.NUITEE_API_KEY?.trim();
  if (!key) throw new NuiteeError("Hotel booking is temporarily unavailable.", 503, "NUITEE_NOT_CONFIGURED");
  if (process.env.VERCEL_ENV === "production" && (key.startsWith("sandbox_") || key.startsWith("sand_"))) {
    throw new NuiteeError("Sandbox hotel credentials cannot be used in production.", 503, "SANDBOX_BLOCKED");
  }
  if (process.env.VERCEL_ENV !== "production" && key.startsWith("prod_")) {
    throw new NuiteeError("Production hotel credentials are blocked outside production.", 503, "PRODUCTION_KEY_BLOCKED");
  }
  return key;
}

export function isNuiteeSandbox() {
  return getApiKey().startsWith("sandbox_") || getApiKey().startsWith("sand_");
}

export async function nuiteeRequest<T = Record<string, unknown>>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT"; body?: unknown; booking?: boolean; timeoutMs?: number } = {}
): Promise<T> {
  const key = getApiKey();
  const base = options.booking ? BOOKING_BASE : SEARCH_BASE;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);
  try {
    const response = await fetch(`${base}${path}`, {
      method: options.method ?? "GET",
      headers: {
        "X-API-Key": key,
        accept: "application/json",
        ...(options.body ? { "content-type": "application/json" } : {})
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      cache: "no-store",
      signal: controller.signal
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const upstreamCode = typeof payload?.error?.code === "string" ? payload.error.code :
        typeof payload?.code === "string" ? payload.code : undefined;
      const message = response.status === 401 ? "Hotel provider authentication failed." :
        response.status === 429 ? "Hotel provider rate limit reached. Please try again shortly." :
        response.status >= 500 ? "Hotel provider is temporarily unavailable." :
        typeof payload?.error?.description === "string" ? payload.error.description :
        typeof payload?.message === "string" ? payload.message : "The hotel request could not be completed.";
      throw new NuiteeError(message, response.status, upstreamCode);
    }
    return payload as T;
  } catch (error) {
    if (error instanceof NuiteeError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new NuiteeError("The hotel provider took too long to respond. Please try again.", 504, "UPSTREAM_TIMEOUT");
    }
    throw new NuiteeError("Could not connect to the hotel provider.", 502, "UPSTREAM_UNAVAILABLE");
  } finally {
    clearTimeout(timer);
  }
}

const requestWindows = new Map<string, { count: number; resetAt: number }>();
export function enforceHotelRateLimit(request: Request, limit = 30, windowMs = 60000) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const key = forwarded || request.headers.get("x-real-ip") || "unknown";
  const now = Date.now();
  const current = requestWindows.get(key);
  if (!current || current.resetAt <= now) {
    requestWindows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

export function validStay(checkin: unknown, checkout: unknown) {
  if (typeof checkin !== "string" || typeof checkout !== "string") return false;
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!datePattern.test(checkin) || !datePattern.test(checkout)) return false;
  const start = new Date(`${checkin}T00:00:00Z`);
  const end = new Date(`${checkout}T00:00:00Z`);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start >= today && end > start;
}
