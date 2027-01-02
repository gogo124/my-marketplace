import { getPlaces } from "@/lib/camping";
import { getDirection, resolveLocale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { translate } from "@/lib/camping-options";
import { Explorer } from "@/components/camping-explorer";
import "./camping.css";

type Props = {
  searchParams: Promise<{ lang?: string; q?: string; location?: string }>;
};
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: Props) {
  const locale = resolveLocale((await searchParams).lang),
    t = translate(locale);
  return buildPageMetadata({
    title: t(
      "Campsites in Morocco",
      "Campings au Maroc",
      "أماكن التخييم في المغرب",
    ),
    description: t(
      "Explore Morocco’s campsites on a map. Find tent pitches, motorhome stops and desert camps, with directions and direct contacts.",
      "Sur la carte du Maroc, trouvez campings, aires de camping-car et bivouacs avec coordonnées et itinéraires.",
      "اكتشف مخيمات المغرب على الخريطة، من مواقع الخيام إلى محطات الكرفانات ومخيمات الصحراء، مع الاتجاهات وطرق التواصل.",
    ),
    path: "/camping",
    locale,
    image: "/images/featured-campsite.jpg",
    indexable: true,
  });
}
export default async function Page({ searchParams }: Props) {
  const p = await searchParams,
    locale = resolveLocale(p.lang);
  const places = await getPlaces();
  return (
    <main className="cp" lang={locale} dir={getDirection(locale)}>
      <Explorer
        places={places}
        lang={locale}
        initial={String(p.q || p.location || "").slice(0, 150)}
      />
    </main>
  );
}
