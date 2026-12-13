import { commuteMinutesFromEstimates, getStaticRoutingProvider } from "@/lib/commute";
import { COMMUTE_MODEL_REVIEW_AS_OF } from "@/lib/commute-details";
import { rankCouplesNeighbourhoods } from "@/lib/couples";
import { shortlistWithinLimits } from "@/lib/couples-shortlist";
import { DESTINATIONS_BY_ID } from "@/lib/data/destinations";
import { NEIGHBOURHOODS, NEIGHBOURHOODS_BY_ID } from "@/lib/data/neighbourhoods";
import { RENT_MARKET_REVIEW_AS_OF, ROOM_AREA_OVERRIDES_GBP } from "@/lib/data/rent-market";
import { isRoomRentBasis, selectedRentGbp } from "@/lib/rent";
import type { RentBasis, UserQuery } from "@/lib/types";

import { LONDON_SCENARIO } from "@/lib/london-scenario";

export async function londonCommuteEstimations(destinationId: string) {
  // IDs are chosen by our published sample pages, never supplied as personal data.
  const destination = DESTINATIONS_BY_ID[destinationId];
  if (!destination) throw new Error("Unknown sample destination");
  return getStaticRoutingProvider().commuteEstimatesFrom(
    NEIGHBOURHOODS.map((area) => ({ id: area.id, centroid: area.centroid })),
    destination.centroid,
  );
}

export async function londonExampleShortlist() {
  const sample = LONDON_SCENARIO;
  const [a, b] = await Promise.all([
    londonCommuteEstimations(sample.destinationA),
    londonCommuteEstimations(sample.destinationB),
  ]);
  const query: UserQuery = {
    destination: DESTINATIONS_BY_ID[sample.destinationA],
    maxCommuteMinutes: sample.cap,
    monthlyRentBudgetGbp: sample.budget,
    annualSalaryGbp: null,
    rentBasis: sample.rentBasis,
    rentBudgetShareOfTakeHome: 0.35,
    personality: "balanced",
    lifestyleWeights: {},
  };
  const ranked = rankCouplesNeighbourhoods(NEIGHBOURHOODS, {
    commuteA: commuteMinutesFromEstimates(a),
    commuteB: commuteMinutesFromEstimates(b),
    maxCommuteA: sample.cap,
    maxCommuteB: sample.cap,
    monthlyRentBudgetGbp: sample.budget,
    rentBasis: sample.rentBasis,
    sharedQuery: query,
  });
  const ids = shortlistWithinLimits(ranked, sample.cap, sample.cap, sample.budget);
  return ids.map((id) => ({
    area: NEIGHBOURHOODS_BY_ID[id],
    rent: selectedRentGbp(NEIGHBOURHOODS_BY_ID[id], sample.rentBasis),
    a: a[id],
    b: b[id],
  }));
}

export function rentEvidenceFor(areaId: string, rentBasis: RentBasis) {
  const area = NEIGHBOURHOODS_BY_ID[areaId];
  if (!area) return null;
  const room = isRoomRentBasis(rentBasis);
  const hasLocalRoomInput = Object.hasOwn(ROOM_AREA_OVERRIDES_GBP, areaId);
  return {
    checked: room ? RENT_MARKET_REVIEW_AS_OF : area.rent.asOf,
    scope: room
      ? hasLocalRoomInput
        ? "Neighbourhood room-rent benchmark adjusted to the selected room band"
        : "Regional listing-sample model adjusted for the neighbourhood and selected room band"
      : "Neighbourhood estimate informed by borough data and market review",
    type: room ? "Modelled room rent" : "Modelled whole-home rent",
  };
}

export const COMMUTE_EVIDENCE_DATE = COMMUTE_MODEL_REVIEW_AS_OF;

// Counts refer to this specific option, not to every route or the fastest journey.
// Each row links to the operator's route page(s); the source is topology, not live timing.
const LINE = "https://tfl.gov.uk/tube/route/";
type VerifiedOption = {
  area: string;
  destination: string;
  from: string;
  to: string;
  changes: number;
  instructions: string;
  sources: { name: string; url: string }[];
};
export const VERIFIED_LINE_OPTIONS: VerifiedOption[] = [
  { area: "elephant-castle", destination: "marylebone", from: "Elephant & Castle", to: "Marylebone", changes: 0, instructions: "Bakerloo line", sources: [{ name: "TfL Bakerloo line stops", url: "https://tfl.gov.uk/tube/timetable/bakerloo?FromId=940GZZLUEAC&ToId=940GZZLUKPK&departureHour=05&departureMins=46&fromText=Elephant+%26+Castle+Underground+Station&selectedDate=mondayfriday&toText=Kilburn+Park+Underground+Station" }] },
  { area: "kilburn", destination: "marylebone", from: "Kilburn Park", to: "Marylebone", changes: 0, instructions: "Bakerloo line", sources: [{ name: "TfL Bakerloo line stops", url: "https://tfl.gov.uk/tube/timetable/bakerloo?FromId=940GZZLUEAC&ToId=940GZZLUKPK&departureHour=05&departureMins=46&fromText=Elephant+%26+Castle+Underground+Station&selectedDate=mondayfriday&toText=Kilburn+Park+Underground+Station" }] },
  { area: "wood-green", destination: "kings-cross", from: "Wood Green", to: "King’s Cross St Pancras", changes: 0, instructions: "Piccadilly line", sources: [{ name: "TfL Piccadilly line stops", url: "https://tfl.gov.uk/tube/timetable/piccadilly?FromId=940GZZLUWOG&ToId=940GZZLUPCC&departureHour=05&departureMins=30&fromText=Wood+Green+Underground+Station&selectedDate=mondaythursday&toText=Piccadilly+Circus+Underground+Station" }] },
  { area: "bermondsey", destination: "canary-wharf", from: "Bermondsey", to: "Canary Wharf", changes: 0, instructions: "Jubilee line", sources: [{ name: "TfL Jubilee line stops", url: LINE + "jubilee/" }] },
  { area: "elephant-castle", destination: "bank", from: "Elephant & Castle", to: "Bank", changes: 0, instructions: "Northern line via Bank", sources: [{ name: "TfL Northern line stops", url: LINE + "northern/" }] },
  { area: "elephant-castle", destination: "canary-wharf", from: "Elephant & Castle", to: "Canary Wharf", changes: 1, instructions: "Northern line to London Bridge; change to the Jubilee line", sources: [{ name: "TfL Northern line stops", url: LINE + "northern/" }, { name: "TfL Jubilee line stops", url: LINE + "jubilee/" }] },
];
export const VERIFIED_LINE_CHECK_DATE = "2026-12-13";

export function lowChangeOptions(destination?: string) {
  return VERIFIED_LINE_OPTIONS.filter((option) => !destination || option.destination === destination)
    .sort((a, b) => a.changes - b.changes || a.from.localeCompare(b.from));
}
