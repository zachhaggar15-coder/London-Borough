import Link from "next/link";
import LondonDecisionPage, { londonDecisionMetadata } from "@/components/LondonDecisionPage";
import PrintViewingChecklist from "@/components/PrintViewingChecklist";
import { gbp } from "@/lib/affordability";
import { FIRST_SHARE_EXAMPLES, totalMonthlyCost } from "@/lib/london-scenario";

const title = "Your first London flatshare budget";
export const metadata = londonDecisionMetadata(title,
  "Build a first London flatshare budget with three transparent worked examples and a printable viewing shortlist.",
  "/guides/first-london-flatshare-budget");

export default function FirstFlatshare() {
  return (
    <LondonDecisionPage title={title} intro="Start by pricing the whole month, not just the advertised rent. These figures are fictional assumptions, not area averages or current quotes. Replace them with figures from your own offers.">
      <div id="printable-flatshare-guide" className="space-y-8 print:space-y-4">
        <section aria-label="Three worked monthly examples" className="grid gap-4 sm:grid-cols-3">
          {FIRST_SHARE_EXAMPLES.map((example) => (
            <article key={example.name} className="rounded-lg border border-slate-700 bg-slate-900 p-4 print:bg-white print:text-black">
              <h2 className="font-semibold">{example.name}</h2>
              <dl className="mt-2 space-y-1 text-sm">
                <div><dt className="inline">Rent: </dt><dd className="inline">{gbp(example.rent)}</dd></div>
                <div><dt className="inline">Separate bills: </dt><dd className="inline">{example.billsIncluded ? "£0 (included)" : gbp(example.extraBills)}</dd></div>
                <div><dt className="inline">Travel: </dt><dd className="inline">{gbp(example.commute)}</dd></div>
                <div><dt className="inline">Housing + travel: </dt><dd className="inline font-semibold">{gbp(totalMonthlyCost(example))}</dd></div>
                <div><dt className="inline">With a {gbp(example.reserve)} reserve: </dt><dd className="inline font-semibold">{gbp(totalMonthlyCost(example) + example.reserve)}</dd></div>
              </dl>
            </article>
          ))}
        </section>
        <p className="max-w-3xl text-sm text-slate-300 print:text-black">
          The small reserve covers surprises in these examples, not food, debt repayments or other regular spending. Separately list the cash you need before move-in: the deposit quoted, rent due up front and moving costs. Use your actual take-home if you know it, or <Link href="/salary" className="text-emerald-300 underline print:text-black">start from the London salary tool</Link>.
          Compare two offers in the <Link href="/guides/room-vs-studio-monthly-cost" className="text-emerald-300 underline print:text-black">monthly cost calculator</Link>.
        </p>
        <section className="rounded-lg border border-slate-700 p-4 print:border-black print:bg-white print:text-black">
          <h2 className="text-xl font-semibold">Viewing shortlist</h2>
          <p className="mt-2 mb-4 text-sm">Fill in one row per viewing. Ask exactly what the rent includes and try the route from the door at your normal commute time.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
              <thead><tr>{["Address or link", "Rent + separate bills", "Door-to-desk commute", "Costs and questions"].map((value) => <th scope="col" className="border border-slate-600 p-2" key={value}>{value}</th>)}</tr></thead>
              <tbody>{[1, 2, 3].map((row) => <tr key={row}>{[1, 2, 3, 4].map((cell) => <td key={cell} className="h-12 border border-slate-600 p-2" />)}</tr>)}</tbody>
            </table>
          </div>
          <ul className="mb-3 mt-4 list-disc space-y-1 pl-5 text-sm">
            <li>Which bills are included, and is there a usage cap?</li><li>How much is due before moving in, and what is refundable?</li>
            <li>Would I walk the route to the station after dark?</li><li>Have I checked the room, locks, heating and common space in person?</li>
          </ul>
          <PrintViewingChecklist />
        </section>
      </div>
    </LondonDecisionPage>
  );
}
