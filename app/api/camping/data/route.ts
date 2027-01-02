// Offer the underlying OpenStreetMap derivative under ODbL. Media, operator submissions
// and editorial contact enrichment are deliberately outside this extract.
import source from "@/data/camping.json";
export async function GET() {
  return Response.json(
    {
      license: "https://opendatacommons.org/licenses/odbl/1-0/",
      credit: "© OpenStreetMap contributors",
      locations: source.map(
        ({ osm, name, lat, lng, source, city, cityAr, nearby, region }) => ({
          osm,
          name,
          lat,
          lng,
          source,
          city,
          cityAr,
          nearby,
          region,
        }),
      ),
    },
    {
      headers: {
        "Content-Disposition": "attachment; filename=camping-OSM.json",
      },
    },
  );
}
