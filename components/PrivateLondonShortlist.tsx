import Link from "next/link";
import { gbp } from "@/lib/affordability";
import { NEIGHBOURHOODS_BY_ID } from "@/lib/data/neighbourhoods";
import { provenanceLabel } from "@/lib/provenance";
import { isRoomRentBasis, rentBasisLabel, rentProfileFor, selectedRentGbp } from "@/lib/rent";
import type { RentBasis } from "@/lib/types";

export default function PrivateLondonShortlist({ shortlist, couples = false }: {
  shortlist: { areaIds: string[]; rentBasis: RentBasis } | null;
  couples?: boolean;
}) {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-4xl px-6 py-12">
        <Link href="/" className="text-sm text-emerald-300 hover:underline">
          Where in London
        </Link>
        <h1 className="mt-4 text-3xl font-bold">London neighbourhood shortlist</h1>
        {shortlist ? (
          <>
            <p className="mt-3 text-slate-300">
              {couples ? "These areas were picked with the two-commute finder. " : ""}
              Personal destinations, commute inputs, salary and rent budget are not part of this shortlist.
            </p>
            <p className="mt-3 text-sm text-slate-400">
              {rentBasisLabel(shortlist.rentBasis)} · Modelled estimates, not live listings or quotes.
            </p>
            <ol className="my-6 grid gap-4">
              {shortlist.areaIds.map((id) => {
                const area = NEIGHBOURHOODS_BY_ID[id];
                const room = isRoomRentBasis(shortlist.rentBasis);
                const source = room ? rentProfileFor(area).roomSource : area.rent;
                return (
                  <li key={id} className="rounded-lg border border-slate-800 bg-slate-900 p-5">
                    <h2 className="text-xl font-semibold">
                      <Link href={`/neighbourhoods/${id}`} className="text-emerald-300 underline underline-offset-2">
                        {area.name}
                      </Link>
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">{area.borough}</p>
                    <p className="mt-2 text-sm">
                      Around {gbp(selectedRentGbp(area, shortlist.rentBasis))} per {room ? "room per " : ""}month
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{provenanceLabel(source)}</p>
                  </li>
                );
              })}
            </ol>
          </>
        ) : (
          <p className="mt-3 text-slate-300">
            This shortlist link is incomplete or no longer valid.
          </p>
        )}
        <Link href={couples ? "/couples" : "/#finder"} className="mt-4 inline-block rounded-md bg-emerald-400 px-4 py-2 font-semibold text-slate-950">
          {couples ? "Make your own two-commute shortlist" : "Start your own London shortlist"}
        </Link>
      </div>
    </main>
  );
}
