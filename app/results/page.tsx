import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PrivateLondonShortlist from "@/components/PrivateLondonShortlist";
import { readCouplesShortlist } from "@/lib/couples-shortlist";
import { NEIGHBOURHOODS_BY_ID } from "@/lib/data/neighbourhoods";
import { readLegacyAreaSelection, shareAreaPath } from "@/lib/share-state";

type Props = { searchParams: Promise<{ state?: string | string[]; areas?: string | string[]; rent?: string | string[] }> };
const LONDON_AREAS = new Set(Object.keys(NEIGHBOURHOODS_BY_ID));

export const metadata: Metadata = {
  title: "Shared Where in London shortlist",
  description: "Compare modelled rents and linked area guides for shortlisted London neighbourhoods.",
  robots: { index: false, follow: true },
};

export default async function ResultsPage({ searchParams }: Props) {
  const { state, areas, rent } = await searchParams;
  if (typeof state === "string" && state.length < 4000) {
    // Old links can contain inputs. Strip the legacy query before rendering
    // anything so it never reaches the new results UI or GA page views.
    const legacy = readLegacyAreaSelection(state);
    const saved = legacy?.areaIds.filter((id) => LONDON_AREAS.has(id)) ?? [];
    if (legacy && saved.length > 0) redirect(shareAreaPath(saved, legacy.rentBasis));
  }
  const shortlist = readCouplesShortlist(areas, rent, LONDON_AREAS, 6);
  return <PrivateLondonShortlist shortlist={shortlist} />;
}
