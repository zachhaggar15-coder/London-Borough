import Link from "next/link";
import LondonCostCalculator from "@/components/LondonCostCalculator";
import LondonDecisionPage, { londonDecisionMetadata } from "@/components/LondonDecisionPage";

const title = "Room or studio in London: compare the monthly cost";
export const metadata = londonDecisionMetadata(title,
  "Compare a London flatshare room and studio using your own rent, bills and commuting costs. Avoid counting included bills twice.",
  "/guides/room-vs-studio-monthly-cost");

export default function RoomVersusStudio() {
  return (
    <LondonDecisionPage title={title} intro="The cheaper rent is not always the cheaper place to live. Add the bills and commuting cost you would actually pay for each option. Figures stay in this form and are not sent with the comparison event.">
      <LondonCostCalculator />
      <p className="mt-6 text-sm text-slate-300">
        Check the listing for energy, water, broadband and council tax responsibility. Enter just your share of any separate bills. Add a monthly equivalent of your fares or season ticket; don’t add both for the same trips.
        This compares recurring housing and travel costs only. Deposit, moving costs, food and other expenses are separate.
      </p>
      <p className="mt-4 text-sm"><Link className="text-emerald-300 underline" href="/guides/first-london-flatshare-budget">First flatshare budget and viewing checklist</Link></p>
    </LondonDecisionPage>
  );
}
