import { cache } from "react";
import { notFound } from "next/navigation";
import { Detail } from "@/components/stays/details";
import { searchStays } from "@/lib/stays/store";
import { parseSearch } from "@/lib/stays/domain";
import { resolveLocale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { getAuthSession } from "@/lib/auth";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };
const read = cache(async (id: string) => (await searchStays(id))[0]);
export async function generateMetadata({ params, searchParams }: Props) {
  const { id } = await params,
    s = await read(id);
  if (!s) return { robots: { index: false } };
  return buildPageMetadata({
    title: s.name + " · " + s.town,
    description: s.description,
    path: "/stays/" + s._id,
    image: s.photos[0],
    locale: resolveLocale((await searchParams).lang),
  });
}
export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const [s, p, session] = await Promise.all([read(id), searchParams, getAuthSession()]);
  if (!s) notFound();
  const other = await searchStays(undefined, { town: s.town, exclude: s._id });
  if (p.room && s.rooms.some((x) => x.id === p.room))
    s.rooms = [...s.rooms].sort((a, b) => Number(b.id === p.room) - Number(a.id === p.room));
  return (
    <Detail
      key={id}
      s={s}
      initial={parseSearch(p)}
      lang={resolveLocale(p.lang)}
      user={session?.user?.id ? { name: session.user.name || "", email: session.user.email || "" } : null}
      nearby={other}
    />
  );
}
