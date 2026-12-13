"use client";

import { useState } from "react";
import { totalMonthlyCost } from "@/lib/london-scenario";
import { ANALYTICS_EVENTS, trackEventOnce } from "@/lib/analytics";

type Option = { rent: string; extraBills: string; commute: string; billsIncluded: boolean };
const EMPTY: Option = { rent: "", extraBills: "", commute: "", billsIncluded: false };
const EXAMPLE: [Option, Option] = [
  { rent: "950", extraBills: "", commute: "155", billsIncluded: true },
  { rent: "1325", extraBills: "210", commute: "110", billsIncluded: false },
];
const currency = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const valid = (value: string) => value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100000;

function isComplete(row: Option) {
  return valid(row.rent) && valid(row.commute) && (row.billsIncluded || valid(row.extraBills));
}
function sum(row: Option) {
  return totalMonthlyCost({ ...row, rent: Number(row.rent), extraBills: Number(row.extraBills), commute: Number(row.commute) });
}

export default function LondonCostCalculator() {
  const [room, setRoom] = useState(EMPTY);
  const [studio, setStudio] = useState(EMPTY);
  const [result, setResult] = useState<{ room: number; studio: number } | null>(null);
  const [error, setError] = useState(false);

  function edit(store: (row: Option) => void, row: Option) {
    store(row);
    setResult(null);
    setError(false);
  }

  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      if (!isComplete(room) || !isComplete(studio)) {
        setError(true);
        setResult(null);
        return;
      }
      setError(false);
      setResult({ room: sum(room), studio: sum(studio) });
      trackEventOnce(ANALYTICS_EVENTS.costComparisonCompleted, { surface: "room_studio", city: "london" }, "completed:room-studio");
    }} className="space-y-4">
      <div className="flex flex-wrap gap-4 text-sm">
        <button type="button" className="text-emerald-300 underline" onClick={() => { edit(setRoom, EXAMPLE[0]); edit(setStudio, EXAMPLE[1]); }}>Load fictional example</button>
        <button type="button" className="text-slate-300 underline" onClick={() => { edit(setRoom, EMPTY); edit(setStudio, EMPTY); }}>Clear all figures</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <CostFields label="Room in a share" row={room} onChange={(v) => edit(setRoom, v)} />
        <CostFields label="Studio" row={studio} onChange={(v) => edit(setStudio, v)} />
      </div>
      <button type="submit" className="rounded-md bg-emerald-400 px-4 py-3 font-semibold text-slate-950">Compare monthly totals</button>
      {error && <p role="alert" className="text-amber-200">Enter both rents, both travel costs and any separate bills. Enter 0 for a cost you don’t pay.</p>}
      {result && (
        <output aria-live="polite" className="block rounded-lg border border-emerald-700 bg-slate-900 p-4">
          <span className="block">Room: <strong>{currency.format(result.room)}/month</strong></span>
          <span className="block">Studio: <strong>{currency.format(result.studio)}/month</strong></span>
          <span className="mt-2 block text-sm">
            {result.room === result.studio ? "They cost the same on these inputs." : `${result.room < result.studio ? "The room" : "The studio"} costs ${currency.format(Math.abs(result.room - result.studio))} less per month on these inputs.`}
          </span>
        </output>
      )}
    </form>
  );
}

function CostFields({ label, row, onChange }: { label: string; row: Option; onChange: (row: Option) => void }) {
  const moneyInput = (key: "rent" | "extraBills" | "commute", title: string) => (
    <label className="block text-sm">
      {title}
      <input type="number" min="0" max="100000" step="0.01" inputMode="decimal"
        value={row[key]} onChange={(event) => onChange({ ...row, [key]: event.target.value })}
        className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 p-3 text-base" />
    </label>
  );
  return (
    <fieldset className="space-y-3 rounded-lg border border-slate-800 bg-slate-900 p-4">
      <legend className="px-1 font-semibold">{label}</legend>
      {moneyInput("rent", "Rent per month (£)")}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={row.billsIncluded} onChange={(event) => onChange({ ...row, billsIncluded: event.target.checked })} />
        <span>All bills included in rent. If only some are included, leave this unticked and add only the extras.</span>
      </label>
      {row.billsIncluded ? <p className="text-sm text-slate-400">Separate bills added: £0</p> : moneyInput("extraBills", "Bills you pay separately per month (£)")}
      {moneyInput("commute", "Your commute cost per month (£)")}
    </fieldset>
  );
}
