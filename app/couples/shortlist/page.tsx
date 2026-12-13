import type { Metadata } from "next";
import PrivateLondonShortlist from "@/components/PrivateLondonShortlist";
import { readCouplesShortlist } from "@/lib/couples-shortlist";
import { NEIGHBOURHOODS_BY_ID } from "@/lib/data/neighbourhoods";

export const metadata: Metadata = {
  title: "A shared London neighbourhood shortlist",
  description: "Compare shortlisted London neighbourhoods, with area guides and dated rent estimates.",
  robots: { index: false, follow: true },
};

const LONDON_AREAS = new Set(Object.keys(NEIGHBOURHOODS_BY_ID));

export default async function SharedShortlist({
  searchParams,
}: {
  searchParams: Promise<{ areas?: string | string[]; rent?: string | string[] }>;
}) {
  const { areas, rent } = await searchParams;
  const shortlist = readCouplesShortlist(areas, rent, LONDON_AREAS);

  return <PrivateLondonShortlist shortlist={shortlist} couples />;
}
