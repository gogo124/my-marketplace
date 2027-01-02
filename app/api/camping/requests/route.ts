import { activeUser } from "@/lib/stays/store";
import { getAuthSession } from "@/lib/auth";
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
    const data = JSON.parse(body);
    const account = (await getAuthSession())?.user?.id;
    if (data.kind !== "report" && !account) return new Response(null, { status: 401 });
    const actor = account && data.kind !== "report" ? await activeUser(account).catch(() => null) : null;
    if (data.kind !== "report" && !actor) return new Response(null, { status: 403 });
    await apply(data, actor?.id, actor?.email);
    return Response.json({ status: "pending" }, { status: 201 });
  } catch (e) {
    return new Response(null, {
      status: e instanceof Invalid || e instanceof SyntaxError ? 400 : 500,
    });
  }
}
