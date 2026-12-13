"use client";

import { ANALYTICS_EVENTS, trackEvent } from "@/lib/analytics";

export default function PrintViewingChecklist() {
  return (
    <button type="button" className="rounded-md bg-emerald-400 px-4 py-3 font-semibold text-slate-950 print:hidden"
      onClick={() => {
        trackEvent(ANALYTICS_EVENTS.viewingChecklistPrintOpened, { city: "london", surface: "first_flatshare" });
        window.print();
      }}>
      Print or save viewing shortlist
    </button>
  );
}
