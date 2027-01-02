import { apply, Invalid } from "@/lib/camping";
import { checkRateLimit, getRequestIdentity } from "@/lib/rate-limit";
export async function POST(req: Request) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 403 });
  if (
    !checkRateLimit({
      key: "camping-" + getRequestIdentity(req),
      limit: 6,
      windowMs: 600000,
    }).allowed
  )
    return new Response(null, { status: 429 });
  try {
    const body = await req.text();
    if (body.length > 24000) return new Response(null, { status: 413 });
    await apply(JSON.parse(body));
    return Response.json({ status: "pending" }, { status: 201 });
  } catch (e) {
    return new Response(null, {
      status: e instanceof Invalid || e instanceof SyntaxError ? 400 : 500,
    });
  }
}
