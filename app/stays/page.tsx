import { Explore } from "@/components/stays/explore";
import { searchStays } from "@/lib/stays/store";
import { parseSearch, queryString } from "@/lib/stays/domain";
import { terms, translate } from "@/lib/stays/copy";
import { resolveLocale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<Record<string, string | undefined>> };
export async function generateMetadata({ searchParams }: Props) {
  const locale = resolveLocale((await searchParams).lang);
  return buildPageMetadata({
    title: terms(locale).title,
    description: translate(locale)(
      "نزل ودور ضيافة في المغرب مع الدفع عند الوصول.",
      "Auberges et maisons d’hôtes au Maroc avec paiement sur place.",
      "Find inns and guesthouses in Morocco and pay on arrival.",
    ),
    locale,
    path: "/stays",
    image: "/images/stays-atlas.webp",
  });
}
export default async function Page({ searchParams }: Props) {
  const params = await searchParams,
    lang = resolveLocale(params.lang),
    query = parseSearch(params);
  const stays = await searchStays().catch(() => null);
  return (
    <Explore key={queryString(query, lang)} lang={lang} query={query} failed={!stays} stays={stays ?? []} />
  );
}
