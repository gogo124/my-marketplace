import { getAdminApiSession } from "@/lib/admin";
import { connectToDatabase } from "@/lib/db";
import { adminState, manage, Invalid } from "@/lib/camping";
import User from "@/models/User";
export const dynamic = "force-dynamic";
async function guard() {
  const auth = await getAdminApiSession();
  if ("error" in auth) return auth.error;
  await connectToDatabase();
  if (
    !auth.session?.user?.id ||
    !(await User.exists({
      _id: auth.session.user.id,
      role: "admin",
      accountStatus: { $ne: "disabled" },
    }))
  )
    return new Response(null, { status: 403 });
}
const state = async () =>
  Response.json(await adminState(), {
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET() {
  return (await guard()) || state();
}
export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 403 });
  try {
    const body = await request.text();
    if (body.length > 3500000) return new Response(null, { status: 413 });
    await manage(JSON.parse(body));
    return state();
  } catch (e) {
    if (e instanceof Invalid || e instanceof SyntaxError)
      return Response.json(
        { error: e instanceof Invalid ? e.message : "JSON" },
        { status: 400 },
      );
    console.error(
      "camping write failed",
      e instanceof Error ? e.name : "error",
    );
    return Response.json({ error: "Conflict" }, { status: 409 });
  }
}
