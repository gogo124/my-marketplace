import { Archive } from "@/components/stays/archive";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  return <Archive admin={true} locale={(await searchParams).lang} />;
}
